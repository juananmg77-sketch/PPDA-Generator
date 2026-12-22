import React, { useEffect, useState } from 'react';
import { Loader2, AlertTriangle, CheckCircle2, X, Flame } from 'lucide-react';
import type { Plan } from '../circularidad/plan';
import { huellaService } from '../services/huellaService';
import type { Actividad, Centro, Inventario, InventarioCentro } from '../services/huellaService';
import { cargarConjunto } from '../huella/catalogo';
import { calcularInventario } from '../huella/motor';
import type { ConjuntoFactores, LineaActividad } from '../huella/tipos';

interface FilaHuella {
  anio: number;
  origen: string;
  estado: string;
  huellaKg: number;
  estancias?: number;
  plantilla?: number;
  incluir: boolean;
}

function calcularDesdeActividad(actividad: Actividad[], centros: Centro[], factores: ConjuntoFactores): number {
  const nombre = (id: string) => centros.find((c) => c.id === id)?.nombre ?? id;
  const validas: LineaActividad[] = [];
  for (const a of actividad.filter((x) => x.estado === 'confirmada')) {
    const l: LineaActividad = {
      id: a.id,
      centro: nombre(a.centro_id),
      categoria: a.categoria,
      fuente: a.fuente,
      cantidad: Number(a.cantidad),
      origenElectricidad: a.origen_electricidad ?? undefined,
      incertidumbre: a.incertidumbre ?? undefined,
      evidencia: a.documento_id ?? undefined,
      contador: a.contador ?? undefined,
      reparto: a.reparto_proporcion < 1 ? { proporcion: Number(a.reparto_proporcion), justificacion: a.reparto_justificacion ?? '' } : undefined,
    };
    try {
      calcularInventario([l], factores);
      validas.push(l);
    } catch {
      // Ignora líneas incompletas o sin factor para no bloquear el resto del cálculo
    }
  }
  return calcularInventario(validas, factores).totales.kgCO2eTotal;
}

const ESTADO_TXT: Record<string, string> = {
  verificado: 'Verificado',
  cerrado: 'Cerrado',
  revision: 'En revisión',
  borrador: 'Borrador',
  manual: 'Año base manual',
};

export const ImportarHuellaCircularidadModal: React.FC<{
  organizacionId: string;
  plan: Plan;
  cambiar: (f: (p: Plan) => Plan) => void;
  onCerrar: () => void;
  onAnioSeleccionado?: (anio: number) => void;
}> = ({ organizacionId, plan, cambiar, onCerrar, onAnioSeleccionado }) => {
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [filas, setFilas] = useState<FilaHuella[]>([]);
  const [ampliarVigencia, setAmpliarVigencia] = useState(true);
  const [actualizarPernoctaciones, setActualizarPernoctaciones] = useState(() => !plan.ficha.pernoctaciones);

  useEffect(() => {
    let cancelado = false;
    (async () => {
      setCargando(true);
      setError('');
      try {
        const [orgs, centros, invs] = await Promise.all([
          huellaService.organizaciones(),
          huellaService.centros(organizacionId),
          huellaService.inventarios(organizacionId),
        ]);
        const org = orgs.find((o) => o.id === organizacionId);
        const lista: FilaHuella[] = [];

        for (const inv of invs as Inventario[]) {
          let huellaKg = 0;
          let estancias: number | undefined;
          let plantilla: number | undefined;

          const ics: InventarioCentro[] = await huellaService.inventarioCentros(inv.id).catch(() => []);
          const sumEst = ics.reduce((s, x) => s + (Number(x.indice_actividad) || 0), 0);
          const sumPlant = ics.reduce((s, x) => s + (Number(x.plantilla_media) || 0), 0);
          if (sumPlant > 0) plantilla = Math.round(sumPlant);

          if (inv.cierre?.resumen && inv.cierre.resumen.kgCO2eTotal > 0) {
            huellaKg = Math.round(inv.cierre.resumen.kgCO2eTotal);
            estancias = inv.cierre.resumen.indiceActividad > 0 ? Math.round(inv.cierre.resumen.indiceActividad) : (sumEst > 0 ? Math.round(sumEst) : undefined);
          } else {
            const acts = await huellaService.actividad(inv.id).catch(() => []);
            const factores = inv.conjunto_factores ?? (await cargarConjunto(inv.anio)).conjunto;
            huellaKg = Math.round(calcularDesdeActividad(acts, centros, factores));
            estancias = sumEst > 0 ? Math.round(sumEst) : undefined;
          }

          lista.push({
            anio: inv.anio,
            origen: 'Inventario Huella',
            estado: ESTADO_TXT[inv.estado] ?? inv.estado,
            huellaKg,
            estancias,
            plantilla,
            incluir: huellaKg > 0,
          });
        }

        // Incluir año base manual de la organización si aporta totales y no está ya en hc_inventarios
        const base = org?.anio_base_def;
        if (base && base.tipo === 'manual' && base.anio && !lista.some((x) => x.anio === base.anio)) {
          const totalKg = Math.round((Number(base.totales?.total) || 0) * 1000);
          if (totalKg > 0) {
            lista.push({
              anio: base.anio,
              origen: 'Año base manual',
              estado: ESTADO_TXT.manual,
              huellaKg: totalKg,
              estancias: base.estancias && base.estancias > 0 ? Math.round(base.estancias) : undefined,
              incluir: true,
            });
          }
        }

        lista.sort((a, b) => a.anio - b.anio);
        if (!cancelado) setFilas(lista);
      } catch (e: any) {
        if (!cancelado) setError(e?.message || 'No se pudieron leer los inventarios de Huella de Carbono.');
      } finally {
        if (!cancelado) setCargando(false);
      }
    })();
    return () => { cancelado = true; };
  }, [organizacionId]);

  const seleccionadas = filas.filter((f) => f.incluir && f.huellaKg > 0);
  const hayFueraVigencia = seleccionadas.some((f) => f.anio < plan.ficha.vigenciaDesde || f.anio > plan.ficha.vigenciaHasta);

  const aplicar = () => {
    if (seleccionadas.length === 0) return;
    cambiar((p) => {
      const nuevosDatos = { ...p.datos };
      let ultimaEstancia: number | undefined;
      for (const f of seleccionadas) {
        const prev = nuevosDatos[f.anio] ?? {};
        nuevosDatos[f.anio] = {
          ...prev,
          huella_kg: f.huellaKg,
          ...(f.plantilla && prev.plant_tot === undefined ? { plant_tot: f.plantilla } : {}),
        };
        if (f.estancias && f.estancias > 0) ultimaEstancia = f.estancias;
      }
      const minAnio = Math.min(...seleccionadas.map((f) => f.anio));
      const maxAnio = Math.max(...seleccionadas.map((f) => f.anio));
      return {
        ...p,
        datos: nuevosDatos,
        ficha: {
          ...p.ficha,
          ...(ampliarVigencia ? {
            vigenciaDesde: Math.min(p.ficha.vigenciaDesde, minAnio),
            vigenciaHasta: Math.max(p.ficha.vigenciaHasta, maxAnio),
          } : {}),
          ...(actualizarPernoctaciones && ultimaEstancia ? { pernoctaciones: ultimaEstancia } : {}),
        },
      };
    });
    onAnioSeleccionado?.(seleccionadas[seleccionadas.length - 1].anio);
    onCerrar();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto" onClick={onCerrar}>
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Flame size={18} className="text-emerald-600" />
              Traer datos desde Huella de Carbono
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Importa las emisiones totales (<code>huella_kg</code> en kg CO₂e) y datos históricos disponibles para <strong>{plan.ficha.establecimiento}</strong>.
            </p>
          </div>
          <button className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100" onClick={onCerrar}><X size={18} /></button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
            <AlertTriangle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {cargando ? (
          <div className="py-10 flex items-center justify-center gap-2 text-sm text-slate-600">
            <Loader2 size={16} className="animate-spin" /> Consultando inventarios de Huella de Carbono…
          </div>
        ) : filas.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">
            No hay inventarios ni año base con emisiones calculadas en Huella de Carbono para esta organización.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="py-2 px-3 text-left w-8"></th>
                    <th className="py-2 px-3 text-left">Año</th>
                    <th className="py-2 px-3 text-left">Origen / Estado</th>
                    <th className="py-2 px-3 text-right">Huella (kg CO₂e)</th>
                    <th className="py-2 px-3 text-right">Estancias</th>
                    <th className="py-2 px-3 text-right">Plantilla</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filas.map((f, idx) => (
                    <tr key={f.anio} className={f.incluir ? 'bg-emerald-50/40' : 'opacity-60'}>
                      <td className="py-2 px-3">
                        <input
                          type="checkbox"
                          checked={f.incluir}
                          disabled={f.huellaKg <= 0}
                          onChange={(e) => setFilas((prev) => prev.map((x, i) => i === idx ? { ...x, incluir: e.target.checked } : x))}
                        />
                      </td>
                      <td className="py-2 px-3 font-bold text-slate-900">{f.anio}</td>
                      <td className="py-2 px-3 text-slate-600">{f.origen} · <span className="font-semibold">{f.estado}</span></td>
                      <td className="py-2 px-3 text-right font-bold tabular-nums text-slate-900">
                        {f.huellaKg > 0 ? f.huellaKg.toLocaleString('es-ES') : '0 (sin datos)'}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums text-slate-600">
                        {f.estancias ? f.estancias.toLocaleString('es-ES') : '—'}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums text-slate-600">
                        {f.plantilla ? f.plantilla.toLocaleString('es-ES') : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-1.5 text-xs text-slate-700">
              {hayFueraVigencia && (
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={ampliarVigencia} onChange={(e) => setAmpliarVigencia(e.target.checked)} />
                  <span>Ampliar el periodo de vigencia del plan ({plan.ficha.vigenciaDesde}–{plan.ficha.vigenciaHasta}) para incluir los años históricos seleccionados.</span>
                </label>
              )}
              {filas.some((f) => f.estancias && f.estancias > 0) && (
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={actualizarPernoctaciones} onChange={(e) => setActualizarPernoctaciones(e.target.checked)} />
                  <span>Actualizar las pernoctaciones anuales en la ficha del establecimiento con las del último año importado.</span>
                </label>
              )}
            </div>
          </div>
        )}

        <div className="mt-5 pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
          <button className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-300 text-slate-700 hover:bg-slate-50" onClick={onCerrar}>Cancelar</button>
          <button
            className="px-4 py-2 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 inline-flex items-center gap-1.5"
            disabled={cargando || seleccionadas.length === 0}
            onClick={aplicar}
          >
            <CheckCircle2 size={14} /> Importar {seleccionadas.length > 0 ? `(${seleccionadas.length} ${seleccionadas.length === 1 ? 'año' : 'años'})` : ''}
          </button>
        </div>
      </div>
    </div>
  );
};
