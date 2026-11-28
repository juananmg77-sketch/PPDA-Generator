// Tema del PDF corporativo de HS Consulting Group: colores, tipografía, tamaños y márgenes. Un solo sitio para cambiar la imagen de todos los documentos
// (PPDA, PPCL, manuales de piscinas…). Manual de identidad visual de HS Consulting Group.

export const MM = 72 / 25.4; // puntos por milímetro

export const COLOR = {
  marino: '#00093D',   // títulos, cabeceras de tabla, texto destacado
  marca: '#0002C9',    // acentos, numeración, líneas
  cian: '#24CBF5',     // líneas finas, detalles
  texto: '#333333',
  gris: '#9D9D9C',     // bordes y texto secundario
  fondo: '#F2F2F2',    // filas alternas y fondos de caja
  blanco: '#FFFFFF',
  // Prioridades y estados (fondo / texto)
  p1: { fondo: '#FFE6E6', texto: '#CC0000' },
  p2: { fondo: '#FFF3E6', texto: '#FF6600' },
  p3: { fondo: '#E6F9E6', texto: '#006600' },
} as const;

export const FUENTE = { familia: 'Montserrat', normal: 'Montserrat-Regular.ttf', negrita: 'Montserrat-SemiBold.ttf' } as const;

/** Tamaños en puntos. */
export const TAM = {
  h1: 13, h2: 10.5, h3: 9.5, cuerpo: 9.5, tabla: 8.5, cabTabla: 8, nota: 7.5, pie: 6.5, encabezado: 7, portadaTitulo: 26, kpi: 20,
  interlineado: 1.2, espacioParrafo: 4,
} as const;

/** Página A4 vertical. Márgenes: superior 25 mm, inferior 28 mm, laterales 19 mm. */
export const PAGINA = {
  ancho: 210 * MM, alto: 297 * MM,
  margen: { sup: 25 * MM, inf: 28 * MM, lat: 19 * MM },
  get anchoUtil() { return this.ancho - 2 * this.margen.lat; },
} as const;

/** Rutas de los recursos de marca (servidos desde /public). */
export const RECURSOS = {
  logo: '/brand/ppda/logo-hs.png',
  logoBlanco: '/brand/ppda/logo-hs-blanco.png',
  portada: '/brand/ppda/portada.jpg',
  banda: '/brand/ppda/banda-degradado.png',
  fuentes: ['Regular', 'SemiBold'].map((n) => `/fonts/Montserrat-${n}.ttf`),
} as const;
