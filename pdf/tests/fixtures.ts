// Planes de prueba: uno completo (17 objetivos, 28 acciones, equipo, firmas, logo del cliente) y otro vacío (sin equipo, sin firmas, sin logo).
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { AppState } from '../../types.ts';
import { construirModeloPpda } from '../ppdaDatos.ts';
import type { OpcionesPpda } from '../ppdaDatos.ts';
import { definicionPpda } from '../ppdaDocumento.ts';

const url = (p: string) => 'data:' + (p.endsWith('jpg') ? 'image/jpeg' : 'image/png') + ';base64,' + readFileSync(new URL('../../public' + p, import.meta.url)).toString('base64');
const ft = (n: string) => new URL('../../public/fonts/Montserrat-' + n + '.ttf', import.meta.url).pathname;
export const recursos = { portada: url('/brand/ppda/portada.jpg'), logo: url('/brand/ppda/logo-hs.png'), logoBlanco: url('/brand/ppda/logo-hs-blanco.png'), banda: url('/brand/ppda/banda-degradado.png') };
/** Logo de cliente y firma de prueba: imágenes neutras (no son de ninguna marca). */
export const logoCliente = 'data:image/png;base64,' + readFileSync(new URL('./logo-cliente-prueba.png', import.meta.url)).toString('base64');
export const logoClientePortada = 'data:image/png;base64,' + readFileSync(new URL('./logo-cliente-prueba-blanco.png', import.meta.url)).toString('base64');
const firmaPrueba = 'data:image/png;base64,' + readFileSync(new URL('./firma-prueba.png', import.meta.url)).toString('base64');

const PRIOS = ['1', '2', '3', ''] as const;
export function planCompleto(): AppState {
  const areas = ['cocina principal', 'Buffet desayuno', 'Restaurante a la carta', 'bar piscina'].map((n, i) => ({ id: `a${i}`, nombre: i % 2 ? `${n}\t` : n, superficie: 120 + i * 10, capacidad: 80 + i * 20, numServiciosDia: 2, tipoServicio: i === 1 ? 'Buffet' : 'Servicio a mesa', esBuffet: i === 1, horarios: '07:30-10:30', tienePuntoPesaje: i < 2, tipoSistemaPesaje: i === 0 ? 'Báscula Tradicional' : 'Sistema Informático Winnow', medicion: { frecuencia: 'Diaria', responsable: 'Jefe de cocina' } }));
  const objetivos = Array.from({ length: 17 }, (_, i) => ({
    id: `o${i}`, codigo: `OBJ-${String(i + 1).padStart(2, '0')}`, descripcion: `Reducir el desperdicio en la etapa ${i + 1} mediante una medida concreta de planificación y control del servicio`, indicador: 'kg/comensal', lineaBase: '0,085', meta: '-20 %', plazo: '2027-12-31', responsable: 'Jefe de cocina', estado: 'Pendiente' as const, selected: true,
    actions: i < 14 ? [{ id: `ac${i}`, codigo: `A-${i + 1}.1`, descripcion: `Acción específica número ${i + 1} para cumplir el objetivo, con registro de resultados`, responsable: 'Jefe de cocina', plazo: '2026-06-30' }, ...(i % 7 === 0 ? [{ id: `ad${i}`, codigo: `A-${i + 1}.2`, descripcion: 'Acción complementaria de formación del personal', responsable: 'Dirección', plazo: '2026-09-30' }] : [])] : [],
    trackingHistory: i === 0 ? { 2026: { year: 2026, isClosed: false, globalProgress: 40, globalNotes: 'Avance según lo previsto.', actions: { ac0: { t1: { cumple: true, evidencia: 'Acta T1' }, t2: { cumple: false, evidencia: '' }, t3: { cumple: false, evidencia: '' }, t4: { cumple: false, evidencia: '' }, notes: 'En marcha', status: 'open' as const } } } } : {},
  }));
  const diagnosis = Array.from({ length: 26 }, (_, i) => ({ id: `d${i}`, etapa: ['Compras', 'Almacenamiento', 'Preparación', 'Servicio', 'Retirada'][i % 5], tipoDesperdicio: 'x', elemento: `Elemento evaluado ${i + 1}`, genera: i % 6 !== 5, nivel: 'Medio' as const, causa: i % 4 === 0 ? 'Sobreproducción habitual en los servicios de fin de semana.' : 'Sin incidencias relevantes observadas.', prioridad: PRIOS[i % 4] }));
  return {
    step: 7, scope: 'individual', society: { razonSocial: '', cif: '', direccion: '', codigoPostal: '', municipio: '', provincia: '' }, hotels: [],
    hotelData: { razonSocial: 'Explotaciones Turísticas Playa de la Luz, S.L.U.\t', nombreComercial: 'Astoria Playa', cif: 'B57198053\t', categoria: '4 estrellas', direccion: "Carrer de l'Astoria, 1", codigoPostal: '07400', municipio: "Port d'Alcúdia", provincia: 'Illes Balears', numHabitaciones: 136, capacidadMax: 272, numEmpleados: 64, numEmpleadosFB: 22, superficieRestauracion: 600, logo: logoCliente, hasDonationProtocol: true, donationProtocolFile: '' },
    areas, team: [{ id: 'dir', departamento: 'Dirección', nombre: 'Cristina Llompart', cargo: 'Directora', email: 'direccion@hotel.com', telefono: '971 000 000', funcion: 'Responsable del plan' }, { id: 'cal', departamento: 'Calidad', nombre: 'Juan Muñoz', cargo: 'Consultor', email: 'jm@hs.es', telefono: '', funcion: 'Coordinación' }],
    diagnosisData: diagnosis, objectives: objetivos,
    measurementConfig: { kpis: [{ id: 'k1', nombre: 'Kg de desperdicio por comensal', selected: true, frecuencia: 'Mensual', responsable: 'Jefe de cocina', lineaBase: '0,085 kg' }, { id: 'k2', nombre: 'Kg totales mensuales', selected: true, frecuencia: 'Mensual', responsable: 'Jefe de cocina', lineaBase: '1.250 kg' }, { id: 'k3', nombre: '% de excedente donado', selected: true, frecuencia: 'Trimestral', responsable: 'Dirección', lineaBase: '0 %' }], reporting: { frecuencia: 'Trimestral', responsable: 'Dirección' }, annualReview: { frecuencia: 'Anual', responsable: 'Dirección' } },
    baselineYear: '2025', periodoPlan: '2026-2030', objetivoGeneralReduccion: 15, fechaVisita: '2026-03-01', consultor: 'Juan Antonio Muñoz', aiAdvice: null, isAiLoading: false, currentTrackingYear: 2026, version: 'V2', planId: 'p1', consultantSignature: firmaPrueba, directorSignature: '',
  } as unknown as AppState;
}
export function planVacio(): AppState {
  const p = planCompleto();
  return { ...p, hotelData: { ...p.hotelData, logo: '', razonSocial: '', cif: '', direccion: '', codigoPostal: '', municipio: '', provincia: '', numHabitaciones: 0, numEmpleados: 0, categoria: '' }, team: [], areas: [], diagnosisData: [], objectives: p.objectives.slice(0, 2).map((o) => ({ ...o, actions: [], trackingHistory: {}, meta: '', plazo: '' })), consultantSignature: '', directorSignature: '', version: '', consultor: '', measurementConfig: { ...p.measurementConfig, kpis: [] } };
}

const require = createRequire(import.meta.url);
const PdfPrinter = require('pdfmake');
export async function generarPdfNode(st: AppState, op: OpcionesPpda = {}): Promise<Buffer> {
  const printer = new PdfPrinter({ Montserrat: { normal: ft('Regular'), bold: ft('SemiBold'), italics: ft('Regular'), bolditalics: ft('SemiBold') } });
  const modelo = construirModeloPpda(st, { fecha: new Date('2026-11-28T12:00:00'), ...op });
  const doc = printer.createPdfKitDocument(definicionPpda(modelo, { ...recursos, logoCliente: st.hotelData.logo || undefined, logoClientePortada: st.hotelData.logo ? logoClientePortada : undefined }));
  const trozos: Buffer[] = [];
  await new Promise<void>((res) => { doc.on('data', (c: Buffer) => trozos.push(c)); doc.on('end', () => res()); doc.end(); });
  return Buffer.concat(trozos);
}
