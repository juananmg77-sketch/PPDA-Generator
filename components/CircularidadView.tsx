// Plan de Circularidad (Ley 3/2022 Illes Balears) · HS GREEN. Biblioteca de planes guardados en la base (circ_planes) y un ejemplo de demostración que vive en el navegador (localStorage).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Building2, Settings, Gauge, ListChecks, ClipboardCheck, Scale, FileCheck, LayoutDashboard, Plus, Trash2, CheckCircle2, AlertTriangle, Printer, Download, RotateCcw, Lock, Unlock, TrendingUp, TrendingDown, Minus, Loader2, X, CloudDownload, Flame, Search } from 'lucide-react';
import { ImportarHsManagerCircularidadModal } from './ImportarHsManagerCircularidadModal';
import { ImportarHuellaCircularidadModal } from './ImportarHuellaCircularidadModal';
import { centroDesdeHotel, organizacionDesdeHotel } from '../huella/hotelesSuite';
import type { HotelSuite } from '../huella/hotelesSuite';
import { AREAS, CATEGORIAS_HOTEL, INDICADORES, MEDIDAS, ORDEN_AREAS, REQUISITOS, tablaCamas } from '../circularidad/catalogo';
import type { Area, CategoriaHotel, EstadoReq } from '../circularidad/catalogo';
import { TRIMESTRES, camas, completitud, cumplimiento, evolucion, nombreArea, progresoAccion, progresoObjetivo, progresoPlan, progresoPorArea, resumenCumplimiento, valorIndicador, vacioSeg } from '../circularidad/plan';
import type { Objetivo, Plan } from '../circularidad/plan';
import { planDemo } from '../circularidad/demo';
import { construirInformeCirculardad } from '../circularidad/informe';
import { informeAHtml } from '../huella/informeHtml';
import type { Accion } from '../circularidad/plan';
import { TIPOS_REGISTRO } from '../circularidad/plan';
import type { TipoRegistro } from '../circularidad/plan';
import { construirInformeRevision } from '../circularidad/revision';
import { FUNCIONES_PLAN, FUNCION_RESPONSABLE, migrarPlan, miembroVacio, planVacio, responsableDelPlan } from '../circularidad/plan';
import { circularidadService } from '../services/circularidadService';
import type { FilaPlan } from '../services/circularidadService';
import { huellaService } from '../services/huellaService';
import type { Organizacion } from '../services/huellaService';

type Pestana = 'resumen' | 'indicadores' | 'plan' | 'seguimiento' | 'cumplimiento' | 'informe';
const CLAVE = 'hsgreen-circularidad-demo-v1';
const CLAVE_BORRADOR = 'hsgreen-circularidad-borrador-v1';
const HOY = new Date().toISOString().slice(0, 10);

const card = 'bg-white rounded-2xl border border-slate-200 p-5 shadow-sm';
const input = 'w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:bg-slate-50 disabled:text-slate-500';
const btn = 'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors disabled:opacity-50';
const btnP = `${btn} bg-brand-600 text-white hover:bg-brand-700`;
const btnS = `${btn} bg-slate-100 text-slate-700 hover:bg-slate-200`;
const nf = (v: number | undefined, d = 0) => (v === undefined ? '—' : v.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d }));
const pc = (x: number) => `${Math.round(x * 100)} %`;

function cargar(): Plan {
  try {
    const s = localStorage.getItem(CLAVE);
    if (s) {
      // Ejemplos guardados antes de existir el valor objetivo: se completa desde el ejemplo vigente.
      const p = JSON.parse(s) as Plan; const base = planDemo();
      return { ...p, objetivos: p.objetivos.map((o) => (o.metaValor === undefined ? { ...o, metaValor: base.objetivos.find((b) => b.id === o.id)?.metaValor } : o)) };
    }
  } catch { /* sin almacenamiento */ }
  return planDemo();
}

const Campo: React.FC<{ etiqueta: string; children: React.ReactNode; ancho?: boolean }> = ({ etiqueta, children, ancho }) => (
  <label className={`text-xs font-semibold text-slate-700 ${ancho ? 'md:col-span-2' : ''}`}>{etiqueta}<div className="mt-1">{children}</div></label>
);
const Barra: React.FC<{ valor: number; color?: string }> = ({ valor, color = '#00BF46' }) => (
  <div className="h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuenow={Math.round(valor * 100)} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full" style={{ width: `${Math.round(valor * 100)}%`, background: color }} /></div>
);
const Tendencia: React.FC<{ t: string }> = ({ t }) => t === 'mejora' ? <span className="inline-flex items-center gap-1 text-green-700 text-xs font-semibold"><TrendingUp size={13} /> Mejora</span>
  : t === 'empeora' ? <span className="inline-flex items-center gap-1 text-red-700 text-xs font-semibold"><TrendingDown size={13} /> Empeora</span>
  : t === 'igual' ? <span className="inline-flex items-center gap-1 text-slate-600 text-xs font-semibold"><Minus size={13} /> Igual</span> : <span className="text-xs text-slate-400">—</span>;

const ESTADOS: Array<[EstadoReq, string, string]> = [['cumple', 'Cumple', 'bg-green-100 text-green-800'], ['parcial', 'Parcial', 'bg-amber-100 text-amber-800'], ['no', 'No cumple', 'bg-red-100 text-red-800'], ['na', 'No aplica', 'bg-slate-100 text-slate-600'], ['pendiente', 'Pendiente', 'bg-slate-100 text-slate-700']];

type Guardado = 'guardado' | 'guardando' | 'error';
const Editor: React.FC<{ plan0: Plan; organizacionId?: string; demo: boolean; claveLocal?: string; etiqueta?: string; onSalir: () => void; currentUser: string; onGuardar?: (p: Plan) => Promise<void> }> = ({ plan0, organizacionId, demo, claveLocal, etiqueta, onSalir, currentUser, onGuardar }) => {
  const onBack = onSalir;
  const [plan, setPlan] = useState<Plan>(() => migrarPlan(plan0));
  const [guardado, setGuardado] = useState<Guardado>('guardado');
  const [errorGuardar, setErrorGuardar] = useState('');
  const sucio = useRef(false);
  const ultimo = useRef(plan0);
  const [tab, setTab] = useState<Pestana>('resumen');
  const aniosDatos = useMemo(() => Object.keys(plan.datos).map(Number).sort((a, b) => a - b), [plan.datos]);
  const [anio, setAnio] = useState<number>(() => aniosDatos[aniosDatos.length - 1] ?? Math.min(Math.max(new Date().getFullYear(), plan0.ficha.vigenciaDesde), plan0.ficha.vigenciaHasta));
  const [modalMedida, setModalMedida] = useState(false);
  const [config, setConfig] = useState(false);
  const volcar = async (p: Plan) => {
    if (demo) { try { localStorage.setItem(claveLocal ?? CLAVE, JSON.stringify(p)); } catch { /* ignorar */ } sucio.current = false; return; }
    setGuardado('guardando');
    try { await onGuardar!(p); if (ultimo.current === p) { sucio.current = false; setGuardado('guardado'); setErrorGuardar(''); } }
    catch (e) { setGuardado('error'); setErrorGuardar(e instanceof Error ? e.message : String(e)); }
  };
  useEffect(() => {
    ultimo.current = plan;
    if (!sucio.current) return;
    const t = setTimeout(() => { void volcar(plan); }, demo ? 0 : 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan]);
  const cambiar = (f: (p: Plan) => Plan) => { sucio.current = true; setPlan((p) => f(p)); };
  const salir = async () => {
    if (!demo && sucio.current) { await volcar(ultimo.current); if (sucio.current && !confirm('No se ha podido guardar el último cambio. ¿Salir de todos modos?')) return; }
    onSalir();
  };

  const aniosOpc = useMemo(() => {
    const s = new Set<number>(aniosDatos);
    for (let a = plan.ficha.vigenciaDesde; a <= plan.ficha.vigenciaHasta; a++) s.add(a);
    if (s.size === 0) s.add(anio);
    return [...s].sort((a, b) => a - b);
  }, [aniosDatos, anio, plan.ficha.vigenciaDesde, plan.ficha.vigenciaHasta]);
  useEffect(() => {
    if (!aniosOpc.includes(anio)) setAnio(aniosOpc[aniosOpc.length - 1]);
  }, [aniosOpc, anio]);
  const filasC = useMemo(() => cumplimiento(plan, HOY), [plan]);
  const rc = resumenCumplimiento(filasC);
  const cerradoAnio = !!plan.seguimiento[anio]?.cerrado;

  const nav: Array<{ k: Pestana; nombre: string; icono: React.ReactNode; badge?: number }> = [
    { k: 'resumen', nombre: 'Resumen', icono: <LayoutDashboard size={17} /> },
    { k: 'plan', nombre: 'Plan de acción', icono: <ListChecks size={17} /> },
    { k: 'seguimiento', nombre: 'Seguimiento', icono: <ClipboardCheck size={17} /> },
    { k: 'indicadores', nombre: 'Indicadores', icono: <Gauge size={17} /> },
    { k: 'cumplimiento', nombre: 'Cumplimiento legal', icono: <Scale size={17} />, badge: rc.alertas },
    { k: 'informe', nombre: 'Informe', icono: <FileCheck size={17} /> },
  ];
  const titulos: Record<Pestana, [string, string]> = {
    resumen: ['Resumen del plan', 'Estado del plan de circularidad, avance del plan de acción y cumplimiento legal.'],
    indicadores: ['Evaluación circular', 'Indicadores por área prioritaria; se recalculan cada año.'],
    plan: ['Plan de acción', 'Objetivos medibles y acciones con responsable, recursos y plazo (renovable cada 5 años).'],
    seguimiento: ['Seguimiento trimestral', 'Marque cada trimestre cumplido y adjunte la evidencia; cierre el año al terminar.'],
    cumplimiento: ['Cumplimiento legal', 'Requisitos obligatorios con su fecha de exigibilidad.'],
    informe: ['Informe del plan', 'Documento del plan de circularidad listo para entregar.'],
  };

  const selectorAnio = (
    <label className="text-xs font-semibold text-slate-700 inline-flex items-center gap-2">Año
      <select className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm bg-white" value={anio} onChange={(e) => setAnio(Number(e.target.value))} aria-label="Año de evaluación">{aniosOpc.map((a) => <option key={a} value={a}>{a}</option>)}</select>
    </label>
  );

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col md:flex-row font-sans text-slate-900">
      <aside className="md:w-60 flex-shrink-0 flex flex-col md:border-r border-white/70" style={{ background: 'rgba(255,255,255,.66)', WebkitBackdropFilter: 'blur(14px) saturate(1.2)', backdropFilter: 'blur(14px) saturate(1.2)', color: '#00093D' }}>
        <div className="flex items-center gap-2 px-3 pt-4 pb-2">
          <button onClick={() => void salir()} className="p-1.5 rounded-lg hover:bg-white/70" title="Volver a la biblioteca" aria-label="Volver a la biblioteca de planes"><ArrowLeft size={17} /></button>
          <img src="/logo-hsgreen-recortado.png" alt="HS GREEN · Environment & Sustainability" className="h-10 w-auto object-contain" />
        </div>
        <p className="px-4 pb-3 text-[11px] font-semibold tracking-wide uppercase" style={{ color: 'rgba(0,9,61,.6)' }}>Plan de circularidad</p>
        <nav className="flex md:flex-col gap-0.5 px-2 pb-3 overflow-x-auto md:overflow-visible" role="tablist" aria-label="Secciones">
          {nav.map((n) => (
            <button key={n.k} role="tab" aria-selected={tab === n.k} onClick={() => setTab(n.k)}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm whitespace-nowrap transition-colors ${tab === n.k ? 'text-white font-semibold' : 'hover:bg-white/60'}`}
              style={tab === n.k ? { background: '#0002C9' } : { color: '#00093D' }}>
              {n.icono} <span>{n.nombre}</span>
              {!!n.badge && <span className="ml-auto text-[10px] font-bold px-1.5 rounded-full text-white" style={{ background: '#F9416D' }}>{n.badge}</span>}
            </button>
          ))}
        </nav>
        <div className="hidden md:block mt-auto px-4 py-4 border-t" style={{ borderColor: 'rgba(0,9,61,.12)' }}>
          {demo && <button className="text-[11px] font-semibold underline mb-3 inline-flex items-center gap-1" style={{ color: 'rgba(0,9,61,.75)' }} onClick={() => { if (confirm(claveLocal ? '¿Empezar de nuevo? Se vaciará este borrador.' : '¿Restablecer el ejemplo? Se perderán los cambios de esta demostración.')) { sucio.current = true; setPlan(claveLocal ? planVacio({ establecimiento: '' }) : planDemo()); } }}><RotateCcw size={11} /> {claveLocal ? 'Empezar de nuevo' : 'Restablecer ejemplo'}</button>}
          <img src="/logo-hs-group.png" alt="HS Consulting Group" className="h-9 w-auto object-contain" />
          <p className="text-[11px] mt-2 truncate" style={{ color: 'rgba(0,9,61,.65)' }}>{currentUser}</p>
        </div>
      </aside>

      <main className="flex-1 min-w-0 p-4 md:p-8">
        <div className={`${tab === 'plan' ? 'max-w-6xl' : 'max-w-5xl'} space-y-4`}>
          <div className={`${card} flex flex-wrap items-center gap-3 cursor-pointer`} aria-label="Establecimiento" onClick={() => setConfig(true)}>
            <div className="w-11 h-11 rounded-lg bg-green-100 text-green-800 flex items-center justify-center text-lg font-bold shrink-0">{(plan.ficha.establecimiento || '?').trim().charAt(0).toUpperCase()}</div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Establecimiento</p>
              <p className="text-lg font-extrabold text-slate-900 truncate">{plan.ficha.establecimiento || 'Sin nombre'}</p>
              <p className="text-xs text-slate-600 truncate">{plan.ficha.empresa} · {CATEGORIAS_HOTEL[plan.ficha.categoria]}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800">Plan {plan.ficha.vigenciaDesde}-{plan.ficha.vigenciaHasta}</span>
              <button onClick={() => setConfig(true)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800" title="Configuración del establecimiento" aria-label="Abrir la configuración del establecimiento"><Settings size={17} /></button>
              {demo ? <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800">{etiqueta ?? 'Demostración'}</span>
                : <span className={`text-xs font-bold px-2.5 py-1 rounded-lg ${guardado === 'error' ? 'bg-red-100 text-red-800' : guardado === 'guardando' ? 'bg-slate-100 text-slate-700' : 'bg-green-100 text-green-800'}`} role="status">{guardado === 'guardando' ? 'Guardando…' : guardado === 'error' ? 'Sin guardar' : 'Guardado'}</span>}
            </div>
          </div>
          {errorGuardar && <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-800 rounded-xl px-4 py-3 text-sm" role="alert"><AlertTriangle size={16} className="mt-0.5 shrink-0" /><span className="flex-1">{errorGuardar}</span></div>}
          {(!responsableDelPlan(plan.ficha).trim() || !plan.ficha.pernoctaciones) && (
            <button onClick={() => setConfig(true)} className="w-full text-left flex items-center gap-2 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-4 py-2.5 text-sm"><AlertTriangle size={15} className="shrink-0" /><span className="flex-1">Faltan datos básicos del establecimiento ({[!responsableDelPlan(plan.ficha).trim() && 'responsable del plan', !plan.ficha.pernoctaciones && 'pernoctaciones'].filter(Boolean).join(' y ')}).</span><span className="font-bold underline">Completar</span></button>
          )}
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[220px]"><h1 className="text-xl font-extrabold text-slate-900">{titulos[tab][0]}</h1><p className="text-sm text-slate-600">{titulos[tab][1]}</p></div>
            {['seguimiento', 'informe'].includes(tab) && selectorAnio}
          </div>

          {tab === 'resumen' && aniosOpc.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Año del resumen">
              {aniosOpc.map((a) => (
                <button key={a} role="tab" aria-selected={a === anio} onClick={() => setAnio(a)}
                  className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors ${a === anio ? 'text-white shadow-sm' : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'}`}
                  style={a === anio ? { background: '#0002C9' } : undefined}>{a}</button>
              ))}
            </div>
          )}
          {tab === 'resumen' && <Resumen plan={plan} anio={anio} filasC={filasC} irA={setTab} />}
          {tab === 'indicadores' && <IndicadoresPanel plan={plan} organizacionId={organizacionId} anio={anio} cambiar={cambiar} aniosOpc={aniosOpc} setAnio={setAnio} />}
          {tab === 'plan' && <PlanPanel plan={plan} anio={anio} cambiar={cambiar} onCatalogo={() => setModalMedida(true)} />}
          {tab === 'seguimiento' && <SeguimientoPanel plan={plan} anio={anio} cambiar={cambiar} cerrado={cerradoAnio} />}
          {tab === 'cumplimiento' && <CumplimientoPanel plan={plan} anio={anio} filasC={filasC} cambiar={cambiar} />}
          {tab === 'informe' && <InformePanel plan={plan} anio={anio} cambiar={cambiar} usuario={currentUser} />}
        </div>
      </main>
      {config && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 overflow-y-auto bg-slate-900/60" role="dialog" aria-modal="true" aria-label="Configuración del establecimiento" onClick={(e) => { if (e.target === e.currentTarget) setConfig(false); }}>
          <div className="no-glass bg-slate-100 rounded-2xl shadow-2xl w-full max-w-4xl my-6 border border-slate-200">
            <div className="flex items-center gap-2 px-5 pt-4"><h2 className="text-lg font-extrabold text-slate-900 flex-1">Configuración del establecimiento</h2><button className={btnP} onClick={() => setConfig(false)}>Listo</button></div>
            <p className="px-5 pb-3 text-xs text-slate-600">Datos básicos del establecimiento, vigencia del plan y equipo responsable. Se guardan solos.</p>
            <div className="px-5 pb-5"><FichaPanel plan={plan} cambiar={cambiar} /></div>
          </div>
        </div>
      )}
      {modalMedida && <CatalogoMedidas onCerrar={() => setModalMedida(false)} onElegir={(m) => {
        cambiar((p) => { const n = p.objetivos.length + 1; const id = `o${Date.now()}`; const obj: Objetivo = { id, codigo: String(n), area: m.area, descripcion: m.objetivo, indicadorId: m.indicador, lineaBase: '', meta: '', plazo: String(p.ficha.vigenciaHasta), responsable: '', recursos: '', inversion: '', acciones: m.acciones.map((a, i) => ({ id: `${id}-${i}`, codigo: `${n}${String.fromCharCode(65 + i)}`, descripcion: a, responsable: '', plazo: String(anio) })) }; return { ...p, objetivos: [...p.objetivos, obj] }; });
        setModalMedida(false);
      }} />}
    </div>
  );
};

// ───────────────────────────── Resumen ─────────────────────────────
const Resumen: React.FC<{ plan: Plan; anio: number; filasC: ReturnType<typeof cumplimiento>; irA: (t: Pestana) => void }> = ({ plan, anio, filasC, irA }) => {
  const prog = progresoPlan(plan, anio);
  const porArea = progresoPorArea(plan, anio);
  const comp = completitud(plan, anio);
  const rc = resumenCumplimiento(filasC);
  const ev = evolucion(plan, Object.keys(plan.datos).map(Number).sort((a, b) => a - b).filter((a) => a <= anio));
  const clave = ['E1', 'AL1', 'A2', 'G2'].map((id) => ev.find((x) => x.id === id)!);
  const alertas = filasC.filter((f) => f.alerta);
  const kpis = ['E1', 'E3', 'A2', 'R2', 'AL1', 'G2'].map((id) => {
    const x = ev.find((e) => e.id === id)!; const v = x.valores[anio];
    const prev = Object.keys(x.valores).map(Number).filter((y) => y < anio && x.valores[y] !== undefined).sort((p, q) => q - p)[0];
    const pv = prev === undefined ? undefined : x.valores[prev];
    const ind = INDICADORES.find((i) => i.id === id)!;
    const delta = v !== undefined && pv !== undefined && pv !== 0 ? (v - pv) / Math.abs(pv) : undefined;
    const bien = delta === undefined || Math.abs(delta) < 0.0005 ? null : (delta > 0) === ind.masEsMejor;
    return { x, v, prev, delta, bien, area: AREAS[ind.area] };
  });
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3" aria-label={`Indicadores clave ${anio}`}>
        {kpis.map(({ x, v, prev, delta, bien, area }) => (
          <div key={x.id} className={`${card} !p-4`} style={{ borderTop: `3px solid ${area.color}` }}>
            <p className="text-[11px] font-semibold text-slate-500 leading-tight min-h-[28px]">{x.nombre}</p>
            <p className="text-2xl font-extrabold mt-1 tabular-nums" style={{ color: '#00093D' }}>{nf(v, x.decimales)}<span className="text-[11px] font-semibold text-slate-500 ml-1">{v === undefined ? '' : x.unidad}</span></p>
            <p className={`text-xs mt-1 font-semibold ${bien === null ? 'text-slate-500' : bien ? 'text-green-700' : 'text-red-700'}`}>
              {v === undefined ? 'Sin datos en ' + anio : delta === undefined ? (prev === undefined ? 'Primer año con datos' : 'Sin variación calculable') : `${delta > 0 ? '▲' : delta < 0 ? '▼' : '='} ${Math.abs(delta * 100).toLocaleString('es-ES', { maximumFractionDigits: 1 })} % vs ${prev}`}
            </p>
          </div>
        ))}
      </div>
      <div className="grid sm:grid-cols-3 gap-3">
        <div className={card}><p className="text-xs font-semibold text-slate-500">Avance del plan de acción {anio}</p><p className="text-3xl font-extrabold mt-1" style={{ color: '#00093D' }}>{pc(prog)}</p><div className="mt-2"><Barra valor={prog} /></div></div>
        <div className={card}><p className="text-xs font-semibold text-slate-500">Requisitos obligatorios cumplidos</p><p className="text-3xl font-extrabold mt-1" style={{ color: rc.alertas ? '#CC0000' : '#006600' }}>{rc.cumplen}<span className="text-lg text-slate-400"> / {rc.exigibles}</span></p><p className="text-xs text-slate-600 mt-1">{rc.alertas ? `${rc.alertas} requieren atención` : 'Todo al día'}</p></div>
        <div className={card}><p className="text-xs font-semibold text-slate-500">Vigencia del plan</p><p className="text-3xl font-extrabold mt-1" style={{ color: '#00093D' }}>{plan.ficha.vigenciaDesde}–{plan.ficha.vigenciaHasta}</p><p className="text-xs text-slate-600 mt-1">Evaluación anual · renovación cada 5 años</p></div>
      </div>

      <div className={card}>
        <h2 className="text-sm font-bold text-slate-800 mb-3">Situación por área prioritaria</h2>
        <div className="grid md:grid-cols-2 gap-3">
          {ORDEN_AREAS.map((a) => (
            <div key={a} className="rounded-xl border border-slate-200 p-3">
              <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full" style={{ background: AREAS[a].color }} /><p className="text-sm font-bold text-slate-800 flex-1">{AREAS[a].nombre}</p><span className="text-[11px] text-slate-500">{comp[a].con}/{comp[a].total} indicadores</span></div>
              <div className="mt-2"><Barra valor={porArea[a] ?? 0} color={AREAS[a].color} /></div>
              <p className="text-[11px] text-slate-600 mt-1">{porArea[a] === null ? 'Sin objetivos definidos' : `Avance de las acciones: ${pc(porArea[a]!)}`}</p>
            </div>
          ))}
        </div>
      </div>

      <div className={card}>
        <h2 className="text-sm font-bold text-slate-800 mb-3">Indicadores clave</h2>
        <table className="w-full text-sm"><thead><tr className="text-left text-xs text-slate-600 border-b border-slate-200"><th className="py-1.5">Indicador</th>{Object.keys(clave[0].valores).map((a) => <th key={a} className="text-right">{a}</th>)}<th className="text-right">Tendencia</th></tr></thead>
          <tbody>{clave.map((x) => (<tr key={x.id} className="border-b border-slate-100"><td className="py-1.5">{x.nombre} <span className="text-[11px] text-slate-500">({x.unidad})</span></td>{Object.keys(x.valores).map((a) => <td key={a} className="text-right tabular-nums">{nf(x.valores[Number(a)], x.decimales)}</td>)}<td className="text-right"><Tendencia t={x.tendencia} /></td></tr>))}</tbody></table>
        <button className="mt-2 text-xs font-bold text-brand-700 underline" onClick={() => irA('indicadores')}>Ver todos los indicadores →</button>
      </div>

      {alertas.length > 0 && (
        <div className={`${card} border-amber-200`}>
          <h2 className="text-sm font-bold text-slate-800 mb-2 flex items-center gap-2"><AlertTriangle size={15} className="text-amber-600" /> Requisitos que requieren atención</h2>
          <ul className="space-y-1.5">{alertas.map((f) => <li key={f.id} className="text-xs text-slate-800 flex gap-2"><span className="w-2 h-2 rounded-full bg-amber-500 mt-1 shrink-0" /><span><strong>{f.texto}</strong> <span className="text-slate-500">· exigible desde {new Date(f.desde).toLocaleDateString('es-ES')}</span>{f.nota && <span className="block text-slate-600">{f.nota}</span>}</span></li>)}</ul>
          <button className="mt-2 text-xs font-bold text-brand-700 underline" onClick={() => irA('cumplimiento')}>Ir a Cumplimiento legal →</button>
        </div>
      )}
    </div>
  );
};

// ───────────────────────────── Ficha ─────────────────────────────
const BuscadorSuiteCompacto: React.FC<{
  valorInicial?: string;
  alElegir: (h: HotelSuite) => void;
  etiqueta?: string;
}> = ({ valorInicial = '', alElegir, etiqueta = 'Autocompletar desde HS Suite' }) => {
  const [q, setQ] = useState(valorInicial);
  const [tocado, setTocado] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [lista, setLista] = useState<HotelSuite[] | null>(null);
  const [err, setErr] = useState('');
  const buscar = async (texto?: string) => {
    const t = (texto ?? q).trim();
    if (t.length < 2) { setLista(null); return; }
    setBuscando(true); setErr('');
    try {
      const res = await huellaService.buscarHoteles({ texto: t, limite: 10 });
      setLista(res);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBuscando(false);
    }
  };
  useEffect(() => {
    if (!tocado) return;
    const t = q.trim();
    if (t.length < 2) { setLista(null); return; }
    let cancelado = false;
    const timer = setTimeout(() => {
      if (!cancelado) void buscar(t);
    }, 280);
    return () => { cancelado = true; clearTimeout(timer); };
  }, [q, tocado]);
  return (
    <div className="mb-4 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-slate-700">{etiqueta}</span>
        <div className="flex-1 min-w-[200px] flex gap-1.5">
          <input
            className={`${input} py-1.5 text-xs`}
            value={q}
            onChange={(e) => { setTocado(true); setQ(e.target.value); }}
            placeholder="Escriba al menos 2 letras para buscar en HS Suite…"
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setTocado(true); void buscar(); } }}
          />
          <button type="button" className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1" disabled={buscando || q.trim().length < 2} onClick={() => void buscar()}>
            {buscando ? <Loader2 size={13} className="animate-spin" /> : <Search size={13} />} Buscar
          </button>
        </div>
      </div>
      {err && <p className="text-[11px] text-red-600">{err}</p>}
      {lista && (lista.length === 0
        ? <p className="text-[11px] text-slate-500">No se encontraron hoteles en HS Suite con «{q}».</p>
        : <ul className="max-h-40 overflow-y-auto divide-y divide-slate-200 bg-white rounded-lg border border-slate-200">
            {lista.map((h) => (
              <li key={h.id}>
                <button type="button" className="w-full text-left px-3 py-2 hover:bg-brand-50 text-xs flex items-center justify-between gap-2" onClick={() => { setTocado(false); setQ(h.nombre_hotel?.trim() || q); alElegir(h); setLista(null); }}>
                  <span className="font-semibold text-slate-800 truncate">{h.nombre_hotel} <span className="font-normal text-slate-500">{[h.municipio, h.isla, h.cadena_hotelera].filter(Boolean).join(' · ')}</span></span>
                  <span className="text-[10px] text-slate-500 shrink-0">{h.num_habitaciones ? `${h.num_habitaciones} hab` : ''}{h.num_plazas ? ` · ${h.num_plazas} pl.` : ''}</span>
                </button>
              </li>
            ))}
          </ul>)}
    </div>
  );
};

const FichaPanel: React.FC<{ plan: Plan; cambiar: (f: (p: Plan) => Plan) => void }> = ({ plan, cambiar }) => {
  const f = plan.ficha;
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => cambiar((p) => ({ ...p, ficha: { ...p.ficha, [k]: v } }));
  const n = (k: 'habitaciones' | 'capacidad' | 'pernoctaciones' | 'superficie') => <input type="number" min={0} className={input} value={f[k] ?? ''} onChange={(e) => set(k, e.target.value === '' ? undefined : Number(e.target.value))} />;
  const aplicarHotelSuite = (h: HotelSuite) => {
    const dir = h.direccion_completa?.trim() || [h.municipio, h.isla].filter(Boolean).join(', ');
    const emp = h.titular?.trim() || h.cadena_hotelera?.trim() || h.nombre_hotel?.trim() || '';
    cambiar((p) => ({
      ...p,
      ficha: {
        ...p.ficha,
        establecimiento: h.nombre_hotel?.trim() || p.ficha.establecimiento,
        empresa: emp || p.ficha.empresa,
        direccion: dir || p.ficha.direccion,
        ...(h.num_habitaciones ? { habitaciones: h.num_habitaciones } : {}),
        ...(h.num_plazas ? { capacidad: h.num_plazas } : {}),
      },
    }));
  };
  return (
    <div className={card}>
      <BuscadorSuiteCompacto valorInicial={f.establecimiento} alElegir={aplicarHotelSuite} />
      <div className="grid md:grid-cols-2 gap-3">
        <Campo etiqueta="Nombre del establecimiento *"><input className={input} value={f.establecimiento} onChange={(e) => set('establecimiento', e.target.value)} /></Campo>
        <Campo etiqueta="Empresa a la que pertenece *"><input className={input} value={f.empresa} onChange={(e) => set('empresa', e.target.value)} /></Campo>
        <Campo etiqueta="Dirección" ancho><input className={input} value={f.direccion} onChange={(e) => set('direccion', e.target.value)} /></Campo>
        <Campo etiqueta="Categoría"><select className={input} value={f.categoria} onChange={(e) => { const c = e.target.value as CategoriaHotel; set('categoria', c); set('categoriaTexto', CATEGORIAS_HOTEL[c]); }}>{(Object.keys(CATEGORIAS_HOTEL) as CategoriaHotel[]).map((c) => <option key={c} value={c}>{CATEGORIAS_HOTEL[c]}</option>)}</select></Campo>
        <Campo etiqueta="Periodo de apertura *"><input className={input} value={f.apertura} onChange={(e) => set('apertura', e.target.value)} /></Campo>
        <Campo etiqueta="Actividad y servicios que se ofrecen *" ancho><textarea rows={2} className={input} value={f.actividad} onChange={(e) => set('actividad', e.target.value)} /></Campo>
        <Campo etiqueta="Número de habitaciones">{n('habitaciones')}</Campo>
        <Campo etiqueta="Capacidad (plazas)">{n('capacidad')}</Campo>
        <Campo etiqueta="Pernoctaciones anuales (promedio)">{n('pernoctaciones')}</Campo>
        <Campo etiqueta="Área total del establecimiento (m²)">{n('superficie')}</Campo>
        <Campo etiqueta="Vigencia desde"><input type="number" className={input} value={f.vigenciaDesde} onChange={(e) => set('vigenciaDesde', Number(e.target.value))} /></Campo>
        <Campo etiqueta="Vigencia hasta (máximo 5 años)"><input type="number" className={input} value={f.vigenciaHasta} onChange={(e) => set('vigenciaHasta', Math.min(Number(e.target.value), f.vigenciaDesde + 4))} /></Campo>
        <Campo etiqueta="Fecha de publicación del informe"><input type="date" className={input} value={f.fechaPublicacion} onChange={(e) => set('fechaPublicacion', e.target.value)} /></Campo>
      </div>
      <Equipo plan={plan} cambiar={cambiar} />
      <p className="text-[11px] text-slate-500 mt-3">Los campos con * son obligatorios según la guía AETIB; el resto son opcionales. Las pernoctaciones se usan para calcular los indicadores por pernoctación.</p>
    </div>
  );
};

// ───────────────────────────── Indicadores ─────────────────────────────
/** Encabezado de un grupo por área prioritaria (misma agrupación en indicadores, plan de acción y seguimiento). */
const CabeceraArea: React.FC<{ area: Area; detalle?: string; abierto?: boolean; onClick?: () => void }> = ({ area, detalle, abierto, onClick }) => (
  <div className={`flex items-center gap-2.5 pt-3 pb-0.5 ${onClick ? 'cursor-pointer select-none' : ''}`} role={onClick ? 'button' : 'heading'} aria-level={onClick ? undefined : 2} aria-expanded={onClick ? abierto : undefined} tabIndex={onClick ? 0 : undefined}
    onClick={onClick} onKeyDown={onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } } : undefined} title={onClick ? (abierto ? 'Plegar todos los objetivos del área' : 'Desplegar todos los objetivos del área') : undefined}>
    {onClick && <span className="text-slate-500 text-xs w-3">{abierto ? '▾' : '▸'}</span>}
    <span className="w-1.5 h-6 rounded-full" style={{ background: AREAS[area].color }} />
    <span className="text-sm font-extrabold uppercase tracking-wide" style={{ color: AREAS[area].color }}>{AREAS[area].nombre}</span>
    {detalle && <span className="text-[11px] font-semibold text-slate-500">{detalle}</span>}
    <span className="flex-1 border-t border-slate-200" />
  </div>
);
/** Cabecera de «fase» de un área prioritaria: la misma en Plan de acción y en Seguimiento. */
const FaseInner: React.FC<{ area: Area; indice: number; children: React.ReactNode; abierto?: boolean }> = ({ area, indice, children, abierto }) => {
  const col = AREAS[area].color;
  return (
    <div className="flex items-center gap-3 rounded-2xl border px-4 py-3" style={{ background: `linear-gradient(${col}1A, ${col}1A), #FFFFFF`, borderColor: `${col}88` }}>
      <span className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-black shrink-0" style={{ background: col }}>{indice}</span>
      <span className="flex-1 min-w-0"><span className="block text-[10px] font-black uppercase tracking-widest" style={{ color: col }}>Área prioritaria</span><span className="block text-base font-extrabold text-slate-900">{AREAS[area].nombre}</span></span>
      {children}
      {abierto !== undefined && <span className="text-slate-500 text-sm w-4 text-center">{abierto ? '▾' : '▸'}</span>}
    </div>
  );
};
const celda = 'w-full bg-slate-50 border border-transparent focus:bg-white focus:border-brand-300 rounded px-2 py-1.5 text-xs text-slate-700 transition-all';
const Equipo: React.FC<{ plan: Plan; cambiar: (f: (p: Plan) => Plan) => void }> = ({ plan, cambiar }) => {
  const equipo = plan.ficha.equipo ?? [];
  const setEq = (f: (e: typeof equipo) => typeof equipo) => cambiar((p) => ({ ...p, ficha: { ...p.ficha, equipo: f(p.ficha.equipo ?? []) } }));
  const upd = (id: string, k: 'departamento' | 'nombre' | 'cargo' | 'email' | 'funcion', v: string) => setEq((e) => e.map((m) => (m.id === id ? { ...m, [k]: v } : m)));
  const hayResp = !!responsableDelPlan(plan.ficha).trim();
  return (
    <div className="mt-5 border-t border-slate-100 pt-4">
      <div className="flex items-center gap-2 mb-2">
        <h3 className="text-sm font-bold text-slate-800 flex-1">Estructura organizativa y responsables *</h3>
        <button className={btnS} onClick={() => setEq((e) => [...e, miembroVacio()])}><Plus size={14} /> Añadir persona</button>
      </div>
      <p className="text-xs text-slate-600 mb-2">Indique quién es el responsable del plan y quién lleva cada línea de acción.</p>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[640px]">
          <thead className="text-[10px] font-bold uppercase text-slate-500 tracking-wide border-b border-slate-100"><tr><th className="p-1.5">Departamento</th><th className="p-1.5">Nombre</th><th className="p-1.5">Cargo</th><th className="p-1.5">Email</th><th className="p-1.5">Función en el plan</th><th className="w-8" /></tr></thead>
          <tbody className="divide-y divide-slate-50">
            {equipo.map((m) => (
              <tr key={m.id}>
                <td className="p-1"><input className={celda} value={m.departamento} placeholder="Dpto." aria-label="Departamento" onChange={(e) => upd(m.id, 'departamento', e.target.value)} /></td>
                <td className="p-1"><input className={`${celda} font-semibold`} value={m.nombre} placeholder="Nombre" aria-label="Nombre" onChange={(e) => upd(m.id, 'nombre', e.target.value)} /></td>
                <td className="p-1"><input className={celda} value={m.cargo} placeholder="Cargo" aria-label="Cargo" onChange={(e) => upd(m.id, 'cargo', e.target.value)} /></td>
                <td className="p-1"><input className={celda} value={m.email} placeholder="Email" aria-label="Email" onChange={(e) => upd(m.id, 'email', e.target.value)} /></td>
                <td className="p-1"><select className={celda} value={m.funcion} aria-label="Función en el plan" onChange={(e) => upd(m.id, 'funcion', e.target.value)}>{FUNCIONES_PLAN.map((x) => <option key={x}>{x}</option>)}</select></td>
                <td className="p-1 text-center"><button className="text-slate-300 hover:text-red-500 p-1 rounded" aria-label="Quitar persona" onClick={() => setEq((e) => e.filter((x) => x.id !== m.id))}><Trash2 size={14} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
        {equipo.length === 0 && <div className="text-center py-6 text-slate-500 italic text-sm border border-dashed border-slate-200 rounded-xl mt-2">Aún no hay personas. Añada al menos al responsable del plan.</div>}
      </div>
      {!hayResp && <p className="text-xs text-amber-700 font-semibold mt-2 flex items-center gap-1"><AlertTriangle size={13} /> Falta indicar quién tiene la función «{FUNCION_RESPONSABLE}» (dato obligatorio).</p>}
    </div>
  );
};

const IndicadoresPanel: React.FC<{ plan: Plan; organizacionId?: string; anio: number; cambiar: (f: (p: Plan) => Plan) => void; aniosOpc: number[]; setAnio: (a: number) => void }> = ({ plan, organizacionId, anio, cambiar, aniosOpc, setAnio }) => {
  const ant = anio - 1;
  const anios = aniosOpc;
  const anterior = anios[0] - 1;
  const siguiente = anios[anios.length - 1] + 1;
  const dentroVigencia = siguiente <= plan.ficha.vigenciaHasta;
  const [vista, setVista] = useState<'datos' | 'evolucion'>('evolucion');
  const [hsmAbierto, setHsmAbierto] = useState(false);
  const [huellaAbierto, setHuellaAbierto] = useState(false);
  const anioAnterior = () => {
    cambiar((p) => ({
      ...p,
      datos: { ...p.datos, [anterior]: p.datos[anterior] ?? {} },
      ficha: { ...p.ficha, vigenciaDesde: Math.min(p.ficha.vigenciaDesde, anterior) },
    }));
    setAnio(anterior);
  };
  const nuevoAnio = () => { cambiar((p) => ({ ...p, datos: { ...p.datos, [siguiente]: p.datos[siguiente] ?? {} } })); setAnio(siguiente); };
  const setDato = (campo: string, v: string) => cambiar((p) => ({ ...p, datos: { ...p.datos, [anio]: { ...(p.datos[anio] ?? {}), [campo]: v === '' ? undefined : Number(v) } } }));
  const comp = completitud(plan, anio);
  return (
    <div className="space-y-3">
      <div className="inline-flex rounded-xl border border-slate-300 overflow-hidden bg-white text-sm font-semibold" role="tablist" aria-label="Vista de indicadores">
        {([['evolucion', 'Evolución anual'], ['datos', 'Introducción de datos']] as const).map(([k, n]) => (
          <button key={k} role="tab" aria-selected={vista === k} onClick={() => setVista(k)} className={`px-4 py-2 transition-colors ${vista === k ? 'text-white' : 'text-slate-700 hover:bg-slate-50'}`} style={vista === k ? { background: '#0002C9' } : undefined}>{n}</button>
        ))}
      </div>
      {vista === 'evolucion' ? <Evolucion plan={plan} anios={anios} /> : <>
      <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Año de evaluación">
        <button onClick={anioAnterior} title={`Ampliar el plan hacia atrás añadiendo ${anterior}`}
          className="px-2.5 py-2 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200 inline-flex items-center gap-1"><Plus size={13} /> {anterior}</button>
        {anios.map((a) => (
          <button key={a} role="tab" aria-selected={a === anio} onClick={() => setAnio(a)}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors ${a === anio ? 'text-white shadow-sm' : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'}`}
            style={a === anio ? { background: '#0002C9' } : undefined}>{a}</button>
        ))}
        {dentroVigencia && (
          <button onClick={nuevoAnio} title={`Añadir ${siguiente} y entrar sus datos por área`}
            className="px-3 py-2 rounded-lg text-sm font-bold bg-green-50 text-green-800 border border-green-200 hover:bg-green-100 inline-flex items-center gap-1"><Plus size={15} /> {siguiente}</button>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {organizacionId && (
            <button onClick={() => setHuellaAbierto(true)}
              className="px-3 py-2 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 inline-flex items-center gap-1.5 shadow-sm"
              title="Importar emisiones totales e históricos desde los inventarios de Huella de Carbono">
              <Flame size={14} /> Traer de Huella de Carbono
            </button>
          )}
          <button onClick={() => setHsmAbierto(true)}
            className="px-3 py-2 rounded-lg text-xs font-bold bg-white text-blue-800 border border-blue-200 hover:bg-blue-50 inline-flex items-center gap-1.5 shadow-sm">
            <CloudDownload size={14} /> Importar de HS Manager Pro
          </button>
        </div>
      </div>
      {huellaAbierto && organizacionId && (
        <ImportarHuellaCircularidadModal organizacionId={organizacionId} plan={plan} cambiar={cambiar} onCerrar={() => setHuellaAbierto(false)} onAnioSeleccionado={setAnio} />
      )}
      {hsmAbierto && <ImportarHsManagerCircularidadModal plan={plan} anio={anio} cambiar={cambiar} onCerrar={() => setHsmAbierto(false)} />}
      <p className="text-xs text-slate-600">Introduzca los datos del año {anio}; el valor del indicador se calcula solo. Puede traer el dato de huella e históricos desde <strong>Traer de Huella de Carbono</strong> o consumos/residuos desde <strong>Importar de HS Manager Pro</strong>.</p>
      {ORDEN_AREAS.map((a) => (
        <details key={a} className="no-glass bg-white rounded-2xl border border-slate-300 shadow-sm" open style={{ borderLeft: `4px solid ${AREAS[a].color}` }}>
          <summary className="cursor-pointer px-4 py-2.5 flex items-center gap-3"><span className="w-3 h-3 rounded-full" style={{ background: AREAS[a].color }} /><span className="text-sm font-bold text-slate-800 flex-1">{AREAS[a].nombre}</span><span className="text-[11px] font-semibold text-slate-500">{comp[a].con}/{comp[a].total} con dato</span></summary>
          <div className="px-4 pb-3 space-y-2">
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead><tr className="text-left text-[10px] uppercase tracking-wide text-slate-500 border-b border-slate-200"><th className="py-1.5 pr-3 font-bold">Indicador</th><th className="py-1.5 pr-3 font-bold">Datos de {anio}</th><th className="py-1.5 pr-3 font-bold text-right w-28">Resultado</th><th className="py-1.5 font-bold text-right w-24">{ant}</th></tr></thead>
                <tbody>
                  {INDICADORES.filter((i) => i.area === a).map((i) => {
                    const v = valorIndicador(plan, i.id, anio), va = valorIndicador(plan, i.id, ant);
                    return (
                      <tr key={i.id} className="border-b border-slate-100 align-middle">
                        <td className="py-1.5 pr-3 font-semibold text-slate-800" title={i.formula}>{i.nombre}<span className="block text-[10px] font-normal text-slate-500">{i.unidad}</span></td>
                        <td className="py-1.5 pr-3"><div className="flex flex-wrap gap-x-3 gap-y-1">
                          {i.campos.map((c) => (
                            <label key={c.id} className="text-[10px] font-semibold text-slate-500" title={c.ayuda ? `${c.etiqueta}. ${c.ayuda}` : c.etiqueta}>
                              <span className="block max-w-[150px] truncate">{c.etiqueta} <span className="font-normal">({c.unidad})</span></span>
                              <input type="number" className="mt-0.5 w-32 border border-slate-300 rounded-md px-2 py-1 text-xs text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500" value={plan.datos[anio]?.[c.id] ?? ''} onChange={(e) => setDato(c.id, e.target.value)} />
                            </label>
                          ))}
                        </div></td>
                        <td className="py-1.5 pr-3 text-right font-extrabold tabular-nums" style={{ color: '#00093D' }}>{nf(v, i.decimales)}</td>
                        <td className="py-1.5 text-right tabular-nums text-slate-500">{nf(va, i.decimales)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {a === 'energia' && (
              <label className="text-[11px] font-semibold text-slate-600 inline-flex items-center gap-2">Letra del certificado energético ({anio})
                <input className="w-14 border border-slate-300 rounded-md px-2 py-1 text-xs text-center bg-white" maxLength={1} value={plan.letraCertificado[anio] ?? ''} onChange={(e) => cambiar((p) => ({ ...p, letraCertificado: { ...p.letraCertificado, [anio]: e.target.value.toUpperCase() } }))} /></label>
            )}
            {a === 'gobernanza' && (
              <label className="text-[11px] font-semibold text-slate-600 block">Acciones realizadas con los clientes (una por línea)
                <textarea rows={3} className="mt-1 w-full max-w-2xl border border-slate-300 rounded-md px-2 py-1.5 text-xs text-slate-900 bg-white" value={plan.accionesClientes.join('\n')} onChange={(e) => cambiar((p) => ({ ...p, accionesClientes: e.target.value.split('\n').filter((x) => x.trim() !== '' || e.target.value.endsWith('\n')) }))} placeholder="Comunicaciones con recomendaciones de ahorro, buffet, separación de residuos, cambio de toallas…" /></label>
            )}
          </div>
        </details>
      ))}
      </>}
    </div>
  );
};
/** Gráfico de evolución de un indicador: barras por año y, si hay objetivo con valor, línea de meta punteada y marcador en su año. */
const MiniEvolucion: React.FC<{ fila: ReturnType<typeof evolucion>[number]; anios: number[]; meta?: { valor: number; anio: number }; color: string }> = ({ fila, anios, meta, color }) => {
  const W = 300, H = 150, L = 8, R = 8, T = 22, B = 22;
  const slots = [...anios, ...(meta && !anios.includes(meta.anio) && meta.anio > anios[anios.length - 1] ? [meta.anio] : [])];
  const vals = anios.map((a) => fila.valores[a]).filter((v): v is number => v !== undefined);
  const max = Math.max(...vals, meta?.valor ?? 0, 1e-9) * 1.12;
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const bw = (W - L - R) / Math.max(slots.length, 1);
  const fmtV = (v: number) => nf(v, fila.decimales);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={`Evolución de ${fila.nombre}`}>
      <line x1={L} x2={W - R} y1={H - B} y2={H - B} stroke="#CBD5E1" />
      {slots.map((a, i) => {
        const v = fila.valores[a]; const x = L + i * bw + bw * 0.18; const w = bw * 0.64;
        if (v === undefined) return <text key={a} x={L + i * bw + bw / 2} y={H - B - 6} textAnchor="middle" fontSize="9" fill="#94A3B8">{anios.includes(a) ? 'sin dato' : ''}</text>;
        return <g key={a}><rect x={x} y={y(v)} width={w} height={H - B - y(v)} rx="3" fill={a === anios[anios.length - 1] ? color : `${color}99`} /><text x={x + w / 2} y={y(v) - 4} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#00093D">{fmtV(v)}</text></g>;
      })}
      {meta && (() => {
        const idx = slots.indexOf(meta.anio); const yy = y(meta.valor);
        return <g><line x1={L} x2={W - R} y1={yy} y2={yy} stroke="#F9416D" strokeWidth="1.4" strokeDasharray="5 3" />
          {idx >= 0 && fila.valores[meta.anio] === undefined && <rect x={L + idx * bw + bw * 0.18} y={yy} width={bw * 0.64} height={H - B - yy} rx="3" fill="none" stroke="#F9416D" strokeDasharray="4 3" />}
          <text x={W - R} y={yy - 4} textAnchor="end" fontSize="9" fontWeight="700" fill="#F9416D">Meta {meta.anio}: {fmtV(meta.valor)}</text></g>;
      })()}
      {slots.map((a, i) => <text key={`x${a}`} x={L + i * bw + bw / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="#475569">{a}</text>)}
    </svg>
  );
};

/** Línea pequeña de la evolución de un indicador (una fila de la tabla). */
const Spark: React.FC<{ valores: Array<number | undefined>; color: string; mejora: boolean | null }> = ({ valores, color, mejora }) => {
  const W = 86, H = 24, P = 3;
  const pts = valores.map((v, i) => (v === undefined ? null : { i, v })).filter((x): x is { i: number; v: number } => x !== null);
  if (pts.length < 2) return <span className="text-[10px] text-slate-400">—</span>;
  const mn = Math.min(...pts.map((p) => p.v)), mx = Math.max(...pts.map((p) => p.v)), rg = mx - mn || 1;
  const X = (i: number) => P + (i * (W - 2 * P)) / Math.max(valores.length - 1, 1), Y = (v: number) => H - P - ((v - mn) / rg) * (H - 2 * P);
  const ult = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden="true">
      <polyline points={pts.map((p) => `${X(p.i)},${Y(p.v)}`).join(' ')} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={X(ult.i)} cy={Y(ult.v)} r="2.8" fill={mejora === null ? color : mejora ? '#00A63E' : '#E5004C'} />
    </svg>
  );
};

const Evolucion: React.FC<{ plan: Plan; anios: number[] }> = ({ plan, anios }) => {
  const [abierto, setAbierto] = useState<string | null>(null);
  const ev = evolucion(plan, anios);
  return (
    <div className="space-y-4">
      <div className={card}>
        <h2 className="text-sm font-bold text-slate-800 mb-1">Evolución anual de los indicadores</h2>
        <p className="text-[11px] text-slate-500 mb-2">Pulse un indicador para ver su gráfico grande, con la línea de meta si el plan de acción tiene un valor objetivo.</p>
        <div className="overflow-x-auto"><table className="w-full text-xs">
          <thead><tr className="text-left text-slate-600 border-b border-slate-200"><th className="py-1.5">Indicador</th><th>Unidad</th>{anios.map((a) => <th key={a} className="text-right">{a}</th>)}<th className="pl-3">Evolución</th><th className="text-right">Tendencia</th></tr></thead>
          <tbody>{ORDEN_AREAS.flatMap((a) => [
            <tr key={`h${a}`}><td colSpan={anios.length + 4} className="pt-3 pb-1 text-[11px] font-bold uppercase tracking-wide" style={{ color: AREAS[a].color }}>{AREAS[a].nombre}</td></tr>,
            ...ev.filter((x) => x.area === a).flatMap((x) => {
              const sirve = anios.some((y) => x.valores[y] !== undefined);
              const o = plan.objetivos.find((q) => q.indicadorId === x.id && q.metaValor !== undefined);
              const mejora = x.tendencia === 'mejora' ? true : x.tendencia === 'empeora' ? false : null;
              return [
                <tr key={x.id} className={`border-b border-slate-100 ${sirve ? 'cursor-pointer hover:bg-slate-50' : ''}`} onClick={() => sirve && setAbierto(abierto === x.id ? null : x.id)} aria-expanded={sirve ? abierto === x.id : undefined}>
                  <td className="py-1.5 pr-2">{sirve && <span className="text-slate-400 mr-1">{abierto === x.id ? '▾' : '▸'}</span>}{x.nombre}</td><td className="pr-2 text-slate-500">{x.unidad}</td>
                  {anios.map((y) => <td key={y} className="text-right tabular-nums">{nf(x.valores[y], x.decimales)}</td>)}
                  <td className="pl-3"><Spark valores={anios.map((y) => x.valores[y])} color={AREAS[a].color} mejora={mejora} /></td><td className="text-right"><Tendencia t={x.tendencia} /></td>
                </tr>,
                ...(abierto === x.id ? [<tr key={`g${x.id}`}><td colSpan={anios.length + 4} className="py-3"><div className="max-w-md mx-auto rounded-xl border border-slate-200 p-3 bg-white">
                  <p className="text-xs font-semibold text-slate-800 mb-1">{x.nombre} <span className="font-normal text-slate-500">({x.unidad})</span></p>
                  <MiniEvolucion fila={x} anios={anios} color={AREAS[a].color} meta={o ? { valor: o.metaValor!, anio: Number(o.plazo) || plan.ficha.vigenciaHasta } : undefined} />
                </div></td></tr>] : []),
              ];
            }),
          ])}</tbody>
        </table></div>
      </div>
    </div>
  );
};

// ───────────────────────────── Plan de acción ─────────────────────────────
/** Celda de indicadores relacionados con una acción: códigos de los elegidos y lista desplegable para marcarlos. */
const CeldaIndicadores: React.FC<{ seleccion: string[]; onChange: (ids: string[]) => void }> = ({ seleccion, onChange }) => (
  <details className="relative">
    <summary className="cursor-pointer list-none px-2 py-1.5 min-h-[30px] flex flex-wrap items-center gap-1 text-xs" title="Indicadores relacionados con la acción">
      {seleccion.length === 0 ? <span className="text-slate-400">Indicadores…</span> : seleccion.map((id) => { const i = INDICADORES.find((x) => x.id === id); return i ? <span key={id} className="px-1.5 rounded text-[10px] font-bold text-white" style={{ background: AREAS[i.area].color }} title={i.nombre}>{id}</span> : null; })}
    </summary>
    <div className="no-glass absolute z-30 left-0 top-full mt-1 w-72 bg-white rounded-lg border border-slate-300 shadow-xl p-2 text-xs">
      {ORDEN_AREAS.flatMap((a) => INDICADORES.filter((i) => i.area === a).map((i) => (
        <label key={i.id} className="flex items-center gap-2 py-0.5 cursor-pointer"><input type="checkbox" className="accent-green-600" checked={seleccion.includes(i.id)} onChange={(e) => onChange(e.target.checked ? [...seleccion, i.id] : seleccion.filter((x) => x !== i.id))} />
          <span className="w-2 h-2 rounded-full shrink-0" style={{ background: AREAS[a].color }} /><span className="font-bold w-8">{i.id}</span><span className="truncate">{i.nombre}</span></label>
      )))}
    </div>
  </details>
);

const celdaIn = 'w-full bg-transparent px-2 py-1.5 text-xs text-slate-900 focus:outline-none focus:bg-white focus:ring-2 focus:ring-inset focus:ring-brand-500 placeholder:text-slate-300';
const etq = 'block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1';
const campoPlan = 'w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500';
const COLS_ACC = [['ID', 64], ['Descripción de la acción', 340], ['Indicadores', 150], ['Responsable', 170], ['Inicio', 128], ['Fin', 128], ['Recursos', 170], ['Inversión', 110], ['', 40]] as const;

const PlanPanel: React.FC<{ plan: Plan; anio: number; cambiar: (f: (p: Plan) => Plan) => void; onCatalogo: () => void }> = ({ plan, anio, cambiar, onCatalogo }) => {
  const [areaNueva, setAreaNueva] = useState<Area>('energia');
  const patchObj = (oid: string, patch: Partial<Objetivo>) => cambiar((p) => ({ ...p, objetivos: p.objetivos.map((o) => (o.id === oid ? { ...o, ...patch } : o)) }));
  const setAcc = (oid: string, aid: string, patch: Partial<Accion>) => cambiar((p) => ({ ...p, objetivos: p.objetivos.map((o) => (o.id === oid ? { ...o, acciones: o.acciones.map((a) => (a.id === aid ? { ...a, ...patch, ...(patch.fin !== undefined ? { plazo: patch.fin.slice(0, 4) } : {}) } : a)) } : o)) }));
  const addAcc = (o: Objetivo, descripcion = '') => cambiar((p) => ({ ...p, objetivos: p.objetivos.map((x) => (x.id === o.id ? { ...x, acciones: [...x.acciones, { id: `${o.id}-${Date.now()}`, codigo: `${o.codigo}${String.fromCharCode(65 + x.acciones.length)}`, descripcion, responsable: '', plazo: String(anio), indicadores: o.indicadorId ? [o.indicadorId] : [], recursos: '', inversion: '', inicio: '', fin: '' }] } : x)) }));
  const delAcc = (oid: string, aid: string) => cambiar((p) => ({ ...p, objetivos: p.objetivos.map((o) => (o.id === oid ? { ...o, acciones: o.acciones.filter((a) => a.id !== aid) } : o)) }));
  const delObj = (o: Objetivo) => { if (confirm(`¿Eliminar el objetivo «${o.descripcion || o.codigo}» y sus ${o.acciones.length} acciones?`)) cambiar((p) => ({ ...p, objetivos: p.objetivos.filter((x) => x.id !== o.id) })); };
  const addObjVacio = () => cambiar((p) => ({ ...p, objetivos: [...p.objetivos, { id: `o${Date.now()}`, codigo: String(p.objetivos.length + 1), area: areaNueva, descripcion: '', indicadorId: INDICADORES.find((i) => i.area === areaNueva)?.id ?? '', lineaBase: '', meta: '', plazo: String(p.ficha.vigenciaHasta), responsable: '', recursos: '', inversion: '', acciones: [] }] }));
  // Enter baja a la misma columna de la fila siguiente, como en una hoja de cálculo.
  const alPulsar = (e: React.KeyboardEvent<HTMLElement>) => {
    const t = e.target as HTMLElement;
    if (e.key !== 'Enter' || t.tagName === 'TEXTAREA' || !t.dataset.col) return;
    e.preventDefault();
    const todos = [...(e.currentTarget.querySelectorAll(`[data-col="${t.dataset.col}"]`) as NodeListOf<HTMLElement>)];
    todos[todos.indexOf(t) + 1]?.focus();
  };
  const grupos = ORDEN_AREAS.map((area) => ({ area, os: plan.objetivos.filter((o) => o.area === area) })).filter((g) => g.os.length);
  const sugerencias = (o: Objetivo) => [...new Set(MEDIDAS.filter((m) => m.indicador === o.indicadorId || m.area === o.area).flatMap((m) => m.acciones))].filter((x) => !o.acciones.some((a) => a.descripcion === x));
  const ancho = COLS_ACC.reduce((n, [, w]) => n + w, 0);

  return (
    <div className="no-glass bg-slate-50 rounded-2xl border border-slate-300 p-4 md:p-5 space-y-4 shadow-sm">
      <datalist id="circ-equipo">{(plan.ficha.equipo ?? []).filter((m) => m.nombre.trim()).map((m) => <option key={m.id} value={[m.nombre, m.cargo].filter(Boolean).join(' · ')} />)}</datalist>
      <div className="flex flex-wrap items-center gap-2">
        <button className={btnP} onClick={onCatalogo}><Plus size={15} /> Objetivo del catálogo</button>
        <span className="text-xs text-slate-500">o en blanco en</span>
        <select className="border border-slate-300 rounded-lg px-2 py-2 text-sm bg-white" value={areaNueva} onChange={(e) => setAreaNueva(e.target.value as Area)} aria-label="Área del objetivo en blanco">{ORDEN_AREAS.map((a) => <option key={a} value={a}>{AREAS[a].nombre}</option>)}</select>
        <button className={btnS} onClick={addObjVacio}><Plus size={15} /> Objetivo en blanco</button>
      </div>
      {plan.objetivos.length === 0 && <div className="no-glass bg-white rounded-xl border border-slate-200 p-5 text-sm text-slate-600">Aún no hay objetivos. Añada uno del catálogo de medidas sugeridas o en blanco.</div>}
      {grupos.map(({ area, os }, gi) => {
        const col = AREAS[area].color; const avance = os.reduce((x, o) => x + progresoObjetivo(plan, o, anio), 0) / os.length;
        return (
          <details key={area} open className="group">
            <summary className="cursor-pointer list-none">
              <FaseInner area={area} indice={gi + 1}>
                <span className="no-glass text-[11px] font-bold px-2.5 py-1 rounded-full bg-white border border-slate-300 text-slate-700">{os.length} {os.length === 1 ? 'objetivo' : 'objetivos'} · {os.reduce((n, o) => n + o.acciones.length, 0)} acciones</span>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full text-white" style={{ background: col }}>{pc(avance)} en {anio}</span>
              </FaseInner>
            </summary>
            <div className="mt-3 space-y-4 md:pl-6">
              {os.map((o) => {
                const ind = INDICADORES.find((i) => i.id === o.indicadorId); const sug = sugerencias(o);
                return (
                  <div key={o.id} className="no-glass bg-white rounded-2xl border shadow-sm overflow-hidden" style={{ borderColor: `${col}66` }}>
                    <div className="flex flex-wrap items-center gap-3 px-5 py-3.5 border-b border-slate-100">
                      <input className="w-16 text-center text-xs font-black rounded-md border px-2 py-1 bg-slate-50" style={{ color: col, borderColor: `${col}66` }} value={o.codigo} onChange={(e) => patchObj(o.id, { codigo: e.target.value })} aria-label="Código del objetivo" />
                      <input className="flex-1 min-w-[240px] text-base font-extrabold text-slate-900 bg-transparent px-1 py-1 rounded focus:outline-none focus:bg-slate-50 focus:ring-2 focus:ring-brand-500" value={o.descripcion} onChange={(e) => patchObj(o.id, { descripcion: e.target.value })} placeholder="Objetivo" aria-label="Objetivo" />
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded-full border" style={{ color: col, borderColor: `${col}66`, background: `${col}12` }}>{AREAS[area].nombre}</span>
                      <button className="p-1.5 text-slate-400 hover:text-red-600" onClick={() => delObj(o)} title="Eliminar el objetivo" aria-label={`Eliminar el objetivo ${o.codigo}`}><Trash2 size={15} /></button>
                    </div>
                    <div className="px-5 py-4 grid grid-cols-2 md:grid-cols-6 gap-3 bg-slate-50/60">
                      <label className="col-span-2"><span className={etq}>Indicador</span><select className={campoPlan} value={o.indicadorId} onChange={(e) => patchObj(o.id, { indicadorId: e.target.value })}>{INDICADORES.map((i) => <option key={i.id} value={i.id}>{i.id} · {i.nombre}</option>)}</select></label>
                      <label><span className={etq}>Línea base</span><input className={campoPlan} value={o.lineaBase} onChange={(e) => patchObj(o.id, { lineaBase: e.target.value })} placeholder="Valor de partida" /></label>
                      <label><span className={etq}>Meta</span><input className={campoPlan} value={o.meta} onChange={(e) => patchObj(o.id, { meta: e.target.value })} placeholder="p. ej. −5 % en 2028" /></label>
                      <label><span className={etq}>Valor objetivo</span><input type="number" className={campoPlan} value={o.metaValor ?? ''} onChange={(e) => patchObj(o.id, { metaValor: e.target.value === '' ? undefined : Number(e.target.value) })} placeholder={ind?.unidad ?? 'Número'} title={`Valor numérico a alcanzar${ind ? ` (${ind.unidad})` : ''}; dibuja la línea de meta en la evolución anual`} /></label>
                      <label><span className={etq}>Plazo (año)</span><input className={campoPlan} value={o.plazo} onChange={(e) => patchObj(o.id, { plazo: e.target.value })} placeholder="2028" /></label>
                      <label className="col-span-2"><span className={etq}>Responsable</span><input className={campoPlan} list="circ-equipo" value={o.responsable} onChange={(e) => patchObj(o.id, { responsable: e.target.value })} placeholder="Elija del equipo o escriba" /></label>
                      <label className="col-span-2"><span className={etq}>Recursos</span><input className={campoPlan} value={o.recursos} onChange={(e) => patchObj(o.id, { recursos: e.target.value })} placeholder="Recursos necesarios" /></label>
                      <label className="col-span-2"><span className={etq}>Inversión</span><input className={campoPlan} value={o.inversion} onChange={(e) => patchObj(o.id, { inversion: e.target.value })} placeholder="p. ej. 120.000 €" /></label>
                    </div>
                    <div className="px-5 pt-3 flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Sugerencias</span>
                      <select className="flex-1 min-w-[220px] border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white" value="" onChange={(e) => { if (e.target.value) addAcc(o, e.target.value); }} aria-label="Añadir acción recomendada">
                        <option value="">Añadir acción recomendada…</option>{sug.map((x) => <option key={x} value={x}>{x}</option>)}
                      </select>
                    </div>
                    <div className="px-5 pt-3 pb-4">
                      <div className="flex items-center mb-2"><span className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex-1">Plan de acción</span><button className="text-[11px] font-black uppercase tracking-wide px-3 py-1.5 rounded-lg bg-green-50 text-green-800 border border-green-200 hover:bg-green-100 inline-flex items-center gap-1" onClick={() => addAcc(o)}><Plus size={13} /> Nueva acción</button></div>
                      <div className="no-glass bg-white rounded-xl border border-slate-300 overflow-x-auto" onKeyDown={alPulsar}>
                        <table className="text-xs border-collapse" style={{ minWidth: ancho, width: '100%', tableLayout: 'fixed' }}>
                          <colgroup>{COLS_ACC.map(([n, w]) => <col key={n || 'x'} style={{ width: w }} />)}</colgroup>
                          <thead><tr className="bg-slate-100 text-left text-[10px] uppercase tracking-wide text-slate-600">{COLS_ACC.map(([n]) => <th key={n || 'x'} className="px-2 py-2 border border-slate-200 font-bold">{n}</th>)}</tr></thead>
                          <tbody>
                            {o.acciones.length === 0 && <tr><td colSpan={COLS_ACC.length} className="px-3 py-4 text-center text-slate-500 italic border border-slate-200">Sin acciones. Añada una recomendada o una nueva.</td></tr>}
                            {o.acciones.map((a) => (
                              <tr key={a.id} className="bg-white hover:bg-slate-50/80">
                                <td className="border border-slate-200 px-2 py-1.5 text-center"><span className="text-[10px] font-black px-1.5 py-0.5 rounded" style={{ color: col, background: `${col}1A` }}>{a.codigo}</span></td>
                                <td className="border border-slate-200"><input className={celdaIn} data-col="desc" value={a.descripcion} onChange={(e) => setAcc(o.id, a.id, { descripcion: e.target.value })} placeholder="Acción" aria-label="Acción" /></td>
                                <td className="border border-slate-200"><CeldaIndicadores seleccion={a.indicadores ?? []} onChange={(ids) => setAcc(o.id, a.id, { indicadores: ids })} /></td>
                                <td className="border border-slate-200"><input className={celdaIn} data-col="resp" list="circ-equipo" value={a.responsable} onChange={(e) => setAcc(o.id, a.id, { responsable: e.target.value })} placeholder="Responsable" aria-label="Responsable de la acción" /></td>
                                <td className="border border-slate-200"><input type="date" className={celdaIn} data-col="ini" value={a.inicio ?? ''} onChange={(e) => setAcc(o.id, a.id, { inicio: e.target.value })} aria-label="Inicio de la acción" /></td>
                                <td className="border border-slate-200"><input type="date" className={celdaIn} data-col="fin" value={a.fin ?? ''} min={a.inicio || undefined} onChange={(e) => setAcc(o.id, a.id, { fin: e.target.value })} aria-label="Fin de la acción" /></td>
                                <td className="border border-slate-200"><input className={celdaIn} data-col="rec" value={a.recursos ?? ''} onChange={(e) => setAcc(o.id, a.id, { recursos: e.target.value })} placeholder="Recursos" aria-label="Recursos de la acción" /></td>
                                <td className="border border-slate-200"><input className={celdaIn} data-col="inv" value={a.inversion ?? ''} onChange={(e) => setAcc(o.id, a.id, { inversion: e.target.value })} placeholder="Inversión" aria-label="Inversión de la acción" /></td>
                                <td className="border border-slate-200 text-center"><button className="p-1.5 text-slate-400 hover:text-red-600" onClick={() => delAcc(o.id, a.id)} title="Eliminar la acción" aria-label={`Eliminar la acción ${a.codigo}`}><Trash2 size={14} /></button></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </details>
        );
      })}
    </div>
  );
};

const CatalogoMedidas: React.FC<{ onCerrar: () => void; onElegir: (m: (typeof MEDIDAS)[number]) => void }> = ({ onCerrar, onElegir }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4" role="dialog" aria-modal="true" aria-label="Catálogo de medidas">
    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col">
      <div className="flex items-center px-5 py-4 border-b border-slate-200"><h2 className="text-base font-bold flex-1">Catálogo de objetivos y medidas</h2><button onClick={onCerrar} className="p-1.5 text-slate-500 hover:text-slate-900" aria-label="Cerrar"><X size={18} /></button></div>
      <div className="overflow-auto p-4 space-y-2">
        {MEDIDAS.map((m) => (
          <div key={m.objetivo} className="rounded-xl border border-slate-200 p-3">
            <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full" style={{ background: AREAS[m.area].color }} /><p className="text-sm font-bold text-slate-800 flex-1">{m.objetivo}</p><button className={btnP} onClick={() => onElegir(m)}>Añadir</button></div>
            <p className="text-[11px] text-slate-500 mt-1">{nombreArea(m.area)} · {m.acciones.length} acciones sugeridas: {m.acciones.slice(0, 3).join(' · ')}…</p>
          </div>
        ))}
      </div>
    </div>
  </div>
);

// ───────────────────────────── Seguimiento ─────────────────────────────
const SeguimientoPanel: React.FC<{ plan: Plan; anio: number; cambiar: (f: (p: Plan) => Plan) => void; cerrado: boolean }> = ({ plan, anio, cambiar, cerrado }) => {
  const seg = plan.seguimiento[anio];
  const [abiertos, setAbiertos] = useState<Record<string, boolean>>({});
  const estaAbierto = (id: string) => abiertos[id] ?? true;
  /** Pulsar el título del área despliega todos sus objetivos; si ya lo están todos, los pliega. */
  const alternarArea = (ids: string[]) => { const abrir = ids.some((id) => !estaAbierto(id)); setAbiertos((m) => ({ ...m, ...Object.fromEntries(ids.map((id) => [id, abrir])) })); };
  const setSeg = (aid: string, f: (s: ReturnType<typeof vacioSeg>) => ReturnType<typeof vacioSeg>) => cambiar((p) => {
    const a = p.seguimiento[anio] ?? { cerrado: false, acciones: {} };
    return { ...p, seguimiento: { ...p.seguimiento, [anio]: { ...a, acciones: { ...a.acciones, [aid]: f(a.acciones[aid] ?? vacioSeg()) } } } };
  });
  const alternarCierre = () => {
    if (!cerrado && !confirm(`¿Cerrar el seguimiento de ${anio}? Quedará bloqueado hasta que se reabra.`)) return;
    cambiar((p) => ({ ...p, seguimiento: { ...p.seguimiento, [anio]: { ...(p.seguimiento[anio] ?? { acciones: {} }), cerrado: !cerrado } } }));
  };
  if (plan.objetivos.length === 0) return <div className={`${card} text-sm text-slate-600`}>Defina antes los objetivos en «Plan de acción».</div>;
  return (
    <div className="no-glass bg-slate-50 rounded-2xl border border-slate-300 p-4 md:p-5 space-y-3 shadow-sm">
      <div className="flex flex-wrap items-center justify-end gap-3">
        {cerrado && <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-green-100 text-green-800 inline-flex items-center gap-1"><Lock size={12} /> Año cerrado</span>}
        <button className={cerrado ? btnS : btnP} onClick={alternarCierre}>{cerrado ? <><Unlock size={14} /> Reabrir {anio}</> : <><Lock size={14} /> Cerrar seguimiento {anio}</>}</button>
      </div>
      {ORDEN_AREAS.map((area) => ({ area, os: plan.objetivos.filter((o) => o.area === area) })).filter((g) => g.os.length).map(({ area, os }, gi) => (
        <React.Fragment key={area}>
        <div role="button" tabIndex={0} className="cursor-pointer select-none" aria-expanded={os.every((o) => estaAbierto(o.id))} title="Pulse para desplegar o plegar todos los objetivos del área"
          onClick={() => alternarArea(os.map((o) => o.id))} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alternarArea(os.map((o) => o.id)); } }}>
          <FaseInner area={area} indice={gi + 1} abierto={os.every((o) => estaAbierto(o.id))}>
            <span className="no-glass text-[11px] font-bold px-2.5 py-1 rounded-full bg-white border border-slate-300 text-slate-700">{os.length} {os.length === 1 ? 'objetivo' : 'objetivos'} · {os.reduce((n, o) => n + o.acciones.length, 0)} acciones</span>
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full text-white" style={{ background: AREAS[area].color }}>{pc(os.reduce((x, o) => x + progresoObjetivo(plan, o, anio), 0) / os.length)} en {anio}</span>
          </FaseInner>
        </div>
        <div className="space-y-4 md:pl-6">
        {os.map((o) => { const col = AREAS[area].color; return (
        <details key={o.id} className="no-glass bg-white rounded-2xl border shadow-sm overflow-hidden" style={{ borderColor: `${col}66` }} open={estaAbierto(o.id)} onToggle={(e) => { const ab = (e.currentTarget as HTMLDetailsElement).open; if (ab !== estaAbierto(o.id)) setAbiertos((m) => ({ ...m, [o.id]: ab })); }}>
          <summary className="cursor-pointer list-none flex flex-wrap items-center gap-3 px-5 py-3.5 border-b border-slate-100">
            <span className="w-16 text-center text-xs font-black rounded-md border px-2 py-1 bg-slate-50" style={{ color: col, borderColor: `${col}66` }}>{o.codigo}</span>
            <span className="flex-1 min-w-[240px] text-base font-extrabold text-slate-900">{o.descripcion}</span>
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full border" style={{ color: col, borderColor: `${col}66`, background: `${col}12` }}>{AREAS[area].nombre}</span>
            <span className="w-28"><Barra valor={progresoObjetivo(plan, o, anio)} color={col} /></span>
            <span className="text-xs font-black text-slate-800 w-10 text-right">{pc(progresoObjetivo(plan, o, anio))}</span>
          </summary>
          <div className="px-5 pt-3 pb-4">
            <span className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-2">Seguimiento trimestral · {anio}</span>
            <div className="no-glass bg-white rounded-xl border border-slate-300 overflow-x-auto">
              <table className="text-xs border-collapse" style={{ minWidth: 1050, width: '100%', tableLayout: 'fixed' }}>
                <colgroup>{[60, 260, 130, 44, 44, 44, 44, 190, 170, 64].map((w, k) => <col key={k} style={{ width: w }} />)}</colgroup>
                <thead><tr className="bg-slate-100 text-left text-[10px] uppercase tracking-wide text-slate-600">
                  {['ID', 'Acción', 'Responsable'].map((n) => <th key={n} className="px-2 py-2 border border-slate-200 font-bold">{n}</th>)}
                  {TRIMESTRES.map((t) => <th key={t} className="px-1 py-2 border border-slate-200 font-bold text-center">{t.toUpperCase()}</th>)}
                  {['Evidencia', 'Notas', 'Avance'].map((n) => <th key={n} className="px-2 py-2 border border-slate-200 font-bold">{n}</th>)}
                </tr></thead>
                <tbody>
                  {o.acciones.length === 0 && <tr><td colSpan={10} className="px-3 py-4 text-center text-slate-500 italic border border-slate-200">Este objetivo no tiene acciones. Añádalas en «Plan de acción».</td></tr>}
                  {o.acciones.map((a) => {
                    const sg = seg?.acciones[a.id] ?? vacioSeg();
                    return (
                      <tr key={a.id} className="bg-white hover:bg-slate-50/80">
                        <td className="border border-slate-200 px-2 py-1.5 text-center"><span className="text-[10px] font-black px-1.5 py-0.5 rounded" style={{ color: col, background: `${col}1A` }}>{a.codigo}</span></td>
                        <td className="border border-slate-200 px-2 py-1.5 text-slate-900">{a.descripcion || <span className="text-slate-400">Sin descripción</span>}</td>
                        <td className="border border-slate-200 px-2 py-1.5 text-slate-700">{a.responsable || <span className="text-slate-400">Sin responsable</span>}</td>
                        {TRIMESTRES.map((t) => <td key={t} className="border border-slate-200 text-center"><input type="checkbox" className="w-4 h-4 accent-green-600" checked={sg[t].cumple} disabled={cerrado} aria-label={`${a.codigo} ${t.toUpperCase()} cumplido`} onChange={(e) => setSeg(a.id, (x) => ({ ...x, [t]: { ...x[t], cumple: e.target.checked } }))} /></td>)}
                        <td className="border border-slate-200"><input className={celdaIn} placeholder="Documento, factura, acta…" disabled={cerrado} value={TRIMESTRES.map((t) => sg[t].evidencia).find((x) => x) ?? ''} onChange={(e) => setSeg(a.id, (x) => { const t = [...TRIMESTRES].reverse().find((q) => x[q].cumple) ?? 't1'; return { ...x, [t]: { ...x[t], evidencia: e.target.value } }; })} aria-label="Evidencia" /></td>
                        <td className="border border-slate-200"><input className={celdaIn} placeholder="Notas" disabled={cerrado} value={sg.notas} onChange={(e) => setSeg(a.id, (x) => ({ ...x, notas: e.target.value }))} aria-label="Notas" /></td>
                        <td className="border border-slate-200 px-2 py-1.5 text-center font-bold text-slate-800">{pc(progresoAccion(sg))}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </details>
        ); })}
        </div>
        </React.Fragment>
      ))}
    </div>
  );
};

// ───────────────────────────── Cumplimiento ─────────────────────────────
const CumplimientoPanel: React.FC<{ plan: Plan; anio: number; filasC: ReturnType<typeof cumplimiento>; cambiar: (f: (p: Plan) => Plan) => void }> = ({ plan, anio, filasC, cambiar }) => {
  const set = (id: string, k: 'estado' | 'evidencia' | 'nota', v: string) => cambiar((p) => ({ ...p, requisitos: { ...p.requisitos, [id]: { estado: 'pendiente', evidencia: '', nota: '', ...(p.requisitos[id] ?? {}), [k]: v } } }));
  const cm = camas(plan, anio);
  const color = (e: EstadoReq) => ESTADOS.find((x) => x[0] === e)![2];
  const porArea = (['general', ...ORDEN_AREAS] as Array<Area | 'general'>).map((a) => ({ a, filas: filasC.filter((f) => f.area === a) })).filter((g) => g.filas.length);
  return (
    <div className="space-y-4">
      {porArea.map(({ a, filas }) => (
        <div key={a} className={card}>
          <h2 className="text-sm font-bold text-slate-800 mb-2">{nombreArea(a)}</h2>
          <div className="space-y-2">{filas.map((f) => (
            <div key={f.id} className={`rounded-xl border p-3 ${f.alerta ? 'border-amber-300 bg-amber-50/50' : 'border-slate-200'}`}>
              <div className="flex flex-wrap items-start gap-3">
                <div className="flex-1 min-w-[240px]"><p className="text-sm text-slate-800">{f.texto}</p><p className="text-[11px] text-slate-500">{f.norma} · {f.exigible ? 'exigible desde' : 'será exigible desde'} {new Date(f.desde).toLocaleDateString('es-ES')}</p></div>
                <select className={`text-xs font-bold rounded-lg px-2.5 py-1.5 border-0 ${color(f.estado)}`} value={f.estado} onChange={(e) => set(f.id, 'estado', e.target.value)} aria-label={`Estado: ${f.texto}`}>{ESTADOS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
              </div>
              <div className="grid sm:grid-cols-2 gap-2 mt-2">
                <input className={`${input} text-xs`} placeholder="Evidencia" value={f.evidencia} onChange={(e) => set(f.id, 'evidencia', e.target.value)} />
                <input className={`${input} text-xs`} placeholder="Nota / plan para cumplirlo" value={f.nota} onChange={(e) => set(f.id, 'nota', e.target.value)} />
              </div>
            </div>
          ))}</div>
        </div>
      ))}
      <div className={card}>
        <h2 className="text-sm font-bold text-slate-800 mb-1">Camas elevables ({CATEGORIAS_HOTEL[plan.ficha.categoria]})</h2>
        <p className="text-xs text-slate-600 mb-3">En {anio} se exige al menos el <strong>{cm.exigido} %</strong> de camas elevables. {cm.cumple === null ? 'Indique el porcentaje instalado.' : cm.cumple ? 'El establecimiento cumple.' : 'Por debajo de lo exigido.'}</p>
        <label className="text-xs font-semibold text-slate-700 inline-flex items-center gap-2">Instaladas en {anio} (%)
          <input type="number" min={0} max={100} className={`${input} w-24`} value={plan.camasElevablesInstaladas[anio] ?? ''} onChange={(e) => cambiar((p) => ({ ...p, camasElevablesInstaladas: { ...p.camasElevablesInstaladas, [anio]: e.target.value === '' ? undefined : Number(e.target.value) } }))} /></label>
        <div className="overflow-x-auto mt-3"><table className="w-full text-xs"><thead><tr className="text-left text-slate-600 border-b border-slate-200"><th className="py-1.5">Categoría</th>{[2023, 2024, 2025, 2026, 2027, 2028].map((a) => <th key={a} className={`text-right ${a === anio ? 'text-brand-700' : ''}`}>{a}</th>)}</tr></thead>
          <tbody>{tablaCamas().map((t) => <tr key={t.categoria} className={`border-b border-slate-100 ${t.categoria === plan.ficha.categoria ? 'font-bold bg-green-50' : ''}`}><td className="py-1.5">{t.nombre}</td>{t.porAnio.map((p, i) => <td key={i} className="text-right tabular-nums">{p === null ? '—' : `${p} %`}</td>)}</tr>)}</tbody></table></div>
        <p className="text-[10px] text-slate-500 mt-2">Porcentajes según el resumen de la guía; pendiente de contraste final con el texto legal.</p>
      </div>
      <p className="text-[11px] text-slate-500">{REQUISITOS.length} requisitos de la Ley 3/2022 y normativa asociada. Los OCA y requisitos legales sectoriales (legionella, APPCC, gases, etc.) se gestionan aparte.</p>
    </div>
  );
};

// ───────────────────────────── Informe ─────────────────────────────
const descargar = (blob: Blob, nombre: string) => { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000); };
const imagenBytes = async (url: string) => { try { const r = await fetch(url); return r.ok ? new Uint8Array(await r.arrayBuffer()) : undefined; } catch { return undefined; } };

/** Control de versiones y disponibilidad del plan (lo exige la guía AETIB). */
const ControlPlan: React.FC<{ plan: Plan; cambiar: (f: (p: Plan) => Plan) => void; usuario: string }> = ({ plan, cambiar, usuario }) => {
  const [nuevo, setNuevo] = useState<{ tipo: TipoRegistro; descripcion: string; version: string }>({ tipo: 'revision', descripcion: '', version: String(plan.version) });
  const hist = [...(plan.historial ?? [])].sort((a, b) => b.fecha.localeCompare(a.fecha));
  const disp = plan.disponibilidad ?? { inspeccion: '', representantes: '', trabajadores: '' };
  const setDisp = (k: keyof typeof disp, v: string) => cambiar((p) => ({ ...p, disponibilidad: { ...disp, ...(p.disponibilidad ?? {}), [k]: v } }));
  const anotar = () => {
    if (!nuevo.descripcion.trim()) return;
    cambiar((p) => ({ ...p, historial: [...(p.historial ?? []), { id: `r${Date.now()}`, fecha: HOY, tipo: nuevo.tipo, version: nuevo.version, descripcion: nuevo.descripcion.trim(), autor: usuario }] }));
    setNuevo({ ...nuevo, descripcion: '' });
  };
  return (
    <details className={card}>
      <summary className="cursor-pointer text-sm font-bold text-slate-800">Control del plan: versiones y disponibilidad <span className="text-xs font-semibold text-slate-500">· {hist.length} {hist.length === 1 ? 'registro' : 'registros'}</span></summary>
      <div className="mt-3 grid lg:grid-cols-2 gap-5">
        <div>
          <p className="text-xs font-bold text-slate-700 mb-1">Registro de modificaciones, revisiones y renovaciones</p>
          <div className="grid grid-cols-12 gap-2 mb-2">
            <select className={`${input} col-span-5`} value={nuevo.tipo} onChange={(e) => setNuevo({ ...nuevo, tipo: e.target.value as TipoRegistro })} aria-label="Tipo de registro">{(Object.keys(TIPOS_REGISTRO) as TipoRegistro[]).map((t) => <option key={t} value={t}>{TIPOS_REGISTRO[t]}</option>)}</select>
            <input className={`${input} col-span-3`} value={nuevo.version} onChange={(e) => setNuevo({ ...nuevo, version: e.target.value })} placeholder="Versión" aria-label="Versión" />
            <button className={`${btnP} col-span-4 justify-center`} onClick={anotar} disabled={!nuevo.descripcion.trim()}><Plus size={14} /> Anotar</button>
            <input className={`${input} col-span-12`} value={nuevo.descripcion} onChange={(e) => setNuevo({ ...nuevo, descripcion: e.target.value })} placeholder="Qué se ha hecho o cambiado" aria-label="Descripción del registro" onKeyDown={(e) => { if (e.key === 'Enter') anotar(); }} />
          </div>
          {hist.length === 0 ? <p className="text-xs text-slate-500 italic">Aún no hay registros. Anote la elaboración del plan y cada revisión, modificación o renovación.</p>
            : <ul className="divide-y divide-slate-100 text-xs">{hist.map((r) => (
              <li key={r.id} className="py-1.5 flex gap-2"><span className="text-slate-500 tabular-nums shrink-0">{new Date(r.fecha).toLocaleDateString('es-ES')}</span><span className="font-bold text-slate-700 shrink-0">{TIPOS_REGISTRO[r.tipo]}{r.version ? ` v${r.version}` : ''}</span><span className="flex-1 text-slate-700">{r.descripcion}{r.autor && <span className="text-slate-400"> · {r.autor}</span>}</span>
                <button className="text-slate-300 hover:text-red-500" aria-label="Quitar el registro" onClick={() => { if (confirm('¿Quitar este registro?')) cambiar((p) => ({ ...p, historial: (p.historial ?? []).filter((x) => x.id !== r.id) })); }}><Trash2 size={13} /></button></li>))}</ul>}
        </div>
        <div className="space-y-2">
          <p className="text-xs font-bold text-slate-700">Disponibilidad del plan</p>
          <label className="text-[11px] font-semibold text-slate-600 block">Inspección de la administración turística<input className={`${input} mt-0.5`} value={disp.inspeccion} onChange={(e) => setDisp('inspeccion', e.target.value)} placeholder="p. ej. Copia en Dirección y en formato electrónico" /></label>
          <label className="text-[11px] font-semibold text-slate-600 block">Representantes legales de las personas trabajadoras<input className={`${input} mt-0.5`} value={disp.representantes} onChange={(e) => setDisp('representantes', e.target.value)} placeholder="p. ej. Copia entregada al comité de empresa" /></label>
          <label className="text-[11px] font-semibold text-slate-600 block">Personas trabajadoras (consulta)<input className={`${input} mt-0.5`} value={disp.trabajadores} onChange={(e) => setDisp('trabajadores', e.target.value)} placeholder="p. ej. Intranet y tablón de personal" /></label>
        </div>
      </div>
    </details>
  );
};

const InformePanel: React.FC<{ plan: Plan; anio: number; cambiar: (f: (p: Plan) => Plan) => void; usuario: string }> = ({ plan, anio, cambiar, usuario }) => {
  const marco = useRef<HTMLIFrameElement>(null);
  const [generando, setGenerando] = useState(false);
  const [doc, setDoc] = useState<'plan' | 'revision'>('plan');
  const modelo = useMemo(() => (doc === 'plan' ? construirInformeCirculardad(plan, { anioEvaluacion: anio, hoy: HOY }) : construirInformeRevision(plan, { anioEvaluacion: anio, hoy: HOY })), [plan, anio, doc]);
  const html = useMemo(() => informeAHtml(modelo, { baseUrl: window.location.origin }), [modelo]);
  const rev = plan.revisiones?.[anio] ?? { conclusiones: '', propuestas: '' };
  const setRev = (k: 'conclusiones' | 'propuestas', v: string) => cambiar((p) => ({ ...p, revisiones: { ...(p.revisiones ?? {}), [anio]: { ...rev, ...(p.revisiones?.[anio] ?? {}), [k]: v } } }));
  const word = async () => {
    setGenerando(true);
    try {
      const [{ informeADocx }, { svgAPng }, { cargarMarca }] = await Promise.all([import('../huella/informeDocx'), import('../huella/svgPng'), import('../huella/marca')]);
      const marca = await cargarMarca();
      descargar(await informeADocx(modelo, marca, svgAPng), doc === 'plan' ? `${modelo.meta.codigo}_Plan_circularidad_${anio}_V${String(plan.version).padStart(2, '0')}.docx` : `${modelo.meta.codigo}_Revision_anual_circularidad_${anio}.docx`);
    } finally { setGenerando(false); }
  };
  return (
    <div className="space-y-3">
      <div className="inline-flex rounded-xl border border-slate-300 overflow-hidden bg-white text-sm font-semibold" role="tablist" aria-label="Documento">
        {([['plan', 'Plan de circularidad'], ['revision', 'Revisión anual']] as const).map(([k, n]) => (
          <button key={k} role="tab" aria-selected={doc === k} onClick={() => setDoc(k)} className={`px-4 py-2 transition-colors ${doc === k ? 'text-white' : 'text-slate-700 hover:bg-slate-50'}`} style={doc === k ? { background: '#0002C9' } : undefined}>{n}</button>
        ))}
      </div>
      {doc === 'plan' && <ControlPlan plan={plan} cambiar={cambiar} usuario={usuario} />}
      {doc === 'revision' && (
        <div className={`${card} grid md:grid-cols-2 gap-3`}>
          <label className="text-xs font-semibold text-slate-700">Conclusiones de la revisión de {anio}<textarea rows={4} className={`${input} mt-1`} value={rev.conclusiones} onChange={(e) => setRev('conclusiones', e.target.value)} placeholder="Qué ha ido bien, qué no, y por qué" /></label>
          <label className="text-xs font-semibold text-slate-700">Propuestas de mejora para {anio + 1}<textarea rows={4} className={`${input} mt-1`} value={rev.propuestas} onChange={(e) => setRev('propuestas', e.target.value)} placeholder="Cambios en objetivos, acciones o indicadores" /></label>
        </div>
      )}
      <div className={`${card} flex flex-wrap items-center gap-3`}>
        <div className="flex-1 min-w-[220px]"><p className="text-sm font-bold text-slate-800">{modelo.meta.titulo} · {anio}</p><p className="text-xs text-slate-600">{modelo.meta.estado} · {modelo.meta.edicion}</p></div>
        <button className={btnS} onClick={() => marco.current?.contentWindow?.print()}><Printer size={15} /> Imprimir / guardar PDF</button>
        <button className={btnP} onClick={word} disabled={generando}>{generando ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} Descargar Word</button>
        {doc === 'plan' && <button className={btnS} onClick={() => cambiar((p) => ({ ...p, cerrado: !p.cerrado }))}>{plan.cerrado ? <><Unlock size={14} /> Volver a borrador</> : <><CheckCircle2 size={14} /> Marcar como aprobado</>}</button>}
      </div>
      {modelo.pendientes.length > 0 && (
        <details className={`${card} border-amber-200`}><summary className="cursor-pointer text-sm font-bold text-slate-800 flex items-center gap-2"><AlertTriangle size={15} className="text-amber-600" /> {modelo.pendientes.length} dato(s) por completar antes de entregarlo</summary>
          <ul className="mt-2 text-xs text-slate-700 list-disc pl-5 space-y-0.5">{modelo.pendientes.map((x, i) => <li key={i}>{x}</li>)}</ul></details>
      )}
      <iframe ref={marco} title="Vista previa del informe" srcDoc={html} className="w-full rounded-lg border border-slate-200 bg-white" style={{ height: 720 }} />
    </div>
  );
};

// ---------- Biblioteca de planes ----------
const fechaCorta = (iso: string) => new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });

const NUEVA_ORG = '__nueva__';
const hayBorrador = () => { try { return !!localStorage.getItem(CLAVE_BORRADOR); } catch { return false; } };
const cargarBorrador = (): Plan => {
  try { const s = localStorage.getItem(CLAVE_BORRADOR); if (s) return JSON.parse(s) as Plan; } catch { /* sin almacenamiento */ }
  return planVacio({ establecimiento: '' });
};

const CircularidadView: React.FC<{ onBack: () => void; currentUser: string }> = ({ onBack, currentUser }) => {
  const [abierto, setAbierto] = useState<{ id: string | null; organizacionId?: string; plan: Plan; claveLocal?: string; etiqueta?: string } | null>(null);
  const [nombreNuevo, setNombreNuevo] = useState('');
  const [planes, setPlanes] = useState<FilaPlan[]>([]);
  const [orgs, setOrgs] = useState<Organizacion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [orgNueva, setOrgNueva] = useState('');
  const [hotelSuiteSel, setHotelSuiteSel] = useState<HotelSuite | null>(null);
  const [anioInicioNuevo, setAnioInicioNuevo] = useState<number>(() => new Date().getFullYear());
  const [creando, setCreando] = useState(false);

  const recargar = async () => {
    setCargando(true); setError('');
    try { const [p, o] = await Promise.all([circularidadService.listar(), huellaService.organizaciones()]); setPlanes(p); setOrgs(o); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setCargando(false); }
  };
  useEffect(() => { void recargar(); }, []);

  const abrir = async (id: string) => {
    setError('');
    try {
      const fila = planes.find((p) => p.id === id);
      setAbierto({ id, organizacionId: fila?.organizacion_id, plan: await circularidadService.abrir(id) });
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  };
  const crear = async () => {
    const esNueva = orgNueva === NUEVA_ORG;
    if (esNueva ? (!nombreNuevo.trim() && !hotelSuiteSel) : !orgs.find((o) => o.id === orgNueva)) return;
    setCreando(true); setError('');
    try {
      let org: Organizacion;
      let capacidadSuite: number | undefined;
      let direccionSuite = '';
      let empresaSuite = '';
      let habitacionesSuite: number | undefined;

      if (esNueva && hotelSuiteSel) {
        const baseOrg = organizacionDesdeHotel(hotelSuiteSel);
        org = await huellaService.crearOrganizacion({ ...baseOrg, nombre: hotelSuiteSel.nombre_hotel?.trim() || baseOrg.nombre });
        const centro = centroDesdeHotel(hotelSuiteSel);
        await huellaService.crearCentro({ ...centro, organizacion_id: org.id }).catch(() => null);
        empresaSuite = hotelSuiteSel.titular?.trim() || hotelSuiteSel.cadena_hotelera?.trim() || org.nombre;
        direccionSuite = centro.direccion ?? [hotelSuiteSel.municipio, hotelSuiteSel.isla].filter(Boolean).join(', ');
        habitacionesSuite = hotelSuiteSel.num_habitaciones ?? undefined;
        capacidadSuite = hotelSuiteSel.num_plazas ?? undefined;
      } else {
        org = esNueva ? await huellaService.crearOrganizacion({ nombre: nombreNuevo.trim() }) : orgs.find((o) => o.id === orgNueva)!;
        const centros = await huellaService.centros(org.id).catch(() => []);
        const uno = centros.length === 1 ? centros[0] : undefined;
        empresaSuite = org.razon_social?.trim() || org.nombre;
        direccionSuite = uno?.direccion ?? org.direccion ?? '';
        habitacionesSuite = uno?.unidades_alojamiento ?? undefined;
        if (uno?.suite_hotel_id) {
          const hs = await huellaService.buscarHoteles({ id: uno.suite_hotel_id, limite: 1 }).catch(() => []);
          if (hs[0]) {
            if (!habitacionesSuite && hs[0].num_habitaciones) habitacionesSuite = hs[0].num_habitaciones;
            if (hs[0].num_plazas) capacidadSuite = hs[0].num_plazas;
            if (!direccionSuite && hs[0].direccion_completa) direccionSuite = hs[0].direccion_completa;
            if (!org.razon_social && hs[0].titular) empresaSuite = hs[0].titular;
          }
        }
      }

      const plan = planVacio({
        establecimiento: hotelSuiteSel?.nombre_hotel?.trim() || org.nombre,
        empresa: empresaSuite || org.nombre,
        direccion: direccionSuite,
        habitaciones: habitacionesSuite,
        capacidad: capacidadSuite,
      }, anioInicioNuevo);
      const fila = await circularidadService.crear(org.id, plan);
      setNombreNuevo(''); setOrgNueva(''); setHotelSuiteSel(null);
      setAbierto({ id: fila.id, organizacionId: org.id, plan: fila.plan });
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setCreando(false); }
  };
  const salir = () => { setAbierto(null); void recargar(); };

  if (abierto) return <Editor key={abierto.id ?? abierto.claveLocal ?? 'demo'} plan0={abierto.plan} organizacionId={abierto.organizacionId} demo={abierto.id === null} claveLocal={abierto.claveLocal} etiqueta={abierto.etiqueta} currentUser={currentUser} onSalir={salir} onGuardar={abierto.id ? (p) => circularidadService.guardar(abierto.id!, p) : undefined} />;

  const sinPlan = orgs.filter((o) => !planes.some((p) => p.organizacion_id === o.id));
  const nombreOrg = (id: string) => orgs.find((o) => o.id === id)?.nombre;
  return (
    <div className="min-h-screen bg-slate-100 font-sans text-slate-900 p-4 md:p-8">
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="p-2 rounded-lg hover:bg-white" aria-label="Volver al inicio"><ArrowLeft size={18} /></button>
          <img src="/logo-hsgreen-recortado.png" alt="HS GREEN" className="h-10 w-auto object-contain" />
          <h1 className="text-xl font-extrabold">Planes de circularidad</h1>
        </div>
        {error && <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-800 rounded-xl px-4 py-3 text-sm" role="alert"><AlertTriangle size={16} className="mt-0.5 shrink-0" /><span className="flex-1">{error}</span></div>}
        <div className={card}>
          <h2 className="font-bold mb-3">Nuevo plan</h2>
          <div className="flex flex-wrap gap-2 items-center">
            <select className={`${input} flex-1 min-w-[220px]`} value={orgNueva} onChange={(e) => { setOrgNueva(e.target.value); if (e.target.value !== NUEVA_ORG) setHotelSuiteSel(null); }} aria-label="Organización">
              <option value="">Elija la organización…</option>
              {sinPlan.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
              <option value={NUEVA_ORG}>＋ Nuevo hotel (buscar en HS Suite o crear desde cero)…</option>
            </select>
            {orgNueva === NUEVA_ORG && (
              <input className={`${input} flex-1 min-w-[220px]`} value={nombreNuevo} onChange={(e) => { setNombreNuevo(e.target.value); setHotelSuiteSel(null); }} placeholder="Nombre del establecimiento o empresa" aria-label="Nombre de la nueva organización" onKeyDown={(e) => { if (e.key === 'Enter') void crear(); }} />
            )}
            <select className={`${input} w-auto`} value={anioInicioNuevo} onChange={(e) => setAnioInicioNuevo(Number(e.target.value))} aria-label="Año de inicio del plan" title="Año de inicio de vigencia del plan (5 años)">
              {Array.from({ length: new Date().getFullYear() + 2 - 2020 }, (_, i) => 2020 + i).map((a) => (
                <option key={a} value={a}>Inicio {a} ({a}–{a + 4})</option>
              ))}
            </select>
            <button className={btnP} disabled={!orgNueva || (orgNueva === NUEVA_ORG && !nombreNuevo.trim() && !hotelSuiteSel) || creando} onClick={() => void crear()}>{creando ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />} Crear plan</button>
          </div>
          {orgNueva === NUEVA_ORG && (
            <div className="mt-3">
              <BuscadorSuiteCompacto
                etiqueta="Buscar en BBDD de HS Suite"
                alElegir={(h) => { setHotelSuiteSel(h); setNombreNuevo(h.nombre_hotel?.trim() || ''); }}
              />
              {hotelSuiteSel && (
                <p className="text-xs text-emerald-700 font-semibold -mt-2 mb-1">
                  ✓ Seleccionado de HS Suite: {hotelSuiteSel.nombre_hotel} ({[hotelSuiteSel.titular, hotelSuiteSel.municipio, hotelSuiteSel.num_habitaciones ? `${hotelSuiteSel.num_habitaciones} hab.` : null, hotelSuiteSel.num_plazas ? `${hotelSuiteSel.num_plazas} plazas` : null].filter(Boolean).join(' · ')})
                </p>
              )}
            </div>
          )}
          <p className="text-xs text-slate-500 mt-2">Se crea un plan por establecimiento. Si la organización ya existe en Huella de carbono (o la buscas en HS Suite), la ficha se rellena automáticamente con sus datos.</p>
        </div>
        <div className={card}>
          <h2 className="font-bold mb-3">Planes guardados</h2>
          {cargando ? <p className="text-sm text-slate-600 inline-flex items-center gap-2"><Loader2 size={15} className="animate-spin" /> Cargando…</p>
            : planes.length === 0 ? <p className="text-sm text-slate-600">Todavía no hay planes. Cree el primero arriba o abra el ejemplo.</p>
            : <ul className="divide-y divide-slate-100">{planes.map((p) => (
              <li key={p.id}><button className="w-full flex items-center gap-3 py-3 text-left hover:bg-slate-50 rounded-lg px-2" onClick={() => void abrir(p.id)}>
                <div className="flex-1 min-w-0"><p className="font-semibold truncate">{p.nombre}</p><p className="text-xs text-slate-500 truncate">{nombreOrg(p.organizacion_id) ?? 'Organización'} · Plan {p.vigencia_desde}-{p.vigencia_hasta} · actualizado {fechaCorta(p.updated_at)}</p></div>
                <span className="text-xs font-bold px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 capitalize">{p.estado}</span>
              </button></li>))}</ul>}
        </div>
        <div className={`${card} flex flex-wrap items-center gap-3`}>
          <div className="flex-1 min-w-[220px]"><h2 className="font-bold">Ejemplo de demostración</h2><p className="text-xs text-slate-600">Establecimiento ficticio con datos de 2022 a 2024 para presentar el módulo. Se guarda solo en este navegador.</p></div>
          <button className={btnS} onClick={() => setAbierto({ id: null, plan: cargar() })}>Ver ejemplo</button>
        </div>
        <div className={`${card} flex flex-wrap items-center gap-3`}>
          <div className="flex-1 min-w-[220px]"><h2 className="font-bold">Borrador desde cero, sin guardar en la base</h2><p className="text-xs text-slate-600">Para practicar o preparar un plan antes de crearlo de verdad. Se guarda solo en este navegador.</p></div>
          <button className={btnS} onClick={() => setAbierto({ id: null, plan: cargarBorrador(), claveLocal: CLAVE_BORRADOR, etiqueta: 'Borrador local' })}>{hayBorrador() ? 'Continuar el borrador' : 'Empezar en blanco'}</button>
        </div>
      </div>
    </div>
  );
};

export default CircularidadView;
