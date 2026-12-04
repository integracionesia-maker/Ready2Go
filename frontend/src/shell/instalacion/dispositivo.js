/**
 * Desde qué se está mirando: decide qué pasos de instalación se muestran. Lógica
 * pura (sin imports) para poder probarla con `node --test`.
 */

/** El navegador de dentro de otra aplicación (WhatsApp, Instagram, Facebook…), desde el que no se puede instalar. */
const VISOR_DE_OTRA_APP = /FBAN|FBAV|FB_IAB|Instagram|Line\/|WhatsApp|GSA\/|MicroMessenger/;

/** @returns {"iphone"|"iphone-visor"|"android"|"android-visor"|"mac-safari"|"firefox"|"computadora"} */
export function equipoDe(agente = "", puntosDeToque = 0) {
  // El iPad actual se presenta como una Mac, pero se toca.
  const ios = /iPad|iPhone|iPod/.test(agente) || (/Macintosh/.test(agente) && puntosDeToque > 1);
  if (ios) return VISOR_DE_OTRA_APP.test(agente) ? "iphone-visor" : "iphone";
  if (/Android/i.test(agente)) return VISOR_DE_OTRA_APP.test(agente) || /; wv\)/.test(agente) ? "android-visor" : "android";
  if (/Firefox\//.test(agente)) return "firefox";
  if (/Macintosh/.test(agente) && /Safari\//.test(agente) && !/Chrome|Chromium|Edg\/|OPR\//.test(agente)) return "mac-safari";
  return "computadora";
}
