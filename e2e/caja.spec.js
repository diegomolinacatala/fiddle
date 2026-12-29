import { test, expect } from "@playwright/test";
import { OTRA, TIENDA, abrirFicha, otraConexion, cartilla, enElServidor, sacarTarjeta, sesionDe, sumar } from "./ayudas";

test.describe("el cliente y la caja", () => {
  test.use({ storageState: sesionDe(TIENDA, "caja") });

  test("escanea, le sale su tarjeta y la ve subir mientras la caja le suma", async ({ page, browser }) => {
    // Otro teléfono, el del cliente: sin sesión de nadie.
    const movil = await browser.newContext({ storageState: undefined, extraHTTPHeaders: otraConexion() });
    const cliente = await movil.newPage();
    await cliente.goto(`/api/tap?b=${TIENDA}`);
    await expect(cliente).toHaveURL(/\/p\/[0-9a-f-]{36}/);
    const serial = cliente.url().split("/").pop();
    await expect(cliente.getByRole("img", { name: /Cafés 0 de 8/ })).toBeVisible();
    // Volver a escanear da la misma tarjeta, no otra a cero.
    await cliente.goto(`/api/tap?b=${TIENDA}`);
    await expect(cliente).toHaveURL(new RegExp(serial));

    await abrirFicha(page, serial);
    await cartilla(page, "Cafés").getByRole("button", { name: "Añadir café (0 de 8)" }).click();
    await expect(cartilla(page, "Cafés").getByRole("button", { name: "Añadir café (1 de 8)" })).toBeVisible();
    await expect(cliente.getByRole("img", { name: /Cafés 1 de 8/ })).toBeVisible();
    await movil.close();
  });

  test("la caja abre una tarjeta por su código y suma puntos, uno a uno", async ({ page, request }) => {
    const serial = await sacarTarjeta(request);
    const { cliente } = await enElServidor(request, serial);
    await page.goto(`/${TIENDA}/caja`);
    await page.getByLabel("Código de 3 caracteres").fill(cliente.codigo.toLowerCase());
    await page.getByRole("button", { name: "Abrir", exact: true }).click();
    await expect(page).toHaveURL(`/w/${serial}`);

    const cookies = cartilla(page, "Cookies");
    for (const n of [0, 1, 2]) await cookies.getByRole("button", { name: `Añadir cookie (${n} de 8)` }).click();
    await cookies.getByRole("button", { name: "Quitar uno (cookie)" }).click();
    await expect(cookies.getByRole("button", { name: "Añadir cookie (2 de 8)" })).toBeVisible();
    await expect.poll(async () => (await enElServidor(request, serial)).eventos.length).toBe(5); // el alta, tres puntos y la corrección
    expect((await enElServidor(request, serial)).cliente).toMatchObject({ sellos: 2, sellos2: 0, visitas: 1 });
  });

  test("un código que no es de nadie se dice, y no se sale de la caja", async ({ page }) => {
    await page.goto(`/${TIENDA}/caja`);
    await page.getByLabel("Código de 3 caracteres").fill("OO0");
    await page.getByRole("button", { name: "Abrir", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: /código/ })).toBeVisible();
    await expect(page).toHaveURL(`/${TIENDA}/caja`);
    // Que el servidor falle no es que la tarjeta no exista.
    await page.route("**/api/clientes?*", (r) => r.fulfill({ status: 500, json: { error: "x" } }));
    await page.getByLabel("Código de 3 caracteres").fill("K7M");
    await page.getByRole("button", { name: "Abrir", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: "No se ha podido buscar" })).toBeVisible();
  });
});

test.describe("la caja sin conexión", () => {
  test.use({ storageState: sesionDe(TIENDA, "caja") });

  test("lo dice, no enseña puntos que no se guardaron, y sigue al volver la red", async ({ page, context, request }) => {
    const serial = await sacarTarjeta(request);
    await sumar(request, serial, "sellar2", 1);
    await abrirFicha(page, serial);
    const cafes = cartilla(page, "Cafés"), boton = (n) => cafes.getByRole("button", { name: `Añadir café (${n} de 8)` });
    await expect(boton(1)).toBeVisible();
    await context.setOffline(true);
    const punto = cafes.getByRole("button", { name: /^Añadir café/ });
    for (let i = 0; i < 3; i++) await punto.click();
    await expect(page.getByText("Sin conexión. No se ha guardado: vuelve a intentarlo.")).toBeVisible();
    await expect(boton(1)).toBeVisible();
    await expect(page).toHaveURL(`/w/${serial}`);
    await context.setOffline(false);
    await boton(1).click();
    await expect(boton(2)).toBeVisible();
    await expect.poll(async () => (await enElServidor(request, serial)).cliente.sellos2).toBe(2);
  });

  test("si se guardó pero se perdió la respuesta, acaba enseñando el punto", async ({ page, request }) => {
    const serial = await sacarTarjeta(request);
    await abrirFicha(page, serial);
    await page.route("**/api/accion", async (r) => { await r.fetch(); await r.abort("connectionreset"); });
    const cafes = cartilla(page, "Cafés");
    await cafes.getByRole("button", { name: "Añadir café (0 de 8)" }).click();
    await expect(page.getByText("Sin conexión. No se ha guardado: vuelve a intentarlo.")).toBeVisible();
    await expect(cafes.getByRole("button", { name: "Añadir café (1 de 8)" })).toBeVisible();
  });
});

test.describe("con prisa", () => {
  test.use({ storageState: sesionDe(TIENDA, "caja") });

  test("tres puntos seguidos y al siguiente cliente sin esperar: se guardan los tres", async ({ page, request }) => {
    const serial = await sacarTarjeta(request);
    await abrirFicha(page, serial);
    // Una cobertura normalita: el servidor recibe cada punto al momento, pero tarda en contestar.
    await page.route("**/api/accion", async (r) => {
      const respuesta = await r.fetch();
      await new Promise((ok) => setTimeout(ok, 400));
      await r.fulfill({ response: respuesta }).catch(() => {});
    });
    const cafes = cartilla(page, "Cafés");
    for (const n of [0, 1, 2]) await cafes.getByRole("button", { name: `Añadir café (${n} de 8)` }).click();
    await page.getByRole("link", { name: "Escanear al siguiente" }).click();
    await expect(page).toHaveURL(new RegExp(`/${TIENDA}/caja`));
    await expect.poll(async () => (await enElServidor(request, serial)).cliente.sellos2).toBe(3);
  });
});

test.describe("el premio", () => {
  test.use({ storageState: sesionDe(TIENDA, "caja") });

  test("al llenar la cartilla se da en el momento", async ({ page, request }) => {
    const serial = await sacarTarjeta(request);
    await sumar(request, serial, "sellar3", 4);
    await abrirFicha(page, serial);
    const navidad = cartilla(page, "Navidad");
    await navidad.getByRole("button", { name: "Añadir navidad (4 de 5)" }).click();
    await expect(navidad.getByText("Premio listo")).toBeVisible();
    await navidad.getByRole("button", { name: "Dar ahora" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Entregado" })).toBeVisible();
    // Espera unos segundos por si se deshace; otro toque lo da por bueno al momento.
    await navidad.getByRole("button", { name: "Añadir navidad (0 de 5)" }).click();
    await expect.poll(async () => (await enElServidor(request, serial)).cliente).toMatchObject({ sellos3: 1, premios: 1, guardados3: 0 });
  });

  test("se guarda y se usa otro día", async ({ page, request }) => {
    const serial = await sacarTarjeta(request);
    await sumar(request, serial, "sellar3", 5);
    await abrirFicha(page, serial);
    await cartilla(page, "Navidad").getByRole("button", { name: "Guardar" }).click();
    // Se va de la ficha sin esperar: el premio guardado tiene que quedar apuntado igual.
    await page.getByRole("link", { name: "Escanear al siguiente" }).click();
    await expect(page).toHaveURL(new RegExp(`/${TIENDA}/caja`));
    await expect.poll(async () => (await enElServidor(request, serial)).cliente).toMatchObject({ sellos3: 0, guardados3: 1, premios: 0 });

    await abrirFicha(page, serial);
    await page.getByRole("button", { name: /Usar un premio guardado: turrón gratis/ }).click();
    await page.getByRole("link", { name: "Escanear al siguiente" }).click();
    await expect.poll(async () => (await enElServidor(request, serial)).cliente).toMatchObject({ guardados3: 0, premios: 1 });
  });

  test("dado sin querer, «Deshacer» lo deja como si no hubiera pasado", async ({ page, request }) => {
    const serial = await sacarTarjeta(request);
    await sumar(request, serial, "sellar3", 5);
    await abrirFicha(page, serial);
    const navidad = cartilla(page, "Navidad");
    await navidad.getByRole("button", { name: "Dar ahora" }).click();
    await page.getByRole("button", { name: "Deshacer", exact: true }).click();
    await expect(navidad.getByText("Premio listo")).toBeVisible();
    await page.getByRole("link", { name: "Escanear al siguiente" }).click();
    await expect(page).toHaveURL(new RegExp(`/${TIENDA}/caja`));
    const { cliente, eventos } = await enElServidor(request, serial);
    expect(cliente).toMatchObject({ sellos3: 5, premios: 0, guardados3: 0 });
    expect(eventos.map((e) => e.tipo)).not.toContain("canjear3");
  });
});

test.describe("«Deshacer cambios»", () => {
  test.use({ storageState: sesionDe(TIENDA, "caja") });

  test("se desliza y la tarjeta queda como al escanearla; un toque no basta", async ({ page, request }) => {
    const serial = await sacarTarjeta(request);
    await sumar(request, serial, "sellar", 2);
    await abrirFicha(page, serial);
    const cookies = cartilla(page, "Cookies"), cafes = cartilla(page, "Cafés");
    await cookies.getByRole("button", { name: "Añadir cookie (2 de 8)" }).click();
    await cafes.getByRole("button", { name: "Añadir café (0 de 8)" }).click();
    await expect.poll(async () => (await enElServidor(request, serial)).cliente).toMatchObject({ sellos: 3, sellos2: 1 });

    const tirador = page.getByRole("button", { name: /^Deshacer cambios/ });
    await tirador.click();
    await expect(cookies.getByRole("button", { name: "Añadir cookie (3 de 8)" })).toBeVisible();

    // Como el dedo: se coge, se lleva al otro lado del carril y se suelta.
    const caja = await tirador.boundingBox();
    const carril = await tirador.locator("..").boundingBox();
    const y = caja.y + caja.height / 2;
    await page.mouse.move(caja.x + caja.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(carril.x + carril.width * 0.6, y, { steps: 5 });
    await page.mouse.move(carril.x + carril.width - 4, y, { steps: 5 });
    await page.mouse.up();

    await expect(cookies.getByRole("button", { name: "Añadir cookie (2 de 8)" })).toBeVisible();
    await expect.poll(async () => (await enElServidor(request, serial)).eventos[0].tipo).toBe("deshacer");
    expect((await enElServidor(request, serial)).cliente).toMatchObject({ sellos: 2, sellos2: 0 });
  });
});

test.describe("lo que ve el dueño", () => {
  test.use({ storageState: sesionDe(TIENDA, "manager") });

  test("en Clientes, con su código y lo que lleva", async ({ page, request }) => {
    const serial = await sacarTarjeta(request);
    await sumar(request, serial, "sellar2", 3);
    const { cliente } = await enElServidor(request, serial);
    await page.goto(`/${TIENDA}/crm`);
    // Mientras carga, las pestañas ya se ven pero aún no hacen nada: se toca hasta que responde.
    const lista = page.getByRole("tab", { name: "Lista" });
    await expect(async () => {
      await lista.click();
      await expect(lista).toHaveAttribute("aria-selected", "true", { timeout: 500 });
    }).toPass();
    await page.getByLabel("Buscar cliente").fill(cliente.codigo);
    const fila = page.getByRole("row").filter({ hasText: cliente.codigo });
    await expect(fila).toHaveCount(1);
    await expect(fila).toContainText("3/8");
    // Y su ficha, con lo que ha hecho la caja.
    await fila.click();
    await expect(page.getByText("Punto Cafés 3/8")).toBeVisible();
  });
});

test.describe("con plantilla (La Delicantería inventada)", () => {
  test.use({ storageState: sesionDe(OTRA, "caja"), extraHTTPHeaders: otraConexion() });

  test("antes de sumar, la caja pregunta quién atiende y su PIN", async ({ page, request }) => {
    const serial = await sacarTarjeta(request, OTRA);
    await page.goto(`/w/${serial}`);
    await expect(page).toHaveURL(new RegExp(`/${OTRA}/caja\\?quien=1`));
    await page.getByRole("button", { name: "Sebas" }).click();
    const pin = page.getByRole("textbox", { name: "Tu PIN" });
    await pin.fill("1111");
    await expect(page.getByRole("alert").filter({ hasText: "PIN incorrecto" })).toBeVisible();
    await pin.fill("1234");
    await expect(page).toHaveURL(`/w/${serial}`);
    await cartilla(page, "Cafés").getByRole("button", { name: "Añadir café (0 de 8)" }).click();
    await expect.poll(async () => (await enElServidor(request, serial)).cliente.sellos2).toBe(1);
  });
});
