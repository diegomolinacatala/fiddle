import { firmarTexto, verificarTexto } from "../auth";

// ============================================================================
// QUIÉN PUEDE PEDIR ENTRAR: Claude y nadie más
// ----------------------------------------------------------------------------
// En OAuth, quien pide permiso se identifica con un `client_id` y dice a qué dirección quiere
// que se le devuelva al dueño con el código. El ataque de siempre es registrar un programa
// que se llame «Claude» y devuelva a otra web: el dueño dice que sí y otro entra en su tienda.
// Por eso aquí la lista de direcciones es NUESTRA (`destinoPermitido`), diga lo que diga quien
// se registra: las de Claude (la web, el ordenador y el móvil usan la misma) y un programa del
// propio ordenador (Claude Code), que no puede devolver el código a nadie de fuera.
//
// Dos maneras de identificarse, las dos que usa Claude (https://claude.com/docs/connectors/building/authentication):
//   - Su ficha publicada (CIMD): el client_id es una URL suya y la leemos de ahí. Solo de sus
//     dominios: bajar la URL que diga cualquiera convertiría el servidor en un proxy.
//   - Registrarse (DCR). No guardamos nada: el client_id que damos ES la ficha, firmada. Así
//     nadie llena una tabla pidiendo registros. El nombre que ponga no se enseña: no vale nada.
// ============================================================================

export const DESTINOS_DE_CLAUDE = ["https://claude.ai/api/mcp/auth_callback", "https://claude.com/api/mcp/auth_callback"];
const HOSTS_DE_CLAUDE = ["claude.ai", "claude.com"];
const LOCALES = ["localhost", "127.0.0.1", "[::1]"];

// Lo que dicen hoy sus fichas (28-12-2026), por si no se pueden bajar en ese momento: que el
// dueño no se quede sin entrar porque la web de Claude tarde.
const FICHAS_CONOCIDAS = {
  "https://claude.ai/oauth/mcp-oauth-client-metadata": ["https://claude.ai/api/mcp/auth_callback"],
  "https://claude.ai/oauth/claude-code-client-metadata": ["http://localhost/callback", "http://127.0.0.1/callback"],
};

const PREFIJO = "conector~cliente~"; // con «~»: lo firmado para otra cosa (sesiones, códigos) nunca empieza así
const DIAS_REGISTRO = 365;
const MAX_URL = 500;
const MAX_FICHA = 20_000;
const MINUTOS_CACHE = 5;

const b64 = (o) => Buffer.from(JSON.stringify(o), "utf8").toString("base64url");
const deB64 = (t) => JSON.parse(Buffer.from(t, "base64url").toString("utf8"));

function comoUrl(texto) {
  if (typeof texto !== "string" || !texto || texto.length > MAX_URL) return null;
  try {
    const u = new URL(texto);
    return u.username || u.password || u.hash || texto.includes("#") ? null : u;
  } catch {
    return null;
  }
}

/** ¿Es una dirección de este mismo ordenador? */
export const esLocal = (uri) => {
  const u = comoUrl(uri);
  return Boolean(u) && u.protocol === "http:" && LOCALES.includes(u.hostname);
};

/** ¿Podemos devolver ahí al dueño con su código? La única lista que cuenta. */
export const destinoPermitido = (uri) => DESTINOS_DE_CLAUDE.includes(uri) || esLocal(uri);

/** El sitio al que vuelve, para enseñarlo: «claude.ai», «localhost». */
export const hostDe = (uri) => comoUrl(uri)?.hostname ?? "";

/**
 * ¿Es una de las registradas? Letra por letra. Las del propio ordenador, sin mirar el puerto:
 * Claude Code abre uno distinto cada vez (RFC 8252, 7.3).
 */
export function mismaDireccion(registrada, pedida) {
  if (registrada === pedida) return true;
  if (!esLocal(registrada) || !esLocal(pedida)) return false;
  const [a, b] = [comoUrl(registrada), comoUrl(pedida)];
  return a.hostname === b.hostname && a.pathname === b.pathname && a.search === b.search;
}

// ------------------------------------------------- la ficha publicada (CIMD)
const fichas = new Map(); // url -> { direcciones, hasta }

const esFichaDeClaude = (id) => {
  const u = comoUrl(id);
  return Boolean(u) && u.protocol === "https:" && !u.port && !u.search && HOSTS_DE_CLAUDE.includes(u.hostname) && u.pathname.startsWith("/oauth/");
};

async function leerFicha(id, ahora) {
  const guardada = fichas.get(id);
  if (guardada && guardada.hasta > ahora) return guardada.direcciones;
  let direcciones = null;
  try {
    // Sin seguir redirecciones y con poco tiempo: el dueño está esperando la pantalla.
    const r = await fetch(id, { redirect: "error", cache: "no-store", headers: { Accept: "application/json" }, signal: AbortSignal.timeout(4000) });
    const texto = r.ok ? await r.text() : "";
    if (texto && texto.length <= MAX_FICHA) {
      const d = JSON.parse(texto);
      if (d?.client_id === id && Array.isArray(d.redirect_uris)) direcciones = d.redirect_uris.filter((x) => typeof x === "string");
    }
  } catch (e) {
    console.warn(`[conector] no se pudo leer la ficha ${id}:`, e?.message || e);
  }
  direcciones ??= FICHAS_CONOCIDAS[id] ?? null;
  // Solo entran URL de /oauth/ de Claude, pero que nadie la haga crecer inventando.
  if (fichas.size > 20) fichas.clear();
  if (direcciones) fichas.set(id, { direcciones, hasta: ahora + MINUTOS_CACHE * 60_000 });
  return direcciones;
}

// ------------------------------------------------- registrarse (DCR, RFC 7591)
/**
 * El alta de un programa. Devuelve su ficha con el client_id, o el error en el formato de la RFC.
 * @returns {Promise<{ficha:object} | {error:string, error_description:string}>}
 */
export async function registrarCliente(cuerpo, ahora = Date.now()) {
  const pedidas = cuerpo && typeof cuerpo === "object" ? cuerpo.redirect_uris : null;
  if (!Array.isArray(pedidas) || !pedidas.length || pedidas.length > 10) {
    return { error: "invalid_client_metadata", error_description: "redirect_uris: entre 1 y 10 direcciones" };
  }
  if (!pedidas.every(destinoPermitido)) {
    return { error: "invalid_redirect_uri", error_description: "Solo se admite Claude (claude.ai) o un programa de este ordenador (localhost)" };
  }
  const id = await firmarTexto(`${PREFIJO}${b64({ d: pedidas })}`, ahora + DIAS_REGISTRO * 24 * 60 * 60 * 1000);
  return {
    ficha: {
      client_id: id,
      client_id_issued_at: Math.floor(ahora / 1000),
      redirect_uris: pedidas,
      token_endpoint_auth_method: "none",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      ...(typeof cuerpo.client_name === "string" ? { client_name: cuerpo.client_name.slice(0, 80) } : {}),
    },
  };
}

/**
 * Las direcciones registradas de un `client_id`, o null si no lo conocemos.
 * @returns {Promise<string[]|null>}
 */
export async function direccionesDeCliente(id, ahora = Date.now()) {
  if (typeof id !== "string" || !id || id.length > 8000) return null;
  if (id.startsWith(PREFIJO)) {
    const texto = await verificarTexto(id, ahora);
    try {
      return texto?.startsWith(PREFIJO) ? deB64(texto.slice(PREFIJO.length)).d : null;
    } catch {
      return null;
    }
  }
  return esFichaDeClaude(id) ? leerFicha(id, ahora) : null;
}

/** Solo tests: olvidar las fichas leídas. */
export const olvidarFichas = () => fichas.clear();
