// Anexo IV · Tabla de Decisión de Reutilización de Excedentes de Buffet Hotelero.
// En el HTML es una infografía (dos imágenes: public/clasificacion-bloques-p1.png y p2.png) más las notas técnicas v1.2;
// aquí se transcribe a tablas y cajas, en el orden lógico de decisión (A → B → C → jerarquía).
import type { AnexoDoc, BloqueDoc, ContextoAnexo } from '../tipos.ts';
import { limpio, vacioSiNada } from '../texto.ts';

const CAB = ['Código', 'Situación', 'Condiciones / pregunta de decisión', 'Destino'];
const ANCHOS: Array<number | '*' | 'auto'> = [38, '*', '*', '*'];

export function anexoDecision(ctx: ContextoAnexo): AnexoDoc {
  const dir = vacioSiNada(ctx.state?.team?.find(t => t.id === 'dir')?.nombre) || 'Dirección del establecimiento';
  const bloques: BloqueDoc[] = [
    { k: 'p', texto: '**CLASIFICACIÓN DE ALIMENTOS EXCEDENTES EN HOTEL** — Criterios de reutilización · Ley 1/2025 de Prevención de Pérdidas y Desperdicio Alimentario · HS Consulting Group' },

    { k: 'h2', texto: 'BLOQUE A — REUTILIZACIÓN PARA CONSUMO HUMANO: PERMITIDA (APTO — PERMITIDO)' },
    { k: 'p', texto: 'Excedentes NO expuestos al cliente · Trazabilidad higiénica íntegra · Art. 5 Ley 1/2025 + Reg. (CE) 852/2004' },
    { k: 'tabla', cab: CAB, anchos: ANCHOS, filas: [
      ['A1', 'Elaboraciones calientes de cocina sin salir a buffet', 'Tº mant. ≥65°C · <4h desde elaboración · Estado organoléptico correcto · Sin contacto con cliente', 'Regenerar ≥75°C verificado en centro de pieza · Uso el mismo día · USO ÚNICO'],
      ['A2', 'Pastas, arroces y legumbres cocidas sin exponer', 'Enfriamiento ≤4°C en <2h · Etiqueta: producto, fecha/hora, operario · Consumo en 24h', 'Guisos, sopas, ensaladas templadas, comida de personal'],
      ['A3', 'Verduras y hortalizas cocinadas sobrantes de producción', 'Tº correcta mantenida · Sin deterioro organoléptico · Etiqueta de trazabilidad interna', 'Cremas, purés, salteados, rellenos, guarniciones, comida de personal'],
      ['A4', 'Pan y bollería envasados individualmente — NO abiertos por el cliente', 'Envase íntegro sin manipulación · Dentro de fecha · Sin contaminación exterior', 'Consumo directo (si en fecha) · Pan rallado, picatostes, torrijas, rellenos'],
      ['A5', 'Lácteos en envase cerrado no abierto (yogures, quesos porción, mantequilla individual)', 'Envase cerrado · Tº cadena de frío ≤8°C · Dentro de fecha de caducidad/CP', 'Consumo directo · Salsas, natillas, postres cocidos, comida de personal'],
      ['A6', 'Frutas enteras con corteza / piel incomestible (plátano, naranja, sandía, piña...)', 'Piel intacta sin cortes ni daños · Sin signos de deterioro · Conservación correcta', 'Consumo directo (pelado en cocina) · Mermeladas, compotas, smoothies pasteurizados'],
    ] },
    { k: 'caja', titulo: 'USO ÚNICO — Los alimentos del Bloque A reutilizados no pueden volver a reutilizarse por segunda vez.', bloques: [
      { k: 'p', texto: 'Regeneración obligatoria ≥75°C verificada con termómetro calibrado en el centro de pieza antes de cualquier reutilización. No recongelar si previamente descongelado (RD 1021/2022 art. 9).' },
    ] },

    { k: 'h2', texto: 'BLOQUE B — REUTILIZACIÓN CONDICIONADA (CONDICIONADO)' },
    { k: 'p', texto: 'Expuestos con protección integral · Evaluar caso a caso · Ante cualquier duda: DESCARTAR obligatoriamente' },
    { k: 'tabla', cab: CAB, anchos: ANCHOS, filas: [
      ['B1 (VERIFICAR HERMETICIDAD)', 'Salsas, cereales y cacao en dispensadores herméticos cerrados', 'Hermeticidad funcional verificada · Tº correcta · Sin signos de contaminación del equipo · Si duda sobre hermeticidad: DESCARTAR', 'Salsas: regenerar ≥75°C · Cereales: solo si se reenvasan herméticamente · Si duda: DESCARTAR'],
      ['B2 (EXPOSICIÓN ≤2H)', 'Porciones envasadas expuestas en buffet sin abrir (sándwiches film, postres cubiertos)', 'Envase cerrado íntegro · Tº ≤8°C si producto frío · Tiempo de exposición ≤2h · Sin condensación visible', 'Consumo en jornada o comida de personal · Si Tº fuera de rango o envase comprometido: DESCARTAR'],
    ] },

    { k: 'h2', texto: 'BLOQUE C — EXPUESTOS EN AUTOSERVICIO SIN PROTECCIÓN (PROHIBIDO)' },
    { k: 'p', texto: 'Reutilización directa PROHIBIDA · C1–C2: excepción solo con TT documentado · C3–C5: DESCARTE OBLIGATORIO sin excepción posible' },
    { k: 'caja', titulo: 'EXCEPCIÓN ADMITIDA — C1 y C2', bloques: [
      { k: 'p', texto: 'Transformación mediante Tratamiento Térmico ≥75°C en la elaboración final · Documentado · El mismo día de extracción del buffet' },
    ] },
    { k: 'tabla', cab: CAB, anchos: ANCHOS, filas: [
      ['C1 (TT ≥75°C OBLIGATORIO)', 'Charcutería, embutidos, quesos en tabla y fiambres expuestos en buffet frío abierto', 'SOLO si: sin deterioro organoléptico · Usado como INGREDIENTE de elaboración caliente el mismo día · Nunca consumo directo sin cocción previa', 'Pizza, quiche, empanada, pasta rellena, croquetas — cocción completa ≥75°C en elaboración final'],
      ['C2 (TT ≥75°C OBLIGATORIO)', 'Pan, bollería y pastelería expuestos sin envase en cestillos / bandejas abiertas', 'SOLO si: sin contaminación visible · Destinado EXCLUSIVAMENTE a transformación · Jefe de Cocina valida y documenta la decisión', 'Pan rallado, picatostes (fritura ≥170°C), torrijas, puding de pan — NUNCA consumo sin transformación previa'],
    ] },
    { k: 'caja', titulo: 'PROHIBICIÓN ABSOLUTA — C3, C4 y C5', bloques: [
      { k: 'p', texto: 'El TT posterior NO rehabilita la inocuidad perdida por exposición · DESCARTE OBLIGATORIO sin excepción posible' },
    ] },
    { k: 'tabla', cab: CAB, anchos: ANCHOS, filas: [
      ['C3', 'Carnes, aves, pescados y huevos cocinados en buffet caliente abierto', 'Riesgo acumulado no mitigable. Multiplicación microbiana y contaminación cruzada. El TT posterior no rehabilita la inocuidad. DESCARTE OBLIGATORIO', 'Alimentación animal* · Compostaje / Biogás · Residuo orgánico'],
      ['C4', 'Frutas peladas/cortadas, ensaladas y verduras crudas en buffet frío', 'Alta carga microbiana. Contaminación cruzada por manipulación de clientes y exposición ambiental prolongada. DESCARTE OBLIGATORIO', 'Alimentación animal* · Compostaje / Biogás · Residuo orgánico'],
      ['C5', 'Lácteos sin envase expuestos (quesos en tabla, nata, mantequilla en bloque)', 'Alto riesgo. Sin trazabilidad higiénica tras exposición ambiental y contaminación con utensilios de clientes. DESCARTE OBLIGATORIO', 'Compostaje / Biogás (gestor autorizado) · Residuo orgánico'],
    ] },

    { k: 'caja', titulo: 'JERARQUÍA OBLIGATORIA — Art. 5 Ley 1/2025 · Excedentes no reutilizables para consumo humano:', bloques: [
      { k: 'lista', numerada: true, items: [
        'Donación alimentaria (entidades autorizadas)',
        'Alimentación animal* (si normativa CCAA lo permite)',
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
