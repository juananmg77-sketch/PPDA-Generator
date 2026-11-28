// Tema del PDF corporativo de HS Consulting Group: colores, tipografía, tamaños y márgenes. Un solo sitio para cambiar la imagen de todos los documentos
// (PPDA, PPCL, manuales de piscinas…). Manual de identidad visual de HS Consulting Group.

export const MM = 72 / 25.4; // puntos por milímetro

export const COLOR = {
  // Paleta del formato del plan (gris-azulado «slate» y verde de marca), la misma de la pantalla del informe
  marino: '#0F172A',   // títulos, píldoras de sección y cabeceras oscuras (slate-900)
  marca: '#00923A',    // verde de marca (brand-600): códigos de objetivo y de acción, acentos
  marca2: '#00BF46',   // verde claro (brand-500): borde izquierdo de las cajas destacadas
  cian: '#E2E8F0',     // líneas finas de separación (slate-200)
  texto: '#334155',    // texto (slate-700)
  texto2: '#1E293B',   // texto destacado (slate-800)
  gris: '#64748B',     // texto secundario (slate-500)
  gris2: '#94A3B8',    // notas y pies (slate-400)
  borde: '#E2E8F0',    // bordes de tablas y cajas (slate-200)
  fondo: '#F8FAFC',    // fondo de cajas (slate-50)
  cabecera: '#F1F5F9', // cabecera de tablas y filas de grupo (slate-100)
  blanco: '#FFFFFF',
  verdeFila: '#ECFDF5', // fila de jerarquía destacada (emerald-50)
  verdeTexto: '#047857',// texto de jerarquía destacado (emerald-700)
  // Prioridades y estados (fondo / texto)
  p1: { fondo: '#FEF2F2', texto: '#DC2626' },  // red-600, como en el asistente
  p2: { fondo: '#FFF7ED', texto: '#F97316' },  // orange-500, como en el asistente
  p3: { fondo: '#F8FAFC', texto: '#64748B' },
} as const;

/** Colores de la imagen corporativa de HS Consulting Group (manual de identidad visual). */
export const CORPORATIVO = { marino: '#00093D', azul: '#0002C9', cian: '#24CBF5' } as const;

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
