import { test, expect } from "@playwright/test";
import { CLAVE, OTRA, TIENDA, enElServidor, otraConexion, sacarTarjeta, sesionDe } from "./ayudas";

async function entrar(page, usuario, clave = CLAVE) {
  await page.getByLabel("Correo o usuario").fill(usuario);
  await page.getByLabel("Contraseña", { exact: true }).fill(clave);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
}

test.describe("entrar", () => {
  test.use({ extraHTTPHeaders: otraConexion() });

  test("el dueño entra en su panel", async ({ page }) => {
    await page.goto("/login");
    await entrar(page, TIENDA);
    await expect(page).toHaveURL(`/${TIENDA}/manager`);
    await expect(page.getByRole("link", { name: "Clientes" })).toBeVisible();
  });

  test("la caja entra en la caja; con otra contraseña, no", async ({ page }) => {
    await page.goto(`/${TIENDA}/caja`);
    await expect(page).toHaveURL(/\/login\?/);
    await entrar(page, `${TIENDA}-caja`, "no-es-esta-clave");
    await expect(page.getByRole("alert").filter({ hasText: "Usuario o contraseña incorrectos" })).toBeVisible();
    await entrar(page, `${TIENDA}-caja`);
    await expect(page).toHaveURL(`/${TIENDA}/caja`);
    await expect(page.getByLabel("Código de 3 caracteres")).toBeVisible();
  });
});

test.describe("con la sesión de la caja", () => {
  test.use({ storageState: sesionDe(TIENDA, "caja") });

  test("las pantallas y los datos del dueño no se abren", async ({ page, request }) => {
    for (const pantalla of ["manager", "crm", "avisos", "plantilla", "ajustes", "imprimir"]) {
      await page.goto(`/${TIENDA}/${pantalla}`);
      await expect(page, pantalla).toHaveURL(/\/login\?/);
    }
    for (const ruta of ["/api/crm", "/api/automatizaciones", "/api/plantilla"]) {
      expect((await request.get(`${ruta}?b=${TIENDA}`)).status(), ruta).toBe(401);
    }
    expect((await request.put(`/api/negocio?b=${TIENDA}`, { data: { nombre: "Otra cosa" } })).status()).toBe(401);
    expect((await request.post("/api/promo", { data: { b: TIENDA, texto: "2x1" } })).status()).toBe(403);
  });
});

test.describe("con la sesión del dueño de otra tienda", () => {
  test.use({ storageState: sesionDe(OTRA, "manager") });

  test("ni el panel, ni la caja, ni una tarjeta de esta", async ({ page, request }) => {
    for (const pantalla of ["manager", "crm", "caja"]) {
      await page.goto(`/${TIENDA}/${pantalla}`);
      await expect(page, pantalla).toHaveURL(/\/login\?/);
    }
    const serial = await sacarTarjeta(request);
    await page.goto(`/w/${serial}`);
    await expect(page.getByRole("heading", { name: "Esta tarjeta es de otra tienda" })).toBeVisible();
    expect((await request.get(`/api/cliente/${serial}`)).status()).toBe(403);
    expect((await request.post("/api/accion", { data: { serial, accion: "sellar" } })).status()).toBe(403);
    expect((await request.get(`/api/crm/cliente/${serial}`)).status()).toBe(403);
  });
});

test.describe("con la sesión de la caja, su propia tienda", () => {
  test.use({ storageState: sesionDe(TIENDA, "caja") });

  test("una tarjeta nueva empieza a cero", async ({ request }) => {
    const { cliente } = await enElServidor(request, await sacarTarjeta(request));
    expect(cliente).toMatchObject({ negocio: TIENDA, sellos: 0, sellos2: 0, sellos3: 0, premios: 0 });
  });
});
