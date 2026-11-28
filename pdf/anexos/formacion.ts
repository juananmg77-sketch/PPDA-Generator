// Anexo II · Plan de Formación y Sensibilización (transcrito de components/FinalReport.tsx).
import type { AnexoDoc, BloqueDoc, ContextoAnexo } from '../tipos.ts';
import { limpio, vacioSiNada } from '../texto.ts';

const modulo = (titulo: string, duracion: string, destinatarios: string, contenidos: string[]): BloqueDoc => ({
  k: 'caja',
  titulo: `${titulo} (${duracion})`,
  bloques: [
    { k: 'p', texto: '**Destinatarios:**' },
    { k: 'p', texto: destinatarios },
    { k: 'p', texto: '**Contenidos:**' },
    { k: 'lista', items: contenidos },
  ],
});

export function anexoFormacion(ctx: ContextoAnexo): AnexoDoc {
  const dir = vacioSiNada(ctx.state?.team?.find(t => t.id === 'dir')?.nombre) || 'Dirección del establecimiento';
  return {
    codigo: 'PPDA-AN-01',
    titulo: 'Plan de Formación y Sensibilización',
    version: limpio(ctx.version),
    fecha: limpio(ctx.fecha),
    elaboradoPor: 'HS Consulting Group',
    aprobadoPor: dir,
    marcoNormativo: 'Ley 1/2025, de 1 de abril, de prevención de las pérdidas y el desperdicio alimentario',
    bloques: [
      { k: 'caja', titulo: 'Objetivo General', bloques: [
        { k: 'p', texto: 'Capacitar a todo el personal implicado en la cadena alimentaria del establecimiento para identificar, medir y prevenir el desperdicio, fomentando una cultura de sostenibilidad y garantizando el cumplimiento de la Ley 1/2025.' },
      ] },
      modulo('Módulo 1: Concienciación y Normativa', '45 min', 'Todo el personal (Cocina, Sala, Compras, Dirección).', [
        'Impacto económico, social y ambiental del desperdicio.',
        'Jerarquía de prioridades según Ley 1/2025.',
        'Obligaciones legales del establecimiento.',
      ]),
      modulo('Módulo 2: Procedimientos Operativos en Cocina', '60 min', 'Personal de Cocina, Economato y F&B.', [
        'Recepción y almacenamiento (FIFO/FEFO).',
        'Técnicas de producción eficiente y regeneración.',
        'Aprovechamiento de mermas y subproductos.',
        'Segregación correcta de residuos orgánicos.',
      ]),
      modulo('Módulo 3: Medición y Registro', '45 min', 'Jefes de Partida, Cocina y Responsables de Sala.', [
        'Metodología de los "4 Cubos" (Mermas, Elaboración, Buffet, Cliente).',
        'Uso de las hojas de registro y herramientas digitales.',
        'Interpretación básica de indicadores (KPIs).',
      ]),
      { k: 'caja', titulo: 'Metodología y Evaluación', bloques: [
        { k: 'p', texto: 'La formación se impartirá de manera presencial con apoyo de material audiovisual. Se realizará un registro de asistencia firmado por cada empleado.' },
        { k: 'p', texto: '**Indicador de éxito:** El 100% del personal fijo debe haber completado el Módulo 1 en los primeros 3 meses de vigencia del plan.' },
      ] },
    ],
  };
}
