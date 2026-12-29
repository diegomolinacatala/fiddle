import { expect, test } from "@playwright/test";
import { TIENDA, sesionDe } from "./ayudas";

// El icono que sube el dueño. El navegador lo encuadra y manda un PNG, también si era un SVG: el
// servidor solo abre imágenes de píxeles (lib/formatoImagen.js).

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 60"><path d="M50 5 L95 55 L5 55 Z" fill="#111"/></svg>`;

test.describe("un icono propio", () => {
  test.use({ storageState: sesionDe(TIENDA, "manager") });

  test("un SVG se encuadra, llega como PNG y sale entre los suyos", async ({ page }) => {
    await page.goto(`/${TIENDA}/manager`);
    const editor = page.getByRole("dialog", { name: "Editar tarjeta" });
    await expect(async () => {
      await page.getByRole("button", { name: "Editar", exact: true }).first().click({ timeout: 1000 });
      await expect(editor).toBeVisible({ timeout: 1000 });
    }).toPass();
    await editor.getByRole("tab", { name: "Marca" }).or(editor.getByRole("button", { name: "Marca", exact: true })).first().click();
    const elegir = page.waitForEvent("filechooser");
    await editor.getByRole("button", { name: "Subir tu icono" }).first().click();
    await (await elegir).setFiles({ name: "triangulo.svg", mimeType: "image/svg+xml", buffer: Buffer.from(SVG) });
    const marco = page.getByRole("dialog", { name: "Encuadra tu icono" });
    await expect(marco).toBeVisible();
    const subida = page.waitForResponse((r) => r.url().includes("/api/propios") && r.request().method() === "POST");
    await marco.getByRole("button", { name: "Usar" }).click();
    const r = await subida;
    expect(r.request().headers()["content-type"]).toBe("image/png");
    expect(r.status()).toBe(201);
    await expect(marco).toBeHidden();
  });

  test("a la ruta, un SVG tal cual no le vale", async ({ request }) => {
    for (const ruta of [`/api/propios?b=${TIENDA}&tipo=iconos`, `/api/propios?b=${TIENDA}&tipo=fondos`, `/api/logo?b=${TIENDA}`]) {
      const r = await request.post(ruta, { headers: { "content-type": "image/png" }, data: Buffer.from(SVG) });
      expect([ruta, r.status()]).toEqual([ruta, 400]);
      expect((await r.json()).error).toContain("PNG, JPG o WebP");
    }
  });
});
