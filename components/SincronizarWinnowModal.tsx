import React, { useEffect, useState } from 'react';
import { RefreshCw, Loader2, CheckCircle2, AlertTriangle, X, Cpu } from 'lucide-react';
import type { Area } from '../types';
import { pesajesService, type PesajeRow } from '../services/pesajesService';

const CONNECTOR_URL = 'http://127.0.0.1:5176';

interface SyncWinnowResponse {
  ok: boolean;
  error?: string;
  siteId?: number;
  hotelName?: string;
  startDate?: string;
  endDate?: string;
  rawCount?: number;
  rows?: PesajeRow[];
}

export const SincronizarWinnowModal: React.FC<{
  planId: string;
  hotelNombre: string;
  areas: Area[];
  registros: PesajeRow[];
  onCerrar: () => void;
  onSincronizado: () => void;
}> = ({ planId, hotelNombre, areas, registros, onCerrar, onSincronizado }) => {
  const hoy = new Date().toISOString().slice(0, 10);
  const ultimaWinnow = registros
    .filter((r) => r.registrado_por === 'winnow-sync')
    .map((r) => r.fecha)
    .sort()
    .pop();
  const inicioPorDefecto = ultimaWinnow || `${hoy.slice(0, 7)}-01`;

  const [connectorOk, setConnectorOk] = useState<boolean | null>(null);
  const [startDate, setStartDate] = useState(inicioPorDefecto);
  const [endDate, setEndDate] = useState(hoy);
  const [sincronizando, setSincronizando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resumen, setResumen] = useState<{ raw: number; rows: number; totalKg: number } | null>(null);

  const comprobar = async () => {
    setError(null);
    try {
      const r = await fetch(`${CONNECTOR_URL}/health`, { signal: AbortSignal.timeout(3000) });
      setConnectorOk(r.ok);
    } catch {
      setConnectorOk(false);
    }
  };

  useEffect(() => {
    comprobar();
  }, []);

  const sincronizar = async () => {
    setSincronizando(true);
    setError(null);
    setResumen(null);
    try {
      const r = await fetch(`${CONNECTOR_URL}/sync-winnow`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId, startDate, endDate, areas }),
      });
      const data: SyncWinnowResponse = await r.json();
      if (!r.ok || !data.ok) throw new Error(data.error || `Error ${r.status}`);

      const rows = data.rows || [];
      for (const row of rows) {
        await pesajesService.upsert(row);
      }

      const totalKg = rows.reduce((s, x) => s + (Number(x.kg) || 0), 0);
      setResumen({ raw: data.rawCount || 0, rows: rows.length, totalKg });
      onSincronizado();
    } catch (e: any) {
      setError(e?.message || 'Error sincronizando datos desde Winnow.');
    } finally {
      setSincronizando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" onClick={onCerrar}>
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Cpu size={18} className="text-indigo-600" />
              Sincronizar pesajes desde Winnow
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Descarga pesajes diarios, tipologías de alimentos y comensales para <strong>{hotelNombre}</strong>.
            </p>
          </div>
          <button className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100" onClick={onCerrar}>
            <X size={18} />
          </button>
        </div>

        {connectorOk === false && (
          <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
            <AlertTriangle size={16} className="shrink-0 text-amber-600" />
            <span className="flex-1">Conector local no detectado en <code>{CONNECTOR_URL}</code>.</span>
            <button className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 font-semibold" onClick={comprobar}>
              Reintentar
            </button>
          </div>
        )}

        {ultimaWinnow && (
          <p className="text-xs text-slate-600 mb-3">
            Último registro Winnow en PPDA: <strong className="text-slate-800">{ultimaWinnow}</strong>
          </p>
        )}

        <div className="grid grid-cols-2 gap-3 mb-4">
          <label className="text-xs font-semibold text-slate-700">
            Desde
            <input
              type="date"
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </label>
          <label className="text-xs font-semibold text-slate-700">
            Hasta
            <input
              type="date"
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </label>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
            {error}
          </div>
        )}

        {resumen && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
            <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
            <span>
              Sincronización completada: <strong>{resumen.rows}</strong> registros diarios actualizados ({resumen.raw} pesajes Winnow · <strong>{resumen.totalKg.toFixed(1)} kg</strong>).
            </span>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
          <button
            className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            onClick={onCerrar}
          >
            {resumen ? 'Cerrar' : 'Cancelar'}
          </button>
          <button
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
            disabled={sincronizando || connectorOk === false || !startDate || !endDate}
            onClick={sincronizar}
          >
            {sincronizando ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
            {sincronizando ? 'Sincronizando…' : 'Sincronizar ahora'}
          </button>
        </div>
      </div>
    </div>
  );
};
