import React, { useState, useMemo } from 'react';
import { MeasurementConfig, KPIData, MetodologiaMedicion, Area, HotelData, Objective } from '../types';
import type { PesajeRow } from '../services/pesajesService';
import { computeBaselineByWindow, applySimulatorTargets, formatSimulatorValue, BaselineWindowType, SimulatorMetricMode } from '../utils/paretoStrategy';
import { Scale, FileBarChart, RefreshCw, Clock, User, Plus, Trash2, X,
         ChevronDown, ChevronUp, Cpu, CalendarRange, Eye, CheckSquare, Square,
         TrendingDown, TrendingUp, Minus, BarChart2, Building2,
         CalendarDays, ChevronLeft, ChevronRight, FileText, CloudDownload } from 'lucide-react';
import { MonthlyReport } from './MonthlyReport';
import { ImportarHsManagerPpdaModal } from './ImportarHsManagerPpdaModal';
import { SincronizarWinnowModal } from './SincronizarWinnowModal';
import { KPI_CATALOG, KPI_IA_EXTRA } from '../constants';
import { MeasurementChart } from './MeasurementChart';
import { FOOD_TAXONOMY, normalizeFoodCategoryId } from './Forms';

const FOOD_MAP = Object.fromEntries(
  FOOD_TAXONOMY.flatMap(g => g.items.map(item => [item.id, item]))
);

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

// ── DesgloseAlimentosChart — gráfico de barras horizontales por tipología ──────
const DesgloseAlimentosChart: React.FC<{
  desgloseKgMes: Record<string, number>;
  totalKg: number;
  totalComensales?: number;
  totalEstancias?: number;
  titulo?: string;
}> = ({ desgloseKgMes, totalKg, totalComensales = 0, totalEstancias = 0, titulo }) => {
  const items = FOOD_TAXONOMY.flatMap(g => g.items)
    .filter(item => (desgloseKgMes[item.id] || 0) > 0)
    .sort((a, b) => (desgloseKgMes[b.id] || 0) - (desgloseKgMes[a.id] || 0));

  if (items.length === 0) return null;

  const sumaDesglose = items.reduce((s, it) => s + (desgloseKgMes[it.id] || 0), 0);
  const denomKg = totalKg > 0 ? totalKg : sumaDesglose;
  const maxKg = Math.max(...items.map(it => desgloseKgMes[it.id] || 0), 0.001);

  return (
    <div className="pt-2.5 space-y-2">
      {titulo && (
        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500 pb-1">
          <span>{titulo}</span>
          <span>Cantidad · % · Ratio</span>
        </div>
      )}
      <div className="space-y-1.5">
        {items.map(item => {
          const kgCat = desgloseKgMes[item.id] || 0;
          const pct = denomKg > 0 ? (kgCat / denomKg) * 100 : 0;
          const barWidth = Math.max((kgCat / maxKg) * 100, 2);
          const ratioStr =
            totalComensales > 0
              ? `${((kgCat * 1000) / totalComensales).toFixed(1)} g/com.`
              : totalEstancias > 0
                ? `${((kgCat * 1000) / totalEstancias).toFixed(1)} g/est.`
                : null;
          const { Icon } = item;

          return (
            <div key={item.id} className="grid grid-cols-12 gap-2 items-center text-[11px]">
              <div className="col-span-4 sm:col-span-3 flex items-center gap-1.5 min-w-0">
                <span
                  className="w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 border"
                  style={{ backgroundColor: `${item.iconColor}18`, borderColor: `${item.iconColor}45` }}
                >
                  <Icon size={11} style={{ color: item.iconColor }} />
                </span>
                <span className="font-semibold text-slate-700 truncate">{item.label}</span>
              </div>
              <div className="col-span-4 sm:col-span-6">
                <div className="w-full h-3 rounded-full bg-slate-200/70 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${barWidth}%`, backgroundColor: item.iconColor }}
                    title={`${item.label}: ${kgCat.toFixed(1)} kg (${pct.toFixed(1)}%)`}
                  />
                </div>
              </div>
              <div className="col-span-4 sm:col-span-3 text-right tabular-nums whitespace-nowrap">
                <span className="font-bold text-slate-800">{kgCat.toFixed(1)} kg</span>
                <span className="text-slate-400 ml-1">({pct.toFixed(0)}%)</span>
                {ratioStr && (
                  <span className="text-[10px] font-semibold text-brand-600 ml-1.5">{ratioStr}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ── ZoneRow — componente separado para poder usar useState por fila ────────────
interface ZoneRowProps {
  area: Area;
  hotel: string | null;
  thisMonthKg: number;
  prevMonthKg: number;
  totalDays: number;
  trend: number | null;
  relPor: string | undefined;
  avgKgEstancia: number | null;
  avgKgComensal: number | null;
  costeTotal: number | null;
  desgloseKgMes: Record<string, number>;
  totalComensales?: number;
  totalEstancias?: number;
}

const ZoneRow: React.FC<ZoneRowProps> = ({
  area, hotel, thisMonthKg, totalDays, trend, relPor,
  avgKgEstancia, avgKgComensal, costeTotal, desgloseKgMes,
  totalComensales = 0, totalEstancias = 0,
}) => {
  const [showDesglose, setShowDesglose] = useState(false);
  const hasDesglose = Object.keys(desgloseKgMes).length > 0;
  const fmtKg = (kg: number) => kg > 0 ? `${kg.toFixed(1)} kg` : '—';

  return (
    <div className="border-b border-slate-50 last:border-0">
      <div className="px-6 py-3 grid grid-cols-12 gap-2 items-center hover:bg-slate-50/50 transition-colors">
        {/* Zona */}
        <div className="col-span-3 min-w-0">
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full flex-shrink-0 ${thisMonthKg > 0 ? 'bg-brand-500' : 'bg-slate-200'}`} />
            <span className="text-xs font-semibold text-slate-700 truncate">{area.nombre?.trim() || area.tipoServicio?.trim() || 'Zona sin nombre'}</span>
          </div>
          <div className="flex items-center gap-2 mt-0.5 ml-4 flex-wrap">
            {hotel && <span className="text-[9px] text-slate-400">{hotel}</span>}
            <span className="text-[9px] text-slate-300">{totalDays} días</span>
            {hasDesglose && (
              <button type="button" onClick={() => setShowDesglose(v => !v)}
                className="text-[9px] font-semibold text-brand-600 hover:text-brand-800 flex items-center gap-0.5">
                {showDesglose ? 'ocultar' : 'ver desglose'}
                <ChevronDown size={9} className={`transition-transform ${showDesglose ? 'rotate-180' : ''}`} />
              </button>
            )}
          </div>
        </div>
        {/* Total mes */}
        <div className="col-span-2 text-right">
          <span className={`text-sm font-bold ${thisMonthKg > 0 ? 'text-slate-800' : 'text-slate-300'}`}>
            {fmtKg(thisMonthKg)}
          </span>
        </div>
        {/* kg/estancia */}
        <div className="col-span-2 text-right">
          {avgKgEstancia !== null ? (
            <div>
              <span className="text-sm font-bold text-brand-600">{avgKgEstancia.toFixed(3)}</span>
              <span className="text-[9px] text-slate-400 block">kg/est.</span>
            </div>
          ) : <span className="text-[10px] text-slate-200">—</span>}
        </div>
        {/* kg/comensal */}
        <div className="col-span-2 text-right">
          {avgKgComensal !== null ? (
            <div>
              <span className="text-sm font-bold text-brand-600">{avgKgComensal.toFixed(3)}</span>
              <span className="text-[9px] text-slate-400 block">kg/com.</span>
            </div>
          ) : <span className="text-[10px] text-slate-200">—</span>}
        </div>
        {/* Coste mes */}
        <div className="col-span-2 text-right">
          {costeTotal != null ? (
            <div>
              <span className="text-sm font-bold text-slate-800">
                {costeTotal.toLocaleString('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} €
              </span>
              <span className="text-[9px] text-slate-400 block">{area.costePorKg} €/kg</span>
            </div>
          ) : <span className="text-[10px] text-slate-200">—</span>}
        </div>
        {/* Tendencia */}
        <div className="col-span-1 flex justify-end">
          {trend === null ? (
            <span className="text-[10px] text-slate-300">—</span>
          ) : (
            <span className={`flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
              trend < -2 ? 'bg-green-50 text-green-700' : trend > 2 ? 'bg-red-50 text-red-600' : 'bg-slate-100 text-slate-500'
            }`}>
              {trend < -2 ? <TrendingDown size={10}/> : trend > 2 ? <TrendingUp size={10}/> : <Minus size={10}/>}
              {Math.abs(trend).toFixed(0)}%
            </span>
          )}
        </div>
      </div>

      {/* Desglose expandible */}
      {hasDesglose && showDesglose && (
        <div className="px-6 pb-4 bg-slate-50/60 border-t border-slate-100">
          <DesgloseAlimentosChart
            desgloseKgMes={desgloseKgMes}
            totalKg={thisMonthKg}
            totalComensales={totalComensales}
            totalEstancias={totalEstancias}
          />
        </div>
      )}
    </div>
  );
};

// ── AggZoneRow — zona agregada (cross-hotel) ────────────────────────────
interface AggZoneRowProps {
  nombre: string;
  hoteles: string[];
  thisMonthKg: number;
  totalDays: number;
  trend: number | null;
  avgKgEstancia: number | null;
  avgKgComensal: number | null;
  costeTotal: number | null;
  desgloseKgMes: Record<string, number>;
  totalComensales?: number;
  totalEstancias?: number;
}
const AggZoneRow: React.FC<AggZoneRowProps> = ({
  nombre, hoteles, thisMonthKg, totalDays, trend,
  avgKgEstancia, avgKgComensal, costeTotal, desgloseKgMes,
  totalComensales = 0, totalEstancias = 0,
}) => {
  const [showDesglose, setShowDesglose] = useState(false);
  const hasDesglose = Object.keys(desgloseKgMes).length > 0;
  const fmtKg = (kg: number) => kg > 0 ? `${kg.toFixed(1)} kg` : '—';
  return (
    <div className="border-b border-slate-50 last:border-0">
      <div className="px-6 py-3 grid grid-cols-12 gap-2 items-center hover:bg-slate-50/50 transition-colors">
        <div className="col-span-3 min-w-0">
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full flex-shrink-0 ${thisMonthKg > 0 ? 'bg-brand-500' : 'bg-slate-200'}`} />
            <span className="text-xs font-semibold text-slate-700 truncate">{nombre}</span>
          </div>
          <div className="flex items-center gap-2 mt-0.5 ml-4 flex-wrap">
            <span className="text-[9px] text-slate-400">{hoteles.join(' · ')}</span>
            <span className="text-[9px] text-slate-300">{totalDays} días</span>
            {hasDesglose && (
              <button type="button" onClick={() => setShowDesglose(v => !v)}
                className="text-[9px] font-semibold text-brand-600 hover:text-brand-800 flex items-center gap-0.5">
                {showDesglose ? 'ocultar' : 'ver desglose'}
                <ChevronDown size={9} className={`transition-transform ${showDesglose ? 'rotate-180' : ''}`} />
              </button>
            )}
          </div>
        </div>
        <div className="col-span-2 text-right">
          <span className={`text-sm font-bold ${thisMonthKg > 0 ? 'text-slate-800' : 'text-slate-300'}`}>{fmtKg(thisMonthKg)}</span>
        </div>
        <div className="col-span-2 text-right">
          {avgKgEstancia !== null
            ? <div><span className="text-sm font-bold text-brand-600">{avgKgEstancia.toFixed(3)}</span><span className="text-[9px] text-slate-400 block">kg/est.</span></div>
            : <span className="text-[10px] text-slate-200">—</span>}
        </div>
        <div className="col-span-2 text-right">
          {avgKgComensal !== null
            ? <div><span className="text-sm font-bold text-brand-600">{avgKgComensal.toFixed(3)}</span><span className="text-[9px] text-slate-400 block">kg/com.</span></div>
            : <span className="text-[10px] text-slate-200">—</span>}
        </div>
        <div className="col-span-2 text-right">
          {costeTotal != null
            ? <span className="text-sm font-bold text-slate-800">{costeTotal.toLocaleString('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} €</span>
            : <span className="text-[10px] text-slate-200">—</span>}
        </div>
        <div className="col-span-1 flex justify-end">
          {trend === null ? <span className="text-[10px] text-slate-300">—</span> : (
            <span className={`flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
              trend < -2 ? 'bg-green-50 text-green-700' : trend > 2 ? 'bg-red-50 text-red-600' : 'bg-slate-100 text-slate-500'
            }`}>
              {trend < -2 ? <TrendingDown size={10}/> : trend > 2 ? <TrendingUp size={10}/> : <Minus size={10}/>}
              {Math.abs(trend).toFixed(0)}%
            </span>
          )}
        </div>
      </div>
      {hasDesglose && showDesglose && (
        <div className="px-6 pb-4 bg-slate-50/60 border-t border-slate-100">
          <DesgloseAlimentosChart
            desgloseKgMes={desgloseKgMes}
            totalKg={thisMonthKg}
            totalComensales={totalComensales}
            totalEstancias={totalEstancias}
          />
        </div>
      )}
    </div>
  );
};

interface MeasurementFormProps {
  config: MeasurementConfig;
  setConfig: (config: MeasurementConfig) => void;
  registros?: PesajeRow[];  // pesajes de Supabase
  areas?: Area[];
  hotels?: HotelData[];
  scope?: string;
  planId?: string;
  hotelNombre?: string;
  currentUser?: string;
  onReloadRegistros?: () => void;
  objectives?: Objective[];
  objetivoGeneralReduccion?: number;
  onSyncTargets?: (nextObjectives: Objective[], nextGlobalPct: number, nextKpis: KPIData[]) => void;
}

const inputClass = "mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 text-xs shadow-sm transition-all focus:border-brand-500 focus:ring-4 focus:ring-brand-500/5 focus:outline-none placeholder:text-slate-400 font-bold";
const labelClass = "text-[9px] uppercase tracking-[0.1em] font-black text-slate-500 ml-1";

const MODULOS_IA = ['Desayuno', 'Almuerzo', 'Cena', 'Cocina', 'Almacén', 'Room Service'];
const CATEGORIAS_PESAJE = ['Desperdicio Buffet', 'Mermas cocina', 'Restos de plato', 'Caducidades/almacén', 'Comedor personal'];

type MetodoTipo = 'bascula' | 'ia' | 'p1' | 'p3';

const METODOS: { tipo: MetodoTipo; label: string; sub: string; Icon: React.ElementType; color: string; iconBox: string; border: string; borderSel: string; bg: string }[] = [
  {
    tipo: 'bascula', label: 'Báscula manual', sub: 'Pesaje diario por categoría y servicio',
    Icon: Scale,
    color: 'text-sky-700', iconBox: 'bg-sky-100 text-sky-600',
    border: 'border-slate-200', borderSel: 'border-sky-400 ring-1 ring-sky-200', bg: 'bg-sky-50/40',
  },
  {
    tipo: 'ia', label: 'Sistema IA', sub: 'Winnow · Efiwaste · reconocimiento automático',
    Icon: Cpu,
    color: 'text-violet-700', iconBox: 'bg-violet-100 text-violet-600',
    border: 'border-slate-200', borderSel: 'border-violet-400 ring-1 ring-violet-200', bg: 'bg-violet-50/40',
  },
  {
    tipo: 'p1', label: 'Campañas de pesaje (P1)', sub: 'Auditoría intensiva estacional + ratio Kg/comensal',
    Icon: CalendarRange,
    color: 'text-amber-700', iconBox: 'bg-amber-100 text-amber-600',
    border: 'border-slate-200', borderSel: 'border-amber-400 ring-1 ring-amber-200', bg: 'bg-amber-50/40',
  },
  {
    tipo: 'p3', label: 'Estimación volumétrica (P3)', sub: 'Cubo calibrado + registro visual diario',
    Icon: Eye,
    color: 'text-teal-700', iconBox: 'bg-teal-100 text-teal-600',
    border: 'border-slate-200', borderSel: 'border-teal-400 ring-1 ring-teal-200', bg: 'bg-teal-50/40',
  },
];

export const MeasurementForm: React.FC<MeasurementFormProps> = ({
  config, setConfig, registros = [], areas = [], hotels = [], scope = 'individual',
  planId, hotelNombre, currentUser, onReloadRegistros, objectives = [], onSyncTargets,
}) => {
  const [showAddPanel, setShowAddPanel] = useState(false);
  const [showKpiCards, setShowKpiCards] = useState(false);
  const [hsmModalOpen, setHsmModalOpen] = useState(false);
  const [winnowModalOpen, setWinnowModalOpen] = useState(false);
  const [baselineWindow, setBaselineWindow] = useState<BaselineWindowType>('all');
  const [metricMode, setMetricMode] = useState<SimulatorMetricMode>('kg_dia');
  const [pctById, setPctById] = useState<Record<string, number>>({});

  const simBaseline = useMemo(() => computeBaselineByWindow(registros, baselineWindow), [registros, baselineWindow]);
  const simPreview = useMemo(() => {
    if (!simBaseline) return null;
    return applySimulatorTargets({
      baseline: simBaseline,
      pctById,
      metricMode,
      objectives,
      kpis: config.kpis,
    });
  }, [simBaseline, pctById, metricMode, objectives, config.kpis]);

  const applySimulator = (nextWindow: BaselineWindowType, nextPcts: Record<string, number>, nextMode: SimulatorMetricMode = metricMode) => {
    const b = computeBaselineByWindow(registros, nextWindow);
    if (!b || !onSyncTargets) return;
    const res = applySimulatorTargets({
      baseline: b,
      pctById: nextPcts,
      metricMode: nextMode,
      objectives,
      kpis: config.kpis,
    });
    onSyncTargets(res.nextObjectives, res.globalPct, res.nextKpis);
  };

  const hasWinnow = useMemo(() => {
    const isWinnowArea = (a: Area) =>
      a.sistemaIA === 'winnow' || /winnow/i.test(a.tipoSistemaPesaje || '');
    return (
      registros.some((r) => r.registrado_por === 'winnow-sync') ||
      (scope === 'corporate'
        ? hotels.some((h) => (h.areas || []).some(isWinnowArea))
        : areas.some(isWinnowArea))
    );
  }, [registros, scope, hotels, areas]);
  const hasHsmData = useMemo(() =>
    registros.some((r: any) => typeof r.notas === 'string' && r.notas.startsWith('Importado de HS Manager Pro')),
  [registros]);
  const hasClientData = useMemo(() =>
    registros.some((r: any) => r.registrado_por !== 'winnow-sync' && !(typeof r.notas === 'string' && r.notas.startsWith('Importado de HS Manager Pro'))),
  [registros]);
  const [customKpiName, setCustomKpiName] = useState('');
  const [collapsedKpis, setCollapsedKpis] = useState<Set<string>>(new Set());
  const [selectedKPIHotel, setSelectedKPIHotel] = useState('');
  const [collapsedHotels, setCollapsedHotels] = useState<Set<string>>(new Set());

  const toggleHotel = (name: string) =>
    setCollapsedHotels(prev => { const n = new Set(prev); n.has(name) ? n.delete(name) : n.add(name); return n; });

  const todayYM = useMemo(() => {
    const n = new Date();
    return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`;
  }, []);
  const [comparativaMonth, setComparativaMonth] = useState(todayYM);
  const [showReport, setShowReport] = useState(false);

  const comparativaLabel = useMemo(() => {
    const [y, m] = comparativaMonth.split('-').map(Number);
    const d = new Date(y, m - 1, 1);
    const mes = d.toLocaleDateString('es-ES', { month: 'long' });
    return comparativaMonth === todayYM ? `${mes} ${y}` : `${mes} ${y}`;
  }, [comparativaMonth, todayYM]);

  // ── Zonas con punto de pesaje (báscula, P1, P3) + zonas importadas (p. ej. HS Manager Pro) ──
  const pesajeZones = useMemo(() => {
    const result: { area: Area; hotel: string }[] = [];
    const seen = new Set<string>();
    if (scope === 'corporate') {
      hotels.forEach(h => (h.areas || []).forEach(a => {
        if (a.tienePuntoPesaje && a.tipoSistemaPesaje && !a.tipoSistemaPesaje.includes('IA')) {
          result.push({ area: a, hotel: h.nombreComercial });
          seen.add(a.id);
        }
      }));
    } else {
      areas.forEach(a => {
        if (a.tienePuntoPesaje && a.tipoSistemaPesaje && !a.tipoSistemaPesaje.includes('IA')) {
          result.push({ area: a, hotel: '' });
          seen.add(a.id);
        }
      });
    }
    // Añadir zonas presentes en registros (p. ej. importadas desde HS Manager Pro) aunque no tengan punto manual configurado
    registros.forEach((r) => {
      const aid = (r as any).area_id || (r as any).areaId;
      if (!aid || seen.has(aid)) return;
      seen.add(aid);
      result.push({
        area: {
          id: aid,
          nombre: (r as any).area_nombre?.trim() || 'Desperdicio (HS Manager)',
          superficie: 0,
          capacidad: 0,
          numServiciosDia: 0,
          tipoServicio: 'HS Manager Pro',
          esBuffet: false,
          horarios: '',
          tienePuntoPesaje: true,
          tipoSistemaPesaje: 'HS Manager Pro',
          medicion: { relativizarPor: 'estancia' },
        },
        hotel: scope === 'corporate' ? ((r as any).hotel_nombre || '') : '',
      });
    });
    return result;
  }, [areas, hotels, scope, registros]);

  // ── Agregados por zona ───────────────────────────────────────────────────
  const prevComparativaMonth = useMemo(() => shiftMonth(comparativaMonth, -1), [comparativaMonth]);

  const zoneStats = useMemo(() => pesajeZones.map(({ area, hotel }) => {
    const zoneRegs     = registros.filter(r => (r as any).area_id === area.id || (r as any).areaId === area.id);
    const thisRegs     = zoneRegs.filter(r => r.fecha.startsWith(comparativaMonth));
    const prevRegs     = zoneRegs.filter(r => r.fecha.startsWith(prevComparativaMonth));
    const thisMonthKg  = thisRegs.reduce((s, r) => s + r.kg, 0);
    const prevMonthKg  = prevRegs.reduce((s, r) => s + r.kg, 0);
    const totalDays    = new Set(thisRegs.map(r => r.fecha)).size;
    const trend        = prevMonthKg > 0 ? ((thisMonthKg - prevMonthKg) / prevMonthKg) * 100 : null;
    const relPor       = area.medicion?.relativizarPor;

    // Ratios relativizados — promedio del mes hasta la fecha
    const conEst = thisRegs.filter(r => (r as any).estancias > 0);
    const conCom = thisRegs.filter(r => (r as any).comensales > 0);
    const avgKgEstancia = conEst.length > 0
      ? conEst.reduce((s, r) => s + r.kg / (r as any).estancias, 0) / conEst.length
      : null;
    const avgKgComensal = conCom.length > 0
      ? conCom.reduce((s, r) => s + r.kg / (r as any).comensales, 0) / conCom.length
      : null;

    const costeTotal = area.costePorKg != null && thisMonthKg > 0
      ? thisMonthKg * area.costePorKg : null;

    // Desglose mensual por categoría de alimento (suma de todos los días del mes)
    const desgloseKgMes: Record<string, number> = {};
    thisRegs.forEach(r => {
      const d = (r as any).desglose_kg as Record<string, number> | undefined;
      if (d) {
        Object.entries(d).forEach(([catId, kg]) => {
          const normId = normalizeFoodCategoryId(catId);
          desgloseKgMes[normId] = (desgloseKgMes[normId] || 0) + (Number(kg) || 0);
        });
      }
    });

    const totalComensales = thisRegs.reduce((s, r) => s + ((r as any).comensales || 0), 0);
    const totalEstancias  = thisRegs.reduce((s, r) => s + ((r as any).estancias  || 0), 0);

    return { area, hotel, thisMonthKg, prevMonthKg, totalDays, trend, relPor, avgKgEstancia, avgKgComensal, costeTotal, desgloseKgMes, totalComensales, totalEstancias };
  }), [pesajeZones, registros, comparativaMonth, prevComparativaMonth]);

  const zonesByHotel = useMemo(() => {
    if (scope !== 'corporate') return [];
    const order: string[] = [];
    const map: Record<string, typeof zoneStats> = {};
    zoneStats.forEach(z => {
      const key = z.hotel || 'Sin Hotel';
      if (!map[key]) { order.push(key); map[key] = []; }
      map[key].push(z);
    });
    return order.map(k => ({ hotelName: k, zones: map[k] }));
  }, [zoneStats, scope]);

  // ── Vista de zonas: agregado (sum cross-hotel) vs. por hotel ────────────
  const [zoneView, setZoneView] = useState<'agregado' | 'porHotel'>('agregado');

  // Zonas idénticas fusionadas (agrupa por nombre de zona, suma kg/comensales/estancias)
  const aggregatedZoneStats = useMemo(() => {
    if (scope !== 'corporate') return [];
    const groups: Record<string, typeof zoneStats> = {};
    zoneStats.forEach(z => {
      const key = z.area.nombre.toLowerCase().trim();
      if (!groups[key]) groups[key] = [];
      groups[key].push(z);
    });
    return Object.entries(groups).map(([, zones]) => {
      const nombre        = zones[0].area.nombre;
      const hoteles       = zones.map(z => z.hotel).filter(Boolean);
      const thisMonthKg   = zones.reduce((s, z) => s + z.thisMonthKg, 0);
      const prevMonthKg   = zones.reduce((s, z) => s + z.prevMonthKg, 0);
      const totalDays     = Math.max(...zones.map(z => z.totalDays));
      const trend         = prevMonthKg > 0 ? ((thisMonthKg - prevMonthKg) / prevMonthKg) * 100 : null;
      const totalCom      = zones.reduce((s, z) => s + z.totalComensales, 0);
      const totalEst      = zones.reduce((s, z) => s + z.totalEstancias,  0);
      const avgKgComensal = totalCom > 0 ? thisMonthKg / totalCom : null;
      const avgKgEstancia = totalEst > 0 ? thisMonthKg / totalEst : null;
      const costeTotal    = zones.some(z => z.costeTotal != null)
        ? zones.reduce((s, z) => s + (z.costeTotal ?? 0), 0) : null;
      const desgloseKgMes: Record<string, number> = {};
      zones.forEach(z => Object.entries(z.desgloseKgMes).forEach(([k, v]) => {
        desgloseKgMes[k] = (desgloseKgMes[k] || 0) + v;
      }));
      return { nombre, hoteles, thisMonthKg, prevMonthKg, totalDays, trend, avgKgComensal, avgKgEstancia, costeTotal, desgloseKgMes, totalComensales: totalCom, totalEstancias: totalEst };
    }).sort((a, b) => b.thisMonthKg - a.thisMonthKg);
  }, [scope, zoneStats]);

  // Datos por hotel para la sección comparativa
  const hotelComparativa = useMemo(() => {
    if (scope !== 'corporate') return [];
    return zonesByHotel.map(({ hotelName, zones }) => {
      const totalKg  = zones.reduce((s, z) => s + z.thisMonthKg, 0);
      const prevKg   = zones.reduce((s, z) => s + z.prevMonthKg, 0);
      const trend    = prevKg > 0 ? ((totalKg - prevKg) / prevKg) * 100 : null;
      const totalCom = zones.reduce((s, z) => s + z.totalComensales, 0);
      const totalEst = zones.reduce((s, z) => s + z.totalEstancias,  0);
      const avgKgComensal = totalCom > 0 ? totalKg / totalCom : null;
      const avgKgEstancia = totalEst > 0 ? totalKg / totalEst : null;
      const costeTotal    = zones.some(z => z.costeTotal != null)
        ? zones.reduce((s, z) => s + (z.costeTotal ?? 0), 0) : null;
      return { hotelName, totalKg, prevKg, trend, avgKgComensal, avgKgEstancia, costeTotal };
    }).sort((a, b) => b.totalKg - a.totalKg);
  }, [scope, zonesByHotel]);

  const met: MetodologiaMedicion = config.metodologia ?? { tipo: 'bascula', responsable: '' };

  const setMet = (patch: Partial<MetodologiaMedicion>) =>
    setConfig({ ...config, metodologia: { ...met, ...patch } });

  const selectTipo = (tipo: MetodoTipo) => {
    // Reset type-specific fields when switching
    setConfig({
      ...config,
      metodologia: { tipo, responsable: met.responsable ?? '' },
    });
  };

  const toggleModuloIA = (m: string) => {
    const cur = met.modulosIA ?? [];
    setMet({ modulosIA: cur.includes(m) ? cur.filter(x => x !== m) : [...cur, m] });
  };

  const toggleCategoriaPesaje = (c: string) => {
    const cur = met.categoriasPesaje ?? [];
    setMet({ categoriasPesaje: cur.includes(c) ? cur.filter(x => x !== c) : [...cur, c] });
  };

  // KPIs
  const updateKPI = (id: string, field: 'frecuencia' | 'responsable' | 'lineaBase' | 'meta', value: string) =>
    setConfig({ ...config, kpis: config.kpis.map(k => k.id === id ? { ...k, [field]: value } : k) });

  const removeKPI = (id: string) =>
    setConfig({ ...config, kpis: config.kpis.filter(k => k.id !== id) });

  // ─── KPIs por hotel (corporativo) ──────────────────────────────────────
  const getHotelKPIs = (hotelName: string): KPIData[] =>
    config.kpisPorHotel?.[hotelName] ?? config.kpis;

  const setHotelKPIs = (hotelName: string, kpis: KPIData[]) =>
    setConfig({ ...config, kpisPorHotel: { ...config.kpisPorHotel, [hotelName]: kpis } });

  const updateHotelKPI = (hotelName: string, id: string, field: 'frecuencia' | 'responsable' | 'lineaBase' | 'meta', value: string) =>
    setHotelKPIs(hotelName, getHotelKPIs(hotelName).map(k => k.id === id ? { ...k, [field]: value } : k));

  const removeHotelKPI = (hotelName: string, id: string) =>
    setHotelKPIs(hotelName, getHotelKPIs(hotelName).filter(k => k.id !== id));

  const addKPIToHotel = (hotelName: string, item: { id: string; nombre: string; frecuencia: string; responsable: string; formula?: string; fuenteDatos?: string }) => {
    const existing = getHotelKPIs(hotelName);
    if (existing.find(k => k.id === item.id)) return;
    setHotelKPIs(hotelName, [...existing, { id: item.id, nombre: item.nombre, selected: true, frecuencia: item.frecuencia, responsable: item.responsable, lineaBase: '', meta: '', formula: item.formula, fuenteDatos: item.fuenteDatos }]);
  };

  const addFromCatalog = (item: { id: string; nombre: string; frecuencia: string; responsable: string; formula?: string; fuenteDatos?: string }) => {
    if (config.kpis.find(k => k.id === item.id)) return;
    const newKpi: KPIData = { id: item.id, nombre: item.nombre, selected: true, frecuencia: item.frecuencia, responsable: item.responsable, lineaBase: '', meta: '', formula: item.formula, fuenteDatos: item.fuenteDatos };
    setConfig({ ...config, kpis: [...config.kpis, newKpi] });
  };

  const addCustomKPI = () => {
    const nombre = customKpiName.trim();
    if (!nombre) return;
    const newKpi: KPIData = { id: `kpi_custom_${Date.now()}`, nombre, selected: true, frecuencia: '', responsable: '', lineaBase: '' };
    setConfig({ ...config, kpis: [...config.kpis, newKpi] });
    setCustomKpiName('');
  };

  const toggleCollapse = (id: string) =>
    setCollapsedKpis(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const updateReporting = (field: 'frecuencia' | 'responsable', value: string) =>
    setConfig({ ...config, reporting: { ...config.reporting, [field]: value } });

  const updateReview = (field: 'frecuencia' | 'responsable', value: string) =>
    setConfig({ ...config, annualReview: { ...config.annualReview, [field]: value } });

  const isIA = met.tipo === 'ia';
  const availableCatalog = KPI_CATALOG.filter(c => !config.kpis.find(k => k.id === c.id));
  const availableIAExtra = KPI_IA_EXTRA.filter(c => !config.kpis.find(k => k.id === c.id));
  const selectedMetodo = METODOS.find(m => m.tipo === met.tipo)!;

  const fmtKg = (kg: number) => kg > 0 ? `${kg.toFixed(1)} kg` : '—';

  return (
    <>
    <div className="space-y-6 animate-in fade-in">

      {/* ── Navegador de mes global ── */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm px-5 py-3 flex items-center gap-3">
        <CalendarDays size={14} className="text-brand-600 flex-shrink-0" />
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex-shrink-0">Mes analizado</span>
        <div className="flex items-center gap-1.5 ml-auto">
          <button type="button" onClick={() => setComparativaMonth(m => shiftMonth(m, -1))}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-500 transition-colors">
            <ChevronLeft size={14} />
          </button>
          <span className="text-sm font-semibold text-slate-800 min-w-[130px] text-center capitalize">
            {comparativaLabel}
          </span>
          <button type="button"
            onClick={() => { if (comparativaMonth < todayYM) setComparativaMonth(m => shiftMonth(m, 1)); }}
            disabled={comparativaMonth >= todayYM}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-500 transition-colors disabled:opacity-30 disabled:cursor-default">
            <ChevronRight size={14} />
          </button>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {hasClientData && (
            <span className="px-2 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold"
              title="Este plan tiene pesajes registrados en PPDA (siempre prevalecen sobre HS Manager Pro)">
              Datos cliente PPDA
            </span>
          )}
          {!hasClientData && hasHsmData && (
            <span className="px-2 py-1 rounded-md bg-sky-50 border border-sky-200 text-sky-700 text-[10px] font-bold"
              title="Datos importados desde HS Manager Pro">
              HS Manager
            </span>
          )}
          {planId && hasWinnow && (
            <button type="button" onClick={() => setWinnowModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 text-[11px] font-bold hover:bg-indigo-100 transition-colors"
              title="Sincronizar pesajes y tipologías desde Winnow">
              <Cpu size={13} /> Sincronizar Winnow
            </button>
          )}
          {planId && (
            <button type="button" onClick={() => setHsmModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-200 bg-sky-50 text-sky-700 text-[11px] font-bold hover:bg-sky-100 transition-colors"
              title="Importar desperdicio y ocupación desde HS Manager Pro">
              <CloudDownload size={13} /> Importar HS Manager
            </button>
          )}
          <button type="button" onClick={() => setShowReport(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-brand-200 bg-brand-50 text-brand-700 text-[11px] font-bold hover:bg-brand-100 transition-colors">
            <FileText size={13} /> Informe PDF
          </button>
        </div>
      </div>

      {winnowModalOpen && planId && (
        <SincronizarWinnowModal
          planId={planId}
          hotelNombre={hotelNombre || hotels[0]?.nombreComercial || ''}
          areas={areas}
          registros={registros}
          onCerrar={() => setWinnowModalOpen(false)}
          onSincronizado={() => { onReloadRegistros?.(); }}
        />
      )}

      {hsmModalOpen && planId && (
        <ImportarHsManagerPpdaModal
          planId={planId}
          hotelNombre={hotelNombre || hotels[0]?.nombre || ''}
          zonas={areas}
          currentUser={currentUser || ''}
          anioInicial={Number(comparativaMonth.slice(0, 4)) || new Date().getFullYear()}
          hasClientData={hasClientData}
          onCerrar={() => setHsmModalOpen(false)}
          onImportado={() => { onReloadRegistros?.(); }}
        />
      )}

      {/* ── SECCIÓN 0: RESULTADOS DE MEDICIÓN ── */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest flex items-center gap-2">
            <BarChart2 size={16} className="text-brand-600" /> Resultados de Medición
          </h3>
          <span className="text-[10px] text-slate-400 font-medium capitalize">
            {comparativaLabel}
          </span>
        </div>

        {pesajeZones.length === 0 ? (
          <div className="px-6 py-8 text-center text-slate-400">
            <Scale size={32} className="mx-auto mb-2 opacity-30" />
            <p className="text-sm font-medium">Sin puntos de pesaje configurados.</p>
            <p className="text-xs mt-1">Ve al paso de Zonas y configura los puntos de medición.</p>
          </div>
        ) : registros.length === 0 ? (
          <div className="px-6 py-8 text-center text-slate-400">
            <BarChart2 size={32} className="mx-auto mb-2 opacity-30" />
            <p className="text-sm font-medium">Aún no hay registros de pesaje introducidos.</p>
            <p className="text-xs mt-1">Los resultados aparecerán aquí una vez el equipo introduzca los datos diarios.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-50">
            {/* Cabecera */}
            <div className="px-6 py-2 bg-slate-50 grid grid-cols-12 gap-2">
              <span className="col-span-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Zona</span>
              <span className="col-span-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400 text-right">Total mes</span>
              <span className="col-span-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400 text-right">kg/estancia</span>
              <span className="col-span-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400 text-right">kg/comensal</span>
              <span className="col-span-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400 text-right">Coste mes</span>
              <span className="col-span-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 text-right">Tend.</span>
            </div>

            {scope === 'corporate' ? (
              <>
                {/* Toggle vista: Agregado / Por hotel */}
                <div className="px-6 py-2 border-b border-slate-100 flex items-center gap-1">
                  {(['agregado', 'porHotel'] as const).map(v => (
                    <button key={v} type="button" onClick={() => setZoneView(v)}
                      className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${
                        zoneView === v ? 'bg-brand-600 text-white' : 'text-slate-500 hover:bg-slate-100'
                      }`}>
                      {v === 'agregado' ? 'Por zona (agrupado)' : 'Por hotel (detalle)'}
                    </button>
                  ))}
                </div>

                {zoneView === 'agregado' ? (
                  // ── Vista agregada: zonas fusionadas cross-hotel ──
                  <>
                    {aggregatedZoneStats.map(z => (
                      <AggZoneRow key={z.nombre} {...z} />
                    ))}
                    {aggregatedZoneStats.length > 0 && (
                      <div className="px-6 py-3 bg-slate-100 grid grid-cols-12 gap-3 items-center border-t-2 border-slate-300">
                        <div className="col-span-3"><span className="text-[10px] font-black text-slate-700 uppercase tracking-wider">Total global</span></div>
                        <div className="col-span-2 text-right"><span className="text-sm font-black text-slate-800">{fmtKg(aggregatedZoneStats.reduce((s, z) => s + z.thisMonthKg, 0))}</span></div>
                        <div className="col-span-4" />
                        <div className="col-span-2 text-right">
                          {aggregatedZoneStats.some(z => z.costeTotal != null) && (
                            <span className="text-sm font-black text-slate-800">
                              {aggregatedZoneStats.reduce((s, z) => s + (z.costeTotal ?? 0), 0).toLocaleString('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} €
                            </span>
                          )}
                        </div>
                        <div className="col-span-1" />
                      </div>
                    )}
                  </>
                ) : (
                  // ── Vista por hotel: desglose colapsable ──
                  <>
                    {zonesByHotel.map(({ hotelName, zones }) => {
                      const isCollapsed = collapsedHotels.has(hotelName);
                      const hotelTotal = zones.reduce((s, z) => s + z.thisMonthKg, 0);
                      const hasCoste = zones.some(z => z.costeTotal != null);
                      const hotelCoste = hasCoste ? zones.reduce((s, z) => s + (z.costeTotal ?? 0), 0) : null;
                      return (
                        <div key={hotelName}>
                          <button type="button" onClick={() => toggleHotel(hotelName)}
                            className="w-full px-6 py-2.5 bg-brand-50/70 flex items-center gap-2 hover:bg-brand-50 transition-colors border-b border-brand-100">
                            {isCollapsed
                              ? <ChevronDown size={13} className="text-brand-500 flex-shrink-0" />
                              : <ChevronUp size={13} className="text-brand-500 flex-shrink-0" />}
                            <Building2 size={13} className="text-brand-600 flex-shrink-0" />
                            <span className="text-[11px] font-black text-brand-900 uppercase tracking-wide truncate">{hotelName}</span>
                            <div className="ml-auto flex items-center gap-5 flex-shrink-0">
                              <span className="text-xs font-black text-slate-700">{fmtKg(hotelTotal)}</span>
                              {hotelCoste != null && (
                                <span className="text-xs font-bold text-slate-500">
                                  {hotelCoste.toLocaleString('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} €
                                </span>
                              )}
                              <span className="text-[10px] text-slate-400">{zones.length} zona{zones.length !== 1 ? 's' : ''}</span>
                            </div>
                          </button>
                          {!isCollapsed && zones.map(z => <ZoneRow key={z.area.id} {...z} hotel={null} />)}
                        </div>
                      );
                    })}
                    {zoneStats.length > 0 && (
                      <div className="px-6 py-3 bg-slate-100 grid grid-cols-12 gap-3 items-center border-t-2 border-slate-300">
                        <div className="col-span-3"><span className="text-[10px] font-black text-slate-700 uppercase tracking-wider">Total global</span></div>
                        <div className="col-span-2 text-right"><span className="text-sm font-black text-slate-800">{fmtKg(zoneStats.reduce((s, z) => s + z.thisMonthKg, 0))}</span></div>
                        <div className="col-span-4" />
                        <div className="col-span-2 text-right">
                          {zoneStats.some(z => z.costeTotal != null) && (
                            <span className="text-sm font-black text-slate-800">
                              {zoneStats.reduce((s, z) => s + (z.costeTotal ?? 0), 0).toLocaleString('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} €
                            </span>
                          )}
                        </div>
                        <div className="col-span-1" />
                      </div>
                    )}
                  </>
                )}
              </>
            ) : (
              <>
                {zoneStats.map(z => (
                  <ZoneRow key={z.area.id} {...z} />
                ))}
                {zoneStats.length > 1 && (
                  <div className="px-6 py-3 bg-slate-50 grid grid-cols-12 gap-3 items-center border-t border-slate-200">
                    <div className="col-span-3"><span className="text-[10px] font-black text-slate-600 uppercase tracking-wider">Total plan</span></div>
                    <div className="col-span-2 text-right"><span className="text-sm font-black text-slate-800">{fmtKg(zoneStats.reduce((s,z) => s + z.thisMonthKg, 0))}</span></div>
                    <div className="col-span-4" />
                    <div className="col-span-2 text-right">
                      {zoneStats.some(z => z.costeTotal != null) && (
                        <span className="text-sm font-black text-slate-800">
                          {zoneStats.reduce((s,z) => s + (z.costeTotal ?? 0), 0).toLocaleString('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} €
                        </span>
                      )}
                    </div>
                    <div className="col-span-1" />
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* ── SECCIÓN 0a-bis: Tipología de alimentos generados (total mes) ── */}
      {(() => {
        const desgloseGlobal: Record<string, number> = {};
        let kgGlobal = 0;
        let comGlobal = 0;
        let estGlobal = 0;
        zoneStats.forEach(z => {
          kgGlobal += z.thisMonthKg;
          comGlobal += z.totalComensales;
          estGlobal += z.totalEstancias;
          Object.entries(z.desgloseKgMes).forEach(([k, v]) => {
            desgloseGlobal[k] = (desgloseGlobal[k] || 0) + v;
          });
        });
        if (Object.keys(desgloseGlobal).length === 0) return null;
        return (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest flex items-center gap-2">
                <BarChart2 size={16} className="text-brand-600" /> Tipología de alimentos generados
              </h3>
              <span className="text-[10px] text-slate-400 font-medium capitalize">{comparativaLabel}</span>
            </div>
            <div className="px-6 py-4">
              <DesgloseAlimentosChart
                desgloseKgMes={desgloseGlobal}
                totalKg={kgGlobal}
                totalComensales={comGlobal}
                totalEstancias={estGlobal}
                titulo="Distribución de mayor a menor cantidad / ratio"
              />
            </div>
          </div>
        );
      })()}

      {/* ── SECCIÓN 0b: Comparativa entre hoteles (solo corporativo) ── */}
      {scope === 'corporate' && hotelComparativa.length > 1 && (() => {
        const maxKg  = Math.max(...hotelComparativa.map(h => h.totalKg), 0.001);
        const hasCom = hotelComparativa.some(h => h.avgKgComensal !== null);
        const hasEst = hotelComparativa.some(h => h.avgKgEstancia  !== null);
        const maxCom = Math.max(...hotelComparativa.map(h => h.avgKgComensal ?? 0), 0.001);
        const maxEst = Math.max(...hotelComparativa.map(h => h.avgKgEstancia  ?? 0), 0.001);
        return (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
              <Building2 size={16} className="text-brand-600" />
              <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest">Comparativa entre hoteles</h3>
              <span className="ml-auto text-[10px] text-slate-400 capitalize">{comparativaLabel}</span>
            </div>

            <div className={`grid ${hasCom || hasEst ? 'md:grid-cols-3' : 'grid-cols-1'} divide-x divide-slate-100`}>

              {/* kg totales */}
              <div className="px-5 py-4">
                <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-3">Total kg generado</p>
                <div className="space-y-2.5">
                  {hotelComparativa.map(h => (
                    <div key={h.hotelName}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-bold text-slate-700 truncate max-w-[60%]">{h.hotelName}</span>
                        <div className="flex items-center gap-1.5">
                          {h.trend !== null && (
                            <span className={`text-[9px] font-bold ${h.trend < -2 ? 'text-green-600' : h.trend > 2 ? 'text-red-500' : 'text-slate-400'}`}>
                              {h.trend > 0 ? '+' : ''}{h.trend.toFixed(0)}%
                            </span>
                          )}
                          <span className="text-[10px] font-black text-slate-800">{h.totalKg.toFixed(1)} kg</span>
                        </div>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-brand-500 rounded-full transition-all"
                          style={{ width: `${(h.totalKg / maxKg) * 100}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* kg/comensal */}
              {hasCom && (
                <div className="px-5 py-4">
                  <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-3">Kg / comensal</p>
                  <div className="space-y-2.5">
                    {hotelComparativa.map(h => (
                      <div key={h.hotelName}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[10px] font-bold text-slate-700 truncate max-w-[60%]">{h.hotelName}</span>
                          <span className="text-[10px] font-black text-brand-700">
                            {h.avgKgComensal !== null ? h.avgKgComensal.toFixed(3) : '—'}
                          </span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          {h.avgKgComensal !== null && (
                            <div className="h-full bg-brand-400 rounded-full transition-all"
                              style={{ width: `${(h.avgKgComensal / maxCom) * 100}%` }} />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* kg/estancia */}
              {hasEst && (
                <div className="px-5 py-4">
                  <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-3">Kg / estancia</p>
                  <div className="space-y-2.5">
                    {hotelComparativa.map(h => (
                      <div key={h.hotelName}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[10px] font-bold text-slate-700 truncate max-w-[60%]">{h.hotelName}</span>
                          <span className="text-[10px] font-black text-brand-700">
                            {h.avgKgEstancia !== null ? h.avgKgEstancia.toFixed(3) : '—'}
                          </span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          {h.avgKgEstancia !== null && (
                            <div className="h-full bg-sky-400 rounded-full transition-all"
                              style={{ width: `${(h.avgKgEstancia / maxEst) * 100}%` }} />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* ── SECCIÓN 1: ANALYTICS ── */}
      <MeasurementChart
        registros={registros}
        areas={areas}
        hotels={hotels}
        scope={scope}
        comparativaMonth={comparativaMonth}
      />

      {/* ── SECCIÓN 2: KPIs por Hotel (solo hoteles con medición configurada) ── */}
      {scope === 'corporate' && hotels.filter(h => (h.areas || []).some(a => a.tienePuntoPesaje)).length > 0 && (() => {
        const kpiHotels = hotels.filter(h => (h.areas || []).some(a => a.tienePuntoPesaje));
        return (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest flex items-center gap-2 pb-3 border-b border-slate-100 mb-4">
            <Scale size={16} className="text-brand-600" /> Indicadores Clave (KPIs) por Hotel
          </h3>

          {/* Pestañas de hotel */}
          <div className="flex flex-wrap gap-1.5 mb-4">
            {kpiHotels.map(h => (
              <button
                key={h.nombreComercial}
                type="button"
                onClick={() => setSelectedKPIHotel(prev => prev === h.nombreComercial ? '' : h.nombreComercial)}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                  selectedKPIHotel === h.nombreComercial
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-brand-50 hover:text-brand-700'
                }`}
              >
                {h.nombreComercial}
              </button>
            ))}
          </div>

          {selectedKPIHotel ? (() => {
            const hotelKPIs = getHotelKPIs(selectedKPIHotel);
            const catalogLeft = [...KPI_CATALOG, ...KPI_IA_EXTRA].filter(c => !hotelKPIs.find(k => k.id === c.id));
            return (
              <div>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200">
                        <th className="text-left px-3 py-2 font-black text-slate-500 text-[10px] uppercase tracking-wider">KPI</th>
                        <th className="text-left px-3 py-2 font-black text-slate-500 text-[10px] uppercase tracking-wider w-28">Frecuencia</th>
                        <th className="text-left px-3 py-2 font-black text-slate-500 text-[10px] uppercase tracking-wider w-36">Responsable</th>
                        <th className="text-left px-3 py-2 font-black text-slate-500 text-[10px] uppercase tracking-wider w-28">Línea Base</th>
                        <th className="text-left px-3 py-2 font-black text-slate-500 text-[10px] uppercase tracking-wider w-28">Meta</th>
                        <th className="px-3 py-2 w-8" />
                      </tr>
                    </thead>
                    <tbody>
                      {hotelKPIs.map((kpi, i) => (
                        <tr key={kpi.id} className={i % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}>
                          <td className="px-3 py-2 font-bold text-slate-800 border-b border-slate-100">{kpi.nombre}</td>
                          <td className="px-2 py-1.5 border-b border-slate-100">
                            <input type="text" value={kpi.frecuencia}
                              onChange={e => updateHotelKPI(selectedKPIHotel, kpi.id, 'frecuencia', e.target.value)}
                              className="w-full rounded border border-slate-200 px-2 py-1 text-xs font-bold text-slate-800 focus:border-brand-400 focus:outline-none bg-white"
                              placeholder="Mensual" />
                          </td>
                          <td className="px-2 py-1.5 border-b border-slate-100">
                            <input type="text" value={kpi.responsable}
                              onChange={e => updateHotelKPI(selectedKPIHotel, kpi.id, 'responsable', e.target.value)}
                              className="w-full rounded border border-slate-200 px-2 py-1 text-xs font-bold text-slate-800 focus:border-brand-400 focus:outline-none bg-white"
                              placeholder="Responsable" />
                          </td>
                          <td className="px-2 py-1.5 border-b border-slate-100">
                            <input type="text" value={kpi.lineaBase || ''}
                              onChange={e => updateHotelKPI(selectedKPIHotel, kpi.id, 'lineaBase', e.target.value)}
                              className="w-full rounded border border-slate-200 px-2 py-1 text-xs font-bold text-slate-800 focus:border-brand-400 focus:outline-none bg-white"
                              placeholder="Valor actual" />
                          </td>
                          <td className="px-2 py-1.5 border-b border-slate-100">
                            <input type="text" value={kpi.meta || ''}
                              onChange={e => updateHotelKPI(selectedKPIHotel, kpi.id, 'meta', e.target.value)}
                              className="w-full rounded border border-slate-200 px-2 py-1 text-xs font-bold text-slate-800 focus:border-brand-400 focus:outline-none bg-white"
                              placeholder="Ej: -20%" />
                          </td>
                          <td className="px-2 py-1.5 border-b border-slate-100 text-center">
                            <button type="button" onClick={() => removeHotelKPI(selectedKPIHotel, kpi.id)}
                              className="text-slate-300 hover:text-red-400 transition-colors">
                              <Trash2 size={13} />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {hotelKPIs.length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-3 py-4 text-center text-xs text-slate-400 italic">
                            No hay KPIs. Añade desde el catálogo.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {catalogLeft.length > 0 && (
                  <div className="mt-3">
                    <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-2">Añadir del catálogo</p>
                    <div className="flex flex-wrap gap-1.5">
                      {catalogLeft.map(item => (
                        <button key={item.id} type="button" onClick={() => addKPIToHotel(selectedKPIHotel, item)}
                          className="text-[10px] px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 hover:bg-brand-50 hover:text-brand-700 font-bold transition-all flex items-center gap-1">
                          <Plus size={10} /> {item.nombre}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })() : (
            <p className="text-center text-xs text-slate-400 py-4 italic">Selecciona un hotel para editar sus KPIs</p>
          )}
        </div>
        );
      })()}

      {/* ── SECCIÓN 2: KPIs para planes individuales ── */}
      {scope !== 'corporate' && <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-5">
          <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest flex items-center gap-2">
            <Scale size={16} className="text-brand-600" /> Indicadores Clave (KPIs)
          </h3>
          <span className="text-[10px] font-bold text-slate-400">{config.kpis.length} activo{config.kpis.length !== 1 ? 's' : ''}</span>
        </div>

        {/* Simulador interactivo de Línea Base y Metas por Área / Servicio */}
        {simBaseline && simPreview && (
          <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                  Simulador de Línea Base y Objetivos por Área / Servicio
                </h4>
                <p className="text-[10px] text-slate-500">
                  Elige el período base ({simBaseline.startDate} a {simBaseline.endDate} · {simBaseline.dias} días) y ajusta cada %: los objetivos y KPIs globales se recalculan solos.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex flex-wrap gap-1 bg-white p-1 rounded-lg border border-slate-200">
                  {([
                    ['all', 'Todo el período'],
                    ['q1', '1er Trimestre (90d)'],
                    ['last90', 'Últimos 90d'],
                    ['m1', '1er Mes (30d)'],
                  ] as [BaselineWindowType, string][]).map(([wKey, wLabel]) => (
                    <button
                      key={wKey}
                      type="button"
                      onClick={() => {
                        setBaselineWindow(wKey);
                        applySimulator(wKey, pctById, metricMode);
                      }}
                      className={`px-2.5 py-1 rounded-md text-[10px] font-black transition-all ${
                        baselineWindow === wKey
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {wLabel}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1 bg-white p-1 rounded-lg border border-slate-200">
                  {([
                    ['kg_dia', 'kg/día', true],
                    ['kg_totales', 'kg absolutos', true],
                    ['kg_comensal', 'kg/comensal', simBaseline.totalComensales > 0],
                    ['kg_estancia', 'kg/estancia', simBaseline.totalEstancias > 0],
                  ] as [SimulatorMetricMode, string, boolean][])
                    .filter(([, , enabled]) => enabled)
                    .map(([mKey, mLabel]) => (
                      <button
                        key={mKey}
                        type="button"
                        onClick={() => {
                          setMetricMode(mKey);
                          applySimulator(baselineWindow, pctById, mKey);
                        }}
                        className={`px-2.5 py-1 rounded-md text-[10px] font-black transition-all ${
                          metricMode === mKey
                            ? 'bg-slate-900 text-white shadow-sm'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        {mLabel}
                      </button>
                    ))}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg border border-slate-200 divide-y divide-slate-100">
              {simBaseline.rows.map(row => {
                const pct = Math.max(0, Math.min(90, pctById[row.id] ?? row.defaultPct));
                const fmtRow = formatSimulatorValue(row.baseKgTotal, row.baseKgDay, simBaseline, metricMode);
                const targetVal = fmtRow.value * (1 - pct / 100);
                const linkedObj = objectives.find(o => {
                  if (!o.selected) return false;
                  const d = (o.descripcion || '').toLowerCase();
                  if (row.zoneType === 'cocina') return d.includes('cocina') || d.includes('elaboración') || d.includes('elaboracion');
                  if (row.zoneType === 'buffet') return d.includes('buffet');
                  if (row.zoneType === 'personal') return !d.includes('formación') && !d.includes('formacion') && d.includes('personal');
                  if (row.zoneType === 'plato') return d.includes('platos de clientes') || d.includes('devoluc');
                  if (row.zoneType === 'almacen') return d.includes('almacén') || d.includes('almacen') || d.includes('caducidad');
                  return false;
                });
                return (
                  <div key={row.id} className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-[180px] flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {linkedObj && (
                          <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                            {linkedObj.codigo}
                          </span>
                        )}
                        <span className="text-xs font-black text-slate-800">{row.label}</span>
                      </div>
                      {row.sublabel && <div className="text-[10px] text-slate-400 mt-0.5">{row.sublabel}</div>}
                    </div>
                    <div className="text-right min-w-[95px]">
                      <div className="text-[9px] font-black uppercase text-slate-400">Línea Base</div>
                      <div className="text-xs font-black text-slate-700">{fmtRow.value.toFixed(fmtRow.decimals)} {fmtRow.unit}</div>
                    </div>
                    <div className="flex items-center gap-2 min-w-[180px]">
                      <input
                        type="range"
                        min={0}
                        max={60}
                        step={1}
                        value={pct}
                        onChange={e => {
                          const next = { ...pctById, [row.id]: Number(e.target.value) };
                          setPctById(next);
                          applySimulator(baselineWindow, next, metricMode);
                        }}
                        className="w-24 accent-emerald-600 cursor-pointer"
                      />
                      <div className="flex items-center border border-slate-300 rounded-md px-1.5 py-0.5 bg-slate-50">
                        <span className="text-[10px] font-black text-emerald-700 mr-0.5">-</span>
                        <input
                          type="number"
                          min={0}
                          max={90}
                          value={pct}
                          onChange={e => {
                            const val = Math.max(0, Math.min(90, Number(e.target.value) || 0));
                            const next = { ...pctById, [row.id]: val };
                            setPctById(next);
                            applySimulator(baselineWindow, next, metricMode);
                          }}
                          className="w-9 text-xs font-black text-slate-900 bg-transparent focus:outline-none text-right"
                        />
                        <span className="text-[10px] font-black text-slate-500 ml-0.5">%</span>
                      </div>
                    </div>
                    <div className="text-right min-w-[105px]">
                      <div className="text-[9px] font-black uppercase text-emerald-600">Objetivo</div>
                      <div className="text-xs font-black text-emerald-700">{targetVal.toFixed(fmtRow.decimals)} {fmtRow.unit}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-emerald-200 rounded-lg px-3.5 py-2.5">
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <div>
                  <span className="text-[9px] font-black uppercase text-slate-400 block">Base Global</span>
                  <span className="font-black text-slate-800">{simPreview.globalBaseValue.toFixed(simPreview.globalDecimals)} {simPreview.globalUnit}</span>
                  {metricMode !== 'kg_comensal' && simBaseline.kgPorComensal !== null && (
                    <span className="text-[10px] text-slate-500 ml-1">({simBaseline.kgPorComensal.toFixed(3)} kg/com.)</span>
                  )}
                </div>
                <span className="text-slate-300 font-black">→</span>
                <div>
                  <span className="text-[9px] font-black uppercase text-emerald-600 block">Objetivo Global</span>
                  <span className="font-black text-emerald-700">{simPreview.globalTargetValue.toFixed(simPreview.globalDecimals)} {simPreview.globalUnit}</span>
                  {metricMode !== 'kg_comensal' && simPreview.targetComensal !== null && (
                    <span className="text-[10px] text-emerald-600 ml-1">({simPreview.targetComensal.toFixed(3)} kg/com.)</span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1 text-xs font-black px-3 py-1 rounded-full bg-emerald-600 text-white cursor-text">
                  <span>Reducción global: -</span>
                  <input
                    type="number"
                    min={0}
                    max={90}
                    step={0.5}
                    value={simPreview.globalPct}
                    onChange={e => {
                      const val = Math.max(0, Math.min(90, Number(e.target.value) || 0));
                      const next: Record<string, number> = {};
                      simBaseline.rows.forEach(r => { next[r.id] = val; });
                      setPctById(next);
                      applySimulator(baselineWindow, next, metricMode);
                    }}
                    className="w-12 bg-emerald-700/80 text-white text-center rounded px-1 py-0.5 text-xs font-black focus:outline-none focus:ring-2 focus:ring-white/60"
                  />
                  <span>%</span>
                </label>
              </div>
            </div>
          </div>
        )}

        {/* KPI activos: si hay simulador, van plegados por defecto para no duplicar la vista */}
        {simBaseline && (
          <button
            type="button"
            onClick={() => setShowKpiCards(v => !v)}
            className="w-full flex items-center justify-between px-4 py-2.5 mb-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-600 transition-colors"
          >
            <span>
              Detalle de KPIs en el Informe ({config.kpis.length} sincronizados · Frecuencia y Responsable)
            </span>
            {showKpiCards ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
        )}

        {(!simBaseline || showKpiCards) && (
        <>
        <div className="space-y-3 mb-4">
          {config.kpis.map(kpi => {
            const isCollapsed = collapsedKpis.has(kpi.id);
            return (
              <div key={kpi.id} className="rounded-xl border border-brand-200 bg-brand-50/20 overflow-hidden">
                <div className="flex items-center gap-3 px-4 py-3">
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-black text-slate-800">{kpi.nombre}</span>
                  </div>
                  <button type="button" onClick={() => toggleCollapse(kpi.id)} className="text-slate-400 hover:text-slate-600 p-1">
                    {isCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                  </button>
                  <button type="button" onClick={() => removeKPI(kpi.id)} className="text-slate-300 hover:text-red-400 p-1">
                    <Trash2 size={14} />
                  </button>
                </div>
                {!isCollapsed && (
                  <div className="px-4 pb-4 pt-1 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <label className="block">
                      <span className={labelClass}>Frecuencia</span>
                      <div className="relative">
                        <Clock size={12} className="absolute top-[calc(0.375rem+4px)] left-2.5 text-slate-400" />
                        <input type="text" value={kpi.frecuencia} onChange={e => updateKPI(kpi.id, 'frecuencia', e.target.value)}
                          className={`${inputClass} pl-8`} placeholder="Ej: Mensual" />
                      </div>
                    </label>
                    <label className="block">
                      <span className={labelClass}>Responsable</span>
                      <div className="relative">
                        <User size={12} className="absolute top-[calc(0.375rem+4px)] left-2.5 text-slate-400" />
                        <input type="text" value={kpi.responsable} onChange={e => updateKPI(kpi.id, 'responsable', e.target.value)}
                          className={`${inputClass} pl-8`} placeholder="Ej: Jefe de Cocina" />
                      </div>
                    </label>
                    <label className="block">
                      <span className={labelClass}>Línea Base</span>
                      <input type="text" value={kpi.lineaBase || ''} onChange={e => updateKPI(kpi.id, 'lineaBase', e.target.value)}
                        className={inputClass} placeholder="Valor actual" />
                    </label>
                    <label className="block">
                      <span className={labelClass}>Meta / Objetivo</span>
                      <input type="text" value={kpi.meta || ''} onChange={e => updateKPI(kpi.id, 'meta', e.target.value)}
                        className={inputClass} placeholder="Ej: -20% vs base" />
                    </label>
                  </div>
                )}
              </div>
            );
          })}
          {config.kpis.length === 0 && (
            <p className="text-center text-xs text-slate-400 py-6 italic">No hay KPIs activos. Añade al menos uno.</p>
          )}
        </div>
        </>
        )}

        {/* Panel añadir */}
        {showAddPanel ? (
          <div className="rounded-xl border border-dashed border-brand-300 bg-brand-50/30 p-4 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black text-brand-700 uppercase tracking-widest">Añadir KPI</span>
              <button type="button" onClick={() => { setShowAddPanel(false); setCustomKpiName(''); }} className="text-slate-400 hover:text-slate-600"><X size={14} /></button>
            </div>

            {availableCatalog.length > 0 && (
              <div>
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2">Del catálogo</p>
                <div className="flex flex-wrap gap-2">
                  {availableCatalog.map(item => (
                    <button key={item.id} type="button" onClick={() => addFromCatalog(item)}
                      className="text-[10px] font-bold px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:border-brand-400 hover:text-brand-700 hover:bg-brand-50 transition-all flex items-center gap-1.5">
                      <Plus size={10} /> {item.nombre}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* KPIs exclusivos IA */}
            <div>
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                <Cpu size={10} /> Exclusivos Sistema IA
              </p>
              <div className="flex flex-wrap gap-2">
                {KPI_IA_EXTRA.map(item => {
                  const alreadyAdded = !!config.kpis.find(k => k.id === item.id);
                  const locked = !isIA;
                  return (
                    <button key={item.id} type="button"
                      disabled={locked || alreadyAdded}
                      onClick={() => !locked && !alreadyAdded && addFromCatalog(item)}
                      title={locked ? 'Requiere Sistema IA seleccionado' : alreadyAdded ? 'Ya añadido' : ''}
                      className={`text-[10px] font-bold px-3 py-1.5 rounded-lg border transition-all flex items-center gap-1.5 ${
                        locked ? 'border-slate-100 bg-slate-50 text-slate-300 cursor-not-allowed' :
                        alreadyAdded ? 'border-violet-200 bg-violet-50 text-violet-400 cursor-default' :
                        'border-violet-200 bg-violet-50 text-violet-700 hover:border-violet-400 hover:bg-violet-100'
                      }`}>
                      <Cpu size={10} /> {item.nombre}
                      {locked && <span className="text-[8px] bg-slate-200 text-slate-400 px-1 rounded font-black">Requiere IA</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* KPI personalizado */}
            <div>
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2">KPI personalizado</p>
              <div className="flex gap-2">
                <input type="text" value={customKpiName} onChange={e => setCustomKpiName(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && addCustomKPI()}
                  placeholder="Nombre del indicador..."
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:border-brand-500 focus:outline-none placeholder:text-slate-400" />
                <button type="button" onClick={addCustomKPI} disabled={!customKpiName.trim()}
                  className="bg-brand-600 text-white px-4 py-2 rounded-lg font-black text-[10px] uppercase tracking-widest hover:bg-brand-700 disabled:opacity-40 transition-colors">
                  Añadir
                </button>
              </div>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setShowAddPanel(true)}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-dashed border-slate-300 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:border-brand-400 hover:text-brand-600 hover:bg-brand-50 transition-all">
            <Plus size={13} /> Nuevo KPI
          </button>
        )}
      </div>}

      {/* ── REPORTING + REVISIÓN ANUAL ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col h-full">
          <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest mb-4 flex items-center gap-2 pb-2 border-b border-slate-100">
            <FileBarChart size={16} className="text-brand-600" /> Reporting a Dirección
          </h3>
          <div className="space-y-4 flex-1">
            <p className="text-xs text-slate-500 font-medium">Definición de informes internos para la toma de decisiones basada en datos.</p>
            <label className="block">
              <span className={labelClass}>Frecuencia del Informe</span>
              <input type="text" value={config.reporting.frecuencia} onChange={e => updateReporting('frecuencia', e.target.value)} className={inputClass} />
            </label>
            <label className="block">
              <span className={labelClass}>Responsable Elaboración</span>
              <input type="text" value={config.reporting.responsable} onChange={e => updateReporting('responsable', e.target.value)} className={inputClass} />
            </label>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col h-full">
          <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest mb-4 flex items-center gap-2 pb-2 border-b border-slate-100">
            <RefreshCw size={16} className="text-brand-600" /> Revisión Anual del Plan
          </h3>
          <div className="space-y-4 flex-1">
            <p className="text-xs text-slate-500 leading-relaxed">
              Establecer frecuencia de revisión del plan, estrategia y seguimiento de objetivos.
            </p>
            <label className="block">
              <span className={labelClass}>Frecuencia Revisión</span>
              <input type="text" value={config.annualReview.frecuencia} onChange={e => updateReview('frecuencia', e.target.value)} className={inputClass} disabled />
            </label>
            <label className="block">
              <span className={labelClass}>Responsable Aprobación</span>
              <input type="text" value={config.annualReview.responsable} onChange={e => updateReview('responsable', e.target.value)} className={inputClass} />
            </label>
          </div>
        </div>
      </div>

    </div>

    {showReport && (
      <MonthlyReport
        registros={registros}
        areas={areas}
        hotelNombre={hotels[0]?.nombreComercial || ''}
        month={comparativaMonth}
        onClose={() => setShowReport(false)}
      />
    )}
    </>
  );
};
