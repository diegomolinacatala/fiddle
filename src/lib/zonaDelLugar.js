// ============================================================================
// La zona horaria de una tienda sale de DÓNDE está, no de quién la configura.
//
// Hasta el 21-12-2026 nadie la ponía: el horario nacía con Europe/Madrid y no
// había dónde cambiarla, así que una cafetería de Bogotá o de La Habana abría,
// avisaba y recibía sus correos con la hora de Madrid (seis horas antes). El
// punto del mapa del alta (o la ubicación de Tienda) ya dice dónde está el
// local: de ahí se saca, en el servidor, al guardar (fusionarConfig en store.js).
//
// Solo en el servidor: la tabla de zonas pesa unos 90 KB y no hace falta en el
// navegador, que lee la zona ya guardada.
// ============================================================================

import tzLookup from "@photostructure/tz-lookup";
import { esZona } from "./horario";

/** El sitio del que se saca: la primera ubicación de la tienda o, si no, el punto del alta. */
export function lugarDe(config) {
  const u = config?.ubicaciones?.[0] || config?.alta?.lugar;
  return u && Number.isFinite(u.lat) && Number.isFinite(u.lng) ? u : null;
}

/** La zona IANA de unas coordenadas, o null si no se sabe. */
export function zonaDelLugar(lugar) {
  if (!lugar || !Number.isFinite(lugar.lat) || !Number.isFinite(lugar.lng)) return null;
  if (Math.abs(lugar.lat) > 90 || Math.abs(lugar.lng) > 180) return null;
  try {
    const zona = tzLookup(lugar.lat, lugar.lng);
    return esZona(zona) ? zona : null;
  } catch {
    return null;
  }
}

/**
 * La config con la zona de su sitio: en `zona` (para lo que no tiene horario aún,
 * como los correos al dueño) y dentro del horario, que es lo que lee el reloj.
 * Sin sitio, se queda como estaba.
 */
export function conZonaDelLugar(config) {
  const zona = zonaDelLugar(lugarDe(config));
  if (!zona) return config;
  const horario = config.horario ? { ...config.horario, zona } : config.horario;
  return { ...config, zona, horario };
}
