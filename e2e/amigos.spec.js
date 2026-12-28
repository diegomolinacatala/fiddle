import { test, expect } from "@playwright/test";
import { TIENDA, abrirFicha, cartilla, enElServidor, otraConexion, sacarTarjeta, sesionDe, sumar } from "./ayudas";

test.use({ storageState: sesionDe(TIENDA, "manager") });
// Una detrás de otra: las dos guardan la tienda, y la que lee antes de que guarde la otra la pisaría.
test.describe.configure({ mode: "serial" });

test("el dueño lo enciende, un cliente invita, su amigo viene y los dos tienen un punto más", async ({ page, browser, request }) => {
  await page.goto(`/${TIENDA}/ajustes`);
  await page.getByRole("switch", { name: "Invita a un amigo: apagado" }).click();
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.getByRole("switch", { name: "Invita a un amigo: encendido" })).toBeVisible();

  // Quien no ha venido nunca todavía no puede invitar.
  const ana = await sacarTarjeta(request);
  const movil = await browser.newContext({ storageState: undefined, extraHTTPHeaders: otraConexion(), permissions: ["clipboard-read", "clipboard-write"] });
  const deAna = await movil.newPage();
  await deAna.goto(`/p/${ana}`);
  await expect(deAna.getByText(/Enseña el QR en caja/)).toBeVisible();
  await expect(deAna.getByText("Invita a un amigo")).toHaveCount(0);
  await sumar(request, ana, "sellar2", 1);
  // Lo que comparte es lo que se lleva el menú del móvil.
  await deAna.addInitScript(() => { navigator.share = async (d) => { window.compartido = d; }; });
  await deAna.reload();
  await deAna.getByRole("button", { name: "Invitar", exact: true }).click();
  const { url } = await deAna.evaluate(() => window.compartido);
  expect(url).not.toContain(ana);

  // Otro teléfono: el del amigo.
  const otro = await browser.newContext({ storageState: undefined, extraHTTPHeaders: otraConexion() });
  const deLuis = await otro.newPage();
  await deLuis.goto(new URL(url).pathname + new URL(url).search);
  await expect(deLuis.getByText(/Te invita un amigo/)).toBeVisible();
  await deLuis.getByRole("button", { name: "Conseguir mi tarjeta" }).click();
  await expect(deLuis.getByText(/Cuando vengas por primera vez/)).toBeVisible();
  const luis = (await otro.cookies()).find((c) => c.name === `tarjeta_${TIENDA}`).value;
  expect((await enElServidor(request, ana)).cliente).toMatchObject({ sellos: 0, sellos2: 1 }); // aún nada

  await abrirFicha(page, luis);
  await expect(page.getByText("Viene invitado por un amigo")).toBeVisible();
  await cartilla(page, "Cafés").getByRole("button", { name: "Añadir café (0 de 8)" }).click();
  await expect(cartilla(page, "Cookies").getByRole("button", { name: "Añadir cookie (1 de 8)" })).toBeVisible();
  expect((await enElServidor(request, luis)).cliente).toMatchObject({ sellos: 1, sellos2: 1 });
  expect((await enElServidor(request, ana)).cliente).toMatchObject({ sellos: 1, sellos2: 1 });
  await deAna.reload();
  await expect(deAna.getByText(/Ha venido un amigo con tu invitación/)).toBeVisible();

  // Era otra persona: la caja lo deshace y a ninguno le queda nada.
  await page.getByRole("button", { name: /^Deshacer cambios/ }).press("Enter");
  await expect.poll(async () => (await enElServidor(request, ana)).cliente.sellos).toBe(0);
  expect((await enElServidor(request, luis)).cliente).toMatchObject({ sellos: 0, sellos2: 0, visitas: 0 });
  await movil.close();
  await otro.close();
});

test("las reseñas de Google no se encienden sin su enlace, y uno que no es de Google no vale", async ({ page }) => {
  await page.goto(`/${TIENDA}/avisos#automaticos`);
  await page.getByRole("switch", { name: "Que te dejen una reseña en Google: apagado" }).click();
  const enlace = page.getByLabel("Tu enlace de reseñas");
  await enlace.fill("https://share.google/abc123");
  await expect(page.getByRole("button", { name: "Guardar y encender" })).toBeDisabled();
  await enlace.fill("https://g.page/r/CabcDEF123xyzEAI/review");
  await page.getByRole("button", { name: "Guardar y encender" }).click();
  await page.getByRole("button", { name: "Encender", exact: true }).click();
  await expect(page.getByRole("switch", { name: "Que te dejen una reseña en Google: encendido" })).toBeVisible();
});
