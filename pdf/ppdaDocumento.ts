// Definición del documento PDF del PPDA (pdfmake): portada, control de versiones, índice con páginas reales, secciones y anexos.
// Encabezado y pie corporativos de HS Consulting Group en todas las páginas salvo la portada. Texto vectorial, sin capturas.
import { COLOR, FUENTE, MM, PAGINA, TAM } from './theme.ts';
import { bloques, fragmentos, tabla } from './render.ts';
import { LEY, TITULO_DOCUMENTO, numeroAnexo } from './ppdaDatos.ts';
import type { ModeloPpda } from './ppdaDatos.ts';
import type { AnexoDoc } from './tipos.ts';

type Nodo = Record<string, unknown>;

export interface RecursosPpda { portada: string; logo: string; logoBlanco: string; banda: string; logoCliente?: string }

/** Título de sección: píldora negra con texto blanco en mayúsculas (como en la vista del informe). Entra en el índice. */
function h1(texto: string, saltar = true, enIndice = true): Nodo[] {
  return [{
    ...(saltar ? { pageBreak: 'before' } : {}), margin: [0, 0, 0, 10], headlineLevel: 1,
    table: { widths: ['auto'], body: [[{ text: texto.toUpperCase(), fontSize: TAM.h1, bold: true, color: COLOR.blanco, characterSpacing: 1, ...(enIndice ? { tocItem: true } : {}) }]] },
    layout: { hLineWidth: () => 0, vLineWidth: () => 0, paddingLeft: () => 9, paddingRight: () => 9, paddingTop: () => 4, paddingBottom: () => 4, fillColor: () => COLOR.marino },
  }];
}

function cabeceraAnexo(a: AnexoDoc): Nodo[] {
  const fila = (k: string, v: string): Nodo[] => [{ text: k.toUpperCase(), bold: true, color: COLOR.gris, fontSize: 7 }, { text: fragmentos(v), fontSize: TAM.tabla }];
  return [{ margin: [0, 0, 0, 10], unbreakable: true,
    table: { widths: [92, '*'], body: [fila('Código', a.codigo), fila('Título', a.titulo), fila('Versión', a.version), fila('Fecha', a.fecha), fila('Elaborado por', a.elaboradoPor), fila('Aprobado por', a.aprobadoPor), fila('Marco normativo', a.marcoNormativo)] },
    layout: { hLineWidth: (i: number, n: { table: { body: unknown[] } }) => (i === 0 || i === n.table.body.length ? 0.75 : 0.25), vLineWidth: () => 0, hLineColor: () => COLOR.borde, paddingLeft: () => 6, paddingRight: () => 6, paddingTop: () => 4, paddingBottom: () => 4, fillColor: (i: number) => (i % 2 === 0 ? COLOR.fondo : null) } }];
}

/** Portada con el aspecto de la cabecera del informe: logos, título, línea gruesa y bloque de datos. */
function portada(m: ModeloPpda): Nodo[] {
  const { ancho, margen } = PAGINA;
  const util = ancho - 2 * margen.lat;
  const dato = (k: string, v: string): Nodo => ({ stack: [{ text: k, fontSize: 7, bold: true, color: COLOR.gris2, characterSpacing: 0.8 }, { text: v, fontSize: 11, bold: true, color: COLOR.marino, margin: [0, 1, 0, 8] }] });
  return [
    { columns: [
      { image: 'logo', width: 150, alignment: 'left' },
      { width: '*', text: '' },
      m.meta.logoCliente ? { image: 'logoCliente', fit: [150, 70], alignment: 'right', width: 150 } : { text: '', width: 150 },
    ], margin: [0, 10, 0, 0] },
    { text: 'PLAN DE PREVENCIÓN DE LAS PÉRDIDAS', fontSize: 19, bold: true, color: COLOR.marino, margin: [0, 150, 0, 0] },
    { text: 'Y EL DESPERDICIO ALIMENTARIO', fontSize: 15, bold: true, color: COLOR.gris, margin: [0, 4, 0, 8], characterSpacing: 1 },
    { text: 'SEGÚN LEY 1/2025 DE PREVENCIÓN DE LAS PÉRDIDAS Y DESPERDICIO ALIMENTARIO', fontSize: 8, bold: true, color: COLOR.gris2, characterSpacing: 0.8 },
    { canvas: [{ type: 'line', x1: 0, y1: 0, x2: util, y2: 0, lineWidth: 2, lineColor: COLOR.marino }], margin: [0, 18, 0, 18] },
    { text: m.meta.nombre, fontSize: 16, bold: true, color: COLOR.marino },
    { text: m.meta.razonSocial.toUpperCase(), fontSize: 9, bold: true, color: COLOR.gris, margin: [0, 2, 0, 30] },
    { table: { widths: ['*', '*'], body: [[dato('VERSIÓN', m.meta.version === '—' ? 'Sin numerar' : m.meta.version), dato('FECHA', m.meta.fecha)], [dato('ESTADO', m.meta.estado), dato('PERIODO DEL PLAN', m.meta.periodo)]] },
      layout: { hLineWidth: (i: number, n: { table: { body: unknown[] } }) => (i === 0 || i === n.table.body.length ? 0.5 : 0), vLineWidth: (i: number) => (i === 0 || i === 2 ? 0.5 : 0), hLineColor: () => COLOR.borde, vLineColor: () => COLOR.borde, paddingLeft: () => 12, paddingRight: () => 12, paddingTop: () => 10, paddingBottom: () => 0, fillColor: () => COLOR.fondo } },
    { text: '', pageBreak: 'after', fontSize: 1 },
  ];
}

export function definicionPpda(m: ModeloPpda, r: RecursosPpda): Record<string, unknown> {
  const { ancho, alto, margen } = PAGINA;
  const encabezado = `PPDA · ${m.meta.nombre}`.toUpperCase();
  const control = [...h1('Control de versiones y confidencialidad', false, false), ...bloques(m.control)];
  const indice: Nodo[] = [
    ...h1('Índice', true, false),
    { toc: { numberStyle: { fontSize: TAM.cuerpo, color: COLOR.texto2, bold: true } }, fontSize: TAM.cuerpo, margin: [0, 0, 0, 4] },
  ];
  const secciones = m.secciones.flatMap((s) => [...h1(s.id ? `${s.id}. ${s.titulo}` : s.titulo), ...bloques(s.bloques)]);
  const anexos = m.anexos.flatMap((a, i) => [...h1(`Anexo ${numeroAnexo(i)} · ${a.titulo}`), ...cabeceraAnexo(a), ...bloques(a.bloques)]);

  return {
    pageSize: 'A4',
    pageMargins: [margen.lat, margen.sup, margen.lat, margen.inf],
    info: { title: `PPDA – ${m.meta.nombre}`, author: 'HS Consulting Group', subject: `${TITULO_DOCUMENTO} – Ley 1/2025`, creator: 'HS GREEN', keywords: 'PPDA, desperdicio alimentario, Ley 1/2025' },
    defaultStyle: { font: FUENTE.familia, fontSize: TAM.cuerpo, color: COLOR.texto, lineHeight: TAM.interlineado, alignment: 'left' },
    images: { logo: r.logo, ...(r.logoCliente ? { logoCliente: r.logoCliente } : {}) },
    header: (pagina: number) => (pagina === 1 ? null : [
      { margin: [margen.lat, 8 * MM, margen.lat, 0], columns: [
        { image: 'logo', height: 11 * MM, width: 11 * MM * (700 / 244), alignment: 'left' },
        { width: '*', text: encabezado, fontSize: TAM.encabezado, color: COLOR.gris, alignment: 'center', margin: [8, 10, 8, 0] },
        r.logoCliente ? { image: 'logoCliente', fit: [90, 11 * MM], alignment: 'right', width: 90 } : { width: 11 * MM * (700 / 244), text: '' },
      ] },
      { canvas: [{ type: 'line', x1: margen.lat, y1: 0, x2: ancho - margen.lat, y2: 0, lineWidth: 1.5, lineColor: COLOR.marino }], absolutePosition: { x: 0, y: 21.5 * MM } },
    ]),
    footer: (pagina: number, total: number) => (pagina === 1 ? null : [
      { margin: [margen.lat, 6 * MM, margen.lat, 0], stack: [
        { canvas: [{ type: 'line', x1: 0, y1: 0, x2: ancho - 2 * margen.lat, y2: 0, lineWidth: 0.5, lineColor: COLOR.borde }], margin: [0, 0, 0, 4] },
        { columns: [
          { width: '*', text: m.meta.version === '—' ? `${m.meta.codigo} · ${m.meta.estado}` : `${m.meta.codigo} · Versión ${m.meta.version} · ${m.meta.estado}`, fontSize: 7, color: COLOR.gris2, alignment: 'left' },
          { width: 'auto', text: `Página ${pagina} de ${total}`, fontSize: 7, color: COLOR.gris2, alignment: 'right' },
        ] },
        { text: `Documento conforme a la ${LEY}.`, fontSize: TAM.pie, color: COLOR.gris2, alignment: 'center', margin: [0, 3, 0, 0] },
      ] },
    ]),
    // Un subtítulo nunca queda solo al pie de página: si no le sigue nada en la misma página, pasa a la siguiente
    pageBreakBefore: (nodo: { headlineLevel?: number; pageNumbers?: number[] }, siguientes: Array<{ table?: unknown; pageNumbers?: number[] }>) => nodo.headlineLevel !== undefined && nodo.headlineLevel >= 2 && (siguientes.length === 0 || (!!siguientes[0].table && !!nodo.pageNumbers?.length && !!siguientes[0].pageNumbers?.length && siguientes[0].pageNumbers[0] !== nodo.pageNumbers[0])),
    content: [...portada(m), ...control, ...indice, ...secciones, ...anexos],
  };
}
void tabla;
