import React, { useEffect, useState } from 'react';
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
  ocupacion: { paxTotal: number; habTotal: number; mensual: Array<{ month: number; pax: number; hab: number }> };
  wastePrograms: HsmProgram[];
  foodPrograms: HsmProgram[];
}

function ultimoDiaMes(year: number, month: number): string {
  const d = new Date(Date.UTC(year, month, 0));
  return `${year}-${String(month).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export const ImportarHsManagerPpdaModal: React.FC<{
  planId: string;
  hotelNombre: string;
  zonas: Area[];
  currentUser: string;
  anioInicial: number;
  onCerrar: () => void;
  onImportado: () => void;
}> = ({ planId, hotelNombre, zonas, currentUser, anioInicial, onCerrar, onImportado }) => {
  const [connectorOk, setConnectorOk] = useState<boolean | null>(null);
  const [busqueda, setBusqueda] = useState(hotelNombre || '');
  const [hoteles, setHoteles] = useState<HsmHotel[]>([]);
  const [hotelSel, setHotelSel] = useState<HsmHotel | null>(null);
  const [anio, setAnio] = useState<number>(anioInicial);
  const [zonaId, setZonaId] = useState<string>(zonas[0]?.id ?? 'hsm_desperdicio');
  const [cargando, setCargando] = useState(false);
  const [importando, setImportando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<HsmGreenResponse | null>(null);
  const [progSelId, setProgSelId] = useState<number | null>(null);
  const [factorKg, setFactorKg] = useState<string>('1');
  const [importarOcupacion, setImportarOcupacion] = useState(true);

  const comprobar = async () => {
    setError(null);
    try {
      const r = await fetch(`${CONNECTOR_URL}/health`, { signal: AbortSignal.timeout(3000) });
      setConnectorOk(r.ok);
    } catch { setConnectorOk(false); }
  };
  useEffect(() => { comprobar(); }, []);

  const buscarHoteles = async () => {
    if (!busqueda.trim()) return;
    setCargando(true); setError(null);
    try {
      const r = await fetch(`${CONNECTOR_URL}/hsm-hotels?q=${encodeURIComponent(busqueda.trim())}`);
      const d = await r.json();
      if (!r.ok || !d.ok) throw new Error(d.error || `Error ${r.status}`);
      setHoteles(d.hotels || []);
      if ((d.hotels || []).length === 1) setHotelSel(d.hotels[0]); else setHotelSel(null);
    } catch (e: any) { setError(e?.message || 'Error conectando con HS Manager Pro.'); }
    finally { setCargando(false); }
  };

  const consultar = async (hObj?: HsmHotel) => {
    const h = hObj || hotelSel;
    setCargando(true); setError(null);
    try {
      const payload = h
        ? { hotelId: h.id, hotelQuery: h.name, year: anio, areas: ['waste', 'food'] }
        : { hotelQuery: busqueda.trim(), year: anio, areas: ['waste', 'food'] };
      const r = await fetch(`${CONNECTOR_URL}/sync-hsgreen`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
      });
      const d: HsmGreenResponse = await r.json();
      if (!r.ok || !d.ok) throw new Error(d.error || `Error ${r.status}`);
      setResultado(d);
      const candidatos = [...(d.wastePrograms || []), ...(d.foodPrograms || [])];
      const resto = candidatos.find((p) => /resto|org[aá]nic|desperdicio|merma|food/i.test(`${p.typeName} ${p.name}`));
      if (resto) {
        setProgSelId(resto.id);
        setFactorKg(/m3|m³/i.test(resto.unit) ? '400' : '1');
      } else {
        setProgSelId(candidatos[0]?.id ?? null);
        setFactorKg('1');
      }
    } catch (e: any) { setError(e?.message || 'Error consultando residuos/alimentos en HS Manager Pro.'); }
    finally { setCargando(false); }
  };

  const candidatos = resultado ? [...(resultado.wastePrograms || []), ...(resultado.foodPrograms || [])] : [];
  const progSel = candidatos.find((p) => p.id === progSelId) || null;

  const importar = async () => {
    if (!resultado) return;
    setImportando(true); setError(null);
    try {
      const zona = zonas.find((z) => z.id === zonaId);
      const areaId = zona?.id ?? 'hsm_desperdicio';
      const areaNombre = zona?.nombre ?? 'Desperdicio general (HS Manager Pro)';
      const mult = Number(factorKg) || 1;

      if (progSel) {
        const meses = progSel.monthly.filter((m) => m.consumption > 0);
        for (const m of meses) {
          const fecha = ultimoDiaMes(resultado.year, m.month);
          await pesajesService.upsert({
            plan_id: planId,
            area_id: areaId,
            area_nombre: areaNombre,
            hotel_nombre: hotelNombre,
            fecha,
            kg: Math.round(m.consumption * mult * 100) / 100,
            estancias: m.pax > 0 ? m.pax : null,
            registrado_por: currentUser,
            notas: `Importado de HS Manager Pro · ${resultado.hotel.name} · ${progSel.typeName} (${m.consumption} ${progSel.unit}${mult !== 1 ? ` × ${mult} kg/${progSel.unit}` : ''})`,
          });
        }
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
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <CloudDownload size={18} className="text-emerald-600" />
              Importar desperdicio y ocupación desde HS Manager Pro
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Trae los registros mensuales de restos/orgánico y estancias (`pax`) al plan PPDA de {hotelNombre}.
            </p>
          </div>
          <button className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100" onClick={onCerrar}><X size={18} /></button>
        </div>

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
              <input className="flex-1 rounded-lg border border-slate-300 px-2.5 py-2 text-xs" value={busqueda} onChange={(e) => { setBusqueda(e.target.value); setHotelSel(null); }} placeholder="Ej.: Lindner Portals…" onKeyDown={(e) => { if (e.key === 'Enter') buscarHoteles(); }} />
              <button className="px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold inline-flex items-center gap-1" disabled={cargando || connectorOk === false} onClick={buscarHoteles}><Search size={13} /> Buscar</button>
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

        {hoteles.length > 1 && !resultado && (
          <div className="mb-4 p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap gap-2">
            {hoteles.map((h) => (
              <button key={h.id} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 hover:bg-emerald-50" onClick={() => { setHotelSel(h); setBusqueda(h.name); consultar(h); }}>
                {h.name}{h.groupName ? ` (${h.groupName})` : ''}
              </button>
            ))}
          </div>
        )}

        {error && <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>}

        {resultado && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-emerald-900">{resultado.hotel.name} · {resultado.year}</span>
              <span className="text-emerald-800">Ocupación anual: <strong>{resultado.ocupacion.paxTotal.toLocaleString('es-ES')} estancias</strong></span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="text-xs font-semibold text-slate-700">
                Programa de desperdicio en HS Manager
                <select className="w-full mt-1 rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white" value={progSelId ?? ''} onChange={(e) => {
                  const id = Number(e.target.value);
                  setProgSelId(id);
                  const p = candidatos.find((x) => x.id === id);
                  if (p) setFactorKg(/m3|m³/i.test(p.unit) ? '400' : '1');
                }}>
                  <option value="">(Solo importar ocupación)</option>
                  {candidatos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.typeName} — {p.totalConsumption.toLocaleString('es-ES')} {p.unit} ({p.monthsWithData}/12 meses)
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-semibold text-slate-700">
                Zona PPDA destino
                <select className="w-full mt-1 rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white" value={zonaId} onChange={(e) => setZonaId(e.target.value)}>
                  {zonas.length === 0
                    ? <option value="hsm_desperdicio">Desperdicio general (HS Manager Pro)</option>
                    : zonas.map((z) => <option key={z.id} value={z.id}>{z.nombre}</option>)}
                </select>
              </label>
            </div>

            {progSel && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-slate-800">{progSel.name}</p>
                  <p className="text-slate-600">Total: <strong>{progSel.totalConsumption.toLocaleString('es-ES')} {progSel.unit}</strong> ({progSel.monthsWithData} meses con lectura)</p>
                  {/m3|m³/i.test(progSel.unit) && (
                    <p className="text-amber-700 mt-0.5 flex items-center gap-1"><AlertTriangle size={12} /> Unidad en m³: aplica factor de densidad (kg/m³) para registrar en kg.</p>
                  )}
                </div>
                <label className="text-xs font-semibold text-slate-700">
                  Factor a kg
                  <input type="number" step="any" min="0.01" className="block mt-1 w-24 rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-mono bg-white" value={factorKg} onChange={(e) => setFactorKg(e.target.value)} />
                </label>
              </div>
            )}

            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input type="checkbox" checked={importarOcupacion} onChange={(e) => setImportarOcupacion(e.target.checked)} />
              Importar también la ocupación mensual ({resultado.ocupacion.paxTotal.toLocaleString('es-ES')} estancias) para los ratios g/estancia
            </label>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50" onClick={onCerrar}>Cancelar</button>
              <button
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                disabled={importando || (!progSel && !importarOcupacion)}
                onClick={importar}
              >
                {importando ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                Importar al PPDA
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
