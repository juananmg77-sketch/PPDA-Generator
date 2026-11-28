// Definición del documento PDF del PPDA (pdfmake): portada, control de versiones, índice con páginas reales, secciones y anexos.
// Encabezado y pie corporativos de HS Consulting Group en todas las páginas salvo la portada. Texto vectorial, sin capturas.
import { COLOR, CORPORATIVO, FUENTE, MM, PAGINA, TAM } from './theme.ts';
import { bloques, fragmentos, tabla } from './render.ts';
import { LEY, TITULO_DOCUMENTO, numeroAnexo } from './ppdaDatos.ts';
import type { ModeloPpda } from './ppdaDatos.ts';
import type { AnexoDoc, BloqueDoc } from './tipos.ts';

type Nodo = Record<string, unknown>;

const PAISES = 'ANDORRA · ARUBA · BARBADOS · BRASIL · COSTA RICA · CUBA · ESPAÑA · GRECIA · ITALIA · JAMAICA · MARRUECOS · MÉXICO · MONTENEGRO · PORTUGAL · REPÚBLICA DOMINICANA · TÚNEZ';

export interface RecursosPpda { portada: string; logo: string; logoBlanco: string; banda: string; logoCliente?: string; /** Logo del cliente sin fondo, para la portada. */ logoClientePortada?: string }

/** Título de sección: píldora azul corporativo con detalle cian en mayúsculas (como en la vista del informe). Entra en el índice. */
function h1(texto: string, saltar = true, enIndice = true): Nodo[] {
  return [{
    ...(saltar ? { pageBreak: 'before' } : {}), margin: [0, 0, 0, 10], headlineLevel: 1,
    table: { widths: [6, 'auto'], body: [[{ text: '', fillColor: CORPORATIVO.cian }, { text: texto.toUpperCase(), fontSize: TAM.h1, bold: true, color: COLOR.blanco, characterSpacing: 1, fillColor: CORPORATIVO.azul, ...(enIndice ? { tocItem: true } : {}) }]] },
    layout: { hLineWidth: () => 0, vLineWidth: () => 0, paddingLeft: (i: number) => (i === 0 ? 0 : 9), paddingRight: (i: number) => (i === 0 ? 0 : 9), paddingTop: () => 4, paddingBottom: () => 4 },
  }];
}

function cabeceraAnexo(a: AnexoDoc): Nodo[] {
  const fila = (k: string, v: string): Nodo[] => [{ text: k.toUpperCase(), bold: true, color: COLOR.gris, fontSize: 7 }, { text: fragmentos(v), fontSize: TAM.tabla }];
  return [{ margin: [0, 0, 0, 10], unbreakable: true,
    table: { widths: [92, '*'], body: [fila('Código', a.codigo), fila('Título', a.titulo), fila('Versión', a.version), fila('Fecha', a.fecha), fila('Elaborado por', a.elaboradoPor), fila('Aprobado por', a.aprobadoPor), fila('Marco normativo', a.marcoNormativo)] },
    layout: { hLineWidth: (i: number, n: { table: { body: unknown[] } }) => (i === 0 || i === n.table.body.length ? 0.75 : 0.25), vLineWidth: () => 0, hLineColor: () => COLOR.borde, paddingLeft: () => 6, paddingRight: () => 6, paddingTop: () => 4, paddingBottom: () => 4, fillColor: (i: number) => (i % 2 === 0 ? COLOR.fondo : null) } }];
}

/** Portada con la imagen corporativa: fondo de ondas, logo en blanco, título y bloque de datos. */
function portada(m: ModeloPpda): Nodo[] {
  const { ancho, alto, margen } = PAGINA;
  const caja: Nodo = { absolutePosition: { x: margen.lat, y: alto - 205 }, table: { widths: [(ancho - 2 * margen.lat) / 2, (ancho - 2 * margen.lat) / 2], body: [
    [{ stack: [{ text: 'VERSIÓN', fontSize: 6.5, bold: true, color: COLOR.cian }, { text: m.meta.version === '—' ? 'Sin numerar' : m.meta.version, fontSize: 11, bold: true, color: COLOR.blanco }] }, { stack: [{ text: 'FECHA', fontSize: 6.5, bold: true, color: COLOR.cian }, { text: m.meta.fecha, fontSize: 11, bold: true, color: COLOR.blanco }] }],
    [{ stack: [{ text: 'ESTADO', fontSize: 6.5, bold: true, color: COLOR.cian, margin: [0, 6, 0, 0] }, { text: m.meta.estado, fontSize: 11, bold: true, color: COLOR.blanco }] }, { stack: [{ text: 'PERIODO DEL PLAN', fontSize: 6.5, bold: true, color: COLOR.cian, margin: [0, 6, 0, 0] }, { text: m.meta.periodo, fontSize: 11, bold: true, color: COLOR.blanco }] }],
  ] }, layout: { hLineWidth: (i: number) => (i === 0 ? 1 : 0), vLineWidth: () => 0, hLineColor: () => COLOR.cian, paddingLeft: () => 0, paddingRight: () => 0, paddingTop: () => 8, paddingBottom: () => 2 } };
  return [
    { image: 'logoBlanco', absolutePosition: { x: margen.lat, y: 36 }, width: 110 },
    ...(m.meta.logoCliente ? [{ image: 'logoClientePortada', absolutePosition: { x: ancho - margen.lat - 120, y: 30 }, fit: [120, 56] }] : []),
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
    const control = [...h1('Control de versiones y confidencialidad', false, false), ...bloques(m.control)];
  const indice: Nodo[] = [
    { text: '', margin: [0, 8, 0, 0] }, ...h1('Índice', false, false),
    { toc: { numberStyle: { fontSize: TAM.cuerpo, color: COLOR.texto2, bold: true } }, fontSize: TAM.cuerpo, margin: [0, 0, 0, 4] },
  ];
  // El título de cada sección va siempre junto con sus primeros bloques (texto introductorio y primera tabla corta, ficha o caja): nunca queda solo al pie de la página
  const conTitulo = (titulo: string, saltar: boolean, bs: BloqueDoc[], previos: Nodo[] = []): Nodo[] => {
    let n = 0; while (n < bs.length && (bs[n].k === 'p' || bs[n].k === 'h2' || bs[n].k === 'nota')) n++;
    const sust = bs[n]; const larga = !!sust && ((sust.k === 'tabla' && sust.filas.length > 8) || sust.k === 'lista');
    const cabeza = bs.slice(0, larga || !sust ? n : n + 1);
    return [{ ...(saltar ? { pageBreak: 'before' } : {}), unbreakable: true, stack: [...h1(titulo, false), ...previos, ...bloques(cabeza)] }, ...bloques(bs.slice(cabeza.length))];
  };
  const secciones = m.secciones.flatMap((s) => conTitulo(s.id ? `${s.id}. ${s.titulo}` : s.titulo, s.id === '5', s.bloques));
  const anexos = m.anexos.flatMap((a, i) => conTitulo(`Anexo ${numeroAnexo(i)} · ${a.titulo}`, true, a.bloques, cabeceraAnexo(a)));

  return {
    pageSize: 'A4',
    pageMargins: [margen.lat, margen.sup, margen.lat, margen.inf],
    info: { title: `PPDA – ${m.meta.nombre}`, author: 'HS Consulting Group', subject: `${TITULO_DOCUMENTO} – Ley 1/2025`, creator: 'HS GREEN', keywords: 'PPDA, desperdicio alimentario, Ley 1/2025' },
    defaultStyle: { font: FUENTE.familia, fontSize: TAM.cuerpo, color: COLOR.texto, lineHeight: TAM.interlineado, alignment: 'left' },
    images: { portada: r.portada, logo: r.logo, logoBlanco: r.logoBlanco, banda: r.banda, ...(r.logoCliente ? { logoCliente: r.logoCliente } : {}), ...((r.logoClientePortada ?? r.logoCliente) ? { logoClientePortada: (r.logoClientePortada ?? r.logoCliente)! } : {}) },
    // La primera página lleva la imagen corporativa con las ondas; el resto, fondo blanco
    background: (pagina: number) => (pagina === 1 ? { image: 'portada', absolutePosition: { x: 0, y: 0 }, width: ancho, height: alto } : [{ image: 'banda', absolutePosition: { x: 0, y: 0 }, width: ancho, height: 3 * MM }, { image: 'banda', absolutePosition: { x: 0, y: alto - 8 * MM }, width: ancho, height: 8 * MM }]),
    // Encabezado corporativo: logo de HS Consulting Group a la izquierda, logo del cliente a la derecha, países de operación y línea fina
    header: (pagina: number) => (pagina === 1 ? null : [
      { margin: [margen.lat, 7 * MM, margen.lat, 0], stack: [
        { columns: [
          { image: 'logo', height: 11 * MM, width: 11 * MM * (700 / 244), alignment: 'left' },
          { width: '*', text: '' },
          r.logoCliente ? { image: 'logoCliente', fit: [100, 11 * MM], alignment: 'right', width: 100 } : { width: 100, text: '' },
        ] },
        { text: PAISES, fontSize: 4.6, color: COLOR.gris, alignment: 'center', margin: [0, 6, 0, 0] },
      ] },
      { canvas: [{ type: 'line', x1: margen.lat, y1: 0, x2: ancho - margen.lat, y2: 0, lineWidth: 0.75, lineColor: CORPORATIVO.azul }], absolutePosition: { x: 0, y: 25 * MM } },
    ]),
    // El pie va en el flujo normal (pdfmake no pinta texto con absolutePosition en el pie): la banda de color se dibuja en el fondo
    footer: (pagina: number, total: number) => (pagina === 1 ? null : [
      { margin: [0, 28 * MM - 15 * MM - 3, 0, 0], stack: [
        { text: `Documento conforme a la ${LEY}.`, fontSize: TAM.pie, color: COLOR.gris, alignment: 'center' },
        { margin: [margen.lat, 17, margen.lat, 0], columns: [
          { width: '*', text: m.meta.version === '—' ? `${m.meta.codigo} · ${m.meta.estado}` : `${m.meta.codigo} · Versión ${m.meta.version} · ${m.meta.estado}`, fontSize: 7.5, color: COLOR.blanco, alignment: 'left' },
          { width: 'auto', text: `Página ${pagina} de ${total}`, fontSize: 7.5, bold: true, color: COLOR.blanco, alignment: 'right' },
        ] },
      ] },
    ]),
    // Un título o subtítulo nunca queda solo al pie de página: si lo que le sigue empieza en la página siguiente, pasa con ello
    pageBreakBefore: (nodo: { headlineLevel?: number; pageNumbers?: number[] }, siguientes: Array<{ pageNumbers?: number[] }>) => nodo.headlineLevel !== undefined && (siguientes.length === 0 || (!!nodo.pageNumbers?.length && !!siguientes[0].pageNumbers?.length && siguientes[0].pageNumbers[0] !== nodo.pageNumbers[0])),
    content: [...portada(m), ...control, ...indice, ...secciones, ...anexos],
  };
}
void tabla;
