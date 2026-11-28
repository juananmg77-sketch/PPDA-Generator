// Genera el PDF del PPDA en el navegador (pdfmake + Montserrat) y lo devuelve como Blob. Texto vectorial real; sin html2canvas ni capturas.
import type { AppState } from '../types';
import { construirModeloPpda, nombreArchivoPpda } from './ppdaDatos.ts';
import type { OpcionesPpda } from './ppdaDatos.ts';
import { definicionPpda } from './ppdaDocumento.ts';
import { FUENTE, RECURSOS } from './theme.ts';

const aDataUrl = async (url: string): Promise<string> => {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`No se pudo cargar ${url}`);
  const blob = await resp.blob();
  return await new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(String(f.result)); f.onerror = () => rej(new Error('Lectura de imagen fallida')); f.readAsDataURL(blob); });
};

/** Reduce una imagen (logo, firma) para que el PDF pese poco: alto máximo en píxeles; conserva la transparencia de los PNG. */
export async function reducirImagen(dataUrl: string, altoMax: number): Promise<string> {
  if (!dataUrl.startsWith('data:image')) return '';
  return await new Promise<string>((res) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, altoMax / img.height);
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height);
      res(dataUrl.startsWith('data:image/jpeg') ? c.toDataURL('image/jpeg', 0.8) : c.toDataURL('image/png'));
    };
    img.onerror = () => res('');
    img.src = dataUrl;
  });
}

/** Logo del cliente sin fondo (portada): conserva sus colores y hace transparente el fondo blanco o muy claro, con borde suavizado. */
export async function logoSinFondo(dataUrl: string): Promise<string> {
  if (!dataUrl.startsWith('data:image')) return '';
  return await new Promise<string>((res) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const g = c.getContext('2d'); if (!g) return res('');
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height);
      for (let i = 0; i < d.data.length; i += 4) {
        const claridad = Math.min(d.data[i], d.data[i + 1], d.data[i + 2]);
        if (claridad >= 240) d.data[i + 3] = 0;
        else if (claridad >= 215) d.data[i + 3] = Math.round(d.data[i + 3] * (240 - claridad) / 25);
      }
      g.putImageData(d, 0, 0);
      res(c.toDataURL('image/png'));
    };
    img.onerror = () => res('');
    img.src = dataUrl;
  });
}

export async function generarPpdaPdf(state: AppState, opciones: OpcionesPpda = {}, base = ''): Promise<{ blob: Blob; nombre: string }> {
  const [{ default: pdfMake }, [portada, logo, logoBlanco, banda], fuentes, logoCliente, firmaDir, firmaCon] = await Promise.all([
    import('pdfmake/build/pdfmake'),
    Promise.all([RECURSOS.portada, RECURSOS.logo, RECURSOS.logoBlanco, RECURSOS.banda].map((u) => aDataUrl(`${base}${u}`))),
    Promise.all(RECURSOS.fuentes.map(async (u) => [u.split('/').pop()!, (await aDataUrl(`${base}${u}`)).split(',')[1]] as const)),
    state.hotelData?.logo ? reducirImagen(state.hotelData.logo, 300) : Promise.resolve(''),
    state.directorSignature ? reducirImagen(state.directorSignature, 200) : Promise.resolve(''),
    state.consultantSignature ? reducirImagen(state.consultantSignature, 200) : Promise.resolve(''),
  ]);
  const logoClientePortada = logoCliente ? await logoSinFondo(logoCliente) : '';
  pdfMake.vfs = Object.fromEntries(fuentes);
  pdfMake.fonts = { [FUENTE.familia]: { normal: FUENTE.normal, bold: FUENTE.negrita, italics: FUENTE.normal, bolditalics: FUENTE.negrita } };
  const estado = { ...state, hotelData: { ...state.hotelData, logo: logoCliente }, directorSignature: firmaDir, consultantSignature: firmaCon };
  const modelo = construirModeloPpda(estado, opciones);
  const def = definicionPpda(modelo, { portada, logo, logoBlanco, banda, logoCliente: logoCliente || undefined, logoClientePortada: logoClientePortada || undefined });
  const blob = await new Promise<Blob>((res, rej) => { try { pdfMake.createPdf(def as never).getBlob((b: Blob) => res(b)); } catch (e) { rej(e); } });
  return { blob, nombre: nombreArchivoPpda(state, opciones.fecha) };
}
