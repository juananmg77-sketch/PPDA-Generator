import test from 'node:test';
import assert from 'node:assert/strict';
import { anexoBuffet } from '../anexos/buffet.ts';
import { anexoDonacion } from '../anexos/donacion.ts';
import type { ContextoAnexo } from '../tipos.ts';

const ctx: ContextoAnexo = {
  state: { team: [{ id: 'dir', nombre: 'Ana Pérez' }] } as never,
  nombre: 'Hotel Prueba', razonSocial: 'Hotel Prueba S.L.', fecha: '01/12/2026', version: '1.0', responsablePlan: 'Luis Gómez',
};

const casos: Array<[string, typeof anexoBuffet, string[]]> = [
  ['buffet', anexoBuffet, ['Refrigeración inmediata', 'Regeneración térmica', 'REG-DA-02', 'Sobreproducción reiterada', 'artículo 6.4.a) de la Ley 1/2025']],
  ['donacion', anexoDonacion, ['DONACIÓN — PENDIENTE DE RECOGIDA', 'KPI-DON-01', 'Ley 49/2002', 'Nutrición sin Fronteras', 'Notas Técnicas — V1.0']],
];

for (const [nombre, fn, frases] of casos) {
  test(`anexo ${nombre}`, () => {
    for (const c of [ctx, { ...ctx, state: {} as never }]) {
      const a = fn(c);
      assert.ok(a.bloques.length > 5);
      const txt = JSON.stringify(a);
      for (const mal of ['undefined', 'NaN', '[object']) assert.ok(!txt.includes(mal), mal);
      for (const f of frases) assert.ok(txt.includes(f), f);
    }
    assert.equal(fn(ctx).aprobadoPor, 'Ana Pérez — Director del Establecimiento');
  });
}
