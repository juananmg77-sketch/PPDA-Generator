// Prueba de la API de consumos de HS Manager (documento «API HS Supply v3»).
// Las credenciales NO se guardan en el código: se leen de variables de entorno.
//
//   HSM_USER='correo@cliente.com' HSM_PASS='…' node probar_api_hsmanager.mjs            → login + lista de hoteles y suministros
//   HSM_USER=… HSM_PASS=… node probar_api_hsmanager.mjs <idHotel> <año> <mes>            → consumos y huella de ese mes
//
// Opcional: HSM_BASE (por defecto https://portal.hsconsulting.es; la versión antigua era https://app.hsconsulting.es)
import { writeFileSync, mkdirSync } from 'node:fs';

const BASE = (process.env.HSM_BASE || 'https://portal.hsconsulting.es').replace(/\/$/, '');
const { HSM_USER, HSM_PASS } = process.env;
if (!HSM_USER || !HSM_PASS) { console.error('Faltan HSM_USER y HSM_PASS en el entorno.'); process.exit(1); }

let cookies = [];
const cabeceraCookie = () => cookies.map((c) => c.split(';')[0]).join('; ');
async function post(ruta, campos) {
  const r = await fetch(`${BASE}/api/v1/private/${ruta}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...(cookies.length ? { Cookie: cabeceraCookie() } : {}) }, body: new URLSearchParams(campos) });
  const sc = r.headers.getSetCookie?.() ?? [];
  if (sc.length) cookies = [...cookies.filter((c) => !sc.some((n) => n.split('=')[0] === c.split('=')[0])), ...sc];
  const texto = await r.text();
  try { return { status: r.status, json: JSON.parse(texto) }; } catch { return { status: r.status, json: null, texto: texto.slice(0, 300) }; }
}

const login = await post('customers/login', { 'data[Customer][username]': HSM_USER, 'data[Customer][password]': HSM_PASS });
if (!login.json?.data?.Customer) { console.error('Login fallido:', login.json?.message ?? login.texto ?? login.status); process.exit(2); }
console.log(`Login correcto en ${BASE} como ${login.json.data.Customer.fullname ?? login.json.data.Customer.username}`);
const hoteles = login.json.data.filters?.hotels, suministros = login.json.data.filters?.supply_types;
console.log('Hoteles:', JSON.stringify(hoteles?.values ?? hoteles, null, 1));
console.log('Suministros:', JSON.stringify(suministros?.values ?? suministros, null, 1));

const [hotel, anio, mes] = process.argv.slice(2);
if (hotel && anio && mes) {
  const r = await post('supply_programs', { 'data[Customer][hotel]': hotel, 'data[Customer][year]': anio, 'data[Customer][month]': mes });
  mkdirSync('_banco', { recursive: true });
  const fichero = `_banco/hsmanager_${hotel}_${anio}_${String(mes).padStart(2, '0')}.json`;
  writeFileSync(fichero, JSON.stringify(r.json, null, 2));
  const d = r.json?.data;
  console.log('\nHuella de carbono:', JSON.stringify(d?.carbon_data ?? null));
  for (const p of d?.supply_programs ?? []) { const sp = p.SupplyProgram, t = p.SupplyType; console.log(`- ${t?.name}: consumo ${sp?.consumption} ${sp?.consumption_unit} · huella ${sp?.carbon_total}`); }
  console.log(`\nRespuesta completa guardada en ${fichero}`);
}
