// Limpieza y formato de textos para el PDF. Todo lo que sale de los formularios pasa por aquí (hay CIF y razones sociales con tabuladores al final, campos vacíos, ceros…).

/** Texto limpio: sin tabuladores ni saltos raros, espacios recortados y colapsados. «—» si queda vacío. */
export const limpio = (s: unknown): string => {
  const t = String(s ?? '').replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g, ' ').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
  return t || '—';
};
/** Como `limpio`, pero devuelve '' si no hay texto (para componer frases sin huecos). */
export const vacioSiNada = (s: unknown): string => { const t = limpio(s); return t === '—' ? '' : t; };
/** Une las partes con un separador omitiendo las vacías: nada de «, ,» ni «()». */
export const unir = (partes: Array<unknown>, sep = ', '): string => partes.map(vacioSiNada).filter(Boolean).join(sep) || '—';
/** Dirección compuesta: «Calle 1, 07400 Alcúdia (Illes Balears)» sin paréntesis ni comas vacíos. */
export const direccionCompuesta = (d: { direccion?: unknown; codigoPostal?: unknown; municipio?: unknown; provincia?: unknown }): string => {
  const via = vacioSiNada(d.direccion), cp = vacioSiNada(d.codigoPostal), mun = vacioSiNada(d.municipio), prov = vacioSiNada(d.provincia);
  const loc = [cp, mun].filter(Boolean).join(' ');
  const base = [via, loc].filter(Boolean).join(', ');
  return [base, prov ? `(${prov})` : ''].filter(Boolean).join(' ') || '—';
};
/** Número para fichas: «—» si es 0, vacío o no es un número. */
export const numeroOGuion = (n: unknown): string => { const v = Number(n); return Number.isFinite(v) && v !== 0 ? v.toLocaleString('es-ES') : '—'; };
/** Fecha AAAA-MM-DD (o ISO) → DD/MM/AAAA; «—» si no es una fecha. */
export const fechaEs = (f: unknown): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(f ?? '').trim());
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  const d = f instanceof Date ? f : null;
  return d && !isNaN(+d) ? `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}` : '—';
};
/** Primera letra en mayúscula sin tocar el resto («cocina buffet» → «Cocina buffet»). */
export const mayusInicial = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
