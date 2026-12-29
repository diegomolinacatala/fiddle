import path from "node:path";
import { expect } from "@playwright/test";

// Lo que comparten las pruebas de navegador. La tienda es «Pruebas del pase» (lib/datosDePrueba.js):
// tres cartillas (cookies y cafés de 8, navidad de 5) y nadie en la plantilla, así que la caja no
// pide PIN. Cada prueba saca SU tarjeta: van varias a la vez y ninguna pisa lo de otra.

export const TIENDA = "pruebas-pase";
export const OTRA = "delicanteria";
export const CLAVE = process.env.E2E_CLAVE;

/** La sesión guardada de cada quien (sesiones.setup.js), para no pasar por el login en cada prueba. */
export const sesionDe = (tienda, rol) => path.join(process.env.E2E_DATOS, `${tienda}-${rol}.json`);

const byte = () => Math.floor(Math.random() * 256);
/** Como si viniera de otra wifi: el tap y el login tienen un tope por conexión, y aquí todo sale de una. */
export const otraConexion = () => ({ "x-forwarded-for": `10.${byte()}.${byte()}.${byte()}` });

/** Una tarjeta nueva, como quien escanea el QR del mostrador. Devuelve su serial. */
export async function sacarTarjeta(request, tienda = TIENDA) {
  const r = await request.get(`/api/tap?b=${tienda}&nuevo=1`, { maxRedirects: 0, headers: otraConexion() });
  expect(r.status()).toBe(302);
  const serial = /\/p\/([0-9a-f-]{36})/.exec(r.headers().location)?.[1];
  expect(serial).toBeTruthy();
  return serial;
}

/** Como está la tarjeta de verdad (lo que dice el servidor, no la pantalla). */
export async function enElServidor(request, serial) {
  const r = await request.get(`/api/cliente/${serial}`);
  expect(r.ok()).toBeTruthy();
  return r.json();
}

/** Suma puntos sin pasar por la pantalla: para llegar a una cartilla casi llena. */
export async function sumar(request, serial, accion, veces) {
  for (let i = 0; i < veces; i++) {
    const r = await request.post("/api/accion", { data: { serial, accion } });
    expect((await r.json()).ok).toBe(true);
  }
}

/** La ficha de la caja, abierta y ya viva (el muelle de abajo lo pone el navegador). */
export async function abrirFicha(page, serial) {
  await page.goto(`/w/${serial}`);
  await expect(page.getByRole("link", { name: "Escanear al siguiente" })).toBeVisible();
}

/** El bloque de una cartilla en la ficha: «Navidad», «Cafés»… */
export const cartilla = (page, nombre) => page.getByRole("region", { name: nombre, exact: true });
