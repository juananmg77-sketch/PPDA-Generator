import test from 'node:test';
import assert from 'node:assert/strict';
import { initialHotelData } from '../../types.ts';
import { anexoFormacion } from '../anexos/formacion.ts';
import { anexoDecision } from '../anexos/decision.ts';
import type { ContextoAnexo } from '../tipos.ts';

const ctx: ContextoAnexo = {
  state: { team: [], hotelData: initialHotelData } as never,
  nombre: 'Hotel Prueba', razonSocial: 'Prueba SL', fecha: '01/01/2026', version: '1.0', responsablePlan: 'Ana',
};

const casos: Array<[string, ReturnType<typeof anexoFormacion>, string[]]> = [
  ['formación', anexoFormacion(ctx), ['Capacitar a todo el personal implicado', 'Jerarquía de prioridades según Ley 1/2025', 'registro de asistencia firmado por cada empleado']],
  ['decisión', anexoDecision(ctx), ['Elaboraciones calientes de cocina sin salir a buffet', 'Prohibición absoluta', 'Guía HORECA Gobierno Vasco']],
];

for (const [nombre, anexo, frases] of casos) {
  test(`anexo ${nombre}: contenido íntegro y limpio`, () => {
    assert.ok(anexo.bloques.length > 0);
    const s = JSON.stringify(anexo);
    for (const mala of ['undefined', 'NaN', '[object']) assert.ok(!s.includes(mala), mala);
    for (const f of frases) assert.ok(s.includes(f), f);
  });
}
