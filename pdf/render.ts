// Convierte los bloques de contenido (pdf/tipos.ts) en nodos de pdfmake con la imagen corporativa de HS Consulting Group (pdf/theme.ts).
// Sin cursivas, sin capturas: texto vectorial real. Las filas de tabla no se parten, las cabeceras se repiten en cada página.
import { COLOR, CORPORATIVO, PAGINA, TAM } from './theme.ts';
import type { BloqueDoc, Celda, Texto } from './tipos.ts';

type Nodo = Record<string, unknown>;

/** «a **b** c» → fragmentos con negrita. Sin asteriscos devuelve el texto tal cual. */
export function fragmentos(t: Texto): string | Array<string | Nodo> {
  if (!t.includes('**')) return t;
  const partes = t.split('**');
  return partes.map((p, i) => (i % 2 === 1 ? { text: p, bold: true } : p)).filter((p) => p !== '');
}

const lineasTabla = (oscura: boolean, filaCab = 0) => ({
  hLineWidth: (i: number, nodo: { table: { body: unknown[] } }) => (i === 0 || i === nodo.table.body.length ? 0.75 : 0.5),
  vLineWidth: (i: number, nodo: { table: { widths: unknown[] } }) => (i === 0 || i === nodo.table.widths.length ? 0.75 : oscura ? 0.5 : 0),
  hLineColor: () => COLOR.borde,
  vLineColor: (i: number, nodo: { table: { widths: unknown[] } }) => (oscura && i > 0 && i < nodo.table.widths.length ? COLOR.texto : COLOR.borde),
  paddingLeft: () => 6, paddingRight: () => 6, paddingTop: () => 4, paddingBottom: () => 4,
  fillColor: (fila: number) => (fila === filaCab ? (oscura ? COLOR.marino : COLOR.cabecera) : null),
});

const esCelda = (c: Texto | Celda): c is Celda => typeof c !== 'string';

function celda(c: Texto | Celda, i: number, alinear: string | undefined): Nodo {
  const x: Celda = esCelda(c) ? c : { texto: c };
  const base: Nodo = { text: fragmentos(x.texto), fontSize: TAM.tabla, alignment: x.alinear ?? alinear ?? 'left', ...(x.fondo ? { fillColor: x.fondo } : {}), ...(x.color ? { color: x.color } : {}) };
  switch (x.estilo) {
    case 'p1': case 'p2': case 'p3': return { ...base, bold: true, alignment: 'center', color: x.color ?? COLOR[x.estilo].texto };
    case 'nivel': return { ...base, bold: true, alignment: 'center', color: x.color ?? COLOR.texto };
    case 'grupo': { // «ETAPA 2 · NOMBRE  —  descripción»: el nombre en negrita y la descripción más pequeña, para que quepa en una línea
      const [nombre, ...resto] = x.texto.split('  —  ');
      return { ...base, text: resto.length ? [{ text: nombre, bold: true, fontSize: 8.5, characterSpacing: 0.8 }, { text: `   ${resto.join('  —  ')}`, bold: false, fontSize: 7.5, characterSpacing: 0 }] : nombre, bold: true, color: x.color ?? COLOR.blanco, fillColor: x.fondo ?? COLOR.marca, fontSize: 8.5, characterSpacing: 0.8, margin: [0, 2, 0, 2] };
    }
    case 'gris': return { ...base, color: x.color ?? COLOR.gris2 };
    case 'negrita': return { ...base, bold: true, color: x.color ?? COLOR.texto2 };
    default: return base;
  }
}

function filaTabla(f: Array<Texto | Celda>, n: number, alinear: string[] | undefined): Nodo[] {
  const out: Nodo[] = []; let col = 0;
  for (const c of f) {
    const span = esCelda(c) && c.span ? Math.min(c.span, n - col) : 1;
    out.push({ ...celda(c, col, alinear?.[col]), ...(span > 1 ? { colSpan: span } : {}) });
    for (let k = 1; k < span; k++) out.push({});
    col += span;
  }
  while (out.length < n) out.push({ text: '' });
  return out;
}

/** Ningún encabezado se parte por la mitad de una palabra: cada columna de ancho fijo es, como mínimo, la palabra más larga de su cabecera (en mayúsculas). */
function anchosSeguros(cab: string[], anchos: Array<number | '*' | 'auto'>): Array<number | '*' | 'auto'> {
  return anchos.map((w, i) => {
    if (typeof w !== 'number') return w;
    const palabra = Math.max(...String(cab[i] ?? '').split(/\s+/).map((x) => x.length), 0);
    return Math.max(w, Math.ceil(palabra * 6.1 + 12));
  });
}

export function tabla(b: Extract<BloqueDoc, { k: 'tabla' }>): Nodo[] {
  const n = b.cab.length;
  const cab = b.cab.map((c, i) => ({ text: c.toUpperCase(), bold: true, color: b.cabOscura ? COLOR.blanco : COLOR.gris, fontSize: TAM.cabTabla, alignment: b.alinear?.[i] ?? 'left' }));
  const nodo: Nodo = {
    margin: [0, 2, 0, b.pie ? 2 : b.banda ? 4 : 8],
    ...(b.filas.length <= 8 ? { unbreakable: true } : {}), // una tabla corta no se parte entre dos páginas
    table: { headerRows: b.banda ? 2 : 1, keepWithHeaderRows: 1, dontBreakRows: true, widths: anchosSeguros(b.cab, b.anchos ?? Array(n).fill('*')), body: [...(b.banda ? [[{ ...celda(b.banda, 0, undefined), colSpan: n }, ...Array.from({ length: n - 1 }, () => ({}))]] : []), cab, ...b.filas.map((f) => filaTabla(f, n, b.alinear))] },
    layout: lineasTabla(!!b.cabOscura, b.banda ? 1 : 0),
  };
  return [nodo, ...(b.pie ? [{ text: fragmentos(b.pie), fontSize: TAM.nota, color: COLOR.gris, margin: [0, 0, 0, 8] }] : [])];
}

/** Cuenta caracteres de un bloque (para decidir si una caja cabe en una página y se mantiene entera). */
function tamano(b: BloqueDoc): number {
  switch (b.k) {
    case 'p': case 'h2': case 'h3': case 'nota': return b.texto.length + 60;
    case 'lista': return b.items.reduce((t, x) => t + x.length + 40, 0);
    case 'tabla': return b.filas.reduce((t, f) => t + f.reduce((s, c) => s + (esCelda(c) ? c.texto : c).length, 0) + 60, 0);
    case 'caja': return b.bloques.reduce((t, x) => t + tamano(x), 120);
    default: return 600;
  }
}

function caja(b: Extract<BloqueDoc, { k: 'caja' }>): Nodo[] {
  const interior = [...(b.titulo ? [{ text: fragmentos(b.titulo), bold: true, color: COLOR.marino, fontSize: TAM.h3, margin: [0, 0, 0, 4] }] : []), ...bloques(b.bloques)];
  const entera = tamano(b) < 2600; // lo que cabe holgadamente en una página no se parte
  return [{
    margin: [0, 2, 0, 8],
    table: { widths: ['*'], dontBreakRows: entera, body: [[{ stack: interior }]] },
    layout: { hLineWidth: () => 0, vLineWidth: (i: number) => (i === 0 ? 3 : 0), vLineColor: () => CORPORATIVO.azul, paddingLeft: () => 10, paddingRight: () => 10, paddingTop: () => 7, paddingBottom: () => 5, fillColor: () => (b.destacada ? COLOR.fondo : COLOR.blanco) },
    ...(entera ? { unbreakable: true } : {}),
  }];
}

function banda(b: Extract<BloqueDoc, { k: 'banda' }>): Nodo[] {
  return [{ margin: [0, 12, 0, 6], unbreakable: true, headlineLevel: 2,
    table: { widths: [6, '*'], body: [[{ text: '', fillColor: b.color }, { stack: [{ text: fragmentos(b.titulo.toUpperCase()), bold: true, fontSize: TAM.h2, color: b.color }, ...(b.subtitulo ? [{ text: fragmentos(b.subtitulo), fontSize: TAM.tabla, color: COLOR.texto, margin: [0, 2, 0, 0] }] : [])], fillColor: b.fondo, margin: [4, 5, 4, 5] }]] },
    layout: { hLineWidth: () => 0, vLineWidth: () => 0, paddingLeft: () => 0, paddingRight: () => 0, paddingTop: () => 0, paddingBottom: () => 0 } }];
}

function tarjetas(b: Extract<BloqueDoc, { k: 'tarjetas' }>): Nodo[] {
  const n = b.items.length; const sep = 6; const ancho = (PAGINA.anchoUtil - (n - 1) * sep) / n;
  const cols = Array.from({ length: n * 2 - 1 }, (_, i) => (i % 2 ? sep : ancho));
  return [{ margin: [0, 2, 0, 8], unbreakable: true,
    table: { widths: cols, body: [Array.from({ length: n * 2 - 1 }, (_, i) => { if (i % 2) return { text: '' }; const t = b.items[i / 2]; return { fillColor: t.fondo, margin: [8, 7, 8, 7], stack: [{ text: fragmentos(t.titulo.toUpperCase()), bold: true, fontSize: 9, color: t.color, margin: [0, 0, 0, 3] }, { text: fragmentos(t.texto), fontSize: TAM.tabla, color: COLOR.texto }] }; })] },
    layout: { hLineWidth: () => 0, vLineWidth: () => 0, paddingLeft: () => 0, paddingRight: () => 0, paddingTop: () => 0, paddingBottom: () => 0 } }];
}

function kpis(b: Extract<BloqueDoc, { k: 'kpis' }>): Nodo[] {
  const por = Math.min(4, Math.max(1, b.items.length)); const sep = 6;
  const ancho = (PAGINA.anchoUtil - (por - 1) * sep) / por;
  const filas: typeof b.items[] = []; for (let i = 0; i < b.items.length; i += por) filas.push(b.items.slice(i, i + por));
  const lineasDe = (t: string) => Math.max(1, Math.ceil(t.length / Math.max(8, Math.floor((ancho - 12) / 4.8))));
  return filas.map((fila) => { const lineasMax = Math.max(...fila.map((x) => lineasDe(x.titulo))); return ({
    margin: [0, 0, 0, 6], unbreakable: true,
    table: { widths: Array.from({ length: por * 2 - 1 }, (_, i) => (i % 2 ? sep : ancho)), body: [Array.from({ length: por * 2 - 1 }, (_, i) => (i % 2 ? { text: '', border: [false, false, false, false] } : fila[i / 2] ? {
      fillColor: COLOR.fondo, margin: [6, 6, 6, 6],
      stack: [
        { text: fila[i / 2].titulo.toUpperCase() + '\n\u00A0'.repeat(Math.max(0, lineasMax - lineasDe(fila[i / 2].titulo))), fontSize: 6.5, bold: true, color: COLOR.gris, alignment: 'center', margin: [0, 0, 0, 3] },
        { text: fragmentos(fila[i / 2].valor), fontSize: TAM.kpi, bold: true, color: COLOR.marino, lineHeight: 1.1, alignment: 'center' },
        ...(fila[i / 2].sub ? [{ text: fragmentos(fila[i / 2].sub!), fontSize: 7, color: COLOR.texto, alignment: 'center', margin: [0, 3, 0, 0] }] : []),
      ],
    } : { text: '' }))] },
    layout: { hLineWidth: () => 0, vLineWidth: () => 0, paddingLeft: () => 0, paddingRight: () => 0, paddingTop: () => 0, paddingBottom: () => 0 },
  }); });
}

function ficha(b: Extract<BloqueDoc, { k: 'ficha' }>): Nodo[] {
  const filas: Nodo[][] = [];
  for (let i = 0; i < b.filas.length; i += 2) {
    filas.push([0, 1].map((k) => { const f = b.filas[i + k]; return f ? { stack: [{ text: fragmentos(f[0].toUpperCase()), fontSize: 6.5, bold: true, color: COLOR.gris, margin: [0, 0, 0, 2] }, { text: fragmentos(f[1]), fontSize: TAM.cuerpo, bold: true, color: COLOR.marino }] } : { text: '' }; }));
  }
  return [{ margin: [0, 2, 0, 8], table: { widths: ['*', '*'], dontBreakRows: true, body: filas }, layout: { hLineWidth: () => 0.5, vLineWidth: (i: number) => (i === 0 || i === 2 ? 0.5 : 0), vLineColor: () => COLOR.borde, hLineColor: () => COLOR.borde, paddingLeft: () => 8, paddingRight: () => 8, paddingTop: () => 5, paddingBottom: () => 5, fillColor: () => COLOR.fondo } }];
}

function objetivo(b: Extract<BloqueDoc, { k: 'objetivo' }>): Nodo[] {
  const cuatro = (c: Nodo, ...resto: Nodo[]): Nodo[] => [c, ...resto];
  const cab: Nodo[][] = [
    cuatro({ text: b.codigo, bold: true, color: COLOR.blanco, fillColor: b.color ?? COLOR.marca, alignment: 'center', fontSize: TAM.tabla }, { text: fragmentos(b.descripcion), bold: true, color: COLOR.texto2, colSpan: 3, fontSize: TAM.cuerpo }, {}, {}),
    cuatro({ text: fragmentos(`**Meta:** ${b.meta}   ·   **Plazo:** ${b.plazo}   ·   **Responsable:** ${b.responsable}`), colSpan: 4, fontSize: TAM.tabla, color: COLOR.texto }, {}, {}, {}),
    ['Ref.', 'Acción', 'Responsable', 'Plazo'].map((t) => ({ text: t.toUpperCase(), bold: true, color: COLOR.gris, fontSize: 7, fillColor: COLOR.blanco })),
  ];
  const acciones: Nodo[][] = b.acciones.length ? b.acciones.map((a) => a.map((t, i) => ({ text: fragmentos(t), fontSize: TAM.tabla, ...(i === 0 ? { bold: true, color: b.color ?? COLOR.marca } : {}) }))) : [[{ text: 'Sin acciones definidas', color: COLOR.gris, colSpan: 4, fontSize: TAM.tabla }, {}, {}, {}]];
  return [{
    margin: [0, 2, 0, 8], ...(b.acciones.length <= 8 ? { unbreakable: true } : {}),
    table: { widths: [46, '*', 96, 58], headerRows: 3, dontBreakRows: true, body: [...cab, ...acciones] },
    layout: { hLineWidth: (i: number, n: { table: { body: unknown[] } }) => (i === 0 || i === n.table.body.length ? 0.5 : i <= 3 ? 0.5 : 0.25), vLineWidth: (i: number, n: { table: { widths: unknown[] } }) => (i === 0 || i === n.table.widths.length ? 0.5 : 0), hLineColor: () => COLOR.borde, vLineColor: () => COLOR.borde, paddingLeft: () => 5, paddingRight: () => 5, paddingTop: () => 4, paddingBottom: () => 4, fillColor: (i: number) => (i === 0 || i === 1 ? COLOR.fondo : null) },
  }];
}

function firmas(b: Extract<BloqueDoc, { k: 'firmas' }>): Nodo[] {
  const col = (f: typeof b.izquierda): Nodo => ({ stack: [
    { text: f.titulo.toUpperCase(), bold: true, fontSize: TAM.cabTabla, color: COLOR.texto2, margin: [0, 0, 0, 4] },
    f.firma ? { image: f.firma, fit: [150, 52], margin: [0, 0, 0, 2] } : { text: '', margin: [0, 0, 0, 54] },
    { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 190, y2: 0, lineWidth: 0.5, lineColor: COLOR.gris }] },
    { text: f.nombre, bold: true, fontSize: TAM.tabla, margin: [0, 4, 0, 0] },
    { text: f.cargo, fontSize: TAM.tabla, color: COLOR.gris },
    { text: 'Fecha: ____ / ____ / ________', fontSize: TAM.tabla, margin: [0, 8, 0, 0] },
  ] });
  return [{ margin: [0, 10, 0, 6], unbreakable: true,
    table: { widths: ['*', '*'], body: [[col(b.izquierda), col(b.derecha)]] },
    layout: { hLineWidth: (i: number) => (i === 0 ? 1 : 0), vLineWidth: () => 0, hLineColor: () => COLOR.cian, paddingLeft: () => 8, paddingRight: () => 8, paddingTop: () => 8, paddingBottom: () => 4, fillColor: () => COLOR.blanco } }];
}

function titulo(b: Extract<BloqueDoc, { k: 'h2' | 'h3' }>): Nodo {
  return b.k === 'h2'
    ? { text: fragmentos(b.texto), fontSize: TAM.h2, bold: true, color: COLOR.marino, margin: [0, 10, 0, 4], headlineLevel: 2 }
    : { text: fragmentos(b.texto), fontSize: TAM.h3, bold: true, color: COLOR.marino, margin: [0, 6, 0, 3], headlineLevel: 3 };
}

/** Bloques → nodos de pdfmake. */
export function bloques(bs: BloqueDoc[]): Nodo[] {
  return bs.flatMap((b, i): Nodo[] => {
    const sig = bs[i + 1];
    // Un subtítulo seguido de una tabla corta va junto con ella: nunca queda solo al pie de la página
    if ((b.k === 'h2' || b.k === 'h3') && sig?.k === 'tabla' && sig.filas.length <= 10) return [{ unbreakable: true, stack: [titulo(b), ...tabla(sig)] }];
    // Una banda de bloque va junto con lo que le sigue (caja o tabla corta): nunca queda sola al pie de la página
    const unePrev = (k: BloqueDoc | undefined) => !!k && (k.k === 'caja' || k.k === 'objetivo' || (k.k === 'tabla' && k.filas.length <= 10));
    if (b.k === 'banda' && unePrev(sig)) return [{ unbreakable: true, stack: [...banda(b), ...bloques([sig])] }];
    if (b.k === 'caja' && sig?.k === 'tabla' && sig.filas.length <= 10 && i > 0 && bs[i - 1].k !== 'banda') return [{ unbreakable: true, stack: [...caja(b), ...tabla(sig)] }];
    if (i > 0 && ((bs[i - 1].k === 'banda' && unePrev(b)) || (b.k === 'tabla' && bs[i - 1].k === 'caja' && b.filas.length <= 10 && i > 1 && bs[i - 2].k !== 'banda'))) return [];
    if (b.k === 'tabla' && i > 0 && (bs[i - 1].k === 'h2' || bs[i - 1].k === 'h3') && b.filas.length <= 10) return [];
    switch (b.k) {
      case 'h2': case 'h3': return [titulo(b)];
      case 'p': return [{ text: fragmentos(b.texto), margin: [0, 0, 0, TAM.espacioParrafo], alignment: 'left' }];
      case 'nota': return [{ text: fragmentos(b.texto), fontSize: TAM.nota, color: COLOR.gris, margin: [0, 0, 0, TAM.espacioParrafo] }];
      case 'lista': return [b.numerada ? { ol: b.items.map((t) => ({ text: fragmentos(t), margin: [0, 0, 0, 2] })), margin: [0, 0, 0, 6], markerColor: CORPORATIVO.azul } : { ul: b.items.map((t) => ({ text: fragmentos(t), margin: [0, 0, 0, 2] })), margin: [0, 0, 0, 6], markerColor: CORPORATIVO.azul }];
      case 'tabla': return tabla(b);
      case 'caja': return caja(b);
      case 'kpis': return kpis(b);
      case 'banda': return banda(b);
      case 'tarjetas': return tarjetas(b);
      case 'ficha': return ficha(b);
      case 'objetivo': return objetivo(b);
      case 'firmas': return firmas(b);
      case 'salto': return [{ text: '', pageBreak: 'after', fontSize: 1 }];
    }
  });
}
