// Prueba de la API de consumos de HS Manager (documento «API HS Supply v3»).
// Las credenciales NO se guardan en el código: se leen de variables de entorno.
//
//   node probar_api_hsmanager.mjs lindner 2026 10   (pregunta usuario y contraseña)
//   HSM_USER='correo@cliente.com' HSM_PASS='…' node probar_api_hsmanager.mjs            → login + lista de hoteles y suministros
//   HSM_USER=… HSM_PASS=… node probar_api_hsmanager.mjs <idHotel> <año> <mes>            → consumos y huella de ese mes
//
// Opcional: HSM_BASE (por defecto https://portal.hsconsulting.es; la versión antigua era https://app.hsconsulting.es)
import { writeFileSync, mkdirSync } from 'node:fs';

const BASE = (process.env.HSM_BASE || 'https://portal.hsconsulting.es').replace(/\/$/, '');
// Si no están en el entorno, el propio script las pregunta (la contraseña no se muestra al escribirla)
import readline from 'node:readline';
function preguntar(texto, oculto) {
  return new Promise((res) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (oculto) { rl._writeToOutput = (c) => { if (c.includes(texto)) rl.output.write(c); else if (/[\r\n]/.test(c)) rl.output.write(c); }; }
    rl.question(texto, (r) => { rl.close(); res(r.trim()); });
  });
}
const HSM_USER = process.env.HSM_USER || await preguntar('Usuario de HS Manager (correo): ', false);
const HSM_PASS = process.env.HSM_PASS || await preguntar('Contraseña: ', true);
if (!HSM_USER || !HSM_PASS) { console.error('Faltan usuario o contraseña.'); process.exit(1); }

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

let [hotel, anio, mes] = process.argv.slice(2);
// El hotel puede darse por nombre (p. ej. «lindner»): se busca entre los hoteles del cliente
if (hotel && !/^\d+$/.test(hotel)) {
  const v = hoteles?.values ?? [];
  const lista = Array.isArray(v) ? v.map((x) => (typeof x === 'object' ? [String(x.id ?? x.value ?? x.key ?? ''), JSON.stringify(x)] : [String(x), String(x)])) : Object.entries(v).map(([k, n]) => [k, String(n)]);
  const coinc = lista.filter(([, t]) => t.toLowerCase().includes(hotel.toLowerCase()));
  if (coinc.length !== 1) { console.error(coinc.length ? `Varios hoteles coinciden con «${hotel}»: ${coinc.map(([k, t]) => `${k} (${t})`).join(', ')}` : `Ningún hotel coincide con «${hotel}».`); process.exit(3); }
  console.log(`Hotel elegido: ${coinc[0][1]} (id ${coinc[0][0]})`); hotel = coinc[0][0];
}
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
