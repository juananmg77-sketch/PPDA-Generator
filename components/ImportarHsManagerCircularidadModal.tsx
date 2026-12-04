import React, { useEffect, useRef, useState } from 'react';
import { CloudDownload, Loader2, Search, CheckCircle2, AlertTriangle, X, RefreshCw } from 'lucide-react';
import type { Plan } from '../circularidad/plan';

const CONNECTOR_URL = 'http://127.0.0.1:5176';

interface HsmHotel { id: number; name: string; groupName?: string; }
interface HsmProgram {
  id: number; area: 'supply' | 'waste' | 'food'; name: string; typeName: string;
  unit: string; totalConsumption: number; monthsWithData: number;
}
interface HsmGreenResponse {
  ok: boolean; error?: string;
  hotel: { id: number; name: string; groupName?: string };
  year: number;
  availableYears?: number[];
  ocupacion: { paxTotal: number; habTotal: number };
  programs: HsmProgram[];
  wastePrograms: HsmProgram[];
  foodPrograms: HsmProgram[];
}

interface CampoPropuesto {
  clave: string;
  etiqueta: string;
  indicador: string;
  unidad: string;
  valor: string;
  origen: string;
  incluir: boolean;
}

function construirPropuestas(d: HsmGreenResponse): CampoPropuesto[] {
  const out: CampoPropuesto[] = [];
  const supply = d.programs || [];
  const waste = d.wastePrograms || [];
  const food = d.foodPrograms || [];

  // A2 / A1: Agua (m3 -> litros)
  const agua = supply.find((p) => /agua/i.test(`${p.typeName} ${p.name}`));
  if (agua && agua.totalConsumption > 0) {
    const mult = /m3|m³/i.test(agua.unit) ? 1000 : 1;
    const litros = Math.round(agua.totalConsumption * mult);
    out.push({
      clave: 'agua_red_l', etiqueta: 'Consumo de agua de la red pública', indicador: 'A2', unidad: 'litros',
      valor: String(litros), origen: `${agua.typeName}: ${agua.totalConsumption.toLocaleString('es-ES')} ${agua.unit} (${agua.monthsWithData}/12 meses)`, incluir: true,
    });
    out.push({
      clave: 'agua_total_l', etiqueta: 'Consumo total de agua (para A1)', indicador: 'A1', unidad: 'litros',
      valor: String(litros), origen: `${agua.typeName}: ${agua.totalConsumption.toLocaleString('es-ES')} ${agua.unit}`, incluir: false,
    });
  }

  // E3: Consumo eléctrico total (kWh)
  const elec = supply.find((p) => /electri/i.test(`${p.typeName} ${p.name}`));
  if (elec && elec.totalConsumption > 0) {
    out.push({
      clave: 'cons_kwh', etiqueta: 'Consumo total de energía eléctrica', indicador: 'E3', unidad: 'kWh',
      valor: String(Math.round(elec.totalConsumption)), origen: `${elec.typeName}: ${elec.totalConsumption.toLocaleString('es-ES')} ${elec.unit} (${elec.monthsWithData}/12 meses)`, incluir: true,
    });
  }

  // R2: Recogida selectiva (m3) — suma fracciones selectivas (excluyendo restos/rechazo)
  const selectivos = waste.filter((p) => p.totalConsumption > 0 && !/resto|rechazo|fracci[oó]n resto/i.test(`${p.typeName} ${p.name}`));
  if (selectivos.length > 0) {
    const totalM3 = selectivos.reduce((s, p) => s + p.totalConsumption, 0);
    out.push({
      clave: 'resid_m3', etiqueta: 'Volumen anual recogido selectivamente', indicador: 'R2', unidad: 'm³',
      valor: String(Math.round(totalM3 * 100) / 100),
      origen: selectivos.map((p) => `${p.typeName} (${p.totalConsumption.toLocaleString('es-ES')} ${p.unit})`).join(' + '),
      incluir: true,
    });
  }

  // AL1: Productos km0 (€) y gasto total en alimentos y bebidas (€)
  // Excluir expresamente contadores de Desperdicio Alimentario / mermas que también viven en el área Alimentos
  const RE_DESP_ALIM = /desperdicio|merma|food\s*waste|residuo|org[aá]nic|sobra/i;
  const foodCompras = food.filter((p) => !RE_DESP_ALIM.test(`${p.typeName} ${p.name}`));
  const km0 = foodCompras.find((p) => /km\s*0|local|balear/i.test(`${p.typeName} ${p.name}`));
  const compra =
    foodCompras.find((p) => p.id !== km0?.id && /compra|total|a&b|bebida|facturaci[oó]n/i.test(`${p.typeName} ${p.name}`))
    ?? foodCompras.find((p) => p.id !== km0?.id && /€|eur/i.test(p.unit));
  if (km0 && km0.totalConsumption > 0) {
    out.push({
      clave: 'km0_eur', etiqueta: 'Gasto en productos km 0', indicador: 'AL1', unidad: '€',
      valor: String(Math.round(km0.totalConsumption * 100) / 100),
      origen: `${km0.typeName}: ${km0.totalConsumption.toLocaleString('es-ES', { maximumFractionDigits: 2 })} ${km0.unit} (${km0.monthsWithData}/12 meses)`,
      incluir: true,
    });
  }
  if (compra && compra.totalConsumption > 0) {
    out.push({
      clave: 'ab_eur', etiqueta: 'Gasto total en alimentos y bebidas', indicador: 'AL1', unidad: '€',
      valor: String(Math.round(compra.totalConsumption * 100) / 100),
      origen: `${compra.typeName}: ${compra.totalConsumption.toLocaleString('es-ES', { maximumFractionDigits: 2 })} ${compra.unit} (${compra.monthsWithData}/12 meses)`,
      incluir: true,
    });
  }

  return out;
}

export const ImportarHsManagerCircularidadModal: React.FC<{
  plan: Plan;
  anio: number;
  cambiar: (f: (p: Plan) => Plan) => void;
  onCerrar: () => void;
}> = ({ plan, anio, cambiar, onCerrar }) => {
  const [connectorOk, setConnectorOk] = useState<boolean | null>(null);
  const [busqueda, setBusqueda] = useState(plan.ficha.nombre || '');
  const [hoteles, setHoteles] = useState<HsmHotel[]>([]);
  const [hotelSel, setHotelSel] = useState<HsmHotel | null>(null);
  const [anioCons, setAnioCons] = useState<number>(anio);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<HsmGreenResponse | null>(null);
  const [propuestas, setPropuestas] = useState<CampoPropuesto[]>([]);
  const [actPernoct, setActPernoct] = useState(true);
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
      setHoteles(d.hotels || []);
      if ((d.hotels || []).length === 1) setHotelSel(d.hotels[0]); else setHotelSel(null);
    } catch (e: any) { setError(e?.message || 'Error conectando con HS Manager Pro.'); }
    finally { setCargando(false); }
  };

  useEffect(() => {
    if (connectorOk && (plan.ficha.nombre || '').trim() && !autoSearchedRef.current) {
      autoSearchedRef.current = true;
      buscarHoteles(plan.ficha.nombre);
    }
  }, [connectorOk, plan.ficha.nombre]);

  const consultar = async (hObj?: HsmHotel, anioOverride?: number) => {
    const h = hObj || hotelSel;
    const targetYear = anioOverride ?? anioCons;
    if (anioOverride !== undefined) setAnioCons(anioOverride);
    setCargando(true); setError(null);
    try {
      const payload = h ? { hotelId: h.id, hotelQuery: h.name, year: targetYear } : { hotelQuery: busqueda.trim(), year: targetYear };
      const r = await fetch(`${CONNECTOR_URL}/sync-hsgreen`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
      });
      const d: HsmGreenResponse = await r.json();
      if (!r.ok || !d.ok) throw new Error(d.error || `Error ${r.status}`);
      setResultado(d);
      setPropuestas(construirPropuestas(d));
    } catch (e: any) { setError(e?.message || 'Error consultando HS Green en HS Manager Pro.'); }
    finally { setCargando(false); }
  };

  const aplicar = () => {
    const activos = propuestas.filter((p) => p.incluir && p.valor !== '' && Number.isFinite(Number(p.valor)));
    cambiar((p) => {
      const datosAnio = { ...(p.datos[anio] ?? {}) };
      for (const item of activos) datosAnio[item.clave] = Number(item.valor);
      const ficha = actPernoct && resultado && resultado.ocupacion.paxTotal > 0
        ? { ...p.ficha, pernoctaciones: resultado.ocupacion.paxTotal }
        : p.ficha;
      return { ...p, ficha, datos: { ...p.datos, [anio]: datosAnio } };
    });
    onCerrar();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto" onClick={onCerrar}>
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <CloudDownload size={18} className="text-blue-700" />
              Importar indicadores de Circularidad desde HS Manager Pro
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Trae Agua (A2), Energía (E3), Residuos selectivos (R2), Alimentos km 0 / Compra (AL1) y Pernoctaciones para el año {anio}.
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
              <button className="px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold inline-flex items-center gap-1" disabled={cargando || connectorOk === false} onClick={() => buscarHoteles()}><Search size={13} /> Buscar</button>
            </div>
          </label>
          <label className="md:col-span-5 text-xs font-semibold text-slate-700">
            Año en HS Manager
            <div className="flex gap-1.5 mt-1">
              <input type="number" className="w-24 rounded-lg border border-slate-300 px-2.5 py-2 text-xs" value={anioCons} onChange={(e) => setAnioCons(Number(e.target.value))} />
              <button className="flex-1 px-3 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1 disabled:opacity-50" disabled={cargando || connectorOk === false || !busqueda.trim()} onClick={() => consultar()}>
                {cargando ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />} Consultar
              </button>
            </div>
          </label>
        </div>

        {hoteles.length > 1 && !resultado && (
          <div className="mb-4 p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap gap-2">
            {hoteles.map((h) => (
              <button key={h.id} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 hover:bg-blue-50" onClick={() => { setHotelSel(h); setBusqueda(h.name); consultar(h); }}>
                {h.name}{h.groupName ? ` (${h.groupName})` : ''}
              </button>
            ))}
          </div>
        )}

        {error && <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>}

        {resultado && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-blue-950">{resultado.hotel.name} · {resultado.year}</span>
                {resultado.availableYears && resultado.availableYears.length > 1 && (
                  <div className="inline-flex items-center gap-1">
                    {resultado.availableYears.slice(0, 5).map((y) => (
                      <button
                        key={y}
                        type="button"
                        disabled={cargando}
                        onClick={() => { if (y !== resultado.year) consultar(hotelSel || { id: resultado.hotel.id, name: resultado.hotel.name }, y); }}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition-colors ${y === resultado.year ? 'bg-blue-700 text-white' : 'bg-white text-blue-800 border border-blue-300 hover:bg-blue-100'}`}
                      >
                        {y}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {resultado.ocupacion.paxTotal > 0 && (
                <label className="inline-flex items-center gap-2 text-blue-950 font-medium cursor-pointer">
                  <input type="checkbox" checked={actPernoct} onChange={(e) => setActPernoct(e.target.checked)} />
                  Actualizar pernoctaciones del plan ({resultado.ocupacion.paxTotal.toLocaleString('es-ES')} pax)
                </label>
              )}
            </div>

            {propuestas.length === 0 ? (
              <p className="text-xs text-slate-600">No se encontraron lecturas con valor mayor que 0 para {resultado.year} en este hotel.</p>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-600 text-left">
                    <tr>
                      <th className="p-2.5 w-8"></th>
                      <th className="p-2.5">Indicador</th>
                      <th className="p-2.5">Origen en HS Manager Pro</th>
                      <th className="p-2.5 w-36 text-right">Valor a cargar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {propuestas.map((p, idx) => (
                      <tr key={p.clave} className={p.incluir ? 'bg-white' : 'bg-slate-50 opacity-60'}>
                        <td className="p-2.5"><input type="checkbox" checked={p.incluir} onChange={(e) => setPropuestas((prev) => prev.map((x, i) => (i === idx ? { ...x, incluir: e.target.checked } : x)))} /></td>
                        <td className="p-2.5"><span className="font-bold text-blue-800 mr-1.5">{p.indicador}</span><span className="font-semibold text-slate-800">{p.etiqueta}</span></td>
                        <td className="p-2.5 text-[11px] text-slate-600">{p.origen}</td>
                        <td className="p-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <input type="number" step="any" disabled={!p.incluir} className="w-28 rounded-lg border border-slate-300 px-2 py-1 text-xs text-right font-mono" value={p.valor} onChange={(e) => setPropuestas((prev) => prev.map((x, i) => (i === idx ? { ...x, valor: e.target.value } : x)))} />
                            <span className="text-[11px] text-slate-500">{p.unidad}</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50" onClick={onCerrar}>Cancelar</button>
              <button className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center gap-1.5" onClick={aplicar}>
                <CheckCircle2 size={14} /> Aplicar al año {anio}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
