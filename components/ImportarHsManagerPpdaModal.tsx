import React, { useEffect, useRef, useState } from 'react';
import { CloudDownload, Loader2, Search, CheckCircle2, AlertTriangle, X, RefreshCw } from 'lucide-react';
import type { Area } from '../types';
import { pesajesService, ocupacionService } from '../services/pesajesService';

const CONNECTOR_URL = 'http://127.0.0.1:5176';

interface HsmHotel { id: number; name: string; groupName?: string; }
interface HsmMonthly { month: number; consumption: number; hab: number; pax: number; }
interface HsmProgram {
  id: number; area: 'supply' | 'waste' | 'food'; name: string; typeName: string;
  unit: string; totalConsumption: number; monthsWithData: number; monthly: HsmMonthly[];
}
interface HsmGreenResponse {
  ok: boolean; error?: string;
  hotel: { id: number; name: string; groupName?: string };
  year: number;
  availableYears?: number[];
  ocupacion: { paxTotal: number; habTotal: number; mensual: Array<{ month: number; pax: number; hab: number }> };
  wastePrograms: HsmProgram[];
  foodPrograms: HsmProgram[];
}

interface FilaImportacion {
  prog: HsmProgram;
  incluir: boolean;
  zonaId: string;
  factorKg: string;
  esCompraKm0: boolean;
}

const RE_COMPRA_KM0 = /km\s*0|compra|local|balear|a&b|bebida|facturaci[oó]n/i;
const RE_DESPERDICIO = /desperdicio|merma|food\s*waste|org[aá]nic|biorresiduo|sobra|buffet|cocina|plato/i;
const RE_RESTO = /resto|rechazo/i;

function ultimoDiaMes(year: number, month: number): string {
  const d = new Date(Date.UTC(year, month, 0));
  return `${year}-${String(month).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

function defaultZonaPara(prog: HsmProgram, zonas: Area[]): string {
  if (zonas.length === 0) return 'hsm_desperdicio';
  const txt = `${prog.typeName} ${prog.name}`.toLowerCase();
  const match = zonas.find((z) => {
    const zn = z.nombre.toLowerCase();
    return txt.includes(zn) || zn.includes(prog.name.toLowerCase());
  });
  return match?.id ?? zonas[0].id;
}

function construirFilas(d: HsmGreenResponse, zonas: Area[]): FilaImportacion[] {
  // Orden: primero Alimentos (desperdicio primero, compras/KM0 al final), luego Residuos
  const food = d.foodPrograms || [];
  const waste = d.wastePrograms || [];

  const esDespFood = (p: HsmProgram) => {
    const t = `${p.typeName} ${p.name}`;
    return !RE_COMPRA_KM0.test(t) && (RE_DESPERDICIO.test(t) || !/€|eur/i.test(p.unit));
  };
  const hayDespEnAlimentos = food.some((p) => esDespFood(p) && p.totalConsumption > 0);

  const filas: FilaImportacion[] = [];

  for (const p of food) {
    const t = `${p.typeName} ${p.name}`;
    const esCompraKm0 = RE_COMPRA_KM0.test(t) || /€|eur/i.test(p.unit);
    const esDesp = !esCompraKm0 && RE_DESPERDICIO.test(t);
    filas.push({
      prog: p,
      incluir: esDesp && p.totalConsumption > 0,
      zonaId: defaultZonaPara(p, zonas),
      factorKg: /m3|m³/i.test(p.unit) ? '400' : '1',
      esCompraKm0,
    });
  }

  for (const p of waste) {
    const t = `${p.typeName} ${p.name}`;
    const esOrganicoOResto = RE_DESPERDICIO.test(t) || RE_RESTO.test(t);
    filas.push({
      prog: p,
      incluir: !hayDespEnAlimentos && esOrganicoOResto && p.totalConsumption > 0,
      zonaId: defaultZonaPara(p, zonas),
      factorKg: /m3|m³/i.test(p.unit) ? '400' : '1',
      esCompraKm0: false,
    });
  }

  // Si no se marcó ninguno automáticamente, no marcamos compras/KM0 nunca; si hay un food de desperdicio aunque esté a 0 no se marca.
  return filas.sort((a, b) => {
    const rank = (f: FilaImportacion) =>
      f.prog.area === 'food' && !f.esCompraKm0 ? 0 :
      f.prog.area === 'waste' ? 1 : 2;
    return rank(a) - rank(b);
  });
}

export const ImportarHsManagerPpdaModal: React.FC<{
  planId: string;
  hotelNombre: string;
  zonas: Area[];
  currentUser: string;
  anioInicial: number;
  hasClientData?: boolean;
  onCerrar: () => void;
  onImportado: () => void;
}> = ({ planId, hotelNombre, zonas, currentUser, anioInicial, hasClientData = false, onCerrar, onImportado }) => {
  const [connectorOk, setConnectorOk] = useState<boolean | null>(null);
  const [busqueda, setBusqueda] = useState(hotelNombre || '');
  const [hoteles, setHoteles] = useState<HsmHotel[]>([]);
  const [hotelSel, setHotelSel] = useState<HsmHotel | null>(null);
  const [anio, setAnio] = useState<number>(anioInicial);
  const [cargando, setCargando] = useState(false);
  const [importando, setImportando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<HsmGreenResponse | null>(null);
  const [filas, setFilas] = useState<FilaImportacion[]>([]);
  const [importarOcupacion, setImportarOcupacion] = useState(true);
  const autoSearchedRef = useRef(false);

  const comprobar = async () => {
    setError(null);
    try {
      const r = await fetch(`${CONNECTOR_URL}/health`, { signal: AbortSignal.timeout(3000) });
      setConnectorOk(r.ok);
    } catch { setConnectorOk(false); }
  };
  useEffect(() => { comprobar(); }, []);

  const buscarHoteles = async (texto?: string) => {
    const q = (texto ?? busqueda).trim();
    if (!q) return;
    setCargando(true); setError(null);
    try {
      const r = await fetch(`${CONNECTOR_URL}/hsm-hotels?q=${encodeURIComponent(q)}`);
      const d = await r.json();
      if (!r.ok || !d.ok) throw new Error(d.error || `Error ${r.status}`);
      const list: HsmHotel[] = d.hotels || [];
      setHoteles(list);
      if (list.length === 1) {
        setHotelSel(list[0]);
      } else {
        setHotelSel(null);
      }
    } catch (e: any) { setError(e?.message || 'Error conectando con HS Manager Pro.'); }
    finally { setCargando(false); }
  };

  // Búsqueda automática al abrir si ya viene el nombre comercial del hotel
  useEffect(() => {
    if (connectorOk && hotelNombre.trim() && !autoSearchedRef.current) {
      autoSearchedRef.current = true;
      buscarHoteles(hotelNombre);
    }
  }, [connectorOk, hotelNombre]);

  const consultar = async (hObj?: HsmHotel, anioOverride?: number) => {
    const h = hObj || hotelSel;
    const targetYear = anioOverride ?? anio;
    if (anioOverride !== undefined) setAnio(anioOverride);
    setCargando(true); setError(null);
    try {
      const payload = h
        ? { hotelId: h.id, hotelQuery: h.name, year: targetYear, areas: ['waste', 'food'] }
        : { hotelQuery: busqueda.trim(), year: targetYear, areas: ['waste', 'food'] };
      const r = await fetch(`${CONNECTOR_URL}/sync-hsgreen`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
      });
      const d: HsmGreenResponse = await r.json();
      if (!r.ok || !d.ok) throw new Error(d.error || `Error ${r.status}`);
      setResultado(d);
      setFilas(construirFilas(d, zonas));
    } catch (e: any) { setError(e?.message || 'Error consultando residuos/alimentos en HS Manager Pro.'); }
    finally { setCargando(false); }
  };

  const seleccionadas = filas.filter((f) => f.incluir && f.prog.totalConsumption > 0);

  const importar = async () => {
    if (!resultado) return;
    setImportando(true); setError(null);
    try {
      // Agrupar por zona + mes para sumar si el usuario asigna varios contadores a la misma zona
      const acumulado = new Map<string, { areaId: string; areaNombre: string; fecha: string; kg: number; pax: number | null; notas: string[] }>();

      for (const f of seleccionadas) {
        const zona = zonas.find((z) => z.id === f.zonaId);
        const areaId = zona?.id ?? 'hsm_desperdicio';
        const areaNombre = zona?.nombre ?? 'Desperdicio general (HS Manager Pro)';
        const mult = Number(f.factorKg) || 1;
        const meses = f.prog.monthly.filter((m) => m.consumption > 0);
        for (const m of meses) {
          const fecha = ultimoDiaMes(resultado.year, m.month);
          const key = `${areaId}|${fecha}`;
          const kg = Math.round(m.consumption * mult * 100) / 100;
          const nota = `${f.prog.area === 'food' ? 'Alimentos' : 'Residuos'} · ${f.prog.typeName || f.prog.name} (${m.consumption} ${f.prog.unit}${mult !== 1 ? ` × ${mult} kg/${f.prog.unit}` : ''})`;
          const prev = acumulado.get(key);
          if (prev) {
            prev.kg = Math.round((prev.kg + kg) * 100) / 100;
            if (!prev.pax && m.pax > 0) prev.pax = m.pax;
            prev.notas.push(nota);
          } else {
            acumulado.set(key, { areaId, areaNombre, fecha, kg, pax: m.pax > 0 ? m.pax : null, notas: [nota] });
          }
        }
      }

      for (const item of acumulado.values()) {
        await pesajesService.upsert({
          plan_id: planId,
          area_id: item.areaId,
          area_nombre: item.areaNombre,
          hotel_nombre: hotelNombre,
          fecha: item.fecha,
          kg: item.kg,
          estancias: item.pax,
          registrado_por: currentUser,
          notas: `Importado de HS Manager Pro · ${resultado.hotel.name} · ${item.notas.join(' + ')}`,
        });
      }

      if (importarOcupacion) {
        for (const m of resultado.ocupacion.mensual || []) {
          if (m.pax > 0) {
            await ocupacionService.upsert({
              plan_id: planId,
              hotel_nombre: hotelNombre,
              fecha: ultimoDiaMes(resultado.year, m.month),
              estancias: m.pax,
              registrado_por: currentUser,
            });
          }
        }
      }

      onImportado();
      onCerrar();
    } catch (e: any) {
      setError(e?.message || 'Error guardando pesajes/ocupación.');
    } finally {
      setImportando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto" onClick={onCerrar}>
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <CloudDownload size={18} className="text-emerald-600" />
              Importar desperdicio y ocupación desde HS Manager Pro
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Trae los contadores mensuales de <strong>Alimentos (Desperdicio)</strong> / <strong>Residuos</strong> y estancias (<code>pax</code>) al plan PPDA{hotelNombre ? ` de ${hotelNombre}` : ''}.
            </p>
          </div>
          <button className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100" onClick={onCerrar}><X size={18} /></button>
        </div>

        {hasClientData && (
          <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
            <AlertTriangle size={16} className="shrink-0 text-amber-600" />
            <span>
              Este plan ya tiene <strong>pesajes registrados por el cliente en PPDA</strong>. Recuerda que siempre prevalecen los datos de PPDA: importa desde HS Manager Pro solo si necesitas cubrir meses o zonas sin registros.
            </span>
          </div>
        )}

        {connectorOk === false && (
          <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
            <AlertTriangle size={16} className="shrink-0 text-amber-600" />
            <span className="flex-1">Conector local no detectado en <code>{CONNECTOR_URL}</code>.</span>
            <button className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 font-semibold" onClick={comprobar}>Reintentar</button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 mb-4">
          <label className="md:col-span-7 text-xs font-semibold text-slate-700">
            Hotel en HS Manager Pro
            <div className="flex gap-1.5 mt-1">
              <input className="flex-1 rounded-lg border border-slate-300 px-2.5 py-2 text-xs" value={busqueda} onChange={(e) => { setBusqueda(e.target.value); setHotelSel(null); }} placeholder="Ej.: Europe Playa Marina…" onKeyDown={(e) => { if (e.key === 'Enter') buscarHoteles(); }} />
              <button className="px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold inline-flex items-center gap-1" disabled={cargando || connectorOk === false} onClick={() => buscarHoteles()}><Search size={13} /> Buscar</button>
            </div>
          </label>
          <label className="md:col-span-5 text-xs font-semibold text-slate-700">
            Año
            <div className="flex gap-1.5 mt-1">
              <input type="number" className="w-24 rounded-lg border border-slate-300 px-2.5 py-2 text-xs" value={anio} onChange={(e) => setAnio(Number(e.target.value))} />
              <button className="flex-1 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1 disabled:opacity-50" disabled={cargando || connectorOk === false || !busqueda.trim()} onClick={() => consultar()}>
                {cargando ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />} Consultar
              </button>
            </div>
          </label>
        </div>

        {hoteles.length > 0 && !resultado && (
          <div className="mb-4 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-[11px] font-semibold text-slate-500 mb-2">
              {hoteles.length === 1 ? 'Hotel encontrado en HS Manager Pro (pulsa para consultar):' : 'Selecciona el hotel en HS Manager Pro:'}
            </p>
            <div className="flex flex-wrap gap-2">
              {hoteles.map((h) => (
                <button key={h.id} className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${hotelSel?.id === h.id ? 'bg-emerald-50 border-emerald-400 text-emerald-900' : 'bg-white border-slate-300 hover:bg-emerald-50 text-slate-800'}`} onClick={() => { setHotelSel(h); setBusqueda(h.name); consultar(h); }}>
                  {h.name}{h.groupName ? ` (${h.groupName})` : ''}
                </button>
              ))}
            </div>
          </div>
        )}

        {error && <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>}

        {resultado && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-emerald-900">{resultado.hotel.name} · {resultado.year}</span>
                {resultado.availableYears && resultado.availableYears.length > 1 && (
                  <div className="inline-flex items-center gap-1">
                    {resultado.availableYears.slice(0, 5).map((y) => (
                      <button
                        key={y}
                        type="button"
                        disabled={cargando}
                        onClick={() => { if (y !== resultado.year) consultar(hotelSel || { id: resultado.hotel.id, name: resultado.hotel.name }, y); }}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition-colors ${y === resultado.year ? 'bg-emerald-600 text-white' : 'bg-white text-emerald-800 border border-emerald-300 hover:bg-emerald-100'}`}
                      >
                        {y}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <span className="text-emerald-800">Ocupación anual: <strong>{resultado.ocupacion.paxTotal.toLocaleString('es-ES')} estancias</strong></span>
            </div>

            {filas.length === 0 ? (
              <p className="text-xs text-slate-600 p-3 rounded-xl bg-slate-50 border border-slate-200">
                No hay contadores de <strong>Alimentos</strong> ni de <strong>Residuos</strong> dados de alta en HS Manager Pro para {resultado.year}.
              </p>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-600 text-left">
                    <tr>
                      <th className="p-2.5 w-8"></th>
                      <th className="p-2.5">Contador en HS Manager Pro</th>
                      <th className="p-2.5 text-right">Total {resultado.year}</th>
                      <th className="p-2.5 w-44">Zona PPDA destino</th>
                      <th className="p-2.5 w-24 text-right">Factor kg</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filas.map((f, idx) => {
                      const sinDatos = f.prog.totalConsumption <= 0;
                      return (
                        <tr key={f.prog.id} className={f.incluir ? 'bg-white' : 'bg-slate-50/70 opacity-75'}>
                          <td className="p-2.5">
                            <input
                              type="checkbox"
                              checked={f.incluir}
                              disabled={sinDatos}
                              onChange={(e) => setFilas((prev) => prev.map((x, i) => (i === idx ? { ...x, incluir: e.target.checked } : x)))}
                            />
                          </td>
                          <td className="p-2.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${f.prog.area === 'food' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}`}>
                                {f.prog.area === 'food' ? 'Alimentos' : 'Residuos'}
                              </span>
                              <span className="font-semibold text-slate-800">{f.prog.typeName || f.prog.name}</span>
                              {f.esCompraKm0 && (
                                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-blue-50 text-blue-700">Compra / KM0</span>
                              )}
                            </div>
                            {f.prog.name && f.prog.name !== f.prog.typeName && (
                              <p className="text-[11px] text-slate-500 mt-0.5">{f.prog.name}</p>
                            )}
                          </td>
                          <td className="p-2.5 text-right whitespace-nowrap">
                            <span className={`font-mono font-semibold ${sinDatos ? 'text-slate-400' : 'text-slate-800'}`}>
                              {f.prog.totalConsumption.toLocaleString('es-ES', { maximumFractionDigits: 2 })} {f.prog.unit}
                            </span>
                            <span className="block text-[10px] text-slate-400">{f.prog.monthsWithData}/12 meses</span>
                          </td>
                          <td className="p-2.5">
                            <select
                              disabled={!f.incluir}
                              className="w-full rounded-lg border border-slate-300 px-2 py-1 text-[11px] bg-white disabled:bg-slate-100"
                              value={f.zonaId}
                              onChange={(e) => setFilas((prev) => prev.map((x, i) => (i === idx ? { ...x, zonaId: e.target.value } : x)))}
                            >
                              {zonas.length === 0
                                ? <option value="hsm_desperdicio">Desperdicio general (HS Manager)</option>
                                : zonas.map((z) => <option key={z.id} value={z.id}>{z.nombre}</option>)}
                            </select>
                          </td>
                          <td className="p-2.5 text-right">
                            <input
                              type="number"
                              step="any"
                              min="0.01"
                              disabled={!f.incluir}
                              className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-[11px] text-right font-mono bg-white disabled:bg-slate-100"
                              value={f.factorKg}
                              onChange={(e) => setFilas((prev) => prev.map((x, i) => (i === idx ? { ...x, factorKg: e.target.value } : x)))}
                              title={/m3|m³/i.test(f.prog.unit) ? 'Densidad kg/m³ para convertir m³ a kg' : 'Multiplicador a kg (1 si ya está en kg)'}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {seleccionadas.some((f) => /m3|m³/i.test(f.prog.unit)) && (
              <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 flex items-center gap-1.5">
                <AlertTriangle size={13} className="shrink-0" />
                Algún contador seleccionado está en m³: revisa el factor de densidad (kg/m³) antes de importar.
              </p>
            )}

            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input type="checkbox" checked={importarOcupacion} onChange={(e) => setImportarOcupacion(e.target.checked)} />
              Importar también la ocupación mensual ({resultado.ocupacion.paxTotal.toLocaleString('es-ES')} estancias) para los ratios g/estancia
            </label>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50" onClick={onCerrar}>Cancelar</button>
              <button
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                disabled={importando || (seleccionadas.length === 0 && !importarOcupacion)}
                onClick={importar}
              >
                {importando ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                Importar al PPDA ({seleccionadas.length} {seleccionadas.length === 1 ? 'contador' : 'contadores'})
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
