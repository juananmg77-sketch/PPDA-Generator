// Definición del documento PDF del PPDA (pdfmake): portada, control de versiones, índice con páginas reales, secciones y anexos.
// Encabezado y pie corporativos de HS Consulting Group en todas las páginas salvo la portada. Texto vectorial, sin capturas.
import { COLOR, FUENTE, MM, PAGINA, TAM } from './theme.ts';
import { bloques, fragmentos, tabla } from './render.ts';
import { LEY, TITULO_DOCUMENTO, numeroAnexo } from './ppdaDatos.ts';
import type { ModeloPpda } from './ppdaDatos.ts';
import type { AnexoDoc } from './tipos.ts';

type Nodo = Record<string, unknown>;

export interface RecursosPpda { portada: string; logo: string; logoBlanco: string; banda: string; logoCliente?: string }

/** Título de sección o de anexo: nivel 1, MAYÚSCULAS, azul marino, con línea cian debajo y entrada en el índice. */
function h1(texto: string, saltar = true): Nodo[] {
  return [
    { text: texto.toUpperCase(), fontSize: TAM.h1, bold: true, color: COLOR.marino, margin: [0, 0, 0, 3], headlineLevel: 1, tocItem: true, ...(saltar ? { pageBreak: 'before' } : {}) },
    { canvas: [{ type: 'line', x1: 0, y1: 0, x2: PAGINA.anchoUtil, y2: 0, lineWidth: 0.75, lineColor: COLOR.cian }], margin: [0, 0, 0, 10] },
  ];
}

function cabeceraAnexo(a: AnexoDoc): Nodo[] {
  const fila = (k: string, v: string): Nodo[] => [{ text: k, bold: true, color: COLOR.marino, fontSize: TAM.cabTabla }, { text: fragmentos(v), fontSize: TAM.tabla }];
  return [{ margin: [0, 0, 0, 10], unbreakable: true,
    table: { widths: [92, '*'], body: [fila('Código', a.codigo), fila('Título', a.titulo), fila('Versión', a.version), fila('Fecha', a.fecha), fila('Elaborado por', a.elaboradoPor), fila('Aprobado por', a.aprobadoPor), fila('Marco normativo', a.marcoNormativo)] },
    layout: { hLineWidth: (i: number, n: { table: { body: unknown[] } }) => (i === 0 || i === n.table.body.length ? 0.75 : 0.25), vLineWidth: () => 0, hLineColor: (i: number) => (i === 0 ? COLOR.cian : COLOR.gris), paddingLeft: () => 5, paddingRight: () => 5, paddingTop: () => 3, paddingBottom: () => 3, fillColor: (i: number) => (i % 2 === 0 ? COLOR.fondo : null) } }];
}

function portada(m: ModeloPpda): Nodo[] {
  const { ancho, alto, margen } = PAGINA;
  const caja: Nodo = { absolutePosition: { x: margen.lat, y: alto - 205 }, table: { widths: [(ancho - 2 * margen.lat - 40) / 2, (ancho - 2 * margen.lat - 40) / 2], body: [
    [{ stack: [{ text: 'VERSIÓN', fontSize: 6.5, bold: true, color: COLOR.cian }, { text: m.meta.version === '—' ? 'Sin numerar' : m.meta.version, fontSize: 11, bold: true, color: COLOR.blanco }] }, { stack: [{ text: 'FECHA', fontSize: 6.5, bold: true, color: COLOR.cian }, { text: m.meta.fecha, fontSize: 11, bold: true, color: COLOR.blanco }] }],
    [{ stack: [{ text: 'ESTADO', fontSize: 6.5, bold: true, color: COLOR.cian, margin: [0, 6, 0, 0] }, { text: m.meta.estado, fontSize: 11, bold: true, color: COLOR.blanco }] }, { stack: [{ text: 'PERIODO DEL PLAN', fontSize: 6.5, bold: true, color: COLOR.cian, margin: [0, 6, 0, 0] }, { text: m.meta.periodo, fontSize: 11, bold: true, color: COLOR.blanco }] }],
  ] }, layout: { hLineWidth: (i: number) => (i === 0 ? 1 : 0), vLineWidth: () => 0, hLineColor: () => COLOR.cian, paddingLeft: () => 0, paddingRight: () => 0, paddingTop: () => 8, paddingBottom: () => 2 } };
  return [
    { image: 'logoBlanco', absolutePosition: { x: margen.lat, y: 36 }, width: 110 },
    ...(m.meta.logoCliente ? [{ image: 'logoCliente', absolutePosition: { x: ancho - margen.lat - 90, y: 36 }, fit: [90, 46] }] : []),
    { absolutePosition: { x: margen.lat, y: alto * 0.34 }, width: ancho - 2 * margen.lat, stack: [
      { text: TITULO_DOCUMENTO.toUpperCase(), fontSize: TAM.portadaTitulo, bold: false, color: COLOR.blanco, lineHeight: 1.15 },
      { text: m.meta.subtitulo, fontSize: 13, color: COLOR.cian, margin: [0, 10, 0, 18] },
      { canvas: [{ type: 'line', x1: 0, y1: 0, x2: ancho - 2 * margen.lat, y2: 0, lineWidth: 1.2, lineColor: COLOR.cian }] },
      { text: m.meta.nombre, fontSize: 15, bold: true, color: COLOR.blanco, margin: [0, 14, 0, 2] },
      { text: m.meta.razonSocial, fontSize: 10, color: COLOR.blanco },
    ] },
    caja,
    { text: '', pageBreak: 'after', fontSize: 1 },
  ];
}

export function definicionPpda(m: ModeloPpda, r: RecursosPpda): Record<string, unknown> {
  const { ancho, alto, margen } = PAGINA;
  const encabezado = `${TITULO_DOCUMENTO} · ${m.meta.nombre}`;
  const control = [...h1('Control de versiones y confidencialidad', false).map((n) => ({ ...n, tocItem: false })), ...bloques(m.control)];
  const indice: Nodo[] = [
    ...h1('Índice').map((n, i) => (i === 0 ? { ...n, tocItem: false, pageBreak: 'before' } : n)),
    { toc: { numberStyle: { fontSize: TAM.cuerpo, color: COLOR.marino, bold: true } }, fontSize: TAM.cuerpo, margin: [0, 0, 0, 4] },
  ];
  const secciones = m.secciones.flatMap((s) => [...h1(`${s.id}. ${s.titulo}`), ...bloques(s.bloques)]);
  const anexos = m.anexos.flatMap((a, i) => [...h1(`Anexo ${numeroAnexo(i)} · ${a.titulo}`), ...cabeceraAnexo(a), ...bloques(a.bloques)]);

  return {
    pageSize: 'A4',
    pageMargins: [margen.lat, margen.sup, margen.lat, margen.inf],
    info: { title: `PPDA – ${m.meta.nombre}`, author: 'HS Consulting Group', subject: `${TITULO_DOCUMENTO} – Ley 1/2025`, creator: 'HS GREEN', keywords: 'PPDA, desperdicio alimentario, Ley 1/2025' },
    defaultStyle: { font: FUENTE.familia, fontSize: TAM.cuerpo, color: COLOR.texto, lineHeight: TAM.interlineado, alignment: 'left' },
    images: { portada: r.portada, logo: r.logo, logoBlanco: r.logoBlanco, banda: r.banda, ...(r.logoCliente ? { logoCliente: r.logoCliente } : {}) },
    // Fondo: la portada ocupa la primera página; la banda de degradado de la marca recorre el pie de las demás (el pie no admite imágenes ancladas)
    background: (pagina: number) => (pagina === 1 ? { image: 'portada', absolutePosition: { x: 0, y: 0 }, width: ancho, height: alto } : { image: 'banda', absolutePosition: { x: 0, y: alto - 6 * MM }, width: ancho, height: 6 * MM }),
    header: (pagina: number) => (pagina === 1 ? null : [
      { margin: [margen.lat, 8 * MM, margen.lat, 0], columns: [
        { image: 'logo', height: 12 * MM, width: 12 * MM * (700 / 244), alignment: 'left' },
        { width: '*', text: encabezado, fontSize: TAM.encabezado, color: COLOR.gris, alignment: 'center', margin: [8, 12, 8, 0] },
        r.logoCliente ? { image: 'logoCliente', fit: [90, 12 * MM], alignment: 'right', width: 90 } : { width: 12 * MM * (700 / 244), text: '' },
      ] },
      { canvas: [{ type: 'line', x1: margen.lat, y1: 0, x2: ancho - margen.lat, y2: 0, lineWidth: 0.5, lineColor: COLOR.marca }], absolutePosition: { x: 0, y: 21.5 * MM } },
    ]),
    // El pie va en el flujo normal (pdfmake no pinta texto ni imágenes con absolutePosition en el pie): 28 mm de margen inferior
    footer: (pagina: number, total: number) => (pagina === 1 ? null : [
      { margin: [0, 28 * MM - 13.5 * MM - 3, 0, 0], stack: [
        { text: `Documento conforme a la ${LEY}.`, fontSize: TAM.pie, color: COLOR.gris, alignment: 'center' },
        { margin: [margen.lat, 14, margen.lat, 0], columns: [
          { width: '*', text: m.meta.version === '—' ? `${m.meta.codigo} · ${m.meta.estado}` : `${m.meta.codigo} · Versión ${m.meta.version} · ${m.meta.estado}`, fontSize: 7.5, color: COLOR.blanco, alignment: 'left' },
          { width: 'auto', text: `Página ${pagina} de ${total}`, fontSize: 7.5, color: COLOR.blanco, alignment: 'right' },
        ] },
      ] },
    ]),
    // Un subtítulo nunca queda solo al pie de página: si no le sigue nada en la misma página, pasa a la siguiente
    pageBreakBefore: (nodo: { headlineLevel?: number }, siguientes: unknown[]) => nodo.headlineLevel !== undefined && nodo.headlineLevel >= 2 && siguientes.length === 0,
    content: [...portada(m), ...control, ...indice, ...secciones, ...anexos],
  };
}
void tabla;
