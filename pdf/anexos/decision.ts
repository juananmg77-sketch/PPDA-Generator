// Anexo IV · Tabla de Decisión de Reutilización de Excedentes de Buffet Hotelero.
// En el HTML es una infografía (dos imágenes: public/clasificacion-bloques-p1.png y p2.png) más las notas técnicas v1.2;
// aquí se transcribe a tablas y cajas, en el orden lógico de decisión (A → B → C → jerarquía).
import type { AnexoDoc, BloqueDoc, Celda, ContextoAnexo } from '../tipos.ts';
import { limpio, vacioSiNada } from '../texto.ts';
import { COLOR } from '../theme.ts';

// Semáforo del anexo: verde = permitido, ámbar = condicionado, rojo = prohibido
const V = { color: '#047857', fondo: '#ECFDF5' };
const A = { color: '#CA8A04', fondo: '#FEF9C3', relleno: '#FACC15', letra: '#713F12' };
const R = { color: '#B91C1C', fondo: '#FEF2F2' };
const cod = (c: string, t: { color: string; fondo: string; relleno?: string; letra?: string }): Celda => ({ texto: c, estilo: 'nivel', fondo: t.relleno ?? t.color, color: t.letra ?? '#FFFFFF' });
const fila = (c: string, t: { color: string; fondo: string; relleno?: string; letra?: string }, sit: string, cond: string, dest: string, etiqueta?: string): Celda[] => [cod(c, t), { texto: etiqueta ? `**${etiqueta}**\n${sit}` : sit, fondo: t.fondo }, { texto: cond }, { texto: dest }];

const CAB = ['Cód.', 'Situación del alimento', 'Condiciones que deben cumplirse', 'Destino permitido'];
const ANCHOS: Array<number | '*' | 'auto'> = [30, 118, '*', 128];

export function anexoDecision(ctx: ContextoAnexo): AnexoDoc {
  const dir = vacioSiNada(ctx.state?.team?.find(t => t.id === 'dir')?.nombre) || 'Dirección del establecimiento';
  const bloques: BloqueDoc[] = [
    { k: 'p', texto: 'Este anexo indica **qué puede hacerse con la comida que sobra en un buffet de hotel**. Cada alimento se clasifica según haya sido o no expuesto al cliente y según cómo estuviera protegido. Cuando existe duda sobre la seguridad del alimento, **se descarta**.' },
    { k: 'h2', texto: 'Cómo usar esta tabla' },
    { k: 'tabla', cab: ['Paso', 'Pregunta', 'Si la respuesta es…', 'Bloque'], anchos: [34, '*', 170, 64], alinear: ['center', 'left', 'left', 'center'], filas: [
      [{ texto: '1', estilo: 'nivel' }, '¿El alimento **no llegó a salir** al buffet (sigue en cocina o en su envase cerrado)?', 'Sí: puede reutilizarse con las condiciones del Bloque A', cod('A', V)],
      [{ texto: '2', estilo: 'nivel' }, '¿Estuvo en el buffet pero **protegido** (envase cerrado íntegro o dispensador hermético)?', 'Sí: se evalúa caso a caso, y ante cualquier duda se descarta', cod('B', A)],
      [{ texto: '3', estilo: 'nivel' }, '¿Estuvo **expuesto al cliente sin protección**?', 'No se reutiliza para consumo humano. Solo C1 y C2 admiten transformarse con cocción', cod('C', R)],
    ] },
    { k: 'tarjetas', items: [
      { titulo: 'A · Permitido', texto: 'No expuesto al cliente. Uso único.', ...V },
      { titulo: 'B · Condicionado', texto: 'Con protección. Ante la duda, descartar.', color: A.color, fondo: A.fondo },
      { titulo: 'C · Prohibido', texto: 'Expuesto sin protección. Descartar.', ...R },
    ] },

    { k: 'banda', titulo: 'Bloque A · Reutilización permitida', subtitulo: 'Excedentes no expuestos al cliente, con trazabilidad higiénica completa. Art. 5 Ley 1/2025 y Reg. (CE) 852/2004.', ...V },
    { k: 'tabla', cab: CAB, anchos: ANCHOS, filas: [
      fila('A1', V, 'Elaboraciones calientes de cocina sin salir a buffet', 'Mantenidas a ≥65 °C · Menos de 4 h desde la elaboración · Estado organoléptico correcto · Sin contacto con el cliente', 'Regenerar a ≥75 °C, medido en el centro de la pieza · Usar el mismo día · **Uso único**'),
      fila('A2', V, 'Pastas, arroces y legumbres cocidas sin exponer', 'Enfriar a ≤4 °C en menos de 2 h · Etiqueta con producto, fecha/hora y operario · Consumir en 24 h', 'Guisos, sopas, ensaladas templadas, comida de personal'),
      fila('A3', V, 'Verduras y hortalizas cocinadas sobrantes de producción', 'Temperatura correcta mantenida · Sin deterioro organoléptico · Etiqueta de trazabilidad interna', 'Cremas, purés, salteados, rellenos, guarniciones, comida de personal'),
      fila('A4', V, 'Pan y bollería envasados individualmente, no abiertos por el cliente', 'Envase íntegro sin manipular · Dentro de fecha · Sin contaminación exterior', 'Consumo directo (en fecha) · Pan rallado, picatostes, torrijas, rellenos'),
      fila('A5', V, 'Lácteos en envase cerrado (yogures, quesos en porción, mantequilla individual)', 'Envase cerrado · Cadena de frío ≤8 °C · Dentro de la fecha de caducidad o consumo preferente', 'Consumo directo · Salsas, natillas, postres cocidos, comida de personal'),
      fila('A6', V, 'Frutas enteras con piel no comestible (plátano, naranja, sandía, piña…)', 'Piel intacta, sin cortes ni daños · Sin signos de deterioro · Conservación correcta', 'Consumo directo (pelada en cocina) · Mermeladas, compotas, smoothies pasteurizados'),
    ] },
    { k: 'caja', titulo: 'Uso único: lo reutilizado del Bloque A no puede reutilizarse una segunda vez.', bloques: [
      { k: 'p', texto: 'Antes de reutilizarlo hay que regenerarlo a ≥75 °C con termómetro calibrado, midiendo en el centro de la pieza. No se recongela lo que ya estuvo descongelado (RD 1021/2022, art. 9).' },
    ] },

    { k: 'banda', titulo: 'Bloque B · Reutilización condicionada', subtitulo: 'Expuestos con protección integral. Se evalúa caso a caso; ante cualquier duda, descartar.', ...A },
    { k: 'tabla', cab: CAB, anchos: ANCHOS, filas: [
      fila('B1', A, 'Salsas, cereales y cacao en dispensadores herméticos cerrados', 'Hermeticidad funcional comprobada · Temperatura correcta · Sin signos de contaminación del equipo · Si hay duda sobre la hermeticidad: **descartar**', 'Salsas: regenerar a ≥75 °C · Cereales: solo si se reenvasan herméticamente · Si hay duda: **descartar**', 'Verificar hermeticidad'),
      fila('B2', A, 'Porciones envasadas expuestas en el buffet sin abrir (sándwiches en film, postres cubiertos)', 'Envase cerrado e íntegro · ≤8 °C si es producto frío · Expuesto como máximo 2 h · Sin condensación visible', 'Consumo en la misma jornada o comida de personal · Si la temperatura está fuera de rango o el envase está dañado: **descartar**', 'Exposición máxima 2 h'),
    ] },

    { k: 'banda', titulo: 'Bloque C · Expuestos sin protección: reutilización prohibida', subtitulo: 'C1 y C2 solo pueden transformarse con tratamiento térmico documentado. C3, C4 y C5 se descartan siempre.', ...R },
    { k: 'caja', titulo: 'Excepción admitida: C1 y C2', bloques: [
      { k: 'p', texto: 'Solo mediante **tratamiento térmico ≥75 °C en la elaboración final**, documentado y realizado el mismo día en que se retira del buffet.' },
    ] },
    { k: 'tabla', cab: CAB, anchos: ANCHOS, filas: [
      fila('C1', R, 'Charcutería, embutidos, quesos en tabla y fiambres expuestos en buffet frío abierto', 'Solo si: no hay deterioro organoléptico · se usa como **ingrediente** de una elaboración caliente el mismo día · nunca se consume directamente sin cocción', 'Pizza, quiche, empanada, pasta rellena, croquetas, con cocción completa a ≥75 °C en la elaboración final', 'Tratamiento térmico ≥75 °C obligatorio'),
      fila('C2', R, 'Pan, bollería y pastelería expuestos sin envase en cestillos o bandejas abiertas', 'Solo si: no hay contaminación visible · se destina **exclusivamente a transformación** · el Jefe de Cocina valida y documenta la decisión', 'Pan rallado, picatostes (fritura ≥170 °C), torrijas, pudin de pan. **Nunca** consumo sin transformación previa', 'Tratamiento térmico ≥75 °C obligatorio'),
    ] },
    { k: 'caja', titulo: 'Prohibición absoluta: C3, C4 y C5', bloques: [
      { k: 'p', texto: 'El tratamiento térmico posterior **no recupera** la inocuidad perdida por la exposición. Descarte obligatorio, sin excepción.' },
    ] },
    { k: 'tabla', cab: ['Cód.', 'Situación del alimento', 'Por qué se descarta', 'Destino permitido'], anchos: ANCHOS, filas: [
      fila('C3', R, 'Carnes, aves, pescados y huevos cocinados en buffet caliente abierto', 'Riesgo acumulado que no se puede reducir: multiplicación microbiana y contaminación cruzada. Descarte obligatorio', 'Alimentación animal* · Compostaje / biogás · Residuo orgánico'),
      fila('C4', R, 'Frutas peladas o cortadas, ensaladas y verduras crudas en buffet frío', 'Alta carga microbiana por manipulación de los clientes y exposición ambiental prolongada. Descarte obligatorio', 'Alimentación animal* · Compostaje / biogás · Residuo orgánico'),
      fila('C5', R, 'Lácteos sin envase expuestos (quesos en tabla, nata, mantequilla en bloque)', 'Alto riesgo: no hay trazabilidad higiénica tras la exposición y el contacto con los utensilios de los clientes. Descarte obligatorio', 'Compostaje / biogás (gestor autorizado) · Residuo orgánico'),
    ] },

    { k: 'caja', titulo: 'JERARQUÍA OBLIGATORIA — Art. 5 Ley 1/2025 · Excedentes no reutilizables para consumo humano:', bloques: [
      { k: 'lista', numerada: true, items: [
        'Donación alimentaria (entidades autorizadas)',
        'Alimentación animal* (si la normativa de la comunidad autónoma lo permite)',
        'Compostaje / Biogás (gestor autorizado)',
        'Residuo orgánico',
      ] },
      { k: 'nota', texto: '* La alimentación animal con subproductos de restauración está sujeta al Reglamento (CE) 1069/2009 y debe consultarse con la autoridad competente de cada CCAA.' },
    ] },

    { k: 'caja', titulo: 'Notas Técnicas — v1.2', bloques: [
      { k: 'lista', numerada: true, items: [
        '**Fundamento normativo de la tabla:** Guía para o 2019 (HOSBEC/Segundo Mundo), Guía HORECA Gobierno Vasco, Art. 5 y 6 Ley 1/2025, Reg. (CE) 852/2004, RD 1021/2022.',
        "**REGLA FUNDAMENTAL:** 'Los alimentos no envasados (incluyendo frutas con piel comestible) expuestos para autoservicio NO se pueden reutilizar una vez expuestos' — esta prohibición afecta al consumo humano directo y solo admite las excepciones de TT documentado de C1 y C2.",
        '**La EXCEPCIÓN DE TT (Bloques C1 y C2):** aplica exclusivamente cuando el alimento expuesto se convierte en ingrediente de una elaboración con cocción completa (≥75°C en el producto final), NO cuando simplemente se recalienta.',
        'Los Bloques C3, C4 y C5 no admiten ninguna excepción de TT: el riesgo acumulado por exposición en autoservicio caliente o la alta carga microbiana superficial de frutas/ensaladas/lácteos no se mitiga con regeneración.',
        'La Ley 1/2025 Art. 5 exige aplicar la jerarquía de prioridades DENTRO del marco de seguridad alimentaria vigente: reutilización para consumo humano solo cuando la inocuidad está bajo control del operador (Art. 17 Reg. 178/2002).',
        "**'Uso único' (Bloque A):** los excedentes no expuestos reutilizados con TT no pueden someterse a un segundo ciclo; si sobran, gestionar por jerarquía Art. 5.",
      ] },
    ] },
    { k: 'nota', texto: 'HS Consulting Group · División HS GREEN · Ley 1/2025 · Reg. (CE) 852/2004 · RD 1021/2022 · Guía HORECA Gob. Vasco · Uso orientativo — aplicar bajo criterio del Responsable APPCC y Jefe de Cocina del establecimiento' },
  ];
  return {
    codigo: 'PPDA-AN-03',
    titulo: 'Tabla de Decisión de Reutilización de Excedentes de Buffet Hotelero',
    version: limpio(ctx.version),
    fecha: limpio(ctx.fecha),
    elaboradoPor: 'HS Consulting Group',
    aprobadoPor: dir,
    marcoNormativo: 'Ley 1/2025, de 1 de abril, de prevención de las pérdidas y el desperdicio alimentario',
    bloques,
  };
}
