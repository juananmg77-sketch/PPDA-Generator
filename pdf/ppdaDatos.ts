// Prepara el contenido del PDF del PPDA a partir del estado de la aplicación: textos limpios, «—» en lugar de ceros o vacíos, y las secciones del documento.
// No modifica el estado ni la base de datos. La maquetación (portada, cabeceras, índice) está en ppdaDocumento.ts.
import type { AppState, Area, HotelData, Objective, TeamMember } from '../types';
import type { AnexoDoc, BloqueDoc, Celda, ContextoAnexo } from './tipos.ts';
import { COLOR } from './theme.ts';
import { direccionCompuesta, fechaEs, limpio, mayusInicial, numeroOGuion, unir, vacioSiNada } from './texto.ts';
import { anexoFormacion } from './anexos/formacion.ts';
import { anexoBuffet } from './anexos/buffet.ts';
import { anexoDecision } from './anexos/decision.ts';
import { anexoDonacion } from './anexos/donacion.ts';

export interface SeccionPpda { id: string; titulo: string; bloques: BloqueDoc[] }
export interface EntradaHistorial { version: string; fecha: string; descripcion: string; autor?: string }
export interface OpcionesPpda {
  /** Estado del plan que figura en portada y pie: Borrador, En revisión o Aprobado. */
  estado?: string;
  /** Versiones guardadas (plan_history). Sin historial se muestra solo la versión actual. */
  historial?: EntradaHistorial[];
  /** Fecha de generación (por defecto, hoy). */
  fecha?: Date;
}
export interface ModeloPpda {
  meta: { titulo: string; subtitulo: string; nombre: string; razonSocial: string; codigo: string; version: string; estado: string; fecha: string; periodo: string; baseYear: string; logoCliente?: string; corporativo: boolean };
  control: BloqueDoc[];
  secciones: SeccionPpda[];
  anexos: AnexoDoc[];
}

export const TITULO_DOCUMENTO = 'Plan de Prevención de las Pérdidas y el Desperdicio Alimentario';
export const LEY = 'Ley 1/2025, de 1 de abril, de prevención de las pérdidas y el desperdicio alimentario';

const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
export const numeroAnexo = (i: number) => ROMANOS[i] ?? String(i + 1);

const si = (b: unknown) => (b ? 'Sí' : 'No');
const iniciales = (nombre: string) => (nombre.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9 ]/g, ' ').split(/\s+/).filter((p) => p.length > 1 || /\d/.test(p)).map((p) => p[0]).join('').toUpperCase().slice(0, 5) || 'HOT');
const plazo = (p: unknown, vacio = 'Continuo') => (String(p ?? '').trim() ? fechaEs(p) : vacio);
const celdaPrioridad = (p: string): Celda => (p === '1' || p === '2' || p === '3' ? { texto: p, estilo: `p${p}` as 'p1' | 'p2' | 'p3', ...(p === '1' ? { fondo: COLOR.p1.fondo } : {}) } : { texto: '—', estilo: 'gris', alinear: 'center' });

export function nombreArchivoPpda(state: AppState, fecha = new Date()): string {
  const nombre = (state.scope === 'corporate' ? state.society.razonSocial : state.hotelData.nombreComercial) || 'Plan';
  const limpioNombre = nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '').slice(0, 40) || 'Plan';
  const n = parseInt(String(state.version ?? '').replace(/\D/g, ''), 10) || 0;
  const yyyymmdd = `${fecha.getFullYear()}${String(fecha.getMonth() + 1).padStart(2, '0')}${String(fecha.getDate()).padStart(2, '0')}`;
  return `PPDA_${limpioNombre}_${yyyymmdd}_V${n}.pdf`;
}

// Etapas del diagnóstico con los mismos colores y numeración que el asistente (DiagnosisForm)
const ETAPAS_WIZARD: Array<{ clave: string; num: number; etiqueta: string; color: string; descripcion: string }> = [
  { clave: 'DIRECCI', num: 0, etiqueta: 'Dirección y estrategia', color: '#9333EA', descripcion: 'Compromisos de gestión, política PPDA y estructura organizativa' },
  { clave: 'COMPRAS', num: 1, etiqueta: 'Compras y almacenamiento', color: '#0284C7', descripcion: 'Gestión de entradas, stock y caducidades' },
  { clave: 'ALMACEN', num: 1, etiqueta: 'Compras y almacenamiento', color: '#0284C7', descripcion: 'Gestión de entradas, stock y caducidades' },
  { clave: 'PREPARA', num: 2, etiqueta: 'Preparación y producción', color: '#D97706', descripcion: 'Mermas en cocina, mise en place y aprovechamiento de subproductos' },
  { clave: 'FIN SERVICIO', num: 4, etiqueta: 'Fin de servicio / buffet', color: '#EA580C', descripcion: 'Excedentes de buffet, showcooking y snack bar' },
  { clave: 'SERVICIO', num: 3, etiqueta: 'Servicio de alimentos', color: '#059669', descripcion: 'Restos en platos, raciones y política doggy bag' },
  { clave: 'BUFFET', num: 4, etiqueta: 'Fin de servicio / buffet', color: '#EA580C', descripcion: 'Excedentes de buffet, showcooking y snack bar' },
  { clave: 'MEDICI', num: 5, etiqueta: 'Medición y control', color: '#7C3AED', descripcion: 'Sistemas de pesaje, registros e indicadores PPDA' },
  { clave: 'FORMACI', num: 6, etiqueta: 'Formación y sensibilización', color: '#0D9488', descripcion: 'Capacitación del personal y comunicación con clientes' },
  { clave: 'VALORIZ', num: 7, etiqueta: 'Valorización', color: '#16A34A', descripcion: 'Donación de excedentes y gestión de residuos orgánicos' },
];
const TINTE: Record<string, string> = {'#9333EA': '#FAF5FF', '#0284C7': '#F0F9FF', '#D97706': '#FFFBEB', '#059669': '#ECFDF5', '#EA580C': '#FFF7ED', '#7C3AED': '#F5F3FF', '#0D9488': '#F0FDFA', '#16A34A': '#F0FDF4'};
const COLORES_RESERVA = ['#0284C7', '#D97706', '#059669', '#EA580C', '#7C3AED', '#0D9488', '#16A34A', '#9333EA'];
const datosEtapa = (nombre: string, i: number) => {
  const n = nombre.toUpperCase();
  const w = ETAPAS_WIZARD.find((e) => n.includes(e.clave));
  return w ? { num: w.num, color: w.color, descripcion: w.descripcion } : { num: i + 1, color: COLORES_RESERVA[i % COLORES_RESERVA.length], descripcion: '' };
};

const activos = (st: AppState): Objective[] => (st.objectives ?? []).filter((o) => o.selected);

function tablaZonas(areas: Area[]): BloqueDoc {
  if (!areas.length) return { k: 'tabla', cab: ['Zona', 'Tipo de servicio', 'Buffet', 'Capacidad', 'Punto de pesaje', 'Sistema de pesaje'], filas: [[{ texto: 'No se han definido zonas.', estilo: 'gris', span: 6 }]] };
  return { k: 'tabla', cab: ['Zona', 'Tipo de servicio', 'Buffet', 'Capacidad', 'Punto de pesaje', 'Sistema de pesaje'], anchos: ['*', 80, 38, 46, 50, 100], alinear: ['left', 'left', 'center', 'center', 'center', 'left'],
    filas: areas.map((a) => [mayusInicial(limpio(a.nombre)), mayusInicial(limpio(a.tipoServicio)), si(a.esBuffet), numeroOGuion(a.capacidad), si(a.tienePuntoPesaje), a.tienePuntoPesaje ? limpio(a.tipoSistemaPesaje) : '—']) };
}

function tablaEquipo(team: TeamMember[]): BloqueDoc {
  const cab = ['Nombre', 'Cargo', 'Departamento', 'Función PPDA', 'Contacto'];
  if (!team.some((t) => vacioSiNada(t.nombre) || vacioSiNada(t.cargo))) return { k: 'tabla', cab, filas: [[{ texto: 'Pendiente de designar', estilo: 'gris', span: 5 }]] };
  return { k: 'tabla', cab, anchos: [86, 72, 70, '*', 92], filas: team.filter((t) => vacioSiNada(t.nombre) || vacioSiNada(t.cargo) || vacioSiNada(t.departamento)).map((t) => [limpio(t.nombre), limpio(t.cargo), limpio(t.departamento), limpio(t.funcion), unir([t.email, t.telefono], '\n')]) };
}

function puntosPesaje(st: AppState): Array<{ centro: string; area: Area }> {
  if (st.scope === 'corporate') return (st.hotels ?? []).flatMap((h) => (h.areas ?? []).filter((a) => a.tienePuntoPesaje).map((a) => ({ centro: limpio(h.nombreComercial), area: a })));
  return (st.areas ?? []).filter((a) => a.tienePuntoPesaje).map((a) => ({ centro: '', area: a }));
}

const AVANCE = (o: Objective, anio: number) => o.trackingHistory?.[anio];
const aniosDelPlan = (st: AppState): number[] => {
  const m = String(st.periodoPlan ?? '').match(/(\d{4})\D+(\d{4})/);
  const lista = m ? Array.from({ length: Math.max(0, Number(m[2]) - Number(m[1]) + 1) }, (_, i) => Number(m[1]) + i) : [];
  const conDatos = activos(st).flatMap((o) => Object.keys(o.trackingHistory ?? {}).map(Number));
  return Array.from(new Set([...lista, ...conDatos, st.currentTrackingYear].filter((x) => Number.isFinite(x) && x > 2000))).sort();
};

/** Un objetivo como bloque del documento. */
const bloqueObjetivo = (o: Objective, color?: string): BloqueDoc => ({ k: 'objetivo', codigo: limpio(o.codigo), descripcion: limpio(o.descripcion), meta: limpio(o.meta), plazo: plazo(o.plazo), responsable: limpio(o.responsable), acciones: (o.actions ?? []).map((a) => [limpio(a.codigo), limpio(a.descripcion), limpio(a.responsable), plazo(a.plazo, '—')]), ...(color ? { color } : {}) });

// Fases del plan a las que pertenecen los objetivos estándar (OE1–OE14), con los colores y nombres de las etapas del asistente
const FASES_OBJETIVOS: Array<{ desde: number; hasta: number; num: number; nombre: string; descripcion: string; color: string }> = [
  { desde: 1, hasta: 3, num: 1, nombre: 'Compras y almacenamiento', descripcion: 'Gestión de entradas, stock y caducidades', color: '#0284C7' },
  { desde: 4, hasta: 5, num: 2, nombre: 'Preparación y producción', descripcion: 'Mermas en cocina, mise en place y aprovechamiento de subproductos', color: '#D97706' },
  { desde: 6, hasta: 9, num: 3, nombre: 'Servicio de alimentos', descripcion: 'Restos en platos, raciones y política doggy bag', color: '#059669' },
  { desde: 10, hasta: 11, num: 5, nombre: 'Medición y control', descripcion: 'Sistemas de pesaje, registros e indicadores PPDA', color: '#7C3AED' },
  { desde: 12, hasta: 12, num: 6, nombre: 'Formación y sensibilización', descripcion: 'Capacitación del personal y comunicación con clientes', color: '#0D9488' },
  { desde: 13, hasta: 14, num: 7, nombre: 'Valorización', descripcion: 'Donación de excedentes y gestión de residuos orgánicos', color: '#16A34A' },
];

/** Agrupa los objetivos por fase del plan (como en el asistente). Si ninguno es un objetivo estándar, se muestran seguidos y sin grupos. */
function agruparObjetivos(objs: Objective[]): BloqueDoc[] {
  const fase = (o: Objective) => { const n = Number(/^OE(\d+)$/i.exec(limpio(o.codigo))?.[1]); return FASES_OBJETIVOS.find((f) => n >= f.desde && n <= f.hasta); };
  if (!objs.some(fase)) return objs.map((o) => bloqueObjetivo(o));
  const salida: BloqueDoc[] = [];
  for (const f of FASES_OBJETIVOS) {
    const del = objs.filter((o) => fase(o) === f);
    if (!del.length) continue;
    salida.push({ k: 'banda', titulo: `Etapa ${f.num} · ${f.nombre}`, subtitulo: f.descripcion, fondo: TINTE[f.color], color: f.color }, ...del.map((o) => bloqueObjetivo(o, f.color)));
  }
  const otros = objs.filter((o) => !fase(o));
  if (otros.length) salida.push({ k: 'banda', titulo: 'Otros objetivos', fondo: COLOR.fondo, color: COLOR.gris }, ...otros.map((o) => bloqueObjetivo(o)));
  return salida;
}

export function construirModeloPpda(st: AppState, op: OpcionesPpda = {}): ModeloPpda {
  const corp = st.scope === 'corporate';
  const fechaDoc = op.fecha ?? new Date();
  const fecha = fechaEs(fechaDoc);
  const nombre = limpio(corp ? st.society.razonSocial : st.hotelData.nombreComercial);
  const razonSocial = limpio(corp ? 'Plan corporativo' : st.hotelData.razonSocial);
  const version = vacioSiNada(st.version) || '—';
  const estado = op.estado ?? (vacioSiNada(st.version) ? 'En revisión' : 'Borrador');
  const periodo = limpio(st.periodoPlan);
  const responsablePlan = limpio((st.team ?? []).find((t) => t.id === 'cal')?.nombre || st.consultor || 'No asignado');
  const objs = activos(st);
  const acciones = objs.reduce((t, o) => t + (o.actions?.length ?? 0), 0);
  const directivo = (st.team ?? []).find((t) => t.id === 'dir');

  const meta: ModeloPpda['meta'] = {
    titulo: TITULO_DOCUMENTO, subtitulo: `Conforme a la Ley 1/2025`, nombre, razonSocial,
    codigo: `PPDA-${iniciales(nombre)}-${vacioSiNada(st.baselineYear) || fechaDoc.getFullYear()}`, version, estado, fecha, periodo, baseYear: limpio(st.baselineYear),
    logoCliente: vacioSiNada(st.hotelData?.logo) || undefined, corporativo: corp,
  };

  // ── Control de versiones
  const hist = (op.historial ?? []).slice().sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
  const control: BloqueDoc[] = [
    { k: 'tabla', cab: ['Versión', 'Fecha', 'Descripción del cambio', 'Elaborado por'], anchos: [50, 60, '*', 100],
      filas: hist.length ? hist.map((h) => [limpio(h.version), fechaEs(h.fecha), limpio(h.descripcion), limpio(h.autor || st.consultor)]) : [[version, fecha, 'Versión actual del documento', limpio(st.consultor)]] },
    { k: 'caja', titulo: 'Confidencialidad', destacada: true, bloques: [{ k: 'p', texto: 'Este documento es propiedad de HS CONSULTING GROUP y contiene información confidencial destinada exclusivamente al cliente identificado en la portada. Queda prohibida su reproducción, distribución o comunicación pública sin autorización expresa y por escrito de HS CONSULTING GROUP.' }] },
  ];

  const kpisBase = (corp && st.measurementConfig?.kpisPorHotel && Object.values(st.measurementConfig.kpisPorHotel)[0]) || st.measurementConfig?.kpis || [];

  // ── 2. Identificación y alcance
  const hotelFicha = (h: HotelData): BloqueDoc => ({ k: 'ficha', filas: [['Razón social', limpio(h.razonSocial)], ['Nombre comercial', limpio(h.nombreComercial)], ['CIF', limpio(h.cif)], ['Dirección', direccionCompuesta(h)], ['Categoría', limpio(h.categoria)], ['Habitaciones', numeroOGuion(h.numHabitaciones)], ['Empleados', numeroOGuion(h.numEmpleados)], ['Periodo y año base', `${periodo} (línea base: ${limpio(st.baselineYear)})`], ['Responsable del plan', responsablePlan], ['Capacidad máxima (pax)', numeroOGuion(h.capacidadMax)]] });
  const ident: SeccionPpda = { id: '2', titulo: corp ? 'Identificación de la sociedad y alcance' : 'Identificación del establecimiento', bloques: corp ? [
    { k: 'ficha', filas: [['Razón social (sociedad matriz)', limpio(st.society.razonSocial)], ['CIF', limpio(st.society.cif)], ['Dirección fiscal', direccionCompuesta(st.society)], ['Alcance', `Corporativo (${(st.hotels ?? []).length} centros)`], ['Periodo y año base', `${periodo} (línea base: ${limpio(st.baselineYear)})`], ['Responsable del plan', responsablePlan]] },
    { k: 'h2', texto: 'Centros asociados al plan' },
    { k: 'tabla', cab: ['Nombre comercial', 'Ubicación', 'Habitaciones', 'Capacidad (pax)', 'Empleados'], anchos: ['*', 120, 56, 62, 54], alinear: ['left', 'left', 'center', 'center', 'center'], filas: (st.hotels ?? []).map((h) => [limpio(h.nombreComercial), unir([h.municipio, h.provincia ? `(${vacioSiNada(h.provincia)})` : ''], ' '), numeroOGuion(h.numHabitaciones), numeroOGuion(h.capacidadMax), numeroOGuion(h.numEmpleados)]) },
    ...(st.hotels ?? []).flatMap((h): BloqueDoc[] => [{ k: 'h2', texto: `Puntos de servicio · ${limpio(h.nombreComercial)}` }, tablaZonas(h.areas ?? [])]),
  ] : [
    hotelFicha(st.hotelData),
    { k: 'h2', texto: 'Puntos de servicio' },
    tablaZonas(st.areas ?? []),
  ] };

  // ── 3. Equipo y compromiso
  const equipos: BloqueDoc[] = corp && (st.hotels ?? []).some((h) => (h.team ?? []).length)
    ? (st.hotels ?? []).flatMap((h): BloqueDoc[] => [{ k: 'h2', texto: limpio(h.nombreComercial) }, tablaEquipo(h.team ?? [])])
    : [tablaEquipo(st.team ?? [])];
  const equipo: SeccionPpda = { id: '3', titulo: 'Equipo responsable', bloques: [
    ...equipos,
    { k: 'caja', titulo: 'Compromiso de la Dirección', destacada: true, bloques: [{ k: 'p', texto: `La Dirección de **${nombre}** y todo el equipo responsable manifiestan su firme compromiso con la implementación y seguimiento de este Plan de Prevención. Se garantiza la asignación de los recursos necesarios para alcanzar los objetivos y metas de reducción definidos, integrando la cultura de "Desperdicio Cero" en la operativa diaria y promoviendo la mejora continua del sistema.` }] },
    { k: 'firmas', izquierda: { titulo: 'Por la Dirección del establecimiento', nombre: limpio(directivo?.nombre), cargo: limpio(directivo?.cargo || 'Dirección'), firma: vacioSiNada(st.directorSignature) || undefined }, derecha: { titulo: 'Por HS Consulting Group', nombre: limpio(st.consultor), cargo: 'Consultor', firma: vacioSiNada(st.consultantSignature) || undefined } },
  ] };

  // ── 4. Jerarquía de prioridades
  const NIVELES: Array<[string, string, string]> = [['1', 'Prevención', 'Evitar generación de excedentes: planificación, compras ajustadas, formación.'], ['2', 'Donación', 'Redistribución para consumo humano: Banco de Alimentos, ONG, Too Good To Go.'], ['3', 'Alimentación animal', 'Destino a fabricación de piensos (marco regulatorio Orden APM 189/2018).'], ['4', 'Subproductos', 'Empleo en otra industria como materia prima (ej. compostaje industrial).'], ['5', 'Valorización', 'Compostaje in-situ, biogás, valorización energética.'], ['6', 'Eliminación', 'Vertedero (última opción, solo cuando no sea posible otra).']];
  const jerarquia: SeccionPpda = { id: '1', titulo: 'Jerarquía de prioridades', bloques: [
    { k: 'p', texto: 'Conforme al artículo 5 de la Ley 1/2025, todas las actuaciones se rigen por la siguiente jerarquía de prioridades, que debe aplicarse en el orden indicado:' },
    { k: 'tabla', cab: ['Nvl', 'Prioridad', 'Descripción'], cabOscura: true, anchos: [40, 110, '*'], alinear: ['center', 'left', 'left'],
      filas: NIVELES.map(([n, p, d], i): Celda[] => {
        const fondo = i === 0 ? COLOR.verdeFila : i % 2 === 1 ? COLOR.blanco : COLOR.fondo;
        const verde = i < 2; const ultimo = i === 5;
        return [{ texto: n, estilo: 'nivel', fondo: ['#047857', '#059669', '#10B981', '#34D399', '#6EE7B7', '#CBD5E1'][i], color: i >= 4 ? '#334155' : '#FFFFFF' }, { texto: p.toUpperCase(), estilo: 'negrita', fondo, color: verde ? COLOR.verdeTexto : ultimo ? COLOR.gris2 : COLOR.texto }, { texto: d, fondo, color: ultimo ? COLOR.gris2 : COLOR.texto }];
      }) },
  ] };

  // ── 5. Diagnóstico
  const dx = st.diagnosisData ?? [];
  const generan = dx.filter((d) => d.genera);
  const etapas = Array.from(new Set(generan.map((d) => limpio(d.etapa))));
  const tablasDx: BloqueDoc[] = etapas.map((e, i): BloqueDoc => {
    const de = datosEtapa(e, i);
    const filas = generan.filter((d) => limpio(d.etapa) === e).map((d): Array<string | Celda> => { const rojo = d.prioridad === '1' ? { fondo: COLOR.p1.fondo } : {}; return [{ texto: limpio(d.elemento), estilo: 'negrita', ...rojo }, { texto: limpio(d.causa), ...rojo }, celdaPrioridad(d.prioridad)]; });
    return { k: 'tabla', cab: ['Elemento', 'Situación observada', 'Prioridad'], anchos: [140, '*', 52], alinear: ['left', 'left', 'center'], filas,
      banda: { texto: `ETAPA ${de.num} · ${e.toUpperCase()}${de.descripcion ? `  —  ${de.descripcion}` : ''}`, estilo: 'grupo', span: 3, fondo: de.color, color: '#FFFFFF' },
      ...(i === etapas.length - 1 ? { pie: 'Prioridad: 1 = crítica · 2 = media · 3 = baja.' } : {}) };
  });
  const sinGenerar = dx.filter((d) => !d.genera);
  const diagnostico: SeccionPpda = { id: '4', titulo: 'Diagnóstico de situación', bloques: [
    ...(tablasDx.length ? tablasDx : [{ k: 'tabla' as const, cab: ['Elemento', 'Situación observada', 'Prioridad'], anchos: [140, '*', 52] as Array<number | '*'>, filas: [[{ texto: 'No se han registrado puntos de generación significativos.', estilo: 'gris' as const, span: 3 }]] }]),
    ...(sinGenerar.length ? [{ k: 'h2' as const, texto: 'Elementos evaluados sin generación relevante' }, { k: 'tabla' as const, cab: ['Etapa', 'Elemento'], anchos: [150, '*'] as Array<number | '*'>, filas: sinGenerar.map((d) => [limpio(d.etapa), limpio(d.elemento)]) }] : []),
  ] };

  // ── 6. Objetivos y plan de acción
  const objetivosSec: SeccionPpda = { id: '5', titulo: 'Plan de acción (objetivos SMART)', bloques: objs.length ? [
    ...agruparObjetivos(objs),
  ] : [{ k: 'p', texto: 'Todavía no se han seleccionado objetivos.' }] };

  // ── 7. Medición y control
  const mc = st.measurementConfig;
  const TIPOS_MED: Record<string, string> = { bascula: 'Báscula', ia: 'Inteligencia artificial', p1: 'Campañas de pesaje (P1)', p3: 'Cubo calibrado (P3)' };
  const met = mc?.metodologia;
  const pesaje = puntosPesaje(st);
  const kpiTabla = (ks: typeof kpisBase): BloqueDoc => ({ k: 'tabla', cab: ['Indicador', 'Línea base', 'Frecuencia', 'Responsable'], anchos: ['*', 90, 70, 90], filas: ks.filter((k) => k.selected).length ? ks.filter((k) => k.selected).map((k) => [limpio(k.nombre), limpio(k.lineaBase), limpio(k.frecuencia), limpio(k.responsable)]) : [[{ texto: 'Sin indicadores seleccionados.', estilo: 'gris', span: 4 }]] });
  const medicion: SeccionPpda = { id: '6', titulo: 'Sistema de medición y control', bloques: [
    ...(met ? [{ k: 'h2' as const, texto: 'Metodología de medición' }, { k: 'ficha' as const, filas: ([['Sistema', TIPOS_MED[met.tipo] ?? limpio(met.tipo)], ['Sistema concreto', unir([met.sistemaIANombre || met.sistemaIA])], ['Cobertura', limpio(met.coberturaIA)], ['Responsable', limpio(met.responsable)]] as Array<[string, string]>) }] : []),
    { k: 'h2', texto: 'Indicadores clave (KPI)' },
    ...(corp && mc?.kpisPorHotel && Object.keys(mc.kpisPorHotel).length ? Object.entries(mc.kpisPorHotel).flatMap(([h, ks]): BloqueDoc[] => [{ k: 'h3', texto: limpio(h) }, kpiTabla(ks)]) : [kpiTabla(mc?.kpis ?? [])]),
    { k: 'h2', texto: 'Puntos de pesaje' },
    pesaje.length ? { k: 'tabla', cab: [...(corp ? ['Centro'] : []), 'Zona', 'Sistema', 'Frecuencia / configuración', 'Responsable'], filas: pesaje.map(({ centro, area }) => {
      const m = area.medicion ?? {}; const p1 = area.tipoSistemaPesaje?.includes('P1'); const p3 = area.tipoSistemaPesaje?.includes('P3');
      const frec = p1 ? unir([m.frecuenciaCampana, m.duracionCampana], ' · ') : limpio(m.frecuencia);
      const det = p3 ? unir([m.volumenCubo && `Cubo: ${m.volumenCubo}`, m.factorDensidad && `Densidad: ${m.factorDensidad}`, m.incertidumbre && `±${m.incertidumbre}`], ' · ') : (m.categoriasPesaje?.length ? m.categoriasPesaje.join(', ') : '');
      return [...(corp ? [centro] : []), mayusInicial(limpio(area.nombre)), limpio(area.tipoSistemaPesaje || 'Báscula tradicional'), unir([frec === '—' ? '' : frec, det], '\n'), limpio(m.responsable)];
    }) } : { k: 'p', texto: 'No hay puntos de pesaje definidos.' },
    { k: 'h2', texto: 'Procesos de reporte y revisión' },
    { k: 'tabla', cab: ['Proceso', 'Frecuencia', 'Responsable'], anchos: ['*', 120, 140] as Array<number | '*'>, filas: [['Informe a la Dirección', limpio(mc?.reporting?.frecuencia), limpio(mc?.reporting?.responsable)], ['Revisión anual del plan', limpio(mc?.annualReview?.frecuencia), limpio(mc?.annualReview?.responsable)]] },
  ] };

  // ── 8. Seguimiento y revisión
  const anios = aniosDelPlan(st);
  const filasAnio = anios.map((a) => {
    const conSeg = objs.filter((o) => AVANCE(o, a));
    const av = conSeg.map((o) => Number(AVANCE(o, a)!.globalProgress)).filter((x) => Number.isFinite(x));
    const media = av.length ? Math.round(av.reduce((t, x) => t + x, 0) / av.length) : null;
    return [String(a), a === st.currentTrackingYear ? 'En curso' : '—', conSeg.length ? String(conSeg.length) : '—', media == null ? '—' : `${media} %`];
  });
  const T = ['t1', 't2', 't3', 't4'] as const;
  const detalleSeg: BloqueDoc[] = anios.flatMap((a) => objs.filter((o) => AVANCE(o, a) && o.actions.length).flatMap((o): BloqueDoc[] => {
    const tr = AVANCE(o, a)!;
    const con = o.actions.filter((ac) => { const x = tr.actions?.[ac.id]; return x && (T.some((q) => x[q]?.cumple || vacioSiNada(x[q]?.evidencia)) || vacioSiNada(x.notes) || (x.status && x.status !== 'open')); });
    if (!con.length) return [];
    const ETIQ: Record<string, string> = { open: 'En curso', t1: 'Completado T1', t2: 'Completado T2', t3: 'Completado T3', t4: 'Completado T4' };
    return [{ k: 'h3', texto: `${limpio(o.codigo)} · ${limpio(o.descripcion)} (${a})` }, { k: 'tabla', cab: ['Acción', 'Estado', 'T1', 'T2', 'T3', 'T4', 'Comentarios'], anchos: ['*', 62, 22, 22, 22, 22, 110], alinear: ['left', 'left', 'center', 'center', 'center', 'center', 'left'],
      filas: con.map((ac) => { const x = tr.actions[ac.id]; return [`**${limpio(ac.codigo)}** ${limpio(ac.descripcion)}`, ETIQ[x.status ?? 'open'] ?? 'En curso', ...T.map((q) => (x[q]?.cumple ? '✓' : '—')), limpio(x.notes)]; }),
      pie: tr.globalNotes ? `Notas generales: ${limpio(tr.globalNotes)}` : undefined }];
  }));
  const seguimiento: SeccionPpda = { id: '7', titulo: 'Seguimiento operativo y revisión del plan', bloques: [
    { k: 'p', texto: 'El plan se revisa de forma continua para comprobar que las medidas se ejecutan y que los objetivos de reducción se alcanzan:' },
    { k: 'lista', items: ['**Seguimiento trimestral** de los objetivos y de las acciones, con su evidencia (registros de pesaje, actas, formación impartida).', '**Revisión anual** del plan por la Dirección y el equipo responsable, con el informe de resultados del año.', '**Actualización del plan** cuando se produzcan cambios relevantes en la actividad, en los servicios, en las instalaciones o en la normativa.'] },
    { k: 'h2', texto: 'Seguimiento por años' },
    { k: 'tabla', cab: ['Año', 'Estado', 'Objetivos con seguimiento', 'Avance global'], anchos: [50, 80, '*', 80], alinear: ['left', 'left', 'center', 'center'], filas: filasAnio.length ? filasAnio : [[{ texto: 'Sin años de seguimiento.', estilo: 'gris', span: 4 }]], pie: 'El avance global es la media del avance registrado en cada objetivo; «—» indica que aún no hay seguimiento registrado.' },
    ...(detalleSeg.length ? [{ k: 'h2' as const, texto: 'Seguimiento operativo de acciones' }, ...detalleSeg] : []),
  ] };

  // ── Anexos
  const ctx: ContextoAnexo = { state: st, nombre, razonSocial, fecha, version, responsablePlan };
  const anexos: AnexoDoc[] = [anexoFormacion(ctx), anexoBuffet(ctx), anexoDecision(ctx), anexoDonacion(ctx)];

  // ── 9. Documentación anexa
  const anexa: SeccionPpda = { id: '8', titulo: 'Documentación anexa', bloques: [
    { k: 'p', texto: 'Se adjunta la siguiente documentación como parte integral de este Plan:' },
    { k: 'tabla', cab: ['Anexo', 'Título', 'Código'], anchos: [56, '*', 100], filas: anexos.map((a, i) => [{ texto: `Anexo ${numeroAnexo(i)}`, estilo: 'negrita' }, limpio(a.titulo), limpio(a.codigo)]) },
    ...(st.hotelData?.hasDonationProtocol ? [{ k: 'nota' as const, texto: 'El establecimiento dispone además de su propio protocolo de donación, que se conserva como documento independiente y no se reproduce en este plan.' }] : []),
  ] };

  return { meta, control, secciones: [jerarquia, ident, equipo, diagnostico, objetivosSec, medicion, seguimiento, anexa], anexos };
}
