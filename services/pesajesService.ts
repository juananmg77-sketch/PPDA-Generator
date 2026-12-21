import { supabase } from './supabase';

// ── Tipos ─────────────────────────────────────────────────────────────────────

export interface ServicioDesglose {
  kg: number;
  cost?: number;
  count?: number;
  desglose_kg?: Record<string, number>;
}

export interface PesajeRow {
  id?: string;
  plan_id: string;
  area_id: string;
  area_nombre: string;
  hotel_nombre?: string;
  fecha: string;               // YYYY-MM-DD
  kg: number;
  relativizar_por?: 'estancia' | 'comensal' | 'ambos' | null;
  estancias?: number | null;
  comensales?: number | null;
  categoria?: string;
  registrado_por?: string;
  notas?: string;
  desglose_kg?: Record<string, number>; // kg por subcategoría de alimento
  desglose_servicios?: Record<string, ServicioDesglose>; // kg por servicio (desayuno/almuerzo/cena)
}

export interface OcupacionRow {
  id?: string;
  plan_id: string;
  hotel_nombre: string;
  fecha: string;               // YYYY-MM-DD
  estancias?: number | null;
  comensales?: number | null;
  registrado_por?: string;
}

// ── Helper de paginación (> 1.000 filas por defecto de Supabase) ─────────────
const PAGE_SIZE = 1000;

async function fetchAllPages<T>(buildQuery: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: any }>): Promise<T[]> {
  const all: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await buildQuery(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    const rows = data || [];
    all.push(...rows);
    if (rows.length < PAGE_SIZE) break;
  }
  return all;
}

// ── pesajes ───────────────────────────────────────────────────────────────────

export const pesajesService = {

  /** Upsert de un pesaje (un registro por zona+día) */
  async upsert(row: PesajeRow): Promise<PesajeRow> {
    const { data, error } = await supabase
      .from('pesajes')
      .upsert(
        { ...row, updated_at: new Date().toISOString() },
        { onConflict: 'plan_id,area_id,fecha' }
      )
      .select()
      .single();
    if (error) throw error;
    return data as PesajeRow;
  },

  /** Todos los pesajes de un plan (opcionalmente filtrado por mes YYYY-MM) */
  async fetchByPlan(planId: string, mes?: string): Promise<PesajeRow[]> {
    return fetchAllPages<PesajeRow>((from, to) => {
      let q = supabase
        .from('pesajes')
        .select('*')
        .eq('plan_id', planId)
        .order('fecha', { ascending: false })
        .range(from, to);

      if (mes) {
        q = q.gte('fecha', `${mes}-01`).lte('fecha', `${mes}-31`);
      }
      return q as any;
    });
  },

  /** Pesaje concreto de una zona en una fecha */
  async fetchOne(planId: string, areaId: string, fecha: string): Promise<PesajeRow | null> {
    const { data, error } = await supabase
      .from('pesajes')
      .select('*')
      .eq('plan_id', planId)
      .eq('area_id', areaId)
      .eq('fecha', fecha)
      .maybeSingle();
    if (error) throw error;
    return data as PesajeRow | null;
  },

  /** Eliminar un pesaje */
  async delete(id: string): Promise<void> {
    const { error } = await supabase.from('pesajes').delete().eq('id', id);
    if (error) throw error;
  },
};

// ── ocupacion_diaria ──────────────────────────────────────────────────────────

export const ocupacionService = {

  /** Upsert de ocupación hotel+día */
  async upsert(row: OcupacionRow): Promise<OcupacionRow> {
    const { data, error } = await supabase
      .from('ocupacion_diaria')
      .upsert(
        { ...row, updated_at: new Date().toISOString() },
        { onConflict: 'plan_id,hotel_nombre,fecha' }
      )
      .select()
      .single();
    if (error) throw error;
    return data as OcupacionRow;
  },

  /** Ocupación de un plan en un mes (YYYY-MM) */
  async fetchByPlan(planId: string, mes?: string): Promise<OcupacionRow[]> {
    return fetchAllPages<OcupacionRow>((from, to) => {
      let q = supabase
        .from('ocupacion_diaria')
        .select('*')
        .eq('plan_id', planId)
        .order('fecha', { ascending: false })
        .range(from, to);

      if (mes) {
        q = q.gte('fecha', `${mes}-01`).lte('fecha', `${mes}-31`);
      }
      return q as any;
    });
  },

  /** Ocupación de un hotel en una fecha concreta */
  async fetchOne(planId: string, hotelNombre: string, fecha: string): Promise<OcupacionRow | null> {
    const { data, error } = await supabase
      .from('ocupacion_diaria')
      .select('*')
      .eq('plan_id', planId)
      .eq('hotel_nombre', hotelNombre)
      .eq('fecha', fecha)
      .maybeSingle();
    if (error) throw error;
    return data as OcupacionRow | null;
  },
};

// ── donaciones (REG-DON-01) ───────────────────────────────────────────────────

export interface DonacionRow {
  id?: string;
  plan_id: string;
  hotel_nombre: string;
  fecha: string;              // YYYY-MM-DD
  kg_donados: number;
  entidad_receptora: string;
  tipo_alimento?: string;
  notas?: string;
  registrado_por?: string;
  created_at?: string;
}

export const donacionesService = {

  async upsert(row: DonacionRow): Promise<DonacionRow> {
    if (row.id) {
      const { data, error } = await supabase
        .from('donaciones')
        .update({ ...row, updated_at: new Date().toISOString() })
        .eq('id', row.id)
        .select()
        .single();
      if (error) throw error;
      return data as DonacionRow;
    }
    const { data, error } = await supabase
      .from('donaciones')
      .insert({ ...row, updated_at: new Date().toISOString() })
      .select()
      .single();
    if (error) throw error;
    return data as DonacionRow;
  },

  async fetchByPlan(planId: string, mes?: string): Promise<DonacionRow[]> {
    return fetchAllPages<DonacionRow>((from, to) => {
      let q = supabase
        .from('donaciones')
        .select('*')
        .eq('plan_id', planId)
        .order('fecha', { ascending: false })
        .order('created_at', { ascending: false })
        .range(from, to);

      if (mes) {
        q = q.gte('fecha', `${mes}-01`).lte('fecha', `${mes}-31`);
      }
      return q as any;
    });
  },

  async delete(id: string): Promise<void> {
    const { error } = await supabase.from('donaciones').delete().eq('id', id);
    if (error) throw error;
  },
};

// ── Helpers de cálculo ────────────────────────────────────────────────────────

/** Ratio kg/estancia o kg/comensal */
export function calcRatio(kg: number, denominador: number | null | undefined): number | null {
  if (!denominador || denominador === 0) return null;
  return Math.round((kg / denominador) * 1000) / 1000; // 3 decimales
}

/** Agrupa pesajes por zona y calcula totales + ratios */
export function agregarPorZona(pesajes: PesajeRow[]): Record<string, {
  totalKg: number;
  dias: number;
  avgKgDia: number;
  avgKgEstancia: number | null;
  avgKgComensal: number | null;
  entradas: PesajeRow[];
}> {
  const map: Record<string, PesajeRow[]> = {};
  pesajes.forEach(p => {
    if (!map[p.area_id]) map[p.area_id] = [];
    map[p.area_id].push(p);
  });

  const result: ReturnType<typeof agregarPorZona> = {};

  Object.entries(map).forEach(([areaId, rows]) => {
    const totalKg      = rows.reduce((s, r) => s + r.kg, 0);
    const dias         = rows.length;
    const avgKgDia     = dias > 0 ? totalKg / dias : 0;

    const rowsConEst   = rows.filter(r => r.estancias && r.estancias > 0);
    const rowsConCom   = rows.filter(r => r.comensales && r.comensales > 0);

    const avgKgEstancia = rowsConEst.length > 0
      ? rowsConEst.reduce((s, r) => s + r.kg / r.estancias!, 0) / rowsConEst.length
      : null;

    const avgKgComensal = rowsConCom.length > 0
      ? rowsConCom.reduce((s, r) => s + r.kg / r.comensales!, 0) / rowsConCom.length
      : null;

    result[areaId] = {
      totalKg: Math.round(totalKg * 10) / 10,
      dias,
      avgKgDia: Math.round(avgKgDia * 100) / 100,
      avgKgEstancia: avgKgEstancia !== null ? Math.round(avgKgEstancia * 1000) / 1000 : null,
      avgKgComensal: avgKgComensal !== null ? Math.round(avgKgComensal * 1000) / 1000 : null,
      entradas: rows,
    };
  });

  return result;
}
