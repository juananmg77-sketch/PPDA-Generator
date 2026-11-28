import test from 'node:test';
import assert from 'node:assert/strict';
import { extractText, getDocumentProxy } from 'unpdf';
import { generarPdfNode, planCompleto, planVacio } from './fixtures.ts';
import { construirModeloPpda, nombreArchivoPpda } from '../ppdaDatos.ts';

async function paginas(buf: Buffer): Promise<string[]> { return (await extractText(await getDocumentProxy(new Uint8Array(buf)), { mergePages: false })).text; }
const plano = (t: string) => t.replace(/\s+/g, ' ').trim();

test('plan completo: PDF de menos de 1 MB, texto real, índice con páginas y secciones correlativas 1–8', async () => {
  const buf = await generarPdfNode(planCompleto());
  assert.ok(buf.length < 1_000_000, `pesa ${(buf.length / 1024).toFixed(0)} KB`);
  const p = await paginas(buf); const todo = p.join('\n');
  assert.ok(p.length >= 15 && p.length <= 45, `páginas: ${p.length}`);
  assert.match(plano(p[0]), /PLAN DE PREVENCIÓN DE LAS PÉRDIDAS Y EL DESPERDICIO ALIMENTARIO/); assert.ok(!/Página \d+ de/.test(p[0])); // portada sin pie
  assert.ok(p.slice(1).every((t) => /Página \d+ de \d+/.test(t)), 'todas las páginas salvo la portada llevan pie');
  const ids = [...todo.matchAll(/^(\d)\. [A-ZÁÉÍÓÚÑ]/gm)].map((m) => Number(m[1]));
  for (let n = 1; n <= 8; n++) assert.ok(todo.includes(`${n}. `), `falta la sección ${n}`);
  assert.ok(ids.length >= 8);
  assert.match(todo, /ÍNDICE/); assert.match(todo, /ANEXO I · /);
  assert.ok(!/undefined|NaN|\[object|\(\)|, ,/.test(todo), 'no debe haber valores sin resolver');
});

test('plan completo: ninguna página casi vacía, salvo la portada, el final de una sección o de un anexo', async () => {
  const p = (await paginas(await generarPdfNode(planCompleto()))).map(plano);
  const sospechosas = p.map((t, i) => [i + 1, t.length] as const).filter(([i, n]) => i > 1 && n < 400);
  assert.ok(sospechosas.length <= 3, `páginas con poco texto: ${JSON.stringify(sospechosas)}`);
});

test('plan vacío (sin equipo, sin firmas ni logo): se ve bien y dice «Pendiente de designar»', async () => {
  const buf = await generarPdfNode(planVacio());
  assert.ok(buf.length < 1_000_000);
  const todo = (await paginas(buf)).join('\n');
  assert.match(todo, /Pendiente de designar/);
  assert.ok(!/undefined|NaN|\[object|\(\)|, ,/.test(todo));
  assert.match(todo, /1\. JERARQUÍA DE PRIORIDADES/); assert.match(todo, /8\. DOCUMENTACIÓN ANEXA/); assert.ok(!/RESUMEN EJECUTIVO/.test(todo));
});

test('fichas: cero o vacío se muestran como «—», sin tabuladores, y la dirección no deja comas ni paréntesis vacíos', () => {
  const m = construirModeloPpda(planVacio());
  const ficha = JSON.stringify(m.secciones[1].bloques[0]);
  assert.ok(!/\t/.test(ficha)); assert.match(ficha, /"—"/);
  const completo = JSON.stringify(construirModeloPpda(planCompleto()).secciones[1]);
  assert.ok(!completo.includes('\\t')); assert.match(completo, /Carrer de l'Astoria, 1, 07400 Port d'Alcúdia \(Illes Balears\)/);
});

test('nombre del archivo y metadatos', async () => {
  assert.equal(nombreArchivoPpda(planCompleto(), new Date('2026-11-28T10:00:00')), 'PPDA_AstoriaPlaya_20261128_V2.pdf');
  const { PDFDocument } = await import('pdf-lib');
  const d = await PDFDocument.load(await generarPdfNode(planCompleto()));
  assert.equal(d.getTitle(), 'PPDA – Astoria Playa'); assert.equal(d.getAuthor(), 'HS Consulting Group');
  assert.match(d.getSubject() ?? '', /Plan de Prevención de las Pérdidas y el Desperdicio Alimentario – Ley 1\/2025/);
});

test('plan corporativo: sociedad, centros y zonas por centro, KPIs por hotel; el PDF se genera sin valores sin resolver', async () => {
  const p = planCompleto();
  const hoteles = ['Hotel Uno', 'Hotel Dos'].map((n, i) => ({ ...p.hotelData, nombreComercial: n, areas: p.areas.slice(0, 2 + i), team: i ? [] : p.team, logo: '' }));
  const st = { ...p, scope: 'corporate' as const, society: { razonSocial: 'Grupo Demo Hoteles, S.L.', cif: 'B12345678', direccion: 'C/ Mar 1', codigoPostal: '07001', municipio: 'Palma', provincia: 'Illes Balears' }, hotels: hoteles, measurementConfig: { ...p.measurementConfig, kpisPorHotel: { 'Hotel Uno': p.measurementConfig.kpis, 'Hotel Dos': p.measurementConfig.kpis.slice(0, 1) } } };
  const buf = await generarPdfNode(st);
  assert.ok(buf.length < 1_000_000);
  const todo = (await paginas(buf)).join('\n');
  assert.match(todo, /Grupo Demo Hoteles, S\.L\./); assert.match(todo, /Hotel Uno/); assert.match(todo, /Hotel Dos/); assert.match(todo, /Pendiente de designar/); // un centro sin equipo
  assert.ok(!/undefined|NaN|\[object|\(\)|, ,/.test(todo));
});

test('objetivos estándar (OE1–OE14): se agrupan por etapa con su banda; los demás van seguidos', () => {
  const p = planCompleto();
  const std = { ...p, objectives: p.objectives.filter((o) => o.selected).slice(0, 14).map((o, i) => ({ ...o, codigo: `OE${i + 1}` })) };
  const sec = construirModeloPpda(std).secciones.find((x) => x.id === '5')!;
  const bandas = sec.bloques.filter((b) => b.k === 'banda').map((b) => (b as { titulo: string }).titulo);
  assert.deepEqual(bandas, ['Etapa 1 · Compras y almacenamiento', 'Etapa 2 · Preparación y producción', 'Etapa 3 · Servicio de alimentos', 'Etapa 5 · Medición y control', 'Etapa 6 · Formación y sensibilización', 'Etapa 7 · Valorización']);
  const libre = construirModeloPpda(p).secciones.find((x) => x.id === '5')!;
  assert.ok(!libre.bloques.some((b) => b.k === 'banda'));
});
