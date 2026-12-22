import type { PesajeRow } from '../services/pesajesService';
import type { DiagnosisItem, KPIData, Objective, SpecificAction } from '../types';
import { FOOD_TAXONOMY, normalizeDesgloseKg } from '../components/Forms';

const FOOD_LABELS: Record<string, string> = Object.fromEntries(
  FOOD_TAXONOMY.flatMap(g => g.items.map(i => [i.id, i.label]))
);

export type ZoneType = 'cocina' | 'buffet' | 'personal' | 'plato' | 'almacen' | 'otro';

export interface ParetoFoodItem {
  id: string;
  label: string;
  kg: number;
  pctArea: number;
  pctTotal: number;
  pctCumArea: number;
  inPareto80: boolean;
}

export interface ParetoServiceItem {
  key: 'desayuno' | 'almuerzo' | 'cena';
  label: string;
  kg: number;
  pctArea: number;
  avgKgPerDay: number;
}

export interface ParetoAreaSummary {
  areaName: string;
  zoneType: ZoneType;
  kg: number;
  pctTotal: number;
  dias: number;
  avgKgPerDay: number;
  services: ParetoServiceItem[];
  topFoods: ParetoFoodItem[];
}

export interface ParetoAnalysis {
  totalKg: number;
  totalComensales: number;
  kgPorComensal: number | null;
  totalCost: number;
  co2Ton: number;
  dias: number;
  sinClasificarKg: number;
  sinClasificarPct: number;
  areas: ParetoAreaSummary[];
  globalTopFoods: ParetoFoodItem[];
}

export function classifyZoneType(areaName: string): ZoneType {
  const s = (areaName || '').toLowerCase();
  if (s.includes('cocina') || s.includes('recorte') || s.includes('prep') || s.includes('elaborac')) return 'cocina';
  if (s.includes('buffet') || s.includes('sobreprod')) return 'buffet';
  if (s.includes('personal') || s.includes('staff')) return 'personal';
  if (s.includes('plato') || s.includes('sala') || s.includes('devoluc')) return 'plato';
  if (s.includes('almac') || s.includes('caduc') || s.includes('economato')) return 'almacen';
  return 'otro';
}

export function analyzePesajesPareto(registros: PesajeRow[]): ParetoAnalysis {
  if (!registros || registros.length === 0) {
    return {
      totalKg: 0,
      totalComensales: 0,
      kgPorComensal: null,
      totalCost: 0,
      co2Ton: 0,
      dias: 0,
      sinClasificarKg: 0,
      sinClasificarPct: 0,
      areas: [],
      globalTopFoods: [],
    };
  }

  const dayComensales = new Map<string, number>();
  const allDays = new Set<string>();
  let totalKg = 0;
  let totalCost = 0;
  const globalFoodAcc: Record<string, number> = {};

  interface AreaAcc {
    areaName: string;
    kg: number;
    dias: Set<string>;
    foods: Record<string, number>;
    services: Record<string, number>;
  }
  const areaMap = new Map<string, AreaAcc>();

  for (const r of registros) {
    const kg = Number(r.kg) || 0;
    totalKg += kg;
    if (r.fecha) {
      allDays.add(r.fecha);
      if (r.comensales && r.comensales > 0 && !dayComensales.has(r.fecha)) {
        dayComensales.set(r.fecha, Number(r.comensales));
      }
    }

    const areaName = r.area_nombre || 'Zona sin nombre';
    let acc = areaMap.get(areaName);
    if (!acc) {
      acc = { areaName, kg: 0, dias: new Set(), foods: {}, services: {} };
      areaMap.set(areaName, acc);
    }
    acc.kg += kg;
    if (r.fecha) acc.dias.add(r.fecha);

    const normDesglose = normalizeDesgloseKg(r.desglose_kg);
    for (const [fId, fKg] of Object.entries(normDesglose)) {
      acc.foods[fId] = (acc.foods[fId] || 0) + fKg;
      globalFoodAcc[fId] = (globalFoodAcc[fId] || 0) + fKg;
    }

    if (r.desglose_servicios) {
      for (const [srvKey, srvVal] of Object.entries(r.desglose_servicios)) {
        const sKg = Number(srvVal?.kg) || 0;
        if (sKg > 0) acc.services[srvKey] = (acc.services[srvKey] || 0) + sKg;
        totalCost += Number(srvVal?.cost) || 0;
      }
    }
  }

  const totalComensales = Array.from(dayComensales.values()).reduce((a, b) => a + b, 0);
  const kgPorComensal = totalComensales > 0 ? totalKg / totalComensales : null;

  const buildFoodRanking = (foods: Record<string, number>, areaKg: number): ParetoFoodItem[] => {
    const sorted = Object.entries(foods)
      .filter(([, v]) => v > 0)
      .sort(([, a], [, b]) => b - a);
    let cum = 0;
    let reached80 = false;
    return sorted.map(([id, fKg], idx) => {
      const pctArea = areaKg > 0 ? (fKg / areaKg) * 100 : 0;
      const pctTotal = totalKg > 0 ? (fKg / totalKg) * 100 : 0;
      cum += pctArea;
      const inPareto80 = !reached80 || idx === 0;
      if (cum >= 80) reached80 = true;
      return {
        id,
        label: FOOD_LABELS[id] || id,
        kg: Math.round(fKg * 10) / 10,
        pctArea,
        pctTotal,
        pctCumArea: Math.min(100, cum),
        inPareto80,
      };
    });
  };

  const SRV_LABELS: Record<'desayuno' | 'almuerzo' | 'cena', string> = {
    desayuno: 'Desayuno',
    almuerzo: 'Almuerzo',
    cena: 'Cena',
  };

  const areas: ParetoAreaSummary[] = Array.from(areaMap.values())
    .sort((a, b) => b.kg - a.kg)
    .map(a => {
      const diasCount = a.dias.size || 1;
      const services: ParetoServiceItem[] = (['desayuno', 'almuerzo', 'cena'] as const)
        .map(k => ({
          key: k,
          label: SRV_LABELS[k],
          kg: Math.round((a.services[k] || 0) * 10) / 10,
          pctArea: a.kg > 0 ? ((a.services[k] || 0) / a.kg) * 100 : 0,
          avgKgPerDay: (a.services[k] || 0) / diasCount,
        }))
        .filter(s => s.kg > 0)
        .sort((x, y) => y.kg - x.kg);

      return {
        areaName: a.areaName,
        zoneType: classifyZoneType(a.areaName),
        kg: Math.round(a.kg * 10) / 10,
        pctTotal: totalKg > 0 ? (a.kg / totalKg) * 100 : 0,
        dias: a.dias.size,
        avgKgPerDay: a.kg / diasCount,
        services,
        topFoods: buildFoodRanking(a.foods, a.kg),
      };
    });

  const sinClasificarKg = globalFoodAcc['sin_clasificar'] || 0;

  return {
    totalKg: Math.round(totalKg * 10) / 10,
    totalComensales,
    kgPorComensal,
    totalCost: Math.round(totalCost * 100) / 100,
    co2Ton: (totalKg * 2.5) / 1000,
    dias: allDays.size,
    sinClasificarKg: Math.round(sinClasificarKg * 10) / 10,
    sinClasificarPct: totalKg > 0 ? (sinClasificarKg / totalKg) * 100 : 0,
    areas,
    globalTopFoods: buildFoodRanking(globalFoodAcc, totalKg),
  };
}

// ── Generador de Estrategia "Espejo Retrovisor" ────────────────────────────────

export interface StrategyProposalResult {
  pareto: ParetoAnalysis;
  nextObjectives: Objective[];
  nextKpis: KPIData[];
  activatedCodes: string[];
  deactivatedCodes: string[];
  addedActionsCount: number;
  linkedKpisCount: number;
}

const ACTIONS_BY_FOOD: Record<string, Record<string, string[]>> = {
  buffet: {
    cereales: [
      'Cocción por lotes (batch cooking) de pasta, arroces y guarniciones en la última hora de servicio.',
    ],
    verduras_calientes: [
      'Sustitución a bandejas GN 1/2 y GN 1/3 en el tramo final de servicio para verduras calientes y guarniciones.',
    ],
    fritos: [
      'Reposición bajo demanda (freidora al momento) en los últimos 45 minutos de servicio para fritos.',
    ],
    proteinas: [
      'Trinchado o plancha al momento (show cooking) en cortes de carne y pescado para evitar excedente en bandeja.',
    ],
    elaborados: [
      'Ajustar previsión de guisos y elaborados según ocupación real diaria y reutilizar excedentes aptos (Anexo IV).',
    ],
    frutas: [
      'Reducir el volumen de fruta cortada expuesta al cierre y aprovechar pieza entera sobrante en macedonias/compotas.',
    ],
    panaderia: [
      'Rebanado progresivo y uso de cestas más pequeñas en el último tercio del servicio.',
    ],
  },
  cocina: {
    cascara_naranja: [
      'Revisar rendimiento y calibración de pelado/exprimidoras para evitar pérdida de pulpa útil en recortes de fruta.',
      'Segregar los recortes inevitables de fruta en cubo orgánico limpio para su valorización.',
    ],
    verduras_frias: [
      'Estandarizar fichas técnicas de corte/pelado y aprovechar recortes limpios de verdura en caldos, fondos y cremas.',
    ],
    proteinas: [
      'Controlar mermas de limpieza de carnes/pescados y aprovechar recortes aptos en farsas, croquetas o fondos.',
    ],
  },
  personal: {
    fritos: [
      'Ajustar raciones de fritos y guarniciones al número real de turnos confirmados en comedor de personal.',
    ],
    verduras_calientes: [
      'Priorizar consumo interno seguro de excedentes aptos de buffet antes de elaborar menú adicional de personal.',
    ],
    proteinas: [
      'Planificar menú único rotativo por turno con porcionado controlado en comedor de personal.',
    ],
  },
};

function formatReductionMeta(basePerDay: number, pct: number, unit = 'kg/día'): string {
  const target = basePerDay * (1 - pct / 100);
  return `Reducir ${pct}% → hasta ${target.toFixed(2)} ${unit}`;
}

function makeActions(codigo: string, descriptions: string[], responsable: string): SpecificAction[] {
  return descriptions.map((desc, idx) => ({
    id: `auto_${codigo}_${idx}_${Date.now()}`,
    codigo: `${codigo}${String.fromCharCode(97 + idx)}`,
    descripcion: desc,
    responsable: responsable || 'Responsable',
    plazo: 'Corto plazo (3 meses)',
  }));
}

export function buildMirrorStrategyProposal(params: {
  registros: PesajeRow[];
  objectives: Objective[];
  kpis: KPIData[];
  objetivoGeneralReduccion: number;
}): StrategyProposalResult {
  const { registros, objectives, kpis, objetivoGeneralReduccion } = params;
  const pareto = analyzePesajesPareto(registros);

  const areaCocina = pareto.areas.find(a => a.zoneType === 'cocina');
  const areaBuffet = pareto.areas.find(a => a.zoneType === 'buffet');
  const areaPersonal = pareto.areas.find(a => a.zoneType === 'personal');
  const areaPlato = pareto.areas.find(a => a.zoneType === 'plato');
  const areaAlmacen = pareto.areas.find(a => a.zoneType === 'almacen');

  const topRecortesFruta = pareto.globalTopFoods.find(f => f.id === 'cascara_naranja');
  const hasSignificantOrganic = (topRecortesFruta && topRecortesFruta.pctTotal >= 20) || (areaCocina && areaCocina.pctTotal >= 35);

  const activatedCodes: string[] = [];
  const deactivatedCodes: string[] = [];
  let addedActionsCount = 0;

  // Mapas de códigos y metas encontradas para vincular KPIs después con coherencia 1:1
  const codeByRole: Record<string, string> = {};
  const areaGoals: { role: string; label: string; code: string; base: number; pct: number; target: number }[] = [];

  const nextObjectives = objectives.map((obj) => {
    const desc = (obj.descripcion || '').toLowerCase();
    const isFormacion = desc.includes('formación') || desc.includes('formacion');
    const hasDesayuno = desc.includes('desayun');
    const hasAlmuerzo = desc.includes('almuerz');
    const hasCena = desc.includes('cena');
    const isBuffetMulti = desc.includes('buffet') && hasDesayuno && hasAlmuerzo && hasCena;
    const isBuffetDesayuno = !isBuffetMulti && desc.includes('buffet') && hasDesayuno;
    const isBuffetAlmuerzo = !isBuffetMulti && desc.includes('buffet') && hasAlmuerzo;
    const isBuffetCena = !isBuffetMulti && desc.includes('buffet') && hasCena;
    const isBuffetGeneral = desc.includes('buffet') && (isBuffetMulti || (!hasDesayuno && !hasAlmuerzo && !hasCena));
    const isCocina = desc.includes('cocina') || desc.includes('elaboración') || desc.includes('elaboracion');
    const isPersonal = !isFormacion && desc.includes('personal');
    const isPlato = desc.includes('platos de clientes') || desc.includes('devoluc');
    const isAlmacen = desc.includes('almacén') || desc.includes('almacen') || desc.includes('caducidad');
    const isInnovacion = desc.includes('innovación en conservación') || desc.includes('vida útil');
    const isValorizacion = desc.includes('valorización') || desc.includes('valorizacion') || desc.includes('residuos orgánicos') || desc.includes('economía circular');
    const isMedicion = desc.includes('sistemas de medición') || desc.includes('medición del desperdicio');
    const isKpis = desc.includes('indicadores') || desc.includes('cuadro de mando');

    let nextSelected = obj.selected;
    let nextLineaBase = obj.lineaBase;
    let nextMeta = obj.meta;
    let extraActionDescs: string[] = [];

    const buffetTopFoodIds = (areaBuffet?.topFoods || []).slice(0, 4).map(f => f.id);
    const cocinaTopFoodIds = (areaCocina?.topFoods || []).slice(0, 3).map(f => f.id);
    const personalTopFoodIds = (areaPersonal?.topFoods || []).slice(0, 3).map(f => f.id);

    if (isBuffetCena) {
      const srvCena = areaBuffet?.services.find(s => s.key === 'cena');
      if (areaBuffet && (!srvCena || srvCena.pctArea >= 15)) {
        nextSelected = true;
        codeByRole.buffetCena = obj.codigo;
        const base = srvCena ? srvCena.avgKgPerDay : areaBuffet.avgKgPerDay;
        const pct = srvCena && srvCena.pctArea >= 50 ? 25 : (objetivoGeneralReduccion || 20);
        nextLineaBase = `${base.toFixed(2)} kg/día`;
        nextMeta = formatReductionMeta(base, pct);
        extraActionDescs = buffetTopFoodIds.flatMap(id => ACTIONS_BY_FOOD.buffet[id] || []);
      } else {
        nextSelected = false;
      }
    } else if (isBuffetAlmuerzo) {
      const srvAlm = areaBuffet?.services.find(s => s.key === 'almuerzo');
      if (areaBuffet && (!srvAlm || srvAlm.pctArea >= 12)) {
        nextSelected = true;
        codeByRole.buffetAlmuerzo = obj.codigo;
        if (srvAlm) {
          const pct = Math.min(20, objetivoGeneralReduccion || 15);
          nextLineaBase = `${srvAlm.avgKgPerDay.toFixed(2)} kg/día`;
          nextMeta = formatReductionMeta(srvAlm.avgKgPerDay, pct);
        }
        extraActionDescs = [
          'Ajustar la previsión de producción de almuerzo según la ocupación y comensales reales del día.',
          'Aplicar protocolo de reutilización segura (Anexo IV) a guarniciones aptas no expuestas.',
        ];
      } else {
        nextSelected = false;
      }
    } else if (isBuffetDesayuno) {
      const srvDes = areaBuffet?.services.find(s => s.key === 'desayuno');
      if (areaBuffet && (!srvDes || srvDes.pctArea >= 12)) {
        nextSelected = true;
        codeByRole.buffetDesayuno = obj.codigo;
        if (srvDes) {
          const pct = Math.min(20, objetivoGeneralReduccion || 15);
          nextLineaBase = `${srvDes.avgKgPerDay.toFixed(2)} kg/día`;
          nextMeta = formatReductionMeta(srvDes.avgKgPerDay, pct);
        }
        extraActionDescs = ['Reposición progresiva de bollería y fruta cortada en la última hora de desayuno.'];
      } else {
        // Desayuno en buffet < 12%: no priorizar como objetivo separado
        nextSelected = false;
      }
    } else if (isBuffetGeneral) {
      if (areaBuffet) {
        nextSelected = true;
        codeByRole.buffetGeneral = obj.codigo;
        const pct = objetivoGeneralReduccion || 20;
        nextLineaBase = `${areaBuffet.avgKgPerDay.toFixed(2)} kg/día`;
        nextMeta = formatReductionMeta(areaBuffet.avgKgPerDay, pct);
        areaGoals.push({ role: 'buffet', label: 'Buffet', code: obj.codigo, base: areaBuffet.avgKgPerDay, pct, target: areaBuffet.avgKgPerDay * (1 - pct / 100) });
        extraActionDescs = buffetTopFoodIds.flatMap(id => ACTIONS_BY_FOOD.buffet[id] || []);
      } else {
        nextSelected = false;
      }
    } else if (isCocina) {
      if (areaCocina) {
        nextSelected = true;
        codeByRole.cocina = obj.codigo;
        const top1 = areaCocina.topFoods[0];
        const pct = top1?.id === 'cascara_naranja' ? 10 : 15;
        nextLineaBase = `${areaCocina.avgKgPerDay.toFixed(2)} kg/día`;
        nextMeta = formatReductionMeta(areaCocina.avgKgPerDay, pct);
        areaGoals.push({ role: 'cocina', label: 'Cocina', code: obj.codigo, base: areaCocina.avgKgPerDay, pct, target: areaCocina.avgKgPerDay * (1 - pct / 100) });
        extraActionDescs = cocinaTopFoodIds.flatMap(id => ACTIONS_BY_FOOD.cocina[id] || []);
      } else {
        nextSelected = false;
      }
    } else if (isValorizacion) {
      if (hasSignificantOrganic) {
        nextSelected = true;
        codeByRole.valorizacion = obj.codigo;
        nextLineaBase = topRecortesFruta
          ? `${topRecortesFruta.kg.toFixed(1)} kg (${topRecortesFruta.pctTotal.toFixed(0)}% del total)`
          : `${areaCocina?.kg.toFixed(1) || 0} kg fracción orgánica`;
        nextMeta = 'Valorizar ≥ 80% de recortes orgánicos';
        extraActionDescs = [
          'Instalar contenedor exclusivo de fracción orgánica limpia en zona de preparación/zumería.',
          'Registrar mensualmente las entregas a gestor autorizado o circuito de compostaje.',
        ];
      }
    } else if (isPersonal) {
      if (areaPersonal) {
        nextSelected = true;
        codeByRole.personal = obj.codigo;
        const pct = objetivoGeneralReduccion || 20;
        nextLineaBase = `${areaPersonal.avgKgPerDay.toFixed(2)} kg/día`;
        nextMeta = formatReductionMeta(areaPersonal.avgKgPerDay, pct);
        areaGoals.push({ role: 'personal', label: 'Personal', code: obj.codigo, base: areaPersonal.avgKgPerDay, pct, target: areaPersonal.avgKgPerDay * (1 - pct / 100) });
        extraActionDescs = personalTopFoodIds.flatMap(id => ACTIONS_BY_FOOD.personal[id] || []);
      } else {
        nextSelected = false;
      }
    } else if (isPlato) {
      if (areaPlato) {
        nextSelected = true;
        codeByRole.plato = obj.codigo;
        const pct = objetivoGeneralReduccion || 20;
        nextLineaBase = `${areaPlato.avgKgPerDay.toFixed(2)} kg/día`;
        nextMeta = formatReductionMeta(areaPlato.avgKgPerDay, pct);
        areaGoals.push({ role: 'plato', label: 'Plato', code: obj.codigo, base: areaPlato.avgKgPerDay, pct, target: areaPlato.avgKgPerDay * (1 - pct / 100) });
      } else {
        nextSelected = false;
      }
    } else if (isAlmacen || isInnovacion) {
      if (areaAlmacen) {
        nextSelected = true;
        const pct = objetivoGeneralReduccion || 20;
        nextLineaBase = `${areaAlmacen.avgKgPerDay.toFixed(2)} kg/día`;
        nextMeta = formatReductionMeta(areaAlmacen.avgKgPerDay, pct);
        areaGoals.push({ role: 'almacen', label: 'Almacén', code: obj.codigo, base: areaAlmacen.avgKgPerDay, pct, target: areaAlmacen.avgKgPerDay * (1 - pct / 100) });
      } else {
        nextSelected = false;
      }
    } else if (isMedicion) {
      nextSelected = true;
      codeByRole.medicion = obj.codigo;
      nextLineaBase = `${pareto.dias} días registrados (${pareto.totalKg.toFixed(1)} kg)`;
      if (pareto.sinClasificarPct >= 2) {
        extraActionDescs = [
          `Reducir los registros "Sin clasificar" (${pareto.sinClasificarKg.toFixed(1)} kg · ${pareto.sinClasificarPct.toFixed(1)}%) por debajo del 2% mediante refuerzo en terminal de pesaje.`,
        ];
      }
    } else if (isKpis) {
      nextSelected = true;
      codeByRole.kpis = obj.codigo;
      nextLineaBase = pareto.kgPorComensal !== null
        ? `Ratio base: ${pareto.kgPorComensal.toFixed(3)} kg/com. · Coste: ${pareto.totalCost.toFixed(0)} €`
        : `${pareto.totalKg.toFixed(1)} kg acumulados`;
    } else if (isFormacion) {
      nextSelected = true;
      codeByRole.formacion = obj.codigo;
      extraActionDescs = [
        'Formación a todo el personal sobre el Plan de Prevención de Desperdicio Alimentario (PPDA), objetivos y jerarquía de la Ley 1/2025.',
        'Capacitación práctica en el registro y clasificación correcta de residuos en el punto de pesaje (Winnow/báscula).',
        'Sesión periódica de sensibilización y comunicación interna de resultados e indicadores del PPDA al equipo.',
      ];
    }

    if (nextSelected) activatedCodes.push(obj.codigo);
    else if (obj.selected && !nextSelected) deactivatedCodes.push(obj.codigo);

    // Añadir solo acciones nuevas (sin duplicar ni borrar las existentes)
    let nextActions = obj.actions;
    if (nextSelected && extraActionDescs.length > 0) {
      const existingLower = new Set(obj.actions.map(a => a.descripcion.trim().toLowerCase()));
      const toAdd = extraActionDescs.filter(d => !existingLower.has(d.trim().toLowerCase()));
      if (toAdd.length > 0) {
        const startIdx = obj.actions.length;
        const created = makeActions(obj.codigo, toAdd, obj.responsable).map((a, i) => ({
          ...a,
          codigo: `${obj.codigo}${String.fromCharCode(97 + startIdx + i)}`,
        }));
        nextActions = [...obj.actions, ...created];
        addedActionsCount += created.length;
      }
    }

    return {
      ...obj,
      selected: nextSelected,
      lineaBase: nextLineaBase,
      meta: nextMeta,
      actions: nextActions,
    };
  });

  // Vincular KPIs con coherencia 1:1 respecto a los objetivos de área/globales
  const mainBuffetCode = codeByRole.buffetCena || codeByRole.buffetGeneral || codeByRole.buffetAlmuerzo || '';
  const mainAreaCode = [codeByRole.cocina, mainBuffetCode, codeByRole.personal, codeByRole.plato].filter(Boolean).join(', ');
  const globalBaseKgDay = pareto.dias > 0 ? pareto.totalKg / pareto.dias : 0;
  const fallbackPct = objetivoGeneralReduccion || 20;
  const weightedBase = areaGoals.reduce((s, g) => s + g.base, 0);
  const weightedTarget = areaGoals.reduce((s, g) => s + g.target, 0);
  const globalPct = weightedBase > 0
    ? Math.max(1, Math.round(((weightedBase - weightedTarget) / weightedBase) * 100))
    : fallbackPct;
  const globalTargetKgDay = globalBaseKgDay * (1 - globalPct / 100);
  let linkedKpisCount = 0;

  const nextKpis = kpis.map((kpi) => {
    const n = (kpi.nombre || '').toLowerCase();
    let objetivoCodigo = kpi.objetivoCodigo || '';
    let lineaBase = kpi.lineaBase || '';
    let meta = kpi.meta || '';

    if (n.includes('comensal')) {
      objetivoCodigo = mainAreaCode || codeByRole.kpis || objetivoCodigo;
      if (pareto.kgPorComensal !== null) {
        lineaBase = `${pareto.kgPorComensal.toFixed(3)} kg/com.`;
        meta = `Reducir ${globalPct}% → hasta ${(pareto.kgPorComensal * (1 - globalPct / 100)).toFixed(3)} kg/com.`;
      }
    } else if (n.includes('totales')) {
      objetivoCodigo = mainAreaCode || codeByRole.kpis || objetivoCodigo;
      if (globalBaseKgDay > 0) {
        lineaBase = `${globalBaseKgDay.toFixed(2)} kg/día`;
        meta = formatReductionMeta(globalBaseKgDay, globalPct);
      }
    } else if (n.includes('área') || n.includes('area')) {
      objetivoCodigo = mainAreaCode || codeByRole.cocina || objetivoCodigo;
      if (areaGoals.length > 0) {
        lineaBase = areaGoals.map(g => `${g.label} ${g.base.toFixed(2)}`).join(' · ') + ' kg/d';
        meta = areaGoals.map(g => `${g.label} -${g.pct}% → ${g.target.toFixed(2)}`).join(' · ') + ' kg/d';
      }
    } else if (n.includes('coste')) {
      objetivoCodigo = mainAreaCode || objetivoCodigo;
      if (pareto.totalCost > 0) {
        const targetCost = pareto.totalCost * (1 - globalPct / 100);
        lineaBase = `${pareto.totalCost.toLocaleString('es-ES', { maximumFractionDigits: 0 })} € (${pareto.dias} d)`;
        meta = `Reducir ${globalPct}% → hasta ${targetCost.toLocaleString('es-ES', { maximumFractionDigits: 0 })} €`;
      }
    } else if (n.includes('recuperación') || n.includes('valoriz')) {
      objetivoCodigo = codeByRole.valorizacion || objetivoCodigo;
    } else if (n.includes('co₂') || n.includes('co2')) {
      objetivoCodigo = mainAreaCode || codeByRole.kpis || objetivoCodigo;
      if (pareto.co2Ton > 0) {
        lineaBase = `${pareto.co2Ton.toFixed(2)} t CO₂eq`;
        meta = `Reducir ${globalPct}% → hasta ${(pareto.co2Ton * (1 - globalPct / 100)).toFixed(2)} t CO₂eq`;
      }
    }

    if (objetivoCodigo) linkedKpisCount += 1;
    return { ...kpi, objetivoCodigo, lineaBase, meta };
  });

  return {
    pareto,
    nextObjectives,
    nextKpis,
    activatedCodes,
    deactivatedCodes,
    addedActionsCount,
    linkedKpisCount,
  };
}

export type ObjectiveMeasuredProgress =
  | {
      mode: 'trend';
      baseValue: number;
      recentValue: number;
      unit: 'kg/día' | 'kg/com.';
      deltaPct: number;
      metaPct: number | null;
      onTarget: boolean;
    }
  | {
      mode: 'baseline';
      currentValue: number;
      unit: 'kg/día' | 'kg/com.';
      dias: number;
    };

function resolveObjectiveScope(descRaw: string): { zone: ZoneType | 'all'; service?: 'desayuno' | 'almuerzo' | 'cena' } | null {
  const desc = (descRaw || '').toLowerCase();
  if (
    desc.includes('formación') || desc.includes('formacion') ||
    desc.includes('medición') || desc.includes('medicion') ||
    desc.includes('cuadro de mando') || desc.includes('indicadores') ||
    desc.includes('valorización') || desc.includes('valorizacion') ||
    desc.includes('economía circular') || desc.includes('economia circular') ||
    desc.includes('protocolo') || desc.includes('donación') || desc.includes('donacion') ||
    desc.includes('innovación') || desc.includes('innovacion')
  ) {
    return null;
  }
  const hasDes = desc.includes('desayun');
  const hasAlm = desc.includes('almuerz');
  const hasCen = desc.includes('cena');
  const isBuffetMulti = desc.includes('buffet') && hasDes && hasAlm && hasCen;
  if (desc.includes('buffet') && !isBuffetMulti) {
    if (hasDes) return { zone: 'buffet', service: 'desayuno' };
    if (hasAlm) return { zone: 'buffet', service: 'almuerzo' };
    if (hasCen) return { zone: 'buffet', service: 'cena' };
    return { zone: 'buffet' };
  }
  if (desc.includes('buffet')) return { zone: 'buffet' };
  if (desc.includes('cocina') || desc.includes('elaboración') || desc.includes('elaboracion')) return { zone: 'cocina' };
  if (desc.includes('personal')) return { zone: 'personal' };
  if (desc.includes('platos de clientes') || desc.includes('devoluc')) return { zone: 'plato' };
  if (desc.includes('almacén') || desc.includes('almacen') || desc.includes('caducidad')) return { zone: 'almacen' };
  if (desc.includes('desperdicio') || desc.includes('global') || desc.includes('general') || desc.includes('reducci')) {
    return { zone: 'all' };
  }
  return null;
}

function calcScopeMetric(
  rows: PesajeRow[],
  scope: { zone: ZoneType | 'all'; service?: 'desayuno' | 'almuerzo' | 'cena' },
  preferComensal: boolean
): { value: number; unit: 'kg/día' | 'kg/com.'; dias: number } | null {
  const days = new Set<string>();
  const dayCom = new Map<string, number>();
  let kg = 0;

  for (const r of rows) {
    const date = (r.fecha || '').slice(0, 10);
    if (!date) continue;
    if (scope.zone !== 'all' && classifyZoneType(r.area_nombre) !== scope.zone) continue;

    let rowKg = Number(r.kg || 0);
    if (scope.service) {
      rowKg = Number(r.desglose_servicios?.[scope.service]?.kg || 0);
    }
    if (rowKg > 0) {
      kg += rowKg;
      days.add(date);
    }
    const com = Number(r.comensales || 0);
    if (com > 0) {
      const prev = dayCom.get(date) || 0;
      if (com > prev) dayCom.set(date, com);
    }
  }

  const dias = days.size;
  if (dias === 0 || kg <= 0) return null;

  if (preferComensal && scope.zone === 'all') {
    let totalCom = 0;
    for (const d of days) totalCom += dayCom.get(d) || 0;
    if (totalCom > 0) {
      return { value: kg / totalCom, unit: 'kg/com.', dias };
    }
  }

  return { value: kg / dias, unit: 'kg/día', dias };
}

/**
 * Relaciona de forma automática un objetivo con los pesajes reales registrados.
 * - Si hay <= 30 días de datos: muestra el valor medido actual como línea base inicial.
 * - Si hay > 30 días: compara los últimos 30 días medidos frente a la línea base (o los primeros 30 días).
 */
export function computeObjectiveProgress(
  obj: Objective,
  registros?: PesajeRow[]
): ObjectiveMeasuredProgress | null {
  if (!registros || registros.length === 0) return null;
  const scope = resolveObjectiveScope(obj.descripcion);
  if (!scope) return null;

  const allDates = Array.from(new Set(registros.map(r => (r.fecha || '').slice(0, 10)).filter(Boolean))).sort();
  if (allDates.length === 0) return null;

  const baseText = (obj.lineaBase || '').toLowerCase();
  const wantsComensal = baseText.includes('com.') || baseText.includes('comensal');
  const fullMetric = calcScopeMetric(registros, scope, wantsComensal);
  if (!fullMetric) return null;

  if (allDates.length <= 30) {
    return {
      mode: 'baseline',
      currentValue: fullMetric.value,
      unit: fullMetric.unit,
      dias: fullMetric.dias,
    };
  }

  const recentSet = new Set(allDates.slice(-30));
  const firstSet = new Set(allDates.slice(0, 30));
  const recentRows = registros.filter(r => recentSet.has((r.fecha || '').slice(0, 10)));
  const firstRows = registros.filter(r => firstSet.has((r.fecha || '').slice(0, 10)));

  const recentMetric = calcScopeMetric(recentRows, scope, wantsComensal);
  if (!recentMetric) return null;

  // Intentar leer número de línea base si coincide con la unidad; si no, usar los primeros 30 días
  let baseValue: number | null = null;
  const numMatch = (obj.lineaBase || '').replace(',', '.').match(/(\d+(?:\.\d+)?)/);
  if (numMatch) {
    const parsed = parseFloat(numMatch[1]);
    const sameUnit =
      (recentMetric.unit === 'kg/com.' && (baseText.includes('com') || parsed < 1)) ||
      (recentMetric.unit === 'kg/día' && !baseText.includes('com') && (baseText.includes('kg/d') || baseText.includes('kg/día') || !baseText.includes('%')));
    if (sameUnit && parsed > 0) baseValue = parsed;
  }

  if (baseValue === null) {
    const firstMetric = calcScopeMetric(firstRows, scope, recentMetric.unit === 'kg/com.');
    if (!firstMetric) return null;
    baseValue = firstMetric.value;
  }

  if (!(baseValue > 0)) return null;

  const deltaPct = ((recentMetric.value - baseValue) / baseValue) * 100;
  const metaMatch = (obj.meta || '').replace(',', '.').match(/(-?\d+(?:\.\d+)?)\s*%/);
  const metaPct = metaMatch ? (parseFloat(metaMatch[1]) > 0 ? -parseFloat(metaMatch[1]) : parseFloat(metaMatch[1])) : null;
  const onTarget = metaPct !== null ? deltaPct <= metaPct : deltaPct < 0;

  return {
    mode: 'trend',
    baseValue,
    recentValue: recentMetric.value,
    unit: recentMetric.unit,
    deltaPct,
    metaPct,
    onTarget,
  };
}

export type BaselineWindowType = 'all' | 'q1' | 'last90' | 'm1';
export type SimulatorMetricMode = 'kg_dia' | 'kg_totales' | 'kg_comensal' | 'kg_estancia';

export interface SimulatorRow {
  id: string; // e.g. 'cocina', 'buffet:desayuno', 'buffet:almuerzo', 'buffet:cena', 'buffet', 'personal'
  zoneType: ZoneType;
  serviceKey?: 'desayuno' | 'almuerzo' | 'cena';
  label: string;
  sublabel?: string;
  baseKgDay: number;
  baseKgTotal: number;
  dias: number;
  defaultPct: number;
}

export interface SimulatorBaseline {
  windowType: BaselineWindowType;
  startDate: string;
  endDate: string;
  dias: number;
  totalKg: number;
  totalComensales: number;
  totalEstancias: number;
  globalKgDay: number;
  kgPorComensal: number | null;
  kgPorEstancia: number | null;
  totalCost: number;
  co2Ton: number;
  rows: SimulatorRow[];
}

export function computeBaselineByWindow(
  registros: PesajeRow[],
  windowType: BaselineWindowType
): SimulatorBaseline | null {
  if (!registros || registros.length === 0) return null;
  const allDates = Array.from(new Set(registros.map(r => (r.fecha || '').slice(0, 10)).filter(Boolean))).sort();
  if (allDates.length === 0) return null;

  let selectedDates = allDates;
  if (windowType === 'q1') selectedDates = allDates.slice(0, 90);
  else if (windowType === 'last90') selectedDates = allDates.slice(-90);
  else if (windowType === 'm1') selectedDates = allDates.slice(0, 30);

  const dateSet = new Set(selectedDates);
  const filtered = registros.filter(r => dateSet.has((r.fecha || '').slice(0, 10)));
  const pareto = analyzePesajesPareto(filtered);
  if (pareto.dias === 0 || pareto.totalKg <= 0) return null;

  const rows: SimulatorRow[] = [];
  for (const area of pareto.areas) {
    if (area.zoneType === 'buffet' && area.services.length > 0) {
      for (const srv of area.services) {
        const defPct = srv.key === 'cena' ? 25 : srv.key === 'almuerzo' ? 20 : 15;
        rows.push({
          id: `buffet:${srv.key}`,
          zoneType: 'buffet',
          serviceKey: srv.key,
          label: `Buffet — ${srv.label}`,
          sublabel: `${srv.pctArea.toFixed(0)}% del buffet`,
          baseKgDay: srv.avgKgPerDay,
          baseKgTotal: srv.kg,
          dias: area.dias,
          defaultPct: defPct,
        });
      }
    } else {
      const top1 = area.topFoods[0];
      const defPct = area.zoneType === 'cocina' && top1?.id === 'cascara_naranja' ? 10 : area.zoneType === 'cocina' ? 15 : 20;
      rows.push({
        id: area.zoneType,
        zoneType: area.zoneType,
        label: area.areaName,
        sublabel: top1 ? `Top: ${top1.label} (${top1.pctArea.toFixed(0)}%)` : undefined,
        baseKgDay: area.avgKgPerDay,
        baseKgTotal: area.kg,
        dias: area.dias,
        defaultPct: defPct,
      });
    }
  }

  const estByDay = new Map<string, number>();
  for (const r of filtered) {
    const d = (r.fecha || '').slice(0, 10);
    const est = Number(r.estancias || 0);
    if (d && est > 0) estByDay.set(d, Math.max(estByDay.get(d) || 0, est));
  }
  const totalEstancias = Array.from(estByDay.values()).reduce((a, b) => a + b, 0);

  return {
    windowType,
    startDate: selectedDates[0],
    endDate: selectedDates[selectedDates.length - 1],
    dias: pareto.dias,
    totalKg: pareto.totalKg,
    totalComensales: pareto.totalComensales,
    totalEstancias,
    globalKgDay: pareto.totalKg / pareto.dias,
    kgPorComensal: pareto.kgPorComensal,
    kgPorEstancia: totalEstancias > 0 ? pareto.totalKg / totalEstancias : null,
    totalCost: pareto.totalCost,
    co2Ton: pareto.co2Ton,
    rows,
  };
}

export function formatSimulatorValue(
  baseKgTotal: number,
  baseKgDay: number,
  baseline: SimulatorBaseline,
  mode: SimulatorMetricMode
): { value: number; unit: string; decimals: number } {
  if (mode === 'kg_totales') return { value: baseKgTotal, unit: 'kg', decimals: 1 };
  if (mode === 'kg_comensal' && baseline.totalComensales > 0) {
    return { value: baseKgTotal / baseline.totalComensales, unit: 'kg/com.', decimals: 4 };
  }
  if (mode === 'kg_estancia' && baseline.totalEstancias > 0) {
    return { value: baseKgTotal / baseline.totalEstancias, unit: 'kg/est.', decimals: 4 };
  }
  return { value: baseKgDay, unit: 'kg/día', decimals: 2 };
}

export function applySimulatorTargets(params: {
  baseline: SimulatorBaseline;
  pctById: Record<string, number>;
  metricMode?: SimulatorMetricMode;
  objectives: Objective[];
  kpis: KPIData[];
}): {
  globalPct: number;
  globalBaseValue: number;
  globalTargetValue: number;
  globalUnit: string;
  globalDecimals: number;
  globalTargetKgDay: number;
  targetComensal: number | null;
  nextObjectives: Objective[];
  nextKpis: KPIData[];
} {
  const { baseline, pctById, metricMode = 'kg_dia', objectives, kpis } = params;

  let sumBaseDay = 0;
  let sumTargetDay = 0;
  const areaAgg: Record<string, { label: string; baseDay: number; targetDay: number; baseTotal: number; targetTotal: number }> = {};

  for (const r of baseline.rows) {
    const pct = Math.max(0, Math.min(90, pctById[r.id] ?? r.defaultPct));
    const baseDay = r.baseKgTotal / baseline.dias;
    const targetDay = baseDay * (1 - pct / 100);
    const targetTotal = r.baseKgTotal * (1 - pct / 100);
    sumBaseDay += baseDay;
    sumTargetDay += targetDay;

    const areaKey = r.zoneType;
    const areaLabel = areaKey === 'cocina' ? 'Cocina' : areaKey === 'buffet' ? 'Buffet' : areaKey === 'personal' ? 'Personal' : areaKey === 'plato' ? 'Plato' : 'Almacén';
    if (!areaAgg[areaKey]) areaAgg[areaKey] = { label: areaLabel, baseDay: 0, targetDay: 0, baseTotal: 0, targetTotal: 0 };
    areaAgg[areaKey].baseDay += r.baseKgDay;
    areaAgg[areaKey].targetDay += r.baseKgDay * (1 - pct / 100);
    areaAgg[areaKey].baseTotal += r.baseKgTotal;
    areaAgg[areaKey].targetTotal += targetTotal;
  }

  const globalPct = sumBaseDay > 0 ? Number((((sumBaseDay - sumTargetDay) / sumBaseDay) * 100).toFixed(1)) : 20;
  const globalTargetKgDay = baseline.globalKgDay * (1 - globalPct / 100);
  const targetComensal = baseline.kgPorComensal !== null ? baseline.kgPorComensal * (1 - globalPct / 100) : null;

  const globalFmt = formatSimulatorValue(baseline.totalKg, baseline.globalKgDay, baseline, metricMode);
  const globalTargetValue = globalFmt.value * (1 - globalPct / 100);
  const globalDec = metricMode === 'kg_comensal' || metricMode === 'kg_estancia' ? 3 : globalFmt.decimals;

  const fmtPair = (kgTotal: number, kgDay: number, pct: number) => {
    const f = formatSimulatorValue(kgTotal, kgDay, baseline, metricMode);
    const t = f.value * (1 - pct / 100);
    return {
      baseStr: `${f.value.toFixed(f.decimals)} ${f.unit}`,
      metaStr: `Reducir ${pct}% → hasta ${t.toFixed(f.decimals)} ${f.unit}`,
    };
  };

  const activeCodes: string[] = [];
  const nextObjectives = objectives.map((obj) => {
    const scope = resolveObjectiveScope(obj.descripcion);
    if (!scope) return obj;

    if (scope.zone === 'all') {
      if (obj.selected) activeCodes.push(obj.codigo);
      return {
        ...obj,
        indicador: `${globalFmt.unit} (${metricMode === 'kg_totales' ? 'Total período' : metricMode === 'kg_comensal' ? 'Ratio comensal' : metricMode === 'kg_estancia' ? 'Ratio estancia' : 'Media diaria'})`,
        lineaBase: `${globalFmt.value.toFixed(globalDec)} ${globalFmt.unit}`,
        meta: `Reducir ${globalPct}% → hasta ${globalTargetValue.toFixed(globalDec)} ${globalFmt.unit}`,
      };
    }

    if (scope.zone === 'buffet' && scope.service) {
      const srvRow = baseline.rows.find(r => r.id === `buffet:${scope.service}`);
      if (!srvRow) return obj;
      const pct = Math.max(0, Math.min(90, pctById[srvRow.id] ?? srvRow.defaultPct));
      if (obj.selected) activeCodes.push(obj.codigo);
      const p = fmtPair(srvRow.baseKgTotal, srvRow.baseKgDay, pct);
      return { ...obj, indicador: `${srvRow.label} (${formatSimulatorValue(srvRow.baseKgTotal, srvRow.baseKgDay, baseline, metricMode).unit})`, lineaBase: p.baseStr, meta: p.metaStr };
    }

    const agg = areaAgg[scope.zone];
    if (!agg || !(agg.baseDay > 0)) return obj;
    const areaPct = Math.round(((agg.baseDay - agg.targetDay) / agg.baseDay) * 100);
    if (obj.selected) activeCodes.push(obj.codigo);
    const p = fmtPair(agg.baseTotal, agg.baseDay, areaPct);
    return { ...obj, indicador: `${agg.label} (${globalFmt.unit})`, lineaBase: p.baseStr, meta: p.metaStr };
  });

  const codeStr = Array.from(new Set(activeCodes)).join(', ');
  const areaList = Object.values(areaAgg).filter(a => a.baseDay > 0);
  const nextKpis = kpis.map((kpi) => {
    const n = (kpi.nombre || '').toLowerCase();
    if (n.includes('totales')) {
      const bVal = metricMode === 'kg_totales' ? baseline.totalKg : baseline.globalKgDay;
      const bUnit = metricMode === 'kg_totales' ? 'kg' : 'kg/día';
      const bDec = metricMode === 'kg_totales' ? 1 : 2;
      return {
        ...kpi,
        objetivoCodigo: codeStr || kpi.objetivoCodigo,
        lineaBase: `${bVal.toFixed(bDec)} ${bUnit}`,
        meta: `Reducir ${globalPct}% → hasta ${(bVal * (1 - globalPct / 100)).toFixed(bDec)} ${bUnit}`,
      };
    }
    if (n.includes('comensal') && baseline.kgPorComensal !== null && targetComensal !== null) {
      return {
        ...kpi,
        objetivoCodigo: codeStr || kpi.objetivoCodigo,
        lineaBase: `${baseline.kgPorComensal.toFixed(3)} kg/com.`,
        meta: `Reducir ${globalPct}% → hasta ${targetComensal.toFixed(3)} kg/com.`,
      };
    }
    if (n.includes('estancia') && baseline.kgPorEstancia !== null) {
      return {
        ...kpi,
        objetivoCodigo: codeStr || kpi.objetivoCodigo,
        lineaBase: `${baseline.kgPorEstancia.toFixed(3)} kg/est.`,
        meta: `Reducir ${globalPct}% → hasta ${(baseline.kgPorEstancia * (1 - globalPct / 100)).toFixed(3)} kg/est.`,
      };
    }
    if ((n.includes('área') || n.includes('area')) && areaList.length > 0) {
      return {
        ...kpi,
        objetivoCodigo: codeStr || kpi.objetivoCodigo,
        lineaBase: areaList.map(a => {
          const f = formatSimulatorValue(a.baseTotal, a.baseDay, baseline, metricMode);
          return `${a.label} ${f.value.toFixed(f.decimals)}`;
        }).join(' · ') + ` ${globalFmt.unit}`,
        meta: areaList.map(a => {
          const p = Math.round(((a.baseDay - a.targetDay) / a.baseDay) * 100);
          const f = formatSimulatorValue(a.targetTotal, a.targetDay, baseline, metricMode);
          return `${a.label} -${p}% → ${f.value.toFixed(f.decimals)}`;
        }).join(' · ') + ` ${globalFmt.unit}`,
      };
    }
    if (n.includes('coste') && baseline.totalCost > 0) {
      const targetCost = baseline.totalCost * (1 - globalPct / 100);
      return {
        ...kpi,
        objetivoCodigo: codeStr || kpi.objetivoCodigo,
        lineaBase: `${baseline.totalCost.toLocaleString('es-ES', { maximumFractionDigits: 0 })} € (${baseline.dias} d)`,
        meta: `Reducir ${globalPct}% → hasta ${targetCost.toLocaleString('es-ES', { maximumFractionDigits: 0 })} €`,
      };
    }
    if ((n.includes('co₂') || n.includes('co2')) && baseline.co2Ton > 0) {
      return {
        ...kpi,
        objetivoCodigo: codeStr || kpi.objetivoCodigo,
        lineaBase: `${baseline.co2Ton.toFixed(2)} t CO₂eq`,
        meta: `Reducir ${globalPct}% → hasta ${(baseline.co2Ton * (1 - globalPct / 100)).toFixed(2)} t CO₂eq`,
      };
    }
    return kpi;
  });

  return {
    globalPct,
    globalBaseValue: globalFmt.value,
    globalTargetValue,
    globalUnit: globalFmt.unit,
    globalDecimals: globalDec,
    globalTargetKgDay,
    targetComensal,
    nextObjectives,
    nextKpis,
  };
}

/**
 * Genera un diagnóstico coherente con las primeras mediciones de Winnow (primeros 90 días o histórico disponible).
 */
export function buildMirrorDiagnosis(
  diagnosisData: DiagnosisItem[],
  registros: PesajeRow[]
): DiagnosisItem[] {
  if (!registros || registros.length === 0) return diagnosisData;
  const allDates = Array.from(new Set(registros.map(r => (r.fecha || '').slice(0, 10)).filter(Boolean))).sort();
  const initialDates = new Set(allDates.slice(0, 90));
  const initialRows = registros.filter(r => initialDates.has((r.fecha || '').slice(0, 10)));
  const pareto = analyzePesajesPareto(initialRows);
  if (pareto.totalKg <= 0) return diagnosisData;

  const cocina = pareto.areas.find(a => a.zoneType === 'cocina');
  const buffet = pareto.areas.find(a => a.zoneType === 'buffet');
  const personal = pareto.areas.find(a => a.zoneType === 'personal');
  const plato = pareto.areas.find(a => a.zoneType === 'plato');
  const almacen = pareto.areas.find(a => a.zoneType === 'almacen');

  const topRecortesFruta = pareto.globalTopFoods.find(f => f.id === 'cascara_naranja');
  const hasSignificantOrganic = (topRecortesFruta && topRecortesFruta.pctTotal >= 15) || (cocina && cocina.pctTotal >= 30);

  const cocinaTop = cocina?.topFoods.slice(0, 2).map(f => `${f.label} (${f.pctArea.toFixed(0)}%)`).join(', ') || '';
  const buffetSrv = buffet?.services.map(s => `${s.label} ${s.pctArea.toFixed(0)}%`).join(' · ') || '';
  const buffetTop = buffet?.topFoods.slice(0, 3).map(f => `${f.label} (${f.pctArea.toFixed(0)}%)`).join(', ') || '';

  return diagnosisData.map((item) => {
    const id = item.id;
    // Preparación / Cocina
    if (id === 'd6' && cocina) {
      const alto = cocina.pctTotal >= 35;
      return {
        ...item,
        genera: true,
        nivel: alto ? 'Alto' : 'Medio',
        prioridad: alto ? '1' : '2',
        causa: `Primeras mediciones Winnow (${pareto.dias}d): ${cocina.kg.toFixed(1)} kg (${cocina.pctTotal.toFixed(1)}% del total · ${cocina.avgKgPerDay.toFixed(2)} kg/día). Principal: ${cocinaTop}.`,
        sistemaMedicion: 'ia',
      };
    }
    if (id === 'd7' && cocina && (topRecortesFruta || cocina.topFoods.some(f => f.id.startsWith('verduras')))) {
      const alto = (topRecortesFruta?.pctTotal || 0) >= 20;
      return {
        ...item,
        genera: true,
        nivel: alto ? 'Alto' : 'Medio',
        prioridad: alto ? '1' : '2',
        causa: `Pieles y recortes de fruta/verdura en preparación (${topRecortesFruta ? `${topRecortesFruta.kg.toFixed(1)} kg · ${topRecortesFruta.pctTotal.toFixed(0)}% del hotel` : cocinaTop}).`,
        sistemaMedicion: 'ia',
      };
    }
    if (id === 'd10_2' && cocina) {
      return {
        ...item,
        genera: true,
        nivel: 'Medio',
        prioridad: '2',
        causa: `Oportunidad de aprovechamiento interno de recortes limpios en fondos, caldos y cremas.`,
        sistemaMedicion: 'ia',
      };
    }
    if (id === 'd10_1' && personal) {
      return {
        ...item,
        genera: true,
        nivel: 'Medio',
        prioridad: '2',
        causa: `Comedor de personal y gramajes: ${personal.kg.toFixed(1)} kg (${personal.pctTotal.toFixed(1)}% del total · ${personal.avgKgPerDay.toFixed(2)} kg/día).`,
        sistemaMedicion: 'ia',
      };
    }

    // Fin Servicio / Buffet
    if (id === 'd15' && buffet) {
      const alto = buffet.pctTotal >= 25;
      return {
        ...item,
        genera: true,
        nivel: alto ? 'Alto' : 'Medio',
        prioridad: '1',
        causa: `Excedente de buffet medido en Winnow: ${buffet.kg.toFixed(1)} kg (${buffet.pctTotal.toFixed(1)}% del total · ${buffet.avgKgPerDay.toFixed(2)} kg/día).${buffetSrv ? ` Servicios: ${buffetSrv}.` : ''}${buffetTop ? ` Top: ${buffetTop}.` : ''}`,
        sistemaMedicion: 'ia',
      };
    }
    if (id === 'd19_1' && buffet) {
      return {
        ...item,
        genera: true,
        nivel: buffet.pctTotal >= 30 ? 'Alto' : 'Medio',
        prioridad: '1',
        causa: `Picos de sobreproducción al cierre de servicio${buffetSrv ? ` (${buffetSrv})` : ''}; requiere reposición escalonada y batch cooking.`,
        sistemaMedicion: 'ia',
      };
    }

    // Platos clientes / Almacén si aparecen en pesajes
    if (id === 'd11' && plato) {
      return {
        ...item,
        genera: true,
        nivel: plato.pctTotal >= 20 ? 'Alto' : 'Medio',
        prioridad: plato.pctTotal >= 20 ? '1' : '2',
        causa: `Devoluciones en plato medidas: ${plato.kg.toFixed(1)} kg (${plato.pctTotal.toFixed(1)}% del total).`,
        sistemaMedicion: 'ia',
      };
    }
    if (id === 'd1' && almacen) {
      return {
        ...item,
        genera: true,
        nivel: 'Medio',
        prioridad: '2',
        causa: `Caducidades/almacén medidas: ${almacen.kg.toFixed(1)} kg (${almacen.pctTotal.toFixed(1)}% del total).`,
        sistemaMedicion: 'ia',
      };
    }

    // Medición, Formación y Valorización
    if (id === 'd20') {
      return {
        ...item,
        genera: true,
        nivel: pareto.sinClasificarPct >= 5 ? 'Medio' : 'Bajo',
        prioridad: '1',
        causa: `Sistema IA Winnow activo (${pareto.dias} días iniciales · ${pareto.totalKg.toFixed(1)} kg).${pareto.sinClasificarPct >= 2 ? ` Sin clasificar: ${pareto.sinClasificarPct.toFixed(1)}%.` : ''}`,
        sistemaMedicion: 'ia',
      };
    }
    if (id === 'd22') {
      return {
        ...item,
        genera: true,
        nivel: 'Bajo',
        prioridad: '1',
        causa: pareto.kgPorComensal !== null
          ? `Ratio inicial medido: ${pareto.kgPorComensal.toFixed(3)} kg/comensal (${pareto.totalComensales.toLocaleString('es-ES')} com.).`
          : `Seguimiento diario de kg por zona de generación activo en Winnow.`,
        sistemaMedicion: 'ia',
      };
    }
    if (id === 'd24') {
      return {
        ...item,
        genera: true,
        nivel: 'Medio',
        prioridad: '1',
        causa: `Capacitación continua de cocina en uso de terminal Winnow, pelado eficiente y reposición en última hora.`,
        sistemaMedicion: 'ia',
      };
    }
    if (id === 'd28' && hasSignificantOrganic) {
      return {
        ...item,
        genera: true,
        nivel: 'Medio',
        prioridad: '2',
        causa: `Alta generación de fracción orgánica inevitable (recortes de fruta/preparación) apta para recogida selectiva y valorización.`,
        sistemaMedicion: 'ia',
      };
    }

    return item;
  });
}
