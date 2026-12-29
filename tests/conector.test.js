import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHash, randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";

// ============================================================================
// EL CONECTOR DE CLAUDE (docs/CONECTOR.md)
// ----------------------------------------------------------------------------
// El camino entero contra las rutas de verdad (backend de ficheros) y, sobre todo, lo que NO
// puede pasar: entrar sin ser el dueño, en otra tienda, con algo usado o después de que lo corten.
// ============================================================================

vi.mock("@/lib/wallet", async (original) => ({
  ...(await original()),
  notificarNegocio: vi.fn(async () => ({ proveedor: "demo", total: 0 })),
  avisarSeriales: vi.fn(async (seriales) => ({ proveedor: "demo", avisados: seriales.length, total: seriales.length })),
}));

const store = await import("@/lib/store");
const { firmarSesion } = await import("@/lib/auth");
const { nuevaClave } = await import("@/lib/accesos");
const { cerrarSesionesDe } = await import("@/lib/sesionVigente");
const { notificarNegocio, avisarSeriales } = await import("@/lib/wallet");
const { limpiezaDiaria } = await import("@/lib/limpieza");
const { CLAVE_RELOJ } = await import("@/lib/automatizaciones");
const oauth = await import("@/lib/conector/oauth");
const clientes = await import("@/lib/conector/clientes");
const { HERRAMIENTAS } = await import("@/lib/conector/herramientas");
const { VERSIONES } = await import("@/lib/conector/mcp");
const mcp = await import("@/app/api/mcp/route.js");
const token = await import("@/app/api/oauth/token/route.js");
const registro = await import("@/app/api/oauth/registro/route.js");
const revocar = await import("@/app/api/oauth/revocar/route.js");
const permiso = await import("@/app/api/oauth/permiso/route.js");
const conector = await import("@/app/api/conector/route.js");
const fichaRecurso = await import("@/app/.well-known/oauth-protected-resource/[[...ruta]]/route.js");
const fichaEmisor = await import("@/app/.well-known/oauth-authorization-server/[[...ruta]]/route.js");

const BASE = "http://localhost:3000";
const CLAUDE = "https://claude.ai/oauth/mcp-oauth-client-metadata";
const VUELTA = "https://claude.ai/api/mcp/auth_callback";
const MIN = 60_000, DIA = 24 * 60 * MIN;

let dir, ip = 0;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "conector-"));
  for (const [k, v] of [["DATA_DIR", dir], ["SUPABASE_URL", ""], ["APPLE_PASS_TYPE_ID", ""], ["APP_URL", BASE], ["WEB_URL", ""], ["VERCEL_ENV", ""], ["CONECTOR_CLAUDE", ""]]) vi.stubEnv(k, v);
  vi.stubGlobal("fetch", vi.fn(async (url) => new Response(JSON.stringify({ client_id: String(url), client_name: "Claude", redirect_uris: [VUELTA] }))));
  clientes.olvidarFichas();
  store.olvidarPlanes();
  vi.clearAllMocks();
  ip++;
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); rmSync(dir, { recursive: true, force: true }); });

const pedir = (ruta, { cuerpo, form, cookie, metodo = "POST", ...cabeceras } = {}) => new NextRequest(`${BASE}${ruta}`, {
  method: metodo,
  headers: { "x-forwarded-for": `10.9.0.${ip}`, ...(cookie ? { cookie: `sesion=${cookie}` } : {}), ...(form ? { "content-type": "application/x-www-form-urlencoded" } : cuerpo ? { "content-type": "application/json" } : {}), ...cabeceras },
  body: form ? new URLSearchParams(form).toString() : cuerpo ? JSON.stringify(cuerpo) : undefined,
});
const pkce = () => { const v = randomBytes(32).toString("base64url"); return { verifier: v, reto: createHash("sha256").update(v).digest("base64url") }; };
const pregunta = (reto, extra = {}) => ({ client_id: CLAUDE, redirect_uri: VUELTA, response_type: "code", code_challenge: reto, code_challenge_method: "S256", state: "xyz", scope: "tienda", resource: `${BASE}/api/mcp`, ...extra });

/** Lo que hace la página de /conectar cuando el dueño pulsa «Permitir». */
async function permitir({ slug = "nube", rol = "manager", extra, reto } = {}) {
  const p = pkce();
  const cookie = await firmarSesion(slug, rol);
  const { peticion } = await oauth.leerPeticion(pregunta(reto ?? p.reto, extra));
  const { verificarSesion } = await import("@/lib/auth");
  const firmada = await oauth.firmarPeticion(peticion, await verificarSesion(cookie));
  const r = await permiso.POST(pedir("/api/oauth/permiso", { cookie, cuerpo: { peticion: firmada, permitir: true } }));
  return { r, d: await r.json(), verifier: p.verifier, cookie, firmada };
}
const cambiar = async (form) => { const r = await token.POST(pedir("/api/oauth/token", { form })); return { status: r.status, ...(await r.json()) }; };
const canje = (code, code_verifier, extra = {}) => cambiar({ grant_type: "authorization_code", code, code_verifier, client_id: CLAUDE, redirect_uri: VUELTA, resource: `${BASE}/api/mcp`, ...extra });
const renovar = (refresh_token, extra = {}) => cambiar({ grant_type: "refresh_token", refresh_token, client_id: CLAUDE, ...extra });

async function conectar(slug = "nube") {
  const { d, verifier } = await permitir({ slug });
  const code = new URL(d.ir).searchParams.get("code");
  return { ...(await canje(code, verifier)), code, verifier };
}
/** Una petición a /api/mcp como las hace Claude con el protocolo de ahora. */
async function rpc(acceso, method, params = {}, cabeceras = {}) {
  const r = await mcp.POST(pedir("/api/mcp", {
    authorization: `Bearer ${acceso}`, "mcp-protocol-version": VERSIONES[0], "mcp-method": method, ...(params.name ? { "mcp-name": params.name } : {}), ...cabeceras,
    cuerpo: { jsonrpc: "2.0", id: 1, method, params: { ...params, _meta: { "io.modelcontextprotocol/protocolVersion": VERSIONES[0], "io.modelcontextprotocol/clientCapabilities": {} } } },
  }));
  return { status: r.status, cabeceras: r.headers, ...(r.headers.get("content-type")?.includes("json") ? await r.json() : {}) };
}
/** Usa una herramienta: sus datos, o el texto del error. */
async function usar(acceso, name, args = {}) {
  const { status, result, error } = await rpc(acceso, "tools/call", { name, arguments: args });
  if (!result) throw new Error(`${status} ${JSON.stringify(error)}`);
  expect(result).toMatchObject({ resultType: "complete" });
  if (result.isError) return result.content[0].text;
  expect(JSON.parse(result.content[0].text)).toEqual(result.structuredContent);
  return result.structuredContent;
}
const entra = async (acceso) => (await rpc(acceso, "tools/list")).status;
/** Un cliente con la tarjeta en el móvil. */
async function cliente(k, { negocio = "nube", sellos = 0, movil = true, nombre = "Ana Pérez" } = {}) {
  const serial = `8a1f6c2e-0000-4000-8000-${String(k).padStart(12, "0")}`;
  const c = await store.crearCliente({ serial, negocio, authToken: "t".repeat(32), nombre, sellos });
  if (movil) await store.registrarPase({ dispositivo: `d${k}`, pushToken: "aa", passType: "pass.x", serial, negocio });
  return c;
}

describe("lo que se publica", () => {
  it("el 401 dice dónde pedir permiso y las fichas cuadran entre sí", async () => {
    const r = await mcp.POST(pedir("/api/mcp", { cuerpo: { jsonrpc: "2.0", id: 1, method: "tools/list" } }));
    expect(r.status).toBe(401);
    expect(r.headers.get("www-authenticate")).toBe(`Bearer resource_metadata="${BASE}/.well-known/oauth-protected-resource/api/mcp", scope="tienda"`);
    const ver = async (m, ruta) => { const x = await m.GET(pedir("/x", { metodo: "GET" }), { params: Promise.resolve(ruta ? { ruta } : {}) }); return x.status === 200 ? x.json() : x.status; };
    const recurso = await ver(fichaRecurso, ["api", "mcp"]);
    expect(recurso).toMatchObject({ resource: `${BASE}/api/mcp`, authorization_servers: [BASE] });
    expect(await ver(fichaRecurso)).toEqual(recurso);
    expect(await ver(fichaRecurso, ["otra"])).toBe(404);
    // Lo que mira Claude antes de empezar (claude.com/docs/connectors/building/authentication).
    expect(await ver(fichaEmisor)).toMatchObject({
      issuer: BASE, authorization_endpoint: `${BASE}/conectar`, code_challenge_methods_supported: ["S256"],
      client_id_metadata_document_supported: true, token_endpoint_auth_methods_supported: ["none"], authorization_response_iss_parameter_supported: true,
    });
  });

  it("en producción no existe hasta encenderlo: 404 en todo, sin decir nada", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    const rutas = [[mcp.POST], [mcp.GET], [token.POST], [registro.POST], [revocar.POST], [permiso.POST], [conector.DELETE], [fichaRecurso.GET], [fichaEmisor.GET]];
    for (const [f] of rutas) expect((await f(pedir("/x", { metodo: "POST" }), { params: Promise.resolve({}) })).status).toBe(404);
    vi.stubEnv("CONECTOR_CLAUDE", "1");
    vi.stubEnv("WEB_URL", "");
    const r = await mcp.POST(pedir("/api/mcp"));
    expect([r.status, r.headers.get("www-authenticate")]).toEqual([401, expect.stringContaining("https://www.fiddle.es/.well-known/")]);
  });

  it("solo POST, y nada desde la web de otro", async () => {
    expect((await mcp.GET(pedir("/api/mcp", { metodo: "GET" }))).status).toBe(405);
    for (const [origin, status] of [["https://evil.example", 403], ["https://claude.ai", 401], [BASE, 401]]) expect((await mcp.POST(pedir("/api/mcp", { origin }))).status).toBe(status);
  });
});

describe("pedir permiso", () => {
  const { reto } = pkce();
  it("sin saber quién pide o a dónde volver, se dice y no se redirige", async () => {
    for (const [extra, problema] of [
      [{ client_id: "https://evil.example/oauth/x" }, "cliente"], [{ client_id: "https://claude.ai.evil.example/oauth/x" }, "cliente"],
      [{ client_id: "https://claude.ai/otra" }, "cliente"], [{ client_id: undefined }, "cliente"], [{ client_id: await firmarSesion("nube", "manager") }, "cliente"],
      [{ redirect_uri: "https://evil.example/cb" }, "destino"], [{ redirect_uri: `${VUELTA}/../x` }, "destino"], [{ redirect_uri: `${VUELTA}?x=1` }, "destino"],
      [{ redirect_uri: "https://claude.com/api/mcp/auth_callback" }, "destino"], // de Claude, pero no está en SU ficha
      [{ redirect_uri: "http://localhost:1/callback" }, "destino"], [{ redirect_uri: [VUELTA, VUELTA] }, "repetido"],
    ]) expect([extra, await oauth.leerPeticion(pregunta(reto, extra))]).toEqual([extra, { problema }]);
    // La ficha de otro no se llega a pedir: si no, seríamos un proxy.
    expect(fetch.mock.calls.every(([u]) => String(u).startsWith("https://claude.ai/oauth/"))).toBe(true);
  });

  it("lo demás que falte vuelve a Claude con el error y su state", async () => {
    for (const [extra, error] of [
      [{ code_challenge: undefined }, "invalid_request"], [{ code_challenge_method: "plain" }, "invalid_request"],
      [{ response_type: "token" }, "unsupported_response_type"], [{ resource: "https://otra.example/mcp" }, "invalid_target"],
    ]) {
      const { ir } = await oauth.leerPeticion(pregunta(reto, extra));
      const u = new URL(ir);
      expect([u.origin + u.pathname, u.searchParams.get("error"), u.searchParams.get("state"), u.searchParams.get("iss")]).toEqual([VUELTA, error, "xyz", BASE]);
    }
  });

  it("si la web de Claude no contesta, vale lo que ya sabemos de su ficha", async () => {
    fetch.mockRejectedValue(new Error("sin red"));
    expect((await oauth.leerPeticion(pregunta(reto))).peticion.destino).toBe(VUELTA);
    expect(await oauth.leerPeticion(pregunta(reto, { client_id: "https://claude.ai/oauth/otra" }))).toEqual({ problema: "cliente" });
  });

  it("registrarse no guarda nada y solo deja volver a Claude o a este ordenador", async () => {
    const alta = async (redirect_uris) => { const r = await registro.POST(pedir("/api/oauth/registro", { cuerpo: { client_name: "Claude", redirect_uris } })); return { status: r.status, ...(await r.json()) }; };
    for (const mala of ["https://evil.example/cb", "http://localhost.evil.example/cb", "http://evil@localhost/cb", "javascript:alert(1)", "http://192.168.1.2/cb", `${VUELTA}#x`]) {
      expect([mala, await alta([VUELTA, mala])]).toEqual([mala, { status: 400, error: "invalid_redirect_uri", error_description: expect.any(String) }]);
    }
    expect((await alta([])).error).toBe("invalid_client_metadata");
    const { client_id, status } = await alta(["http://localhost:3118/callback"]);
    expect(status).toBe(201);
    // El puerto cambia cada vez (RFC 8252); lo demás, no.
    expect((await oauth.leerPeticion(pregunta(reto, { client_id, redirect_uri: "http://localhost:9/callback" }))).peticion).toBeTruthy();
    for (const redirect_uri of ["http://localhost:9/otra", "http://127.0.0.1:9/callback", VUELTA]) expect(await oauth.leerPeticion(pregunta(reto, { client_id, redirect_uri }))).toEqual({ problema: "destino" });
    // Tocado, no vale.
    expect(await oauth.leerPeticion(pregunta(reto, { client_id: client_id.replace(/.$/, (c) => (c === "0" ? "1" : "0")), redirect_uri: "http://localhost:9/callback" }))).toEqual({ problema: "cliente" });
  });
});

describe("el sí del dueño", () => {
  it("la caja, el admin y quien no ha entrado no pueden darlo", async () => {
    const { firmada } = await permitir();
    for (const [cookie, status] of [[undefined, 401], [await firmarSesion("nube", "caja"), 403], [await firmarSesion("plataforma", "admin"), 403]]) {
      expect((await permiso.POST(pedir("/api/oauth/permiso", { cookie, cuerpo: { peticion: firmada, permitir: true } }))).status).toBe(status);
    }
  });

  it("la petición es de esa sesión: ni la de otra tienda, ni tocada, ni desde otra web, ni al rato", async () => {
    const { firmada, cookie } = await permitir();
    const con = async (c, peticion, cabeceras) => (await permiso.POST(pedir("/api/oauth/permiso", { cookie: c, cuerpo: { peticion, permitir: true }, ...cabeceras }))).status;
    expect(await con(cookie, firmada)).toBe(200);
    expect(await con(await firmarSesion("fade", "manager"), firmada)).toBe(400);
    expect(await con(cookie, firmada.replace("eyJ", "eyK"))).toBe(400);
    expect(await con(cookie, undefined)).toBe(400);
    expect(await con(cookie, firmada, { "sec-fetch-site": "cross-site" })).toBe(403);
    expect(await con(cookie, firmada, { origin: "https://evil.example" })).toBe(403);
    vi.useFakeTimers({ now: Date.now() + 20 * MIN, toFake: ["Date"] });
    expect(await con(cookie, firmada)).toBe(400);
  });

  it("va en Gratis y en Pro: Básico no puede darlo, y decir que no sí se puede", async () => {
    for (const plan of ["gratis", "pro"]) {
      await store.saveNegocio("nube", { plan });
      expect([plan, (await permitir()).r.status]).toEqual([plan, 200]);
    }
    await store.saveNegocio("nube", { plan: "basico" });
    const { r, d, cookie, firmada } = await permitir();
    expect([r.status, d.ir, d.error]).toEqual([403, undefined, expect.stringContaining("plan")]);
    expect((await permiso.POST(pedir("/api/oauth/permiso", { cookie, cuerpo: { peticion: firmada, permitir: false } }))).status).toBe(200);
    // Básico con unas semanas de Pro de regalo, sí.
    await store.saveNegocio("nube", { plan: "basico", cortesia: { plan: "pro", hasta: new Date(Date.now() + DIA).toISOString() } });
    expect((await permitir()).r.status).toBe(200);
  });

  it("decir que no vuelve a Claude sin código", async () => {
    const { firmada, cookie } = await permitir();
    const r = await permiso.POST(pedir("/api/oauth/permiso", { cookie, cuerpo: { peticion: firmada, permitir: false } }));
    const u = new URL((await r.json()).ir);
    expect([u.searchParams.get("error"), u.searchParams.get("code")]).toEqual(["access_denied", null]);
  });
});

describe("los tokens", () => {
  it("del código a los tokens, y en la base solo quedan huellas", async () => {
    const t = await conectar();
    expect(t).toMatchObject({ status: 200, token_type: "Bearer", expires_in: 3600, scope: "tienda" });
    expect(await entra(t.access_token)).toBe(200);
    const guardado = readFileSync(path.join(dir, "conector_claves.json"), "utf8") + readFileSync(path.join(dir, "conector_conexiones.json"), "utf8");
    for (const secreto of [t.access_token, t.refresh_token, t.code, t.verifier]) expect(guardado).not.toContain(secreto);
  });

  it("un código no vale con otro secreto, otro programa, otra vuelta, otra dirección ni caducado", async () => {
    const { d, verifier } = await permitir();
    const code = new URL(d.ir).searchParams.get("code");
    expect(await canje(code, pkce().verifier)).toMatchObject({ status: 400, error: "invalid_grant" });
    expect(await canje(code, undefined)).toMatchObject({ error: "invalid_grant" });
    expect(await canje(code, verifier, { client_id: "otro" })).toMatchObject({ error: "invalid_grant" });
    expect(await canje(code, verifier, { redirect_uri: "https://claude.com/api/mcp/auth_callback" })).toMatchObject({ error: "invalid_grant" });
    expect(await canje(code, verifier, { resource: "https://otra.example" })).toMatchObject({ error: "invalid_target" });
    expect(await cambiar({ grant_type: "client_credentials", client_id: CLAUDE })).toMatchObject({ error: "unsupported_grant_type" });
    vi.useFakeTimers({ now: Date.now() + 3 * MIN, toFake: ["Date"] });
    expect(await canje(code, verifier)).toMatchObject({ error: "invalid_grant" });
  });

  it("un código usado dos veces corta lo que salió de él", async () => {
    const t = await conectar();
    expect(await canje(t.code, t.verifier)).toMatchObject({ status: 400, error: "invalid_grant" });
    expect(await entra(t.access_token)).toBe(401);
    expect(await renovar(t.refresh_token)).toMatchObject({ error: "invalid_grant" });
    // Dos a la vez: solo una se lo queda.
    const { d, verifier } = await permitir();
    const code = new URL(d.ir).searchParams.get("code");
    const dos = await Promise.all([canje(code, verifier), canje(code, verifier)]);
    expect(dos.filter((x) => x.access_token).length).toBeLessThanOrEqual(1);
  });

  it("el de trabajar caduca en una hora y el de renovar da otros", async () => {
    const t = await conectar();
    vi.useFakeTimers({ now: Date.now() + 61 * MIN, toFake: ["Date"] });
    const r = await rpc(t.access_token, "tools/list");
    expect([r.status, r.cabeceras.get("www-authenticate")]).toEqual([401, expect.stringContaining("invalid_token")]);
    const t2 = await renovar(t.refresh_token);
    expect(t2.refresh_token).not.toBe(t.refresh_token);
    expect(await entra(t2.access_token)).toBe(200);
    expect(await renovar(t2.refresh_token, { client_id: "otro" })).toMatchObject({ error: "invalid_grant" });
    // Ninguno hace de otro.
    expect(await entra(t2.refresh_token)).toBe(401);
    expect(await renovar(t2.access_token)).toMatchObject({ error: "invalid_grant" });
  });

  it("un token de renovar repetido: al momento es Claude insistiendo; al rato, alguien lo tiene de más", async () => {
    const t = await conectar();
    const a = await renovar(t.refresh_token), b = await renovar(t.refresh_token);
    expect([a.status, b.status, await entra(a.access_token), await entra(b.access_token)]).toEqual([200, 200, 200, 200]);
    vi.useFakeTimers({ now: Date.now() + 2 * MIN, toFake: ["Date"] });
    expect(await renovar(t.refresh_token)).toMatchObject({ error: "invalid_grant" });
    expect([await entra(a.access_token), (await renovar(b.refresh_token)).error]).toEqual([401, "invalid_grant"]);
  });

  it("dura 90 días aunque se use a diario", async () => {
    let t = await conectar();
    const inicio = Date.now();
    vi.useFakeTimers({ now: inicio, toFake: ["Date"] });
    for (const d of [30, 60, 89]) { vi.setSystemTime(inicio + d * DIA); t = await renovar(t.refresh_token); expect([d, t.status]).toEqual([d, 200]); }
    vi.setSystemTime(inicio + 90 * DIA + MIN);
    expect([await entra(t.access_token), (await renovar(t.refresh_token)).error]).toEqual([401, "invalid_grant"]);
  });

  it("no se admite JSON ni un dato repetido", async () => {
    expect((await token.POST(pedir("/api/oauth/token", { cuerpo: { grant_type: "refresh_token" } }))).status).toBe(400);
    expect((await token.POST(pedir("/api/oauth/token", { form: [["code", "a"], ["code", "b"]] }))).status).toBe(400);
  });
});

describe("cuándo deja de valer", () => {
  const antes = (f) => async () => {
    const t = await conectar(), deOtra = await conectar("fade");
    await new Promise((ok) => setTimeout(ok, 5)); // la fecha del corte, después de la del permiso
    await f(t);
    expect([await entra(t.access_token), (await renovar(t.refresh_token)).error]).toEqual([401, "invalid_grant"]);
    expect(await entra(deOtra.access_token)).toBe(200);
  };
  it("al cambiar el dueño su contraseña", antes(() => nuevaClave("nube", "manager")));
  it("al cerrar todas las sesiones", antes(() => cerrarSesionesDe("nube")));
  it("al archivar la tienda", antes(() => store.archivarNegocio("nube", true)));
  it("al desconectar en Ajustes", antes(async () => {
    const r = await conector.DELETE(pedir("/api/conector?b=nube", { metodo: "DELETE", cookie: await firmarSesion("nube", "manager") }));
    expect(await r.json()).toEqual({ ok: true, cortadas: 1 });
    expect(await oauth.conexionesDe(await store.getNegocio("nube"))).toEqual([]);
  }));
  it("al desconectar en Claude", antes(async (t) => {
    expect((await revocar.POST(pedir("/api/oauth/revocar", { form: { token: t.refresh_token } }))).status).toBe(200);
    // A quien prueba tokens no se le dice cuáles valen.
    expect((await revocar.POST(pedir("/api/oauth/revocar", { form: { token: "fiddle_acceso_x" } }))).status).toBe(200);
  }));

  it("cambiar la contraseña de la caja no lo corta; y si cambia la del dueño antes del canje, el código ya no vale", async () => {
    const t = await conectar();
    await nuevaClave("nube", "caja");
    expect(await entra(t.access_token)).toBe(200);
    const { d, verifier } = await permitir();
    await new Promise((ok) => setTimeout(ok, 5));
    await nuevaClave("nube", "manager");
    expect(await canje(new URL(d.ir).searchParams.get("code"), verifier)).toMatchObject({ error: "invalid_grant" });
  });

  it("una tienda borrada se lleva sus permisos, y si el nombre se reutiliza no reviven", async () => {
    const { datosNegocioNuevo } = await import("@/lib/validacion");
    const { esSlug, ESTILOS, temaPorDefecto } = await import("@/lib/negocios");
    const crear = () => store.crearNegocio(datosNegocioNuevo({ slug: "pan", nombre: "Pan" }, { esSlug, ESTILOS, temaPorDefecto }).datos);
    await crear();
    const t = await conectar("pan");
    expect(await entra(t.access_token)).toBe(200);
    await store.borrarNegocio("pan");
    await crear();
    expect(await entra(t.access_token)).toBe(401);
    expect(readFileSync(path.join(dir, "conector_claves.json"), "utf8")).not.toContain("pan");
  });

  it("con la base caída no se da por bueno, pero tampoco se tira el permiso: 503", async () => {
    const t = await conectar();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("SUPABASE_URL", "https://x.supabase.co"); vi.stubEnv("SUPABASE_SERVICE_KEY", "x");
    fetch.mockRejectedValue(new Error("sin base"));
    expect(await entra(t.access_token)).toBe(503);
    expect((await token.POST(pedir("/api/oauth/token", { form: { grant_type: "refresh_token", refresh_token: t.refresh_token, client_id: CLAUDE } }))).status).toBe(503);
  });

  it("lo caducado se borra en la pasada diaria; de más de diez conexiones, cae la más vieja", async () => {
    await conectar();
    const primera = (await store.listConexionesConector("nube"))[0].id;
    for (let i = 0; i < 10; i++) await conectar();
    const vivas = await store.listConexionesConector("nube");
    expect([vivas.length, vivas.some((c) => c.id === primera)]).toEqual([10, false]);
    await limpiezaDiaria({ forzar: true, ahora: Date.now() + 92 * DIA });
    expect([readFileSync(path.join(dir, "conector_claves.json"), "utf8"), readFileSync(path.join(dir, "conector_conexiones.json"), "utf8")]).toEqual(["{}", "{}"]);
  }, 60_000);
});

describe("el protocolo", () => {
  let t;
  beforeEach(async () => { t = await conectar(); });
  const crudo = async (cuerpo, cabeceras = {}) => { const r = await mcp.POST(pedir("/api/mcp", { authorization: `Bearer ${t.access_token}`, cuerpo, ...cabeceras })); return { status: r.status, d: r.status === 202 ? null : await r.json() }; };

  it("el de ahora: se presenta, y lo que no cuadra con las cabeceras se rechaza", async () => {
    expect((await rpc(t.access_token, "server/discover")).result).toMatchObject({ resultType: "complete", supportedVersions: VERSIONES, capabilities: { tools: {} }, ttlMs: expect.any(Number), cacheScope: "public" });
    expect((await rpc(t.access_token, "tools/list", {}, { "mcp-method": "tools/call" })).error.code).toBe(-32020);
    expect(await rpc(t.access_token, "tools/call", { name: "ver_tienda" }, { "mcp-name": "enviar_aviso" })).toMatchObject({ status: 400, error: { code: -32020 } });
    expect(await rpc(t.access_token, "resources/list")).toMatchObject({ status: 404, error: { code: -32601 } });
    const m = { "io.modelcontextprotocol/protocolVersion": "2099-01-01", "io.modelcontextprotocol/clientCapabilities": {} };
    expect(await crudo({ jsonrpc: "2.0", id: 1, method: "tools/list", params: { _meta: m } }, { "mcp-protocol-version": "2099-01-01", "mcp-method": "tools/list" }))
      .toMatchObject({ status: 400, d: { error: { code: -32022, data: { supported: VERSIONES, requested: "2099-01-01" } } } });
  });

  it("el de antes: saluda con initialize y sigue sin cabeceras nuevas", async () => {
    expect((await crudo({ jsonrpc: "2.0", id: 0, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "x", version: "1" } } })).d.result)
      .toMatchObject({ protocolVersion: "2025-06-18", serverInfo: { name: "fiddle" }, capabilities: { tools: {} } });
    expect((await crudo({ jsonrpc: "2.0", id: 0, method: "initialize", params: { protocolVersion: "1999-01-01" } })).d.result.protocolVersion).toBe("2025-11-25");
    expect((await crudo({ jsonrpc: "2.0", method: "notifications/initialized" })).status).toBe(202);
    const lista = (await crudo({ jsonrpc: "2.0", id: 1, method: "tools/list" }, { "mcp-protocol-version": "2025-06-18" })).d.result;
    expect([lista.tools.length, lista.resultType]).toEqual([HERRAMIENTAS.length, undefined]);
    expect((await crudo({ jsonrpc: "2.0", id: 2, method: "ping" })).d.result).toEqual({});
    expect((await crudo({ jsonrpc: "2.0", id: 1, method: "tools/list" }, { "mcp-protocol-version": "1999-01-01" })).status).toBe(400);
  });

  it("lo que no es una petición", async () => {
    expect((await crudo([{ jsonrpc: "2.0", id: 1, method: "ping" }])).status).toBe(400);
    expect((await crudo({ id: 1, method: "ping" })).status).toBe(400);
    expect((await mcp.POST(new NextRequest(`${BASE}/api/mcp`, { method: "POST", headers: { authorization: `Bearer ${t.access_token}` }, body: "{" }))).status).toBe(400);
    expect((await crudo({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "borrar_todo" } })).d.error.code).toBe(-32602);
    expect((await crudo({ x: "a".repeat(70_000) })).status).toBe(413);
  });

  it("cada herramienta dice qué es: nombre corto, título, y si lee o cambia", () => {
    for (const h of HERRAMIENTAS) {
      expect(h.name).toMatch(/^[a-z_]{3,64}$/);
      expect([h.name, Boolean(h.title), h.inputSchema.additionalProperties]).toEqual([h.name, true, false]);
      // Las que enseñan (ver_, preparar_) leen; las demás avisan de que cambian algo.
      expect([h.name, h.annotations.readOnlyHint, h.annotations.destructiveHint ?? false]).toEqual([h.name, /^(ver|preparar)_/.test(h.name), !/^(ver|preparar)_/.test(h.name)]);
      // En pantalla no se dice «sello» (CLAUDE.md), y Claude habla con el dueño con estas palabras.
      expect(JSON.stringify([h.title, h.description, h.inputSchema])).not.toMatch(/sello|cliente_id|serial/i);
    }
  });
});

describe("lo que ve", () => {
  it("cómo está la tienda y sus cuentas, sin nada de quién es cada cliente", async () => {
    const c = await cliente(1, { sellos: 3 });
    await cliente(2, { nombre: "Luis Gómez", movil: false });
    await store.guardarNota(c.serial, "viene con el perro");
    await store.addEventos([{ serial: c.serial, tipo: "sellar", mensaje: "Punto", negocio: "nube", actor: "caja" }]);
    // Un automático lleva el texto ya relleno, con el nombre de quien lo recibió.
    await store.crearCampana({ negocio: "nube", grupo: "auto:meta-premio", texto: "Ana, tu premio te espera", seriales: [c.serial] });
    await store.crearCampana({ negocio: "nube", grupo: "todos", texto: "Hoy 2x1", seriales: [c.serial] });
    const { access_token: a } = await conectar();
    const tienda = await usar(a, "ver_tienda"), cifras = await usar(a, "ver_cifras"), avisos = await usar(a, "ver_avisos");
    const n = await store.getNegocio("nube");
    expect(tienda).toMatchObject({ tienda: n.nombre, tarjeta: { tipo: "puntos", premios: [{ numero: 1, puntos: n.meta, premio: n.premio }], colores: { principal: n.tema.accent } }, plan: { nombre: "Pro", tarjetas_en_uso: 2 } });
    expect(cifras).toMatchObject({ clientes: 2, tarjeta_en_el_movil: { iphone: 1, android: 0 } });
    expect(avisos.ultimos).toEqual(expect.arrayContaining([expect.objectContaining({ automatico: true }), expect.objectContaining({ texto: "Hoy 2x1", lo_recibieron: 1 })]));
    const todo = JSON.stringify([tienda, cifras, avisos]);
    for (const suyo of ["Ana", "Luis", "perro", c.serial, `"${c.codigo}"`]) expect([suyo, todo.includes(suyo)]).toEqual([suyo, false]);
  });

  it("cada token, en su tienda: no hay cómo pedir la de otro", async () => {
    const [a, b] = [await conectar("nube"), await conectar("fade")];
    expect([(await usar(a.access_token, "ver_tienda")).tienda, (await usar(b.access_token, "ver_tienda")).tienda]).toEqual([(await store.getNegocio("nube")).nombre, (await store.getNegocio("fade")).nombre]);
    expect(await usar(a.access_token, "ver_tienda", { tienda: "fade" })).toContain("«tienda» no existe");
    for (const h of HERRAMIENTAS) expect(Object.keys(h.inputSchema.properties)).not.toEqual(expect.arrayContaining(["b", "slug", "tienda", "negocio"]));
  });
});

describe("cambiar la tarjeta", () => {
  let a;
  beforeEach(async () => { a = (await conectar()).access_token; });
  const cambio = { premios: [{ numero: 1, premio: "un café gratis" }], colores: { principal: "#1F4D3A" } };

  it("primero se enseña y no se toca nada; con la confirmación se guarda como en el panel", async () => {
    await cliente(1);
    const antes = await store.getNegocio("nube");
    const p = await usar(a, "preparar_tarjeta", cambio);
    expect(p).toMatchObject({ guardado: false, afecta_a: expect.stringContaining("1 cliente"), cambios: expect.arrayContaining([{ que: "Premio", antes: antes.premio, ahora: "un café gratis" }]) });
    expect(await store.getNegocio("nube")).toEqual(antes);
    expect(notificarNegocio).not.toHaveBeenCalled();

    const g = await usar(a, "guardar_tarjeta", { ...cambio, confirmacion: p.confirmacion });
    expect(g).toMatchObject({ guardado: true, premios: [{ premio: "un café gratis" }], colores: { principal: "#1f4d3a" } });
    expect(await store.getNegocio("nube")).toMatchObject({ premio: "un café gratis", meta: antes.meta, tema: { accent: "#1f4d3a", cardBg: antes.tema.cardBg } });
    expect(notificarNegocio).toHaveBeenCalledTimes(1);
    expect(await store.listAuditoria("nube")).toEqual(expect.arrayContaining([expect.objectContaining({ usuario: "nube", rol: "manager", accion: "config", detalle: expect.stringContaining("por Claude") })]));
  });

  it("la confirmación: una vez, unos minutos, ese contenido, esa conexión y esa herramienta", async () => {
    const p = async () => (await usar(a, "preparar_tarjeta", cambio)).confirmacion;
    const guardar = (confirmacion, c = cambio, con = a) => usar(con, "guardar_tarjeta", { ...c, confirmacion });
    const mal = async (r, que) => { expect(await r).toEqual(expect.stringContaining(que)); expect((await store.getNegocio("nube")).premio).not.toMatch(/gratis de más|un café/); };
    await mal(guardar("ok_inventada"), "no existe");
    await mal(guardar(await p(), { ...cambio, premios: [{ numero: 1, premio: "café gratis de más" }] }), "no es lo que se enseñó");
    await mal(guardar(await p(), cambio, (await conectar()).access_token), "no existe"); // otra conexión de la MISMA tienda
    await mal(guardar(await p(), cambio, (await conectar("fade")).access_token), "no existe");
    await mal(usar(a, "enviar_aviso", { para: "todos", texto: "Hola", confirmacion: await p() }), "no existe");
    // Alguien la tocó en el panel entre medias.
    const id = await p();
    await store.saveNegocio("nube", { tema: { accent: "#000000" } });
    await mal(guardar(id), "ha cambiado");
    const otro = await p();
    vi.useFakeTimers({ now: Date.now() + 11 * MIN, toFake: ["Date"] });
    await mal(guardar(otro), "caducado");
    vi.useRealTimers();
    // Y dos a la vez: solo una pasa.
    const buena = await p();
    const dos = await Promise.all([guardar(buena), guardar(buena)]);
    expect(dos.filter((x) => x.guardado).length).toBe(1);
    // Usada, aunque la tarjeta vuelva a como estaba.
    await store.saveNegocio("nube", { premio: "otro", tema: { accent: "#000000" } });
    expect(await guardar(buena)).toContain("ya se usó");
  });

  it("subir o bajar los puntos dice a cuántos les cambia, y el regalo nunca llena la cartilla", async () => {
    const n = await store.saveNegocio("nube", { meta: 8, regalo: 4 });
    expect(n.meta).toBe(8);
    await cliente(1, { sellos: 5 }); await cliente(2, { sellos: 8 }); await cliente(3, { sellos: 1 });
    const c = { premios: [{ numero: 1, puntos: 4 }] };
    const p = await usar(a, "preparar_tarjeta", c);
    expect(p.ojo).toEqual([expect.stringMatching(/^1 cliente pasará a tener el premio listo/)]);
    expect(p.cambios).toContainEqual({ que: "Puntos de regalo al empezar", antes: 4, ahora: 3 });
    await usar(a, "guardar_tarjeta", { ...c, confirmacion: p.confirmacion });
    expect((await store.getNegocio("nube")).regalos.at(-1).n).toBe(3);
    expect((await usar(a, "preparar_tarjeta", { premios: [{ numero: 1, puntos: 10 }] })).ojo).toEqual([expect.stringMatching(/2 clientes que ya tenían el premio listo dejarán/)]);
  });

  it("con dos cartillas toca solo la que se dice", async () => {
    await store.saveNegocio("nube", { cartillas: [{ nombre: "Cookies", marca: "galleta", meta: 8, premio: "cookie", modo: "relleno" }, { nombre: "Cafés", marca: "taza", meta: 8, premio: "café" }] });
    const c = { premios: [{ numero: 2, premio: "café con leche", puntos: 6 }] };
    await usar(a, "guardar_tarjeta", { ...c, confirmacion: (await usar(a, "preparar_tarjeta", c)).confirmacion });
    expect((await store.getNegocio("nube")).cartillas).toMatchObject([{ nombre: "Cookies", meta: 8, premio: "cookie", modo: "relleno" }, { nombre: "Cafés", marca: "taza", meta: 6, premio: "café con leche" }]);
    expect(await usar(a, "preparar_tarjeta", { premios: [{ numero: 3, premio: "x" }] })).toContain("el número 3 no existe");
    expect(await usar(a, "preparar_tarjeta", { premios: [{ numero: 1, puntos: 30 }] })).toContain("20 puntos");
  });

  it("lo que no vale se explica y no llega a la tarjeta", async () => {
    for (const [args, que] of [
      [{}, "No hay nada que cambiar"], [{ colores: { principal: "rojo" } }, "#rrggbb"], [{ colores: { principal: "#fff\"onload=" } }, "#rrggbb"], [{ colores: { otro: "#ffffff" } }, "«otro» no existe"],
      [{ nombre: "x".repeat(61) }, "como mucho 60"], [{ nombre: "Bar\nPepe" }, "en una línea"], [{ nombre: "Bar\u202ePepe" }, "invisibles"], [{ premios: [{ numero: 1, puntos: 0 }] }, "de 1 a 50"],
      [{ logo: "x" }, "«logo» no existe"], [{ brief: "x" }, "no existe"], [{ plan: "pro" }, "no existe"], [{ premios: [{ numero: 1, nombre: "Cafés" }] }, "una sola cartilla"],
    ]) expect([args, await usar(a, "preparar_tarjeta", args)]).toEqual([args, expect.stringContaining(que)]);
    expect((await usar(a, "preparar_tarjeta", { colores: { fondo: "#ffffff", texto: "#fefefe" } })).ojo[0]).toContain("casi no se lee");
  });

  it("quitar la promo va en los mismos dos pasos", async () => {
    await store.saveNegocio("nube", { promo: "Hoy 2x1" });
    const p = await usar(a, "preparar_tarjeta", { quitar_promo: true });
    expect(p.cambios).toEqual([{ que: "Promo", antes: "Hoy 2x1", ahora: null }]);
    await usar(a, "guardar_tarjeta", { quitar_promo: true, confirmacion: p.confirmacion });
    expect((await store.getNegocio("nube")).promo).toBeNull();
    expect(notificarNegocio).toHaveBeenCalledWith(expect.anything(), { cartilla: true, promo: true });
  });
});

describe("el horario", () => {
  it("cambia los días que se dicen y deja los demás", async () => {
    const { access_token: a } = await conectar("delicanteria");
    const antes = (await store.getNegocio("delicanteria")).horario;
    const r = await usar(a, "cambiar_horario", { dias: [{ dia: "sábado", tramos: [{ abre: "08:30", cierra: "15:00" }] }, { dia: "lunes", tramos: [] }], cerrar_fechas: ["2030-08-15"] });
    expect(r).toMatchObject({ guardado: true, ahora: expect.stringContaining("S 8:30–15:00"), fechas_cerradas: expect.arrayContaining(["2030-08-15"]) });
    const ahora = (await store.getNegocio("delicanteria")).horario;
    expect([ahora.semana[5], ahora.semana[0], ahora.semana[1], ahora.zona]).toEqual([[{ abre: "08:30", cierra: "15:00" }], null, antes.semana[1], antes.zona]);
    expect(ahora.cerrados).toEqual(expect.arrayContaining(antes.cerrados));
    await usar(a, "cambiar_horario", { abrir_fechas: ["2030-08-15"] });
    expect((await store.getNegocio("delicanteria")).horario.cerrados).not.toContain("2030-08-15");
    expect(notificarNegocio).not.toHaveBeenCalled();
  });

  it("lo que no cuadra se pregunta, no se adivina", async () => {
    const { access_token: a } = await conectar();
    const t = (abre, cierra) => ({ abre, cierra });
    for (const [args, que] of [
      [{}, "Di qué cambia"], [{ dias: [{ dia: "lunes", tramos: [t("20:00", "09:00")] }] }, "después de la de abrir"], [{ dias: [{ dia: "lunes", tramos: [t("09:00", "14:00"), t("13:00", "20:00")] }] }, "se pisan"],
      [{ dias: [{ dia: "lunes", tramos: [] }, { dia: "lunes", tramos: [] }] }, "una sola vez"], [{ cerrar_fechas: ["2030-02-30"] }, "no es una fecha"], [{ cerrar_fechas: ["2020-01-01"] }, "ya ha pasado"],
      [{ dias: [{ dia: "monday", tramos: [] }] }, "uno de: lunes"], [{ dias: [{ dia: "lunes", tramos: [t("9", "14:00")] }] }, "09:00"],
    ]) expect([args, await usar(a, "cambiar_horario", args)]).toEqual([args, expect.stringContaining(que)]);
  });
});

describe("los avisos", () => {
  let a;
  beforeEach(async () => { a = (await conectar("delicanteria")).access_token; });
  const abierta = () => vi.useFakeTimers({ now: new Date("2027-02-09T10:00:00Z"), toFake: ["Date"] }); // martes, 11:00 en la tienda
  const de = (k, o) => cliente(k, { negocio: "delicanteria", ...o });

  it("la vista previa cuenta lo mismo que luego se manda, y no manda nada", async () => {
    await de(1); await de(2); await de(3, { movil: false }); const cuatro = await de(4);
    await store.guardarPromos(cuatro.serial, false);
    const aviso = { para: "todos_un_dia", texto: "Esta tarde está tranquilo" };
    const p = await usar(a, "preparar_aviso", aviso);
    expect(p).toMatchObject({ enviado: false, le_llega_a: 2, de: 4, a_los_demas_no: { sin_la_tarjeta_en_el_movil: 1, no_quieren_promos: 1 } });
    expect(avisarSeriales).not.toHaveBeenCalled();
    expect(await usar(a, "enviar_aviso", { ...aviso, confirmacion: p.confirmacion })).toMatchObject({ enviado: true, les_llega_a: 2 });
    expect(avisarSeriales).toHaveBeenCalledTimes(1);
    expect(await usar(a, "enviar_aviso", { ...aviso, confirmacion: p.confirmacion })).toContain("ya se usó");
    expect(avisarSeriales).toHaveBeenCalledTimes(1);
    // La pausa de la tienda vale igual que en el panel.
    expect(await usar(a, "preparar_aviso", { ...aviso, texto: "Otra vez" })).toContain("hace poco");
    expect(await store.listAuditoria("delicanteria")).toEqual(expect.arrayContaining([expect.objectContaining({ accion: "aviso", detalle: "momento · por Claude" })]));
  });

  it("a todos es la promo de la tienda: dice a cuál sustituye", async () => {
    await de(1);
    await store.saveNegocio("delicanteria", { promo: "La de antes" });
    const aviso = { para: "todos", texto: "2x1 en cookies" };
    const p = await usar(a, "preparar_aviso", aviso);
    expect(p).toMatchObject({ le_llega_a: 1, sustituye_a: "La de antes" });
    expect(await usar(a, "enviar_aviso", { ...aviso, para: "nuevos", confirmacion: p.confirmacion })).toContain("no es lo que se enseñó");
    await usar(a, "enviar_aviso", { ...aviso, confirmacion: p.confirmacion });
    expect((await store.getNegocio("delicanteria")).promo).toBe("2x1 en cookies");
  });

  it("a una hora: queda esperando, sale en ver_avisos y se puede cancelar", async () => {
    await de(1);
    abierta();
    // Los tokens de arriba son de otro día: aquí, uno de hoy.
    a = (await conectar("delicanteria")).access_token;
    const aviso = { para: "todos_un_dia", texto: "Merienda", dia: "hoy", hora: "17:00" };
    expect(await usar(a, "preparar_aviso", aviso)).toContain("reloj de los avisos");
    await store.registrarIntento(CLAVE_RELOJ);
    for (const [mal, que] of [[{ hora: "23:00" }, "de 11:15 a 18:15"], [{ hora: "17:07" }, "cada 15 minutos"], [{ hora: undefined }, "dia y hora"]]) expect(await usar(a, "preparar_aviso", { ...aviso, ...mal })).toContain(que);
    const p = await usar(a, "preparar_aviso", aviso);
    expect(p.cuando).toBe("hoy a las 17:00");
    expect(await usar(a, "enviar_aviso", { ...aviso, hora: "17:15", confirmacion: p.confirmacion })).toContain("no es lo que se enseñó");
    const e = await usar(a, "enviar_aviso", { ...aviso, confirmacion: p.confirmacion });
    expect([e.programado, avisarSeriales.mock.calls.length]).toEqual([true, 0]);
    expect((await usar(a, "ver_avisos")).esperando_su_hora).toEqual([{ id: e.id, cuando: "hoy a las 17:00", para: "todos_un_dia", texto: "Merienda" }]);
    expect(await usar(a, "cancelar_aviso", { id: e.id })).toMatchObject({ cancelado: true });
    expect(await usar(a, "cancelar_aviso", { id: e.id })).toContain("ya no está");
    // Lo que el reloj tiene que quitar no es un aviso que se cancele.
    await store.saveNegocio("delicanteria", { enviosProgramados: [{ id: "env-x", accion: "retirar", texto: "x", seriales: [], cuando: new Date(Date.now() + DIA).toISOString() }] });
    expect(await usar(a, "cancelar_aviso", { id: "env-x" })).toContain("ya no está");
  });

  it("al pasar a Básico se queda parado sin cortarse, y al volver sigue igual", async () => {
    await store.saveNegocio("delicanteria", { plan: "basico" });
    for (const h of HERRAMIENTAS.filter((x) => !x.inputSchema.required)) expect([h.name, await usar(a, h.name, {})]).toEqual([h.name, expect.stringContaining("ya no lleva el conector")]);
    expect(await usar(a, "enviar_aviso", { para: "todos", texto: "Hola", confirmacion: "x" })).toContain("ya no lleva el conector");
    await store.saveNegocio("delicanteria", { plan: "pro" });
    expect((await usar(a, "ver_tienda")).tienda).toBeTruthy();
  });

  it("el plan manda igual que en el panel", async () => {
    // Que Básico lo llevara lo puede decidir el admin en Planes: aquí, para mirar lo demás.
    const { PLANES_DE_PARTIDA: P } = await import("@/lib/planes");
    await store.guardarPlanes({ ...P, basico: { ...P.basico, funciones: { ...P.basico.funciones, claude: true } } });
    await store.saveNegocio("delicanteria", { plan: "basico" });
    await de(1);
    expect(await usar(a, "preparar_aviso", { para: "nuevos", texto: "Hola" })).toContain("no van en tu plan");
    expect(await usar(a, "preparar_aviso", { para: "todos", texto: "Hola" })).toMatchObject({ le_llega_a: 1 });
    expect((await usar(a, "ver_avisos")).se_puede_escribir_a.map((x) => x.para)).toEqual(["todos", "todos_un_dia"]);
    expect((await usar(a, "ver_cifras")).grupos).toBeUndefined();
  });

  it("nada de llaves sin rellenar, ni más largo de lo que cabe, ni a nadie", async () => {
    await de(1);
    for (const [args, que] of [
      [{ para: "todos", texto: "Hola {nombre}" }, "llaves"], [{ para: "nuevos", texto: "x".repeat(121) }, "caben 120"], [{ para: "todos", texto: "   " }, "vacío"],
      [{ para: "campeones", texto: "Hola" }, "no hay nadie"], [{ para: "ana", texto: "Hola" }, "uno de: todos"],
    ]) expect([args, await usar(a, "preparar_aviso", args)]).toEqual([args, expect.stringContaining(que)]);
  });

  it("un modelo dando vueltas se para solo", async () => {
    for (let i = 0; i < 30; i++) await usar(a, "cancelar_aviso", { id: "x" });
    expect(await usar(a, "cancelar_aviso", { id: "x" })).toContain("30 cambios en una hora");
    expect((await usar(a, "ver_tienda")).tienda).toBeTruthy();
  });
});
