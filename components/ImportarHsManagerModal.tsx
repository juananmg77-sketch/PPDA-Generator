import React, { useEffect, useMemo, useState } from 'react';
import { CloudDownload, Loader2, Search, CheckCircle2, AlertTriangle, X, RefreshCw } from 'lucide-react';
import { huellaService, type Centro, type Inventario } from '../services/huellaService';
import type { Categoria, ConjuntoFactores, OrigenElectricidad } from '../huella/tipos';

const CONNECTOR_URL = 'http://127.0.0.1:5176';

interface HsmHotel {
  id: number;
  name: string;
  groupName?: string;
  region?: string;
}

interface HsmMonthly {
  month: number;
  consumption: number;
  hab: number;
  pax: number;
  cost: number;
}

interface HsmProgram {
  id: number;
  name: string;
  typeName: string;
  carbonScope: string;
  carbonDisabled: boolean;
  unit: string;
  meterCount: number;
  totalConsumption: number;
  monthsWithData: number;
  monthly: HsmMonthly[];
}

interface HsmSyncResponse {
  ok: boolean;
  error?: string;
  hotel: { id: number; name: string; groupName?: string };
  year: number;
  availableYears: number[];
  ocupacion: { paxTotal: number; habTotal: number; mensual: Array<{ month: number; pax: number; hab: number }> };
  programs: HsmProgram[];
}

interface FilaMapeo {
  programa: HsmProgram;
  incluir: boolean;
  categoria: Categoria;
  fuente: string;
  origenElectricidad: OrigenElectricidad;
  factorConversion: string;
}

const CATEGORIAS_LABEL: Record<Categoria, string> = {
  electricidad: 'Electricidad (Alcance 2)',
  combustion_fija: 'Combustión fija (Alcance 1)',
  combustion_movil: 'Combustión móvil (Alcance 1)',
  fugitiva: 'Gases refrigerantes (Alcance 1)',
};

const ORIGEN_LABEL: Record<OrigenElectricidad, string> = {
  red: 'Red eléctrica (mix balear)',
  autoconsumo: 'Autoconsumo solar',
  gdo_renovable_balear: 'GdO renovable Illes Balears',
  gdo_otra: 'GdO renovable (otra)',
};

function opcionesDeCategoria(f: ConjuntoFactores | null, cat: Categoria): string[] {
  if (!f || cat === 'electricidad') return [];
  if (cat === 'fugitiva') return Object.keys(f.pcaRefrigerantes).sort();
  return Object.keys(f.combustibles)
    .filter((k) => (cat === 'combustion_movil' ? k.includes('|') : !k.includes('|')))
    .sort();
}

function sugerirMapeo(p: HsmProgram, factores: ConjuntoFactores | null): Omit<FilaMapeo, 'programa'> {
  const txt = `${p.typeName} ${p.name}`.toLowerCase();
  const esAgua = txt.includes('agua') || p.carbonScope === 'none' || p.carbonDisabled;
  const fijos = opcionesDeCategoria(factores, 'combustion_fija');
  const moviles = opcionesDeCategoria(factores, 'combustion_movil');

  if (txt.includes('electri') || p.carbonScope.startsWith('2')) {
    return { incluir: !esAgua && p.totalConsumption > 0, categoria: 'electricidad', fuente: '', origenElectricidad: 'red', factorConversion: '1' };
  }
  if (txt.includes('gasolina')) {
    const mov = moviles.find((k) => /^E5 \(l\)\|Turismos/i.test(k)) || moviles.find((k) => /E5 \(l\)/i.test(k)) || fijos.find((k) => /gasolina/i.test(k)) || '';
    const esMov = mov.includes('|');
    return { incluir: !esAgua && p.totalConsumption > 0, categoria: esMov ? 'combustion_movil' : 'combustion_fija', fuente: mov, origenElectricidad: 'red', factorConversion: '1' };
  }
  if (txt.includes('gasoleo') || txt.includes('gasóleo') || txt.includes('diesel') || txt.includes('diésel')) {
    const esMov = p.carbonScope === '1.2' || txt.includes('flota') || txt.includes('vehic');
    const fuente = esMov
      ? (moviles.find((k) => /^B7 \(l\)\|Turismos/i.test(k)) || moviles.find((k) => /B7 \(l\)/i.test(k)) || '')
      : (fijos.find((k) => /Gasóleo C/i.test(k)) || fijos.find((k) => /Gasóleo/i.test(k)) || '');
    return { incluir: !esAgua && p.totalConsumption > 0, categoria: esMov ? 'combustion_movil' : 'combustion_fija', fuente, origenElectricidad: 'red', factorConversion: '1' };
  }
  if (txt.includes('propano') || txt.includes('glp')) {
    const fuente = fijos.find((k) => /propano/i.test(k)) || fijos.find((k) => /LPG/i.test(k)) || '';
    return { incluir: !esAgua && p.totalConsumption > 0, categoria: 'combustion_fija', fuente, origenElectricidad: 'red', factorConversion: '1' };
  }
  if (txt.includes('gas')) {
    const fuente = fijos.find((k) => /Gas natural/i.test(k)) || fijos.find((k) => /propano/i.test(k)) || '';
    return { incluir: !esAgua && p.totalConsumption > 0, categoria: 'combustion_fija', fuente, origenElectricidad: 'red', factorConversion: '1' };
  }
  return { incluir: false, categoria: 'combustion_fija', fuente: '', origenElectricidad: 'red', factorConversion: '1' };
}

function ultimoDiaMes(year: number, month: number): string {
  const d = new Date(Date.UTC(year, month, 0));
  return `${year}-${String(month).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export const ImportarHsManagerModal: React.FC<{
  inv: Inventario;
  centros: Centro[];
  factores: ConjuntoFactores | null;
  onCerrar: () => void;
  onImportado: () => void;
}> = ({ inv, centros, factores, onCerrar, onImportado }) => {
  const [centroId, setCentroId] = useState(centros[0]?.id ?? '');
  const [connectorOk, setConnectorOk] = useState<boolean | null>(null);
  const [busqueda, setBusqueda] = useState(centros[0]?.nombre ?? '');
  const [hoteles, setHoteles] = useState<HsmHotel[]>([]);
  const [hotelSel, setHotelSel] = useState<HsmHotel | null>(null);
  const [anio, setAnio] = useState<number>(inv.anio);
  const [cargando, setCargando] = useState(false);
  const [importando, setImportando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<HsmSyncResponse | null>(null);
  const [filas, setFilas] = useState<FilaMapeo[]>([]);
  const [modoMensual, setModoMensual] = useState(true);
  const [actualizarOcupacion, setActualizarOcupacion] = useState(true);

  const comprobarConector = async () => {
    setError(null);
    try {
      const r = await fetch(`${CONNECTOR_URL}/health`, { signal: AbortSignal.timeout(3000) });
      setConnectorOk(r.ok);
    } catch {
      setConnectorOk(false);
    }
  };

  useEffect(() => { comprobarConector(); }, []);

  useEffect(() => {
    const c = centros.find((x) => x.id === centroId);
    if (c && !resultado) setBusqueda(c.nombre);
  }, [centroId]);

  const buscarHoteles = async () => {
    if (!busqueda.trim()) return;
    setCargando(true); setError(null);
    try {
      const r = await fetch(`${CONNECTOR_URL}/hsm-hotels?q=${encodeURIComponent(busqueda.trim())}`);
      const d = await r.json();
      if (!r.ok || !d.ok) throw new Error(d.error || `Error ${r.status}`);
      setHoteles(d.hotels || []);
      if ((d.hotels || []).length === 1) setHotelSel(d.hotels[0]);
      else setHotelSel(null);
    } catch (e: any) {
      setError(e?.message || 'No se pudo conectar con el conector local de HS Manager Pro.');
    } finally {
      setCargando(false);
    }
  };

  const consultarConsumos = async (hotelObj?: HsmHotel) => {
    const h = hotelObj || hotelSel;
    setCargando(true); setError(null);
    try {
      const payload = h
        ? { hotelId: h.id, hotelQuery: h.name, year: anio }
        : { hotelQuery: busqueda.trim(), year: anio };
      const r = await fetch(`${CONNECTOR_URL}/sync-consumos-huella`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const d: HsmSyncResponse = await r.json();
      if (!r.ok || !d.ok) throw new Error(d.error || `Error ${r.status}`);
      setResultado(d);
      setFilas(d.programs.map((p) => ({ programa: p, ...sugerirMapeo(p, factores) })));
    } catch (e: any) {
      setError(e?.message || 'Error al consultar consumos en HS Manager Pro.');
    } finally {
      setCargando(false);
    }
  };

  const filasActivas = useMemo(() => filas.filter((f) => f.incluir), [filas]);
  const puedeImportar = useMemo(() => {
    if (!centroId || filasActivas.length === 0) return false;
    return filasActivas.every((f) => {
      const mult = Number(f.factorConversion);
      if (!Number.isFinite(mult) || mult <= 0) return false;
      return f.categoria === 'electricidad' || Boolean(f.fuente);
    });
  }, [centroId, filasActivas]);

  const importar = async () => {
    if (!resultado || !puedeImportar) return;
    setImportando(true); setError(null);
    try {
      for (const f of filasActivas) {
        const mult = Number(f.factorConversion);
        const notaBase = `HS Manager Pro · ${resultado.hotel.name} · Prog #${f.programa.id} (${f.programa.typeName}, ${f.programa.unit}${mult !== 1 ? ` × ${mult}` : ''})`;
        const contador = `HSM #${f.programa.id} · ${f.programa.typeName}`;

        if (modoMensual) {
          const meses = f.programa.monthly.filter((m) => m.consumption > 0);
          for (const m of meses) {
            const desde = `${resultado.year}-${String(m.month).padStart(2, '0')}-01`;
            const hasta = ultimoDiaMes(resultado.year, m.month);
            await huellaService.crearActividad({
              inventario_id: inv.id,
              centro_id: centroId,
              categoria: f.categoria,
              fuente: f.categoria === 'electricidad' ? '' : f.fuente,
              cantidad: Math.round(m.consumption * mult * 1000) / 1000,
              unidad: f.categoria === 'electricidad' ? 'kWh' : (factores?.unidades[f.fuente] ?? f.programa.unit),
              origen_electricidad: f.categoria === 'electricidad' ? f.origenElectricidad : null,
              periodo_desde: desde,
              periodo_hasta: hasta,
              reparto_proporcion: 1,
              estado: 'confirmada',
              notas: notaBase,
              contador,
              incertidumbre: { origen: 'lectura_interna' },
            });
          }
        } else {
          await huellaService.crearActividad({
            inventario_id: inv.id,
            centro_id: centroId,
            categoria: f.categoria,
            fuente: f.categoria === 'electricidad' ? '' : f.fuente,
            cantidad: Math.round(f.programa.totalConsumption * mult * 1000) / 1000,
            unidad: f.categoria === 'electricidad' ? 'kWh' : (factores?.unidades[f.fuente] ?? f.programa.unit),
            origen_electricidad: f.categoria === 'electricidad' ? f.origenElectricidad : null,
            periodo_desde: `${resultado.year}-01-01`,
            periodo_hasta: `${resultado.year}-12-31`,
            reparto_proporcion: 1,
            estado: 'confirmada',
            notas: notaBase,
            contador,
            incertidumbre: { origen: 'lectura_interna' },
          });
        }
      }

      if (actualizarOcupacion && resultado.ocupacion.paxTotal > 0) {
        await huellaService.guardarInventarioCentro({
          inventario_id: inv.id,
          centro_id: centroId,
          indice_actividad: resultado.ocupacion.paxTotal,
          notas: `Ocupación importada de HS Manager Pro (${resultado.ocupacion.paxTotal} pax / ${resultado.ocupacion.habTotal} hab)`,
        });
      }

      onImportado();
      onCerrar();
    } catch (e: any) {
      setError(e?.message || 'Error al guardar los consumos importados.');
    } finally {
      setImportando(false);
    }
  };

  const updFila = (idx: number, patch: Partial<FilaMapeo>) => {
    setFilas((prev) => prev.map((f, i) => (i === idx ? { ...f, ...patch } : f)));
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto" onClick={onCerrar}>
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <CloudDownload size={18} className="text-emerald-600" />
              Importar consumos desde HS Manager Pro
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Lee los suministros mensuales del hotel mediante tu conector local (solo lectura) y los carga como lecturas internas verificables.
            </p>
          </div>
          <button className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100" onClick={onCerrar}><X size={18} /></button>
        </div>

        {connectorOk === false && (
          <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
            <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-600" />
            <div className="flex-1">
              <p className="font-semibold">Conector local no detectado en {CONNECTOR_URL}</p>
              <p className="mt-0.5">Asegúrate de que el servicio local <code>HS_Manager_Auto/server.mjs</code> está arrancado en tu Mac.</p>
            </div>
            <button className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 font-semibold" onClick={comprobarConector}>Reintentar</button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 mb-4">
          <label className="md:col-span-4 text-xs font-semibold text-slate-700">
            Centro destino (en Huella)
            <select className="w-full mt-1 rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white" value={centroId} onChange={(e) => setCentroId(e.target.value)}>
              {centros.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </label>
          <label className="md:col-span-5 text-xs font-semibold text-slate-700">
            Hotel en HS Manager Pro
            <div className="flex gap-1.5 mt-1">
              <input
                className="flex-1 rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                value={busqueda}
                onChange={(e) => { setBusqueda(e.target.value); setHotelSel(null); }}
                placeholder="Ej.: Lindner Portals…"
                onKeyDown={(e) => { if (e.key === 'Enter') buscarHoteles(); }}
              />
              <button className="px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold inline-flex items-center gap-1" disabled={cargando || connectorOk === false} onClick={buscarHoteles}>
                <Search size={13} /> Buscar
              </button>
            </div>
          </label>
          <label className="md:col-span-3 text-xs font-semibold text-slate-700">
            Año
            <div className="flex gap-1.5 mt-1">
              <input type="number" className="w-20 rounded-lg border border-slate-300 px-2.5 py-2 text-xs" value={anio} onChange={(e) => setAnio(Number(e.target.value))} />
              <button
                className="flex-1 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1 disabled:opacity-50"
                disabled={cargando || connectorOk === false || !busqueda.trim()}
                onClick={() => consultarConsumos()}
              >
                {cargando ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
                Consultar
              </button>
            </div>
          </label>
        </div>

        {hoteles.length > 1 && !resultado && (
          <div className="mb-4 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-xs font-semibold text-slate-700 mb-2">Selecciona el hotel exacto en HS Manager Pro:</p>
            <div className="flex flex-wrap gap-2">
              {hoteles.map((h) => (
                <button
                  key={h.id}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${hotelSel?.id === h.id ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'}`}
                  onClick={() => { setHotelSel(h); setBusqueda(h.name); consultarConsumos(h); }}
                >
                  {h.name}{h.groupName ? ` (${h.groupName})` : ''}
                </button>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
        )}

        {resultado && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-bold text-emerald-900">{resultado.hotel.name}</span>
                <span className="text-emerald-700"> · Año {resultado.year} · {resultado.programs.length} programas</span>
              </div>
              {resultado.ocupacion.paxTotal > 0 && (
                <label className="inline-flex items-center gap-2 text-emerald-900 font-medium cursor-pointer">
                  <input type="checkbox" checked={actualizarOcupacion} onChange={(e) => setActualizarOcupacion(e.target.checked)} />
                  Actualizar índice de actividad del centro ({resultado.ocupacion.paxTotal.toLocaleString('es-ES')} pax)
                </label>
              )}
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600 text-left">
                  <tr>
                    <th className="p-2.5 w-8"></th>
                    <th className="p-2.5">Suministro HS Manager</th>
                    <th className="p-2.5 text-right">Consumo</th>
                    <th className="p-2.5">Categoría Huella</th>
                    <th className="p-2.5">Factor / Origen</th>
                    <th className="p-2.5 w-24">Factor conv.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filas.map((f, idx) => {
                    const opts = opcionesDeCategoria(factores, f.categoria);
                    const unidadDestino = f.categoria === 'electricidad' ? 'kWh' : (factores?.unidades[f.fuente] ?? '');
                    const alertaUnidad = f.incluir && unidadDestino && f.programa.unit && !unidadDestino.toLowerCase().includes(f.programa.unit.toLowerCase()) && Number(f.factorConversion) === 1;
                    return (
                      <tr key={f.programa.id} className={f.incluir ? 'bg-white' : 'bg-slate-50/60 opacity-60'}>
                        <td className="p-2.5">
                          <input type="checkbox" checked={f.incluir} onChange={(e) => updFila(idx, { incluir: e.target.checked })} />
                        </td>
                        <td className="p-2.5">
                          <div className="font-semibold text-slate-800">{f.programa.typeName}</div>
                          <div className="text-[11px] text-slate-500">{f.programa.monthsWithData}/12 meses · Scope {f.programa.carbonScope || '—'}</div>
                        </td>
                        <td className="p-2.5 text-right font-mono font-semibold text-slate-800 whitespace-nowrap">
                          {f.programa.totalConsumption.toLocaleString('es-ES', { maximumFractionDigits: 2 })} {f.programa.unit}
                        </td>
                        <td className="p-2.5">
                          <select
                            className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs bg-white"
                            disabled={!f.incluir}
                            value={f.categoria}
                            onChange={(e) => updFila(idx, { categoria: e.target.value as Categoria, fuente: '' })}
                          >
                            {Object.entries(CATEGORIAS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                          </select>
                        </td>
                        <td className="p-2.5">
                          {f.categoria === 'electricidad' ? (
                            <select
                              className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs bg-white"
                              disabled={!f.incluir}
                              value={f.origenElectricidad}
                              onChange={(e) => updFila(idx, { origenElectricidad: e.target.value as OrigenElectricidad })}
                            >
                              {Object.entries(ORIGEN_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                            </select>
                          ) : (
                            <select
                              className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs bg-white"
                              disabled={!f.incluir}
                              value={f.fuente}
                              onChange={(e) => updFila(idx, { fuente: e.target.value })}
                            >
                              <option value="">Elegir factor…</option>
                              {opts.map((o) => <option key={o} value={o}>{o}</option>)}
                            </select>
                          )}
                          {alertaUnidad && (
                            <div className="text-[10px] text-amber-700 mt-1 flex items-center gap-1">
                              <AlertTriangle size={11} /> Unidad HSM ({f.programa.unit}) ≠ factor ({unidadDestino}). Ajusta conversión si procede.
                            </div>
                          )}
                        </td>
                        <td className="p-2.5">
                          <input
                            type="number"
                            step="any"
                            min="0.0001"
                            disabled={!f.incluir}
                            className="w-20 rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-mono"
                            value={f.factorConversion}
                            onChange={(e) => updFila(idx, { factorConversion: e.target.value })}
                            title="Multiplicador para convertir la unidad de HS Manager a la unidad del factor MITECO"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
              <div className="flex items-center gap-4 text-xs text-slate-700">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="radio" checked={modoMensual} onChange={() => setModoMensual(true)} />
                  Desglose mensual (recomendado para gráficos)
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="radio" checked={!modoMensual} onChange={() => setModoMensual(false)} />
                  Total anual (1 línea por suministro)
                </label>
              </div>
              <div className="flex items-center gap-2">
                <button className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50" onClick={onCerrar}>Cancelar</button>
                <button
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                  disabled={!puedeImportar || importando}
                  onClick={importar}
                >
                  {importando ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                  Importar {filasActivas.length} suministro{filasActivas.length === 1 ? '' : 's'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
