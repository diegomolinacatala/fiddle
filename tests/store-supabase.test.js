import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

// Cliente de Supabase falso: registra cada cadena de llamadas (from/select/eq/...)
// y devuelve la respuesta que el test encole para esa tabla.
const llamadas = [];
const respuestas = new Map(); // tabla -> [respuesta, ...]

function consulta(tabla) {
  const cadena = [];
  llamadas.push({ tabla, cadena });
  const resultado = () => (respuestas.get(tabla)?.shift() ?? { data: null, error: null });
  const proxy = new Proxy({}, {
    get(_, metodo) {
      if (metodo === "then") return (ok, ko) => Promise.resolve(resultado()).then(ok, ko);
      return (...args) => { cadena.push([metodo, ...args]); return proxy; };
    },
  });
  return proxy;
}

vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ from: (t) => consulta(t) }) }));
const store = await import("@/lib/store");
const { codigoDesdeSerial } = await import("@/lib/codigo");

const encolar = (tabla, ...rs) => respuestas.set(tabla, [...(respuestas.get(tabla) || []), ...rs]);
const metodos = (i) => llamadas[i].cadena.map((c) => c[0]);

beforeEach(() => {
  vi.stubEnv("SUPABASE_URL", "https://x.supabase.co");
  vi.stubEnv("SUPABASE_SERVICE_KEY", "service");
  llamadas.length = 0;
  respuestas.clear();
});
afterEach(() => vi.unstubAllEnvs());

describe("store con Supabase", () => {
  it("getNegocio compone config guardada; saveNegocio hace upsert", async () => {
    encolar("negocios", { data: { config: { meta: 4, ubicaciones: [{ lat: 1, lng: 2 }] } }, error: null });
    expect(await store.getNegocio("nube")).toMatchObject({ slug: "nube", meta: 4, ubicaciones: [{ lat: 1, lng: 2 }] });
    expect(metodos(0)).toEqual(["select", "eq", "maybeSingle"]);

    encolar("negocios", { data: null, error: null }, { data: null, error: null });
    const g = await store.saveNegocio("fade", { premio: "barba" });
    expect(g.premio).toBe("barba");
    const upsert = llamadas.at(-1).cadena[0];
    expect(upsert[0]).toBe("upsert");
    expect(upsert[1]).toMatchObject({ slug: "fade", nombre: "Fade Room", tipo: "sellos", config: { premio: "barba", meta: 6 } });
  });

  it("listClientesDeSeriales pide solo esos seriales, de esa tienda y vigentes", async () => {
    encolar("clientes", { data: [{ serial: "a", negocio: "nube", codigo: "AAA" }], error: null });
    expect((await store.listClientesDeSeriales("nube", ["a", "b", "a"])).map((c) => c.serial)).toEqual(["a"]);
    const cadena = llamadas[0].cadena;
    expect(cadena).toContainEqual(["eq", "negocio", "nube"]);
    expect(cadena).toContainEqual(["in", "serial", ["a", "b"]]);
    expect(cadena).toContainEqual(["is", "fusionado_en", null]);
    expect(cadena).toContainEqual(["is", "borrado_en", null]);
    // Sin seriales, ni siquiera pregunta.
    expect(await store.listClientesDeSeriales("nube", [])).toEqual([]);
    expect(llamadas).toHaveLength(1);
  });

  it("los errores de Supabase se lanzan con contexto", async () => {
    encolar("clientes", { data: null, error: { message: "boom" } });
    await expect(store.getCliente("s1")).rejects.toThrow("Supabase leer cliente: boom");
  });

  it("crearCliente mira los códigos del negocio e inserta; saveCliente marca actualizado", async () => {
    await store.crearCliente({ serial: "s1", negocio: "nube", authToken: "t".repeat(48) });
    // Antes de insertar pregunta, solo en ese negocio, cuáles de unos cuantos códigos están
    // cogidos. Nunca la lista entera: con más de mil tarjetas llegaba cortada.
    expect(llamadas[0].cadena).toEqual([
      ["select", "serial, codigo"], ["eq", "negocio", "nube"],
      ["or", expect.stringMatching(new RegExp(`^codigo\\.in\\.\\(${codigoDesdeSerial("s1")}(,[A-Z2-9]{3}){10,24}\\),codigo\\.is\\.null$`))],
      ["order", "serial"], ["range", 0, 999],
    ]);
    expect(llamadas[1].cadena[0][1]).toMatchObject({
      serial: "s1", negocio: "nube", auth_token: "t".repeat(48), sellos: 0, codigo: expect.any(String),
    });

    encolar("clientes", { data: [{ serial: "s1" }], error: null });
    expect(await store.saveCliente({ serial: "s1", sellos: 2, premios: 0 })).toBe(true);
    const [update, eq, select] = llamadas[2].cadena;
    expect(update[1]).toMatchObject({ sellos: 2, premios: 0, actualizado: expect.any(String) });
    expect(update[1]).not.toHaveProperty("nombre");
    expect(eq).toEqual(["eq", "serial", "s1"]);
    expect(select).toEqual(["select", "serial"]);
  });

  it("crearCliente no repite el código de otro, tampoco el de una tarjeta de antes de guardarlo", async () => {
    const suyo = codigoDesdeSerial("s1");
    encolar("clientes", { data: [{ serial: "otro", codigo: suyo }], error: null });
    const nueva = await store.crearCliente({ serial: "s1", negocio: "nube", authToken: "t".repeat(48) });
    expect(nueva.codigo).toMatch(/^[A-Z2-9]{3}$/);
    expect(nueva.codigo).not.toBe(suyo);
    // Sin `codigo` guardado, el suyo sale de su serial: también está cogido.
    respuestas.clear();
    encolar("clientes", { data: [{ serial: "s1", codigo: null }], error: null });
    expect((await store.crearCliente({ serial: "s1", negocio: "nube", authToken: "t".repeat(48) })).codigo).not.toBe(suyo);
  });

  it("saveCliente optimista filtra por el estado leído y detecta conflicto", async () => {
    encolar("clientes", { data: [], error: null });
    const ok = await store.saveCliente({ serial: "s1", sellos: 0, premios: 1 }, { esperado: { sellos: 8, premios: 0 } });
    expect(ok).toBe(false);
    expect(llamadas[0].cadena.slice(1)).toEqual([["eq", "serial", "s1"], ["eq", "sellos", 8], ["eq", "sellos2", 0], ["eq", "sellos3", 0], ["eq", "premios", 0], ["eq", "guardados", 0], ["eq", "guardados2", 0], ["eq", "guardados3", 0], ["select", "serial"]]);

    encolar("clientes", { data: [{ serial: "s1" }], error: null });
    expect(await store.guardarNombre("s1", "Ana")).toBe(true);
    expect(llamadas[1].cadena[0][1]).toMatchObject({ nombre: "Ana" });
    expect(llamadas[1].cadena[0][1]).not.toHaveProperty("sellos");
  });

  it("registrarPase: upsert sin duplicados; nuevo solo si devuelve fila", async () => {
    encolar("dispositivos", { data: null, error: null });
    encolar("registros", { data: [{ serial: "s1" }], error: null });
    expect(await store.registrarPase({ dispositivo: "d1", pushToken: "ab", passType: "p", serial: "s1", negocio: "nube" })).toBe(true);
    expect(llamadas.map((l) => l.tabla)).toEqual(["dispositivos", "registros"]);
    expect(llamadas[1].cadena[0]).toEqual([
      "upsert",
      { dispositivo: "d1", pass_type: "p", serial: "s1", negocio: "nube" },
      { onConflict: "dispositivo,pass_type,serial", ignoreDuplicates: true },
    ]);

    // Registro repetido (o simultáneo): ON CONFLICT DO NOTHING no devuelve filas.
    encolar("dispositivos", { data: null, error: null });
    encolar("registros", { data: [], error: null });
    expect(await store.registrarPase({ dispositivo: "d1", pushToken: "ab", passType: "p", serial: "s1", negocio: "nube" })).toBe(false);
  });

  it("borrarRegistro borra el dispositivo si no le quedan pases y avisa si fue el último", async () => {
    // borrar · contar los del dispositivo (0 -> se borra) · contar los del pase (0 -> era el último)
    encolar("registros", { data: null, error: null }, { data: null, count: 0, error: null }, { data: null, count: 0, error: null });
    encolar("dispositivos", { data: null, error: null });
    expect(await store.borrarRegistro({ dispositivo: "d1", passType: "p", serial: "s1" })).toEqual({ ultimo: true });
    expect(llamadas.map((l) => l.tabla)).toEqual(["registros", "registros", "dispositivos", "registros"]);

    llamadas.length = 0;
    // Al dispositivo le quedan pases y al pase le quedan teléfonos: no se borra nada más.
    encolar("registros", { data: null, error: null }, { data: null, count: 2, error: null }, { data: null, count: 1, error: null });
    expect(await store.borrarRegistro({ dispositivo: "d1", passType: "p", serial: "s1" })).toEqual({ ultimo: false });
    expect(llamadas.map((l) => l.tabla)).toEqual(["registros", "registros", "registros"]);
  });

  it("pasesDeDispositivo y pushTokens usan los joins por FK", async () => {
    encolar("registros", { data: [{ serial: "s1", clientes: { actualizado: "2026-01-01" } }, { serial: "huerfano", clientes: null }], error: null });
    expect(await store.pasesDeDispositivo({ dispositivo: "d1", passType: "p" })).toEqual([{ serial: "s1", actualizado: "2026-01-01" }]);
    expect(llamadas[0].cadena[0]).toEqual(["select", "serial, clientes(actualizado)"]);

    encolar("registros", { data: [{ dispositivos: { push_token: "a" } }, { dispositivos: { push_token: "a" } }, { dispositivos: null }], error: null });
    expect(await store.pushTokens({ negocio: "nube" })).toEqual(["a"]);
    expect(llamadas[1].cadena).toEqual([
      ["select", "serial, dispositivo, dispositivos(push_token)"], ["eq", "negocio", "nube"],
      ["order", "serial"], ["order", "dispositivo"], ["order", "pass_type"], ["range", 0, 999],
    ]);
  });

  it("un aviso a toda la tienda llega también a los teléfonos que pasan de mil", async () => {
    const telefonos = (n, desde) => Array.from({ length: n }, (_, i) => ({ serial: `s${desde + i}`, dispositivo: `d${desde + i}`, dispositivos: { push_token: `t${desde + i}` } }));
    encolar("registros", { data: telefonos(1000, 0), error: null }, { data: telefonos(94, 1000), error: null });
    expect(await store.pushTokens({ negocio: "nube", passType: "pass.x" })).toHaveLength(1094);
    expect(llamadas.map((l) => l.cadena.at(-1))).toEqual([["range", 0, 999], ["range", 1000, 1999]]);
  });

  it("borrarDispositivos borra por id (los registros caen en cascada)", async () => {
    await store.borrarDispositivos(["web-1", "web-2"]);
    expect(llamadas[0]).toEqual({ tabla: "dispositivos", cadena: [["delete"], ["in", "id", ["web-1", "web-2"]]] });
    llamadas.length = 0;
    await store.borrarDispositivos([]);
    expect(llamadas).toHaveLength(0);
  });

  it("destinosDeAviso filtra por canal (Apple, web, Google) y devuelve serial y dispositivo", async () => {
    encolar("registros", {
      data: [{ serial: "s1", dispositivo: "web-1", dispositivos: { push_token: "{}" } }, { serial: "s2", dispositivo: "web-2", dispositivos: null }],
      error: null,
    });
    expect(await store.destinosDeAviso({ seriales: ["s1", "s2"], passType: "web" }))
      .toEqual([{ serial: "s1", dispositivo: "web-1", token: "{}" }]);
    expect(llamadas[0].cadena).toEqual([
      ["select", "serial, dispositivo, dispositivos(push_token)"], ["in", "serial", ["s1", "s2"]], ["eq", "pass_type", "web"],
      ["order", "serial"], ["order", "dispositivo"], ["order", "pass_type"], ["range", 0, 999],
    ]);
  });

  it("contarIntentos devuelve count (0 si no hay)", async () => {
    encolar("intentos", { data: null, count: 3, error: null }, { data: null, count: 0, error: null });
    expect(await store.contarIntentos("login:nube:ip", 0)).toBe(3);
    expect(await store.contarIntentos("login:nube:ip", 0)).toBe(0);
    await store.registrarIntento("tap:ip");
    // Antes de apuntar, borra lo de más de un día (como el backend de ficheros).
    expect(llamadas.at(-2)).toMatchObject({ tabla: "intentos", cadena: [["delete"], ["lt", "ts", expect.any(String)]] });
    expect(Date.now() - Date.parse(llamadas.at(-2).cadena[1][2])).toBeGreaterThan(23 * 60 * 60 * 1000);
    expect(llamadas.at(-1)).toMatchObject({ tabla: "intentos", cadena: [["insert", { clave: "tap:ip" }]] });
  });

  it("lo viejo se borra de vez en cuando, no en cada apunte", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 60 * 60 * 1000 });
    try {
      await store.registrarIntento("tap:a");
      await store.registrarIntento("tap:b");
      expect(llamadas.map((l) => l.cadena[0][0])).toEqual(["delete", "insert", "insert"]);
      vi.setSystemTime(Date.now() + 16 * 60 * 1000);
      await store.registrarIntento("tap:c");
      expect(llamadas.slice(3).map((l) => l.cadena[0][0])).toEqual(["delete", "insert"]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("comprobarTablas mira todas, sin contar filas, y ve la que falta", async () => {
    expect(await store.comprobarTablas()).toEqual({ ok: true });
    expect(llamadas.map((l) => l.tabla)).toEqual(store.TABLAS);
    // Nada de `head: true`: supabase-js da por bueno un 404 sin cuerpo.
    for (const l of llamadas) expect(l.cadena).toEqual([["select", "*"], ["limit", 0]]);
    encolar("uso", { data: null, error: { code: "PGRST205", message: "Could not find the table 'public.uso' in the schema cache" } });
    expect(await store.comprobarTablas()).toEqual({ ok: false, tabla: "uso", error: expect.stringMatching(/public\.uso/) });
  });

  it("las tablas del conector de Claude solo se echan en falta donde está encendido", async () => {
    vi.stubEnv("CONECTOR_CLAUDE", "1");
    encolar("conector_claves", { data: null, error: { code: "PGRST205", message: "Could not find the table 'public.conector_claves' in the schema cache" } });
    expect(await store.comprobarTablas()).toMatchObject({ ok: false, tabla: "conector_claves" });
  });

  it("una clave de un solo uso se gasta en la base: solo si seguía sin usar", async () => {
    encolar("conector_claves", { data: [{ huella: "h" }], error: null }, { data: [], error: null });
    expect([await store.gastarClaveConector("h"), await store.gastarClaveConector("h")]).toEqual([true, false]);
    expect(llamadas[0].cadena).toEqual([["update", { usado: expect.any(String) }], ["eq", "huella", "h"], ["is", "usado", null], ["select", "huella"]]);
  });

  it("negociosConAvisosAutomaticos lo pregunta de una vez, solo los automáticos y recientes", async () => {
    encolar("campanas", { data: [{ negocio: "nube", id: 1 }, { negocio: "nube", id: 2 }, { negocio: "fade", id: 3 }], error: null });
    expect(await store.negociosConAvisosAutomaticos("2026-12-01")).toEqual(new Set(["nube", "fade"]));
    expect(llamadas).toHaveLength(1);
    expect(llamadas[0].cadena).toContainEqual(["like", "grupo", "auto:%"]);
    expect(llamadas[0].cadena).toContainEqual(["gt", "creado", "2026-12-01"]);
  });

  it("listClientes filtra por negocio y normaliza", async () => {
    encolar("clientes", { data: [{ serial: "s1", negocio: "nube", sellos: 1, premios: 0, auth_token: "x", creado: "c" }], error: null });
    const lista = await store.listClientes("nube");
    expect(lista[0]).toMatchObject({ serial: "s1", nombre: null, actualizado: "c" });
    // Sin las tarjetas fusionadas en otra ni las que se pidió borrar: ya no son clientes.
    expect(metodos(0)).toEqual(["select", "is", "is", "order", "order", "eq", "range"]);
    expect(llamadas[0].cadena.filter((c) => c[0] === "is").map((c) => c[1])).toEqual(["fusionado_en", "borrado_en"]);
  });

  // PostgREST corta en 1000 filas aunque se pida más, y no da error: el Resumen de
  // una tienda con mucho movimiento solo veía sus últimos días.
  const filas = (n, f) => Array.from({ length: n }, (_, i) => f(i));

  it("listEventosDeNegocio lee por páginas lo que pasa de 1000, sin repetir ni enseñar el id", async () => {
    const evento = (id) => ({ id, serial: `s${id}`, tipo: "sellar", mensaje: "Punto", actor: "caja", empleado: null, ts: "2026-10-20T10:00:00Z" });
    // La segunda página empieza por la última de la primera: entró un sello entre las dos.
    encolar("eventos", { data: filas(1000, (i) => evento(3000 - i)), error: null }, { data: filas(3, (i) => evento(2001 - i)), error: null });
    const eventos = await store.listEventosDeNegocio("nube");
    expect(eventos).toHaveLength(1002);
    expect(eventos[0]).not.toHaveProperty("id");
    expect(new Set(eventos.map((e) => e.serial)).size).toBe(1002);
    // Tras la primera, las páginas van de seis en seis a la vez (las de más llegan vacías).
    expect(llamadas.map((l) => l.cadena.find((c) => c[0] === "range"))).toEqual(
      [0, 1000, 2000, 3000, 4000, 5000, 6000].map((d) => ["range", d, d + 999]),
    );
    // Orden total: por hora y, a la misma hora, por id.
    expect(llamadas[0].cadena.filter((c) => c[0] === "order")).toEqual([["order", "ts", { ascending: false }], ["order", "id", { ascending: false }]]);
  });

  it("listEventosDeNegocio no pide más allá del límite", async () => {
    encolar("eventos", { data: filas(1000, (i) => ({ id: 5000 - i, ts: "t" })), error: null }, { data: filas(500, (i) => ({ id: 4000 - i, ts: "t" })), error: null });
    expect(await store.listEventosDeNegocio("nube", { limite: 1500 })).toHaveLength(1500);
    expect(llamadas.map((l) => l.cadena.find((c) => c[0] === "range"))).toEqual([["range", 0, 999], ["range", 1000, 1499]]);
  });

  it("serialesRegistrados y listClientes también siguen pasada la primera página", async () => {
    encolar("registros", { data: filas(1000, (i) => ({ serial: `r${i}` })), error: null }, { data: [{ serial: "r1000" }], error: null });
    expect((await store.serialesRegistrados("nube")).size).toBe(1001);

    llamadas.length = 0;
    // Justo 1000: hace falta preguntar otra vez para saber que no hay más.
    encolar("clientes", { data: filas(1000, (i) => ({ serial: `c${i}`, negocio: "nube" })), error: null }, { data: [], error: null });
    expect(await store.listClientes("nube")).toHaveLength(1000);
    expect(llamadas).toHaveLength(2);
  });

  it("ultimoEvento pide UNA fila de esos tipos, la más reciente", async () => {
    encolar("eventos", { data: { serial: "s1", tipo: "sellar", mensaje: "Sello 3/8", ts: "2026-10-08T07:42:00Z" }, error: null }, { data: null, error: null });
    expect(await store.ultimoEvento("s1", ["sellar", "sellar2"])).toMatchObject({ tipo: "sellar", mensaje: "Sello 3/8" });
    expect(llamadas[0].cadena).toEqual([
      ["select", "serial, tipo, mensaje, actor, empleado, ts"], ["eq", "serial", "s1"], ["in", "tipo", ["sellar", "sellar2"]],
      ["order", "ts", { ascending: false }], ["limit", 1], ["maybeSingle"],
    ]);
    expect(await store.ultimoEvento("s1", ["sellar"])).toBeNull();
    // Sin tipos no hay nada que preguntar: ni viaje a la base.
    expect(await store.ultimoEvento("s1", [])).toBeNull();
    expect(llamadas).toHaveLength(2);
  });
});

describe("datos personales cifrados con Supabase", () => {
  const CLAVE = Buffer.alloc(32, 7).toString("base64");

  it("guardarNombre y guardarNota mandan el valor cifrado; al leer se descifra", async () => {
    vi.stubEnv("CIFRADO_CLAVE", CLAVE);
    encolar("clientes", { data: [{ serial: "s1" }], error: null }, { data: [{ serial: "s1" }], error: null });
    await store.guardarNombre("s1", "Ana");
    await store.guardarNota("s1", "sin lactosa");
    const nombre = llamadas[0].cadena[0][1].nombre;
    const nota = llamadas[1].cadena[0][1].nota;
    expect(nombre).toMatch(/^v1:/);
    expect(nota).toMatch(/^v1:/);

    encolar("clientes", { data: { serial: "s1", negocio: "nube", nombre, nota }, error: null });
    expect(await store.getCliente("s1")).toMatchObject({ nombre: "Ana", nota: "sin lactosa" });
  });

  it("cifrarPendientes lee solo filas con nombre o nota y actualiza las que están en claro", async () => {
    vi.stubEnv("CIFRADO_CLAVE", CLAVE);
    const cifrado = "v1:" + "A".repeat(40); // con forma de cifrado: no se toca
    encolar("clientes",
      {
        data: [
          { serial: "s1", nombre: "Ana", nota: null },
          { serial: "s2", nombre: cifrado, nota: "el del perro" },
          { serial: "s3", nombre: cifrado, nota: null },
        ],
        error: null,
      },
      { data: [{ serial: "s1" }], error: null },
      // s2 cambió entre la lectura y la escritura: no se pisa, no cuenta.
      { data: [], error: null },
    );
    expect(await store.cifrarPendientes()).toBe(1);
    expect(metodos(0)).toEqual(["select", "or", "order", "range"]);
    const [u1, u2] = [llamadas[1].cadena, llamadas[2].cadena];
    expect(u1[0][1]).toEqual({ nombre: expect.stringMatching(/^v1:/) });
    // Solo escribe si el valor sigue siendo el que leyó: no pisa un cambio de la caja.
    expect(u1.slice(1)).toEqual([["eq", "serial", "s1"], ["eq", "nombre", "Ana"], ["select", "serial"]]);
    // Solo la columna en claro: la ya cifrada no se toca.
    expect(u2[0][1]).toEqual({ nota: expect.stringMatching(/^v1:/) });
    expect(u2.slice(1)).toEqual([["eq", "serial", "s2"], ["eq", "nota", "el del perro"], ["select", "serial"]]);
  });

  it("cambiarTarea: pasar a «Hecho» mira dónde estaba y apunta cuándo; solo toca su fila", async () => {
    encolar("tareas",
      { data: { columna: "pendiente" }, error: null },
      { data: [{ id: "t1", columna: "hecha" }], error: null },
    );
    expect(await store.cambiarTarea("t1", { columna: "hecha", orden: 2 })).toMatchObject({ id: "t1" });
    expect(metodos(0)).toEqual(["select", "eq", "maybeSingle"]);
    const [update, ...resto] = llamadas[1].cadena;
    expect(update[0]).toBe("update");
    expect(update[1]).toMatchObject({ columna: "hecha", orden: 2, terminada: expect.any(String) });
    expect(resto).toEqual([["eq", "id", "t1"], ["select"]]);

    // Cambiar el título no pregunta nada antes ni toca `terminada`.
    llamadas.length = 0;
    encolar("tareas", { data: [{ id: "t1" }], error: null });
    await store.cambiarTarea("t1", { titulo: "Otro" });
    expect(llamadas).toHaveLength(1);
    expect(llamadas[0].cadena[0][1]).not.toHaveProperty("terminada");
  });
});

describe("«Invita a un amigo» con Supabase", () => {
  it("sin la tabla (el código llegó antes que el SQL) nadie ha invitado a nadie, y nada se cae", async () => {
    for (const code of ["42P01", "PGRST205"]) {
      const falta = () => encolar("amigos", { data: null, error: { code, message: "no existe" } });
      const probar = async (fn) => { falta(); return fn(); };
      expect(await probar(() => store.getAmigo("s1"))).toBeNull();
      expect(await probar(() => store.hayTablaAmigos())).toBe(false);
      expect(await probar(() => store.apuntarAmigo({ serial: "s1", negocio: "nube", de: "s2", puntos: 1 }))).toBe(false);
      expect(await probar(() => store.contarAmigo("s1", 1))).toBe(false);
      expect(await probar(() => store.descontarAmigo("s1"))).toBe(false);
      expect(await probar(() => store.amigosPremiados("s2"))).toBe(0);
      expect(await probar(() => store.amigosDeTienda("nube"))).toBe(0);
      expect(await probar(() => store.puntosDeAmigos("s2", "2026-01-01"))).toBe(0);
      await probar(() => store.quitarAmigos(["s1"]));
      falta();
      await probar(() => store.pasarAmigos("s1", "s2"));
    }
    encolar("amigos", { data: null, error: { code: "57014", message: "tardó demasiado" } });
    await expect(store.getAmigo("s1")).rejects.toThrow("Supabase leer la invitación: tardó demasiado");
  });

  it("contar es condicional: solo una llamada se lleva la primera visita", async () => {
    encolar("amigos", { data: [{ serial: "s1" }], error: null }, { data: [], error: null });
    expect(await store.contarAmigo("s1", 2)).toBe(true);
    expect(await store.contarAmigo("s1", 2)).toBe(false);
    const [update, eq, is] = llamadas[0].cadena;
    expect(update[1]).toEqual({ contado: expect.any(String), puntos_de: 2 });
    expect([eq, is]).toEqual([["eq", "serial", "s1"], ["is", "contado", null]]);
    encolar("amigos", { data: [], count: 7, error: null });
    expect(await store.amigosPremiados("s2")).toBe(7);
  });
});

it("a quién se le mandó alguna vez un aviso: sin límite de fecha, y siguiendo a quien juntó su tarjeta", async () => {
  encolar("campanas", { data: [{ id: 1, seriales: ["a", "b"], excluidos: null }, { id: 2, seriales: ["c"], excluidos: ["d"] }], error: null });
  encolar("clientes", { data: [{ serial: "a", fusionado_en: "a2" }, { serial: "a2", fusionado_en: "a3" }, { serial: "z", fusionado_en: "y" }], error: null });
  expect((await store.serialesDelGrupo("nube", "auto:meta-resena")).sort()).toEqual(["a", "a2", "a3", "b", "c", "d"]);
  const cadena = llamadas.find((l) => l.tabla === "campanas").cadena;
  expect(cadena).toContainEqual(["eq", "grupo", "auto:meta-resena"]);
  expect(cadena.some(([m]) => m === "gt" || m === "gte")).toBe(false);
});
