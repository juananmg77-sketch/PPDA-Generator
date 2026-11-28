// Anexo V · Protocolo de Donación de Alimentos y Convenios Vigentes (PRO-APPCC-DON-001), transcrito de components/FinalReport.tsx.
import type { AnexoDoc, ContextoAnexo } from '../tipos.ts';
import { vacioSiNada } from '../texto.ts';

export function anexoDonacion(ctx: ContextoAnexo): AnexoDoc {
  const dir = vacioSiNada(ctx.state?.team?.find(t => t.id === 'dir')?.nombre) || 'Director del Establecimiento';
  const aprobadoPor = dir === 'Director del Establecimiento' ? dir : `${dir} — Director del Establecimiento`;
  return {
    codigo: 'PRO-APPCC-DON-001',
    titulo: 'Protocolo de Donación de Alimentos y Convenios Vigentes',
    version: '1.0',
    fecha: 'Marzo 2025',
    elaboradoPor: 'HS GREEN – División de Medioambiente y Sostenibilidad',
    aprobadoPor,
    marcoNormativo: 'Ley 1/2025, de 1 de abril (Arts. 5, 6.4.b, 7 y 9); Reglamento (CE) 852/2004; Reglamento (UE) 1169/2011; Directrices CE 2020/C 199/01 sobre donación de alimentos; Guía Orientativa para la Donación de Excedentes Alimentarios en Euskadi (ELIKA / Gobierno Vasco)',
    bloques: [
      { k: 'h2', texto: '1. Objeto' },
      { k: 'p', texto: 'El presente protocolo establece la sistemática para la donación de excedentes alimentarios generados en el establecimiento hotelero, en cumplimiento de la obligación recogida en el artículo 6.4.b) de la Ley 1/2025, que exige a todos los agentes de la cadena alimentaria promover acuerdos o convenios para donar sus excedentes de alimentos a entidades de iniciativa social, organizaciones sin ánimo de lucro o bancos de alimentos.' },
      { k: 'p', texto: 'Este protocolo se integra en el Plan de Prevención de Pérdidas y Desperdicio Alimentario (PPDA) del establecimiento y respeta la jerarquía de prioridades del artículo 5 de la Ley 1/2025, situando la donación como segunda prioridad tras la prevención.' },

      { k: 'h2', texto: '2. Alcance' },
      { k: 'p', texto: 'Es de aplicación a todos los excedentes alimentarios generados en las áreas de producción y servicio del establecimiento que, tras las actuaciones de prevención (prioridad 1) y reutilización interna mediante tratamiento térmico documentado (Anexo III del PPDA), no hayan sido reintegrados al circuito productivo y mantengan condiciones de aptitud para consumo humano.' },
      { k: 'p', texto: '**Quedan expresamente excluidos de la donación:**' },
      { k: 'lista', items: [
        'Alimentos que hayan superado su fecha de caducidad.',
        'Alimentos cuyo etiquetado sea incorrecto o incompleto conforme al Reglamento (UE) 1169/2011.',
        'Alimentos expuestos en autoservicio sin protección que no sean aptos para consumo humano (Bloques C3, C4 y C5 del Anexo IV del PPDA).',
        'Alimentos que presenten alteración organoléptica, contaminación o rotura de cadena de frío documentada.',
      ] },

      { k: 'h2', texto: '3. Responsabilidades' },
      { k: 'tabla', cab: ['Rol', 'Responsabilidad'], anchos: [140, '*'], filas: [
        ['**Responsable del PPDA**', 'Coordinación general del protocolo de donación, supervisión de registros, comunicación con la entidad receptora y reporte de indicadores de donación a Dirección.'],
        ['**Jefe de Cocina**', 'Evaluación diaria de la aptitud de los excedentes para donación al cierre de cada servicio. Validación de condiciones de seguridad alimentaria.'],
        ['**Responsable de Donación (si designado)**', 'Gestión operativa de la segregación, envasado, etiquetado, conservación temporal y entrega de los alimentos a la entidad receptora.'],
        ['**Dirección**', 'Aprobación y firma del convenio de donación. Asignación de recursos necesarios.'],
      ] },

      { k: 'h2', texto: '4. Contenido Mínimo del Convenio de Donación (Art. 7 Ley 1/2025)' },
      { k: 'p', texto: 'El convenio o acuerdo suscrito con la entidad receptora deberá contemplar, como mínimo, los siguientes elementos conforme al artículo 7 de la Ley 1/2025:' },
      { k: 'h3', texto: '4.1. Condiciones de recogida, transporte y almacenamiento:' },
      { k: 'lista', items: [
        'Frecuencia de recogida pactada.',
        'Horario y punto de recogida en el establecimiento.',
        'Requisitos de temperatura durante el transporte: alimentos refrigerados ≤4°C, congelados ≤-18°C, temperatura ambiente para productos no perecederos.',
        'Tipo de vehículo: isotermo o frigorífico según naturaleza del producto.',
        'Condiciones de almacenamiento en destino a cargo de la entidad receptora.',
      ] },
      { k: 'h3', texto: '4.2. Compromisos de las partes:' },
      { k: 'p', texto: '**Compromisos del establecimiento donante:**' },
      { k: 'lista', items: [
        'Garantizar que los alimentos donados cumplen la normativa de seguridad alimentaria vigente (Reg. 852/2004, Reg. 1169/2011).',
        'Realizar la selección de alimentos a donar (la selección corresponde al agente donante, Art. 7.3°).',
        'Envasar e identificar correctamente cada partida donada.',
        'Mantener registro de trazabilidad de cada donación.',
        'No condicionar la donación a contraprestación económica alguna.',
      ] },
      { k: 'p', texto: '**Compromisos de la entidad receptora:**' },
      { k: 'lista', items: [
        'Garantizar la trazabilidad mediante sistema de registro de entradas y salidas (Art. 9.a Ley 1/2025).',
        'Mantener correctas prácticas de higiene, instalaciones y equipos adecuados, incluyendo cadena de frío (Art. 9.b).',
        'Destinar los alimentos exclusivamente a personas en situación de vulnerabilidad; queda prohibida su comercialización (Art. 9.d).',
        'Realizar la distribución sin discriminación (Art. 9.c).',
        'Posibilidad de rechazar la donación, debiendo quedar debidamente justificado (Art. 7.4°).',
      ] },
      { k: 'h3', texto: '4.3. Condiciones de devolución:' },
      { k: 'p', texto: 'En caso de rechazo, el donante decidirá las condiciones de devolución (recogida y transporte) conforme al convenio formalizado (Art. 7.4°).' },

      { k: 'h2', texto: '5. Criterios de Aptitud para la Donación' },
      { k: 'p', texto: 'Al cierre de cada servicio, el Jefe de Cocina o Responsable de Donación evaluará la aptitud de los alimentos conforme a las Directrices CE 2020/C 199/01 y la Guía HORECA del Gobierno Vasco:' },
      { k: 'tabla', cab: ['Tipo de alimento', 'Aptitud', 'Condiciones'], anchos: [170, 80, '*'], alinear: ['left', 'center', 'left'], filas: [
        ['**Envasados dentro de fecha de caducidad**', '**APTO**', 'Sin condiciones adicionales.'],
        ['**Superada fecha consumo preferente (no caducidad)**', '**CONDICIONAL**', 'Verificar integridad de envase, condiciones de almacenamiento y evaluación organoléptica satisfactoria.'],
        ['**Superada fecha de caducidad**', '**NO APTO**', 'Descarte obligatorio.'],
        ['**Elaborados no expuestos — Bloque A (Anexo IV)**', '**APTO**', '≤4°C, envasado hermético, entrega en ≤24h. Etiquetado completo.'],
        ['**Expuestos con protección integral — Bloque B**', '**CONDICIONAL**', 'Solo si envase íntegro, temperatura controlada y exposición ≤2 horas.'],
        ['**Expuestos sin protección — Bloque C (C3, C4, C5)**', '**NO APTO**', 'Ningún caso. Bloque C1 y C2 solo si transformados térmicamente.'],
        ['**Pan, bollería envasada individualmente sin abrir**', '**APTO**', '—'],
        ['**Pan expuesto sin envase**', '**NO APTO**', 'Solo apto si transformado (pan rallado, etc.).'],
        ['**Frutas enteras con piel incomestible intacta**', '**APTO**', 'Plátano, naranja, piña, etc.'],
        ['**Frutas cortadas, ensaladas, verduras expuestas**', '**NO APTO**', '—'],
      ] },

      { k: 'h2', texto: '6. Procedimiento Operativo de Donación' },
      { k: 'caja', titulo: 'PASO 1 — Identificación y segregación', bloques: [{ k: 'p', texto: 'Al cierre de servicio, el Jefe de Cocina clasifica los excedentes según el Anexo IV. Los aptos para donación se segregan de los destinados a reutilización interna o descarte.' }] },
      { k: 'caja', titulo: 'PASO 2 — Envasado e identificación', bloques: [{ k: 'p', texto: 'Los alimentos aptos se envasan herméticamente y se etiquetan con: denominación, peso neto (kg), fecha y hora de elaboración/envasado, temperatura de conservación, alérgenos (Reg. UE 1169/2011), fecha límite de consumo e identificación del lote/servicio.' }] },
      { k: 'caja', titulo: 'PASO 3 — Conservación temporal', bloques: [{ k: 'p', texto: 'Almacenamiento en zona señalizada "DONACIÓN — PENDIENTE DE RECOGIDA" a ≤4°C (perecederos) o ≤-18°C (congelados).' }] },
      { k: 'caja', titulo: 'PASO 4 — Entrega y documentación', bloques: [{ k: 'p', texto: 'Verificación del recolector autorizado y del vehículo de transporte. Registro en REG-DON-01 por ambas partes (fecha, hora, descripción, cantidad en kg, temperatura de entrega).' }] },
      { k: 'caja', titulo: 'PASO 5 — Gestión de donación rechazada', bloques: [{ k: 'p', texto: 'Documentar motivo en REG-DON-01. Aplicar jerarquía Art. 5: alimentación animal → subproductos → compostaje/biogás → residuo orgánico.' }] },

      { k: 'h2', texto: '7. Registros' },
      { k: 'tabla', cab: ['Registro', 'Contenido mínimo', 'Responsable / Frecuencia'], anchos: [140, '*', 110], filas: [
        ['REG-DON-01 — Registro de Donaciones Realizadas', 'Fecha, descripción del alimento, cantidad (kg), tipo de alimento, hora de entrega, entidad receptora, nombre del receptor, observaciones.', 'Responsable PPDA / Cada donación'],
      ] },
      { k: 'p', texto: 'Todos los registros se conservarán durante un mínimo de 5 años, en soporte físico o digital, y estarán disponibles para inspección de las autoridades competentes.' },

      { k: 'h2', texto: '8. Indicadores de Seguimiento' },
      { k: 'tabla', cab: ['KPI', 'Descripción'], anchos: [90, '*'], filas: [
        ['**KPI-DON-01**', 'Kg totales donados / mes.'],
      ] },
      { k: 'p', texto: 'Los indicadores se reportarán en el informe mensual del PPDA y se revisarán en el Comité de Sostenibilidad trimestral.' },

      { k: 'h2', texto: '9. Entidades Receptoras de Referencia' },
      { k: 'lista', items: [
        '**FESBAL** (Federación Española de Bancos de Alimentos) y Banco de Alimentos local de la provincia.',
        '**Cruz Roja Española** (programa de distribución de alimentos).',
        '**Plataformas de redistribución tecnológica:** Too Good To Go, Encantado de Comerte, u homólogas habilitadas en la CCAA.',
        '**ONGs locales autorizadas:** Cáritas, comedores sociales municipales, etc.',
        '**Nutrición sin Fronteras / Proyecto "Comparte Comida"** (servicio de recogida y distribución a entidades sociales, específico para hostelería).',
      ] },
      { k: 'caja', bloques: [
        { k: 'p', texto: '**Nota:** Banco de Alimentos y Cruz Roja aceptan fundamentalmente alimentos envasados del fabricante; la aceptación de platos elaborados queda sujeta a las condiciones de cada banco local. Las plataformas tipo Too Good To Go operan bajo un modelo de venta a precio reducido que no constituye donación en sentido estricto del Art. 6.4.b), aunque contribuye a la reducción de desperdicio conforme al espíritu de la Ley.' },
      ] },

      { k: 'h2', texto: '10. Beneficios Fiscales' },
      { k: 'p', texto: 'Conforme a la Ley 49/2002 de régimen fiscal de entidades sin fines lucrativos y de incentivos fiscales al mecenazgo, las donaciones de alimentos a entidades acogidas a dicho régimen pueden generar deducciones en el Impuesto sobre Sociedades. El establecimiento solicitará a la entidad receptora el correspondiente certificado de donación que acredite: identidad del donante y del donatario, fecha y destino de la donación, y valoración económica de los bienes donados.' },

      { k: 'h2', texto: '11. Medidas Correctivas' },
      { k: 'tabla', cab: ['Desviación', 'Medida inmediata', 'Medida preventiva'], anchos: [120, '*', '*'], filas: [
        ['**No se realizan donaciones durante ≥30 días con excedentes aptos**', 'Revisión del protocolo, contacto urgente con entidad receptora para reactivar recogidas.', 'Evaluar necesidad de segundo convenio con entidad alternativa.'],
        ['**Entrega sin registro documental (REG-DON-01)**', 'Reconstruir registro con datos disponibles, refuerzo formativo al personal.', 'Simplificar formulario, integrar en sistema digital.'],
        ['**Rechazo reiterado por entidad receptora (>3/trimestre)**', 'Análisis de causas (calidad, cantidad, horario, tipo de producto).', 'Ajuste del convenio o búsqueda de entidad alternativa.'],
        ['**Donación de alimentos no aptos (fuera de fecha, sin etiquetado, rotura cadena frío)**', 'Retirada inmediata, comunicación a entidad receptora, evaluación de riesgo.', 'Revisión de criterios de aptitud, formación adicional.'],
      ] },

      { k: 'caja', titulo: 'Notas Técnicas — V1.0', bloques: [
        { k: 'lista', numerada: true, items: [
          'La obligación de promover convenios de donación aplica a establecimientos con superficie > 1.300 m² o que superen dicho umbral en conjunto bajo un mismo CIF (Art. 6.4.c Ley 1/2025). Se recomienda como buena práctica para todos los establecimientos.',
          'Las microempresas (menos de 10 empleados y facturación ≤2M€) quedan excluidas de las obligaciones del artículo 6 (Art. 6.6 Ley 1/2025).',
          'Ninguna estipulación contractual puede impedir expresamente la donación de alimentos, siendo nula de pleno derecho cualquier cláusula en tal sentido (Art. 6.3 Ley 1/2025).',
          'La no realización de donaciones de excedentes aptos conforme al convenio constituye infracción leve según el régimen sancionador de la Ley 1/2025.',
          'El presente protocolo debe revisarse anualmente coincidiendo con la revisión del PPDA, o de forma extraordinaria ante cambios normativos, cambio de entidad receptora o incidencias significativas.',
        ] },
      ] },
    ],
  };
}
