// Anexo III · Procedimiento de Gestión de Desperdicio Alimentario en Buffet (transcrito de components/FinalReport.tsx).
import type { AnexoDoc, ContextoAnexo } from '../tipos.ts';
import { vacioSiNada } from '../texto.ts';

export function anexoBuffet(ctx: ContextoAnexo): AnexoDoc {
  const dir = vacioSiNada(ctx.state?.team?.find(t => t.id === 'dir')?.nombre) || 'Director del Establecimiento';
  const aprobadoPor = dir === 'Director del Establecimiento' ? dir : `${dir} — Director del Establecimiento`;
  return {
    codigo: 'PRO-APPCC-DA-001',
    titulo: 'Procedimiento de Gestión de Desperdicio Alimentario en Buffet',
    version: '1.0',
    fecha: 'Marzo 2026',
    elaboradoPor: 'HS GREEN – División de Medioambiente y Sostenibilidad',
    aprobadoPor,
    marcoNormativo: 'Ley 1/2025, de 1 de abril, de prevención de las pérdidas y el desperdicio alimentario (BOE núm. 80, 2 abril 2025)',
    bloques: [
      { k: 'h2', texto: '1. Objeto' },
      { k: 'p', texto: 'El presente protocolo tiene por objeto establecer la sistemática operativa para la prevención y reducción del desperdicio alimentario en los establecimientos hoteleros, con especial atención a la reutilización de excedentes del servicio de buffet mediante tratamiento térmico posterior, integrando dichas actuaciones en el sistema de Análisis de Peligros y Puntos de Control Crítico (APPCC) del establecimiento.' },
      { k: 'p', texto: 'Su implementación responde a las obligaciones establecidas en el Artículo 5 (Jerarquía de prioridades) y el Artículo 6.1 de la Ley 1/2025, de 1 de abril, de prevención de las pérdidas y el desperdicio alimentario (BOE núm. 80, de 2 de abril de 2025), que obliga a todos los agentes de la cadena alimentaria a aplicar medidas de prevención y a priorizar la reutilización de los alimentos para consumo humano antes de recurrir a otras vías de valorización o eliminación. Asimismo, se enmarca en el principio de prevención del artículo 4.b) de la misma norma, que exige adoptar medidas orientadas a reducir la cantidad de pérdidas y desperdicio alimentario mediante su reutilización.' },

      { k: 'h2', texto: '2. Alcance' },
      { k: 'p', texto: 'Este protocolo es de aplicación obligatoria a todas las áreas de producción y servicio de alimentos del establecimiento hotelero, con especial incidencia en:' },
      { k: 'lista', items: [
        'Servicio de buffet: desayuno, almuerzo y cena.',
        'Cocina central y cocinas de apoyo (banquetes, room service, personal).',
        'Almacenamiento de excedentes generados al cierre de cada servicio.',
        'Comida de personal, cuando sea destinataria de los excedentes reutilizados.',
      ] },
      { k: 'caja', bloques: [
        { k: 'p', texto: 'Quedan expresamente excluidos del circuito de reutilización para consumo humano los alimentos que hayan estado expuestos directamente al cliente en modalidad de autoservicio sin protección, de conformidad con las limitaciones higiénico-sanitarias del Reglamento (CE) n.º 852/2004 y Guías Sectoriales. Estos productos serán gestionados conforme a la jerarquía del artículo 5 de la Ley 1/2025 (alimentación animal, compostaje u otras vías de valorización).' },
      ] },

      { k: 'h2', texto: '3. Responsable' },
      { k: 'p', texto: 'La aplicación del presente protocolo recae en los siguientes roles del establecimiento:' },
      { k: 'lista', items: [
        '**Responsable del PPDA** (Plan de Prevención y Control de Desperdicio Alimentario): coordinación general, supervisión de registros y reporte de indicadores.',
        '**Jefe de cocina:** supervisión operativa diaria, validación de condiciones de aceptación de excedentes, autorización de regeneración térmica.',
        '**Cocinero responsable de turno:** ejecución del tratamiento térmico, cumplimentación de registros APPCC.',
        '**Jefe de sala / Responsable de buffet:** control del tiempo de exposición y comunicación al jefe de cocina al cierre del servicio.',
      ] },

      { k: 'h2', texto: '4. Desarrollo' },
      { k: 'caja', titulo: '4.1. Criterios de aceptación de excedentes de buffet para reutilización', bloques: [
        { k: 'p', texto: 'Al cierre de cada servicio de buffet, el jefe de cocina evaluará los excedentes disponibles aplicando los siguientes criterios de aceptación para su posible reutilización mediante tratamiento térmico:' },
        { k: 'lista', items: [
          '**Temperatura:** los alimentos calientes deben haberse mantenido a ≥65°C durante el servicio; los fríos a ≤8°C.',
          '**Tiempo de exposición:** máximo 2 horas desde la primera exposición al servicio.',
          '**Estado organoléptico:** color, olor y textura correctos; sin evidencia de contaminación cruzada.',
          '**Trazabilidad:** identificado el lote, servicio de procedencia y hora de retirada.',
        ] },
        { k: 'p', texto: 'La Tabla de alimentos permitidos se detalla en el Anexo IV.' },
      ] },
      { k: 'caja', titulo: '4.2. Sistemática de reutilización mediante tratamiento térmico', bloques: [
        { k: 'p', texto: 'Los excedentes clasificados como aptos serán sometidos, sin excepción, al siguiente proceso antes de su incorporación a una nueva elaboración:' },
        { k: 'lista', items: [
          '**Refrigeración inmediata:** enfriamiento rápido hasta ≤4°C en abatidor o baño de agua con hielo (máx. 2 horas desde retirada del buffet).',
          '**Identificación y etiquetado:** nombre del producto, fecha/hora de retirada, temperatura de almacenamiento, operario responsable.',
          '**Almacenamiento:** en recipiente cerrado e identificado en cámara frigorífica a ≤4°C. Consumo en las 24 horas siguientes.',
          '**Regeneración térmica:** alcanzar una temperatura mínima de 75°C en el centro del producto, verificada con termómetro calibrado, antes de incorporar a la nueva elaboración o servir.',
          '**Uso único:** los excedentes reutilizados no podrán someterse a un segundo ciclo de reutilización; en caso de sobrante tras el segundo uso, descarte obligatorio.',
        ] },
      ] },

      { k: 'h2', texto: '5. Registros' },
      { k: 'p', texto: 'Los registros derivados de este protocolo se integran en el sistema documental del APPCC del establecimiento y son auditables como evidencia de cumplimiento de la Ley 1/2025:' },
      { k: 'tabla', cab: ['REGISTRO APPCC', 'CONTENIDO MÍNIMO', 'RESPONSABLE / FRECUENCIA'], anchos: ['*', '*', 'auto'], filas: [
        ['REG-DA-01 — Excedentes de Buffet', 'Producto, cantidad (kg), hora cierre buffet, condición organoléptica, decisión (reutilizar/descartar)', 'Jefe de cocina / Cada servicio'],
        ['REG-DA-02 — Control de Tratamiento Térmico Excedentes', 'Producto reutilizado, temperatura regeneración (°C), hora, operario, destino final', 'Cocinero responsable / Cada lote regenerado'],
      ] },
      { k: 'p', texto: 'Todos los registros se conservarán durante un mínimo de 5 años, en soporte físico o digital, y estarán disponibles para inspección de autoridades competentes. Los datos cuantitativos, alimentarán el sistema de medición del PPDA conforme a la metodología de los 4 focos de desperdicio (Mermas, Elaboración, Buffet, Cliente).' },

      { k: 'h2', texto: '6. Medidas Correctivas' },
      { k: 'p', texto: 'Ante cualquier desviación detectada en la aplicación del protocolo, se aplicarán las medidas correctivas recogidas en la tabla siguiente, debiendo quedar todas documentadas y evaluadas en la revisión periódica del PPDA:' },
      { k: 'tabla', cab: ['DESVIACIÓN DETECTADA', 'MEDIDA CORRECTIVA INMEDIATA', 'MEDIDA CORRECTIVA PREVENTIVA', 'RESPONSABLE'], anchos: ['*', '*', '*', 'auto'], filas: [
        ['**T° regeneración < 75°C**', 'Retirar producto, continuar cocción hasta alcanzar T°; si no es posible, descartar', 'Revisar equipo de regeneración; formación al personal', 'Jefe de cocina'],
        ['**Excedente expuesto >2h sin temperatura controlada**', 'No reutilizar para consumo humano; derivar a compostaje u otro gestor autorizado', 'Revisar protocolo de cierre de buffet; ajustar cantidades servidas', 'Jefe de sala / Cocina'],
        ['**Producto con alteración organoléptica**', 'Rechazo inmediato; descartar al gestor de residuos orgánicos autorizado', 'Revisar temperatura de conservación; evaluar tiempo de exposición', 'Jefe de cocina'],
        ['**Sobreproducción reiterada (>3 servicios/semana)**', 'Ajuste inmediato de ratios de producción para el siguiente servicio', 'Analizar datos de ocupación y consumo; revisar plan de producción en PPDA', 'Responsable PPDA'],
      ] },
      { k: 'caja', bloques: [
        { k: 'p', texto: 'La acumulación de tres o más no conformidades del mismo tipo en un periodo de 30 días dará lugar a la revisión del protocolo y, en su caso, a una acción de mejora del Plan PPDA, en cumplimiento del ciclo de mejora continua del sistema APPCC (principio 5: acciones correctivas) y de la obligación de revisión periódica del artículo 6.4.a) de la Ley 1/2025.' },
      ] },
    ],
  };
}
