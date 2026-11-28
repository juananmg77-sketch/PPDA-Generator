// Modelo de contenido del PDF del PPDA: bloques independientes del motor de PDF (pdfmake). Los anexos y las secciones se describen con estos bloques
// y un solo módulo (render.ts) los convierte en el documento. Reutilizable por otros generadores de HS (PPCL, manuales de piscinas).
import type { AppState } from '../types';

/** Texto con **negrita** en línea (los asteriscos dobles abren y cierran la negrita). Sin cursivas. */
export type Texto = string;

export type Alineacion = 'left' | 'center' | 'right';

/** Celda con formato: pastilla de prioridad o de nivel, fila de grupo, texto gris… Una celda sin formato es un simple texto. */
export interface Celda {
  texto: Texto;
  estilo?: 'p1' | 'p2' | 'p3' | 'nivel' | 'grupo' | 'gris' | 'negrita';
  /** Columnas que ocupa (las filas de grupo ocupan todas). */
  span?: number;
  alinear?: Alineacion;
  /** Colores propios de la celda (por ejemplo, una fila de prioridad 1 con fondo rojo claro). */
  fondo?: string;
  color?: string;
}

export type BloqueDoc =
  /** Subtítulo de nivel 2 (10,5 pt, azul marino). */
  | { k: 'h2'; texto: Texto }
  /** Subtítulo de nivel 3 (9,5 pt, negrita). */
  | { k: 'h3'; texto: Texto }
  | { k: 'p'; texto: Texto }
  | { k: 'lista'; items: Texto[]; numerada?: boolean }
  /** Tabla con cabecera azul marino que se repite en cada página; las filas no se parten. */
  | { k: 'banda'; titulo: Texto; subtitulo?: Texto; fondo: string; color: string }
  | { k: 'tarjetas'; items: Array<{ titulo: Texto; texto: Texto; fondo: string; color: string }> }
  | { k: 'tabla'; cab: Texto[]; filas: Array<Array<Texto | Celda>>; anchos?: Array<number | '*' | 'auto'>; alinear?: Alineacion[]; pie?: Texto; /** Cabecera oscura (azul marino) en lugar de la gris clara. */ cabOscura?: boolean; /** Fila de título que se pone sobre la cabecera y se repite con ella en cada página (por ejemplo, la etapa del diagnóstico). */ banda?: Celda }
  /** Tarjetas de cifras clave (resumen ejecutivo). */
  | { k: 'kpis'; items: Array<{ titulo: Texto; valor: Texto; sub?: Texto }> }
  /** Ficha de datos en dos columnas (etiqueta arriba, valor debajo). */
  | { k: 'ficha'; filas: Array<[Texto, Texto]> }
  /** Objetivo: caja con su código en pastilla, descripción, línea meta/plazo/responsable y tabla de acciones. */
  | { k: 'objetivo'; codigo: Texto; descripcion: Texto; meta: Texto; plazo: Texto; responsable: Texto; acciones: Texto[][]; /** Color de la etapa a la que pertenece (código del objetivo y referencias de acciones). */ color?: string }
  /** Bloque de firmas: dos columnas con espacio de firma (imagen opcional), línea, nombre, cargo y fecha. */
  | { k: 'firmas'; izquierda: { titulo: Texto; nombre: Texto; cargo: Texto; firma?: string }; derecha: { titulo: Texto; nombre: Texto; cargo: Texto; firma?: string } }
  /** Salto de página (los anexos y las secciones principales empiezan en página nueva). */
  | { k: 'salto' }
  /** Recuadro con borde gris y fondo claro (compromisos, notas técnicas, módulos…). Si cabe en una página no se parte. */
  | { k: 'caja'; titulo?: Texto; bloques: BloqueDoc[]; destacada?: boolean }
  /** Nota pequeña en gris. */
  | { k: 'nota'; texto: Texto };

/** Datos que los anexos pueden necesitar (los textos del anexo interpolan el hotel, el responsable, la fecha…). */
export interface ContextoAnexo {
  state: AppState;
  /** Nombre comercial del hotel, o razón social de la sociedad en un plan corporativo. */
  nombre: string;
  razonSocial: string;
  /** Fecha de generación del documento (DD/MM/AAAA). */
  fecha: string;
  version: string;
  responsablePlan: string;
}

/** Cada anexo es una función pura que devuelve su contenido. */
export interface AnexoDoc {
  /** Código del documento del anexo (p. ej. PPDA-AN-02). */
  codigo: string;
  titulo: string;
  version: string;
  fecha: string;
  elaboradoPor: string;
  aprobadoPor: string;
  marcoNormativo: string;
  bloques: BloqueDoc[];
}
