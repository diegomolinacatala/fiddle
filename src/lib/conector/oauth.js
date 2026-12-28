import { createHash, randomBytes, randomUUID } from "node:crypto";
import { firmarTexto, verificarTexto, igualSeguro, usuarioDe } from "../auth";
import {
  crearConexionConector, getConexionConector, listConexionesConector, marcarConexionesConector,
  crearClavesConector, getClaveConector, gastarClaveConector, getAcceso, getNegocio,
} from "../store";
import { cortadaPor } from "../sesionVigente";
import { auditar } from "../auditoria";
import { urlWeb } from "../url";
import { destinoPermitido, direccionesDeCliente, hostDe, mismaDireccion } from "./clientes";

// ============================================================================
// DEJAR ENTRAR A CLAUDE EN UNA TIENDA (OAuth 2.1 con PKCE, docs/CONECTOR.md)
// ----------------------------------------------------------------------------
// Fiddle hace los dos papeles: el que da los permisos (/conectar, /api/oauth/*) y el que los
// comprueba (/api/mcp). El camino:
//
//   1. Claude abre /conectar con quién es, a dónde vuelve y un RETO (la huella de un secreto suyo).
//   2. El dueño entra con SU cuenta (la caja y el admin no pueden) y dice que sí. Vuelve a Claude
//      con un código de un solo uso.
//   3. Claude cambia el código, enseñando el secreto del reto, por dos tokens: uno corto para
//      trabajar y otro para pedir más.
//
// LO QUE MANDA AQUÍ
//   - Un permiso es de UNA tienda y de UNA dirección (`recurso`): no vale en otra.
//   - En la base solo hay huellas (sha256): quien lea la tabla no puede entrar.
//   - El permiso tiene fecha, como una sesión (lib/sesionVigente.js): si el dueño cambia la
//     contraseña o cierra las sesiones después, o la tienda se archiva o se borra, deja de valer.
//     Y al revés que la sesión, si la base no contesta NO se da por bueno: nadie se queda sin
//     cobrar por eso.
//   - El token de pedir más se cambia en cada uso. Si vuelve uno ya usado, alguien lo tiene de
//     más: se corta la conexión entera (salvo en los primeros segundos: es Claude repitiendo la
//     petición porque no le llegó la respuesta).
// ============================================================================

export const ALCANCE = "tienda";
export const MINUTOS_CODIGO = 2;
export const MINUTOS_ACCESO = 60;
/** Lo que dura un permiso sin volver a pedirlo. Como mucho lo que una sesión del panel (MAX_SESION_MS). */
export const DIAS_CONEXION = 90;
export const SEGUNDOS_REPETIR = 60;
export const MAX_CONEXIONES = 10;
const MINUTOS_PETICION = 15; // lo que puede estar el dueño mirando la pantalla de /conectar
const MIN = 60 * 1000;
const PREFIJO_PETICION = "conector~peticion~";

/** Quién da los permisos (`issuer`) y para qué dirección valen (`resource`): la misma web. */
export const emisor = () => urlWeb();
export const recurso = () => `${urlWeb()}/api/mcp`;

const huella = (secreto) => createHash("sha256").update(secreto).digest("hex");
const secretoNuevo = (tipo) => `fiddle_${tipo}_${randomBytes(32).toString("base64url")}`;
const iso = (ms) => new Date(ms).toISOString();
const vencida = (fila, ahora) => !(Date.parse(fila.caduca) > ahora);
/** El dueño de una tienda, con la forma de una sesión: para `auditar` y para `cortadaPor`. */
const comoDueno = (slug) => ({ negocio: slug, rol: "manager", usuario: usuarioDe(slug, "manager") });

// ---------------------------------------------------------- lo que se publica
export const fichaDelRecurso = () => ({
  resource: recurso(),
  authorization_servers: [emisor()],
  scopes_supported: [ALCANCE],
  bearer_methods_supported: ["header"],
  resource_name: "Fiddle",
});

export const fichaDelEmisor = () => ({
  issuer: emisor(),
  authorization_endpoint: `${emisor()}/conectar`,
  token_endpoint: `${emisor()}/api/oauth/token`,
  registration_endpoint: `${emisor()}/api/oauth/registro`,
  revocation_endpoint: `${emisor()}/api/oauth/revocar`,
  response_types_supported: ["code"],
  response_modes_supported: ["query"],
  grant_types_supported: ["authorization_code", "refresh_token"],
  token_endpoint_auth_methods_supported: ["none"],
  revocation_endpoint_auth_methods_supported: ["none"],
  code_challenge_methods_supported: ["S256"],
  scopes_supported: [ALCANCE],
  client_id_metadata_document_supported: true,
  authorization_response_iss_parameter_supported: true,
});

/** Lo que dice un 401 de /api/mcp: dónde se pide permiso. Sin esto Claude no sabe empezar. */
export const cabeceraSinPermiso = (caducado = false) =>
  `Bearer resource_metadata="${emisor()}/.well-known/oauth-protected-resource/api/mcp", scope="${ALCANCE}"${caducado ? ', error="invalid_token", error_description="El permiso ha caducado o se ha cortado"' : ""}`;

/** ¿Es nuestra dirección? Sin mirar mayúsculas del dominio ni la barra final. Sin decir nada, la nuestra: solo hay una. */
export function esNuestroRecurso(valor) {
  if (valor === null || valor === undefined || valor === "") return true;
  try {
    const u = new URL(valor);
    return !u.hash && !u.search && `${u.origin}${u.pathname}`.replace(/\/+$/, "") === recurso();
  } catch {
    return false;
  }
}

// ---------------------------------------------------------- pedir permiso
/** La vuelta a Claude con el resultado. `iss` dice que la respuesta es nuestra (RFC 9207). */
function vuelta(direccion, datos) {
  const u = new URL(direccion);
  for (const [k, v] of Object.entries({ ...datos, iss: emisor() })) if (v !== null && v !== undefined) u.searchParams.set(k, v);
  return u.toString();
}

const RETO = /^[A-Za-z0-9_-]{43}$/; // sha256 en base64url

/**
 * Lo que trae /conectar en la URL, comprobado.
 *   { problema }   no se sabe quién pide o a dónde volver: se dice aquí, nunca se redirige
 *   { ir }         se sabe a dónde volver, pero lo que pide no vale: vuelve con el error
 *   { peticion }   todo en orden: falta que el dueño diga que sí
 * @param {Record<string, string|string[]|undefined>} q
 */
export async function leerPeticion(q, ahora = Date.now()) {
  const claves = ["client_id", "redirect_uri", "response_type", "code_challenge", "code_challenge_method", "state", "scope", "resource"];
  if (claves.some((k) => Array.isArray(q[k]))) return { problema: "repetido" };
  const direcciones = await direccionesDeCliente(q.client_id, ahora);
  if (!direcciones) return { problema: "cliente" };
  const destino = q.redirect_uri;
  if (typeof destino !== "string" || !destinoPermitido(destino) || !direcciones.some((d) => mismaDireccion(d, destino))) return { problema: "destino" };

  const estado = q.state || null;
  if (estado && estado.length > 4096) return { problema: "destino" };
  const mal = (error, error_description) => ({ ir: vuelta(destino, { error, error_description, state: estado }) });
  if (q.response_type !== "code") return mal("unsupported_response_type", "Solo response_type=code");
  if (!RETO.test(q.code_challenge || "") || q.code_challenge_method !== "S256") return mal("invalid_request", "Falta PKCE con S256");
  if (!esNuestroRecurso(q.resource)) return mal("invalid_target", `Solo ${recurso()}`);
  return { peticion: { cliente: q.client_id, destino, estado, reto: q.code_challenge } };
}

/**
 * La petición que se enseña al dueño, firmada y atada a SU sesión: es lo que manda el botón
 * de «Permitir». Otra web no puede fabricarla, y la de un dueño no vale con la sesión de otro.
 */
export const firmarPeticion = (peticion, sesion, ahora = Date.now()) =>
  firmarTexto(`${PREFIJO_PETICION}${Buffer.from(JSON.stringify({ ...peticion, n: sesion.negocio, i: sesion.iat }), "utf8").toString("base64url")}`, ahora + MINUTOS_PETICION * MIN);

/** Lo contrario, o null si no es de esa sesión, está tocada o ha caducado. */
export async function abrirPeticion(texto, sesion, ahora = Date.now()) {
  if (typeof texto !== "string" || !texto.startsWith(PREFIJO_PETICION)) return null;
  const claro = await verificarTexto(texto, ahora);
  if (!claro) return null;
  try {
    const { n, i, ...peticion } = JSON.parse(Buffer.from(claro.slice(PREFIJO_PETICION.length), "base64url").toString("utf8"));
    return n === sesion.negocio && i === sesion.iat ? peticion : null;
  } catch {
    return null;
  }
}

/** El dueño dice que sí: un código de un solo uso y a dónde llevarlo. */
export async function permitir(peticion, sesion, ahora = Date.now()) {
  const codigo = secretoNuevo("codigo");
  await crearClavesConector([{
    huella: huella(codigo), tipo: "codigo", negocio: sesion.negocio,
    // La conexión nace al cambiar el código, pero ya tiene id: si el código vuelve a aparecer, se sabe cuál cortar.
    conexion: randomUUID(),
    datos: { cliente: peticion.cliente, destino: peticion.destino, reto: peticion.reto, recurso: recurso() },
    creado: iso(ahora), caduca: iso(ahora + MINUTOS_CODIGO * MIN),
  }]);
  return vuelta(peticion.destino, { code: codigo, state: peticion.estado });
}

/** Dice que no: se vuelve a Claude a decírselo. */
export const negar = (peticion) => vuelta(peticion.destino, { error: "access_denied", error_description: "El dueño no ha dado permiso", state: peticion.estado });

// ---------------------------------------------------------- los tokens
const malo = (error, error_description) => ({ error, error_description });
const noVale = (por) => malo("invalid_grant", por);

/** La tienda y la contraseña de su dueño. Lanza si la base no contesta: no se da por bueno. */
const leerTienda = (slug) => Promise.all([getNegocio(slug), getAcceso(comoDueno(slug).usuario)]);

/** ¿Sigue en pie el permiso? Ni cortado, ni caducado, ni anterior a un cambio de contraseña. */
const enPie = (conexion, [tienda, acceso], ahora) => Boolean(conexion) && Boolean(tienda) && !conexion.revocado && !vencida(conexion, ahora)
  && conexion.recurso === recurso() && !cortadaPor({ ...comoDueno(conexion.negocio), iat: Date.parse(conexion.creado) }, acceso, tienda);

async function darTokens(conexion, ahora) {
  const [acceso, refresco] = [secretoNuevo("acceso"), secretoNuevo("refresco")];
  const fin = Date.parse(conexion.caduca);
  const hasta = Math.min(ahora + MINUTOS_ACCESO * MIN, fin);
  const comun = { negocio: conexion.negocio, conexion: conexion.id, creado: iso(ahora) };
  await crearClavesConector([
    { ...comun, huella: huella(acceso), tipo: "acceso", caduca: iso(hasta) },
    { ...comun, huella: huella(refresco), tipo: "refresco", caduca: iso(fin) },
  ]);
  return { access_token: acceso, token_type: "Bearer", expires_in: Math.floor((hasta - ahora) / 1000), refresh_token: refresco, scope: ALCANCE };
}

async function cortar(id, slug, por) {
  await marcarConexionesConector([id], { revocado: iso(Date.now()) });
  await auditar(comoDueno(slug), slug, "conector", por);
}

async function cambiarCodigo({ code, redirect_uri, client_id, code_verifier }, ahora) {
  const fila = typeof code === "string" ? await getClaveConector(huella(code)) : null;
  if (!fila || fila.tipo !== "codigo") return noVale("Ese código no existe");
  const { cliente, destino, reto, recurso: para } = fila.datos;
  // Usado dos veces: alguien más lo tiene. Lo que salió de él, fuera.
  if (fila.usado) {
    await cortar(fila.conexion, fila.negocio, "cortada: código repetido");
    return noVale("Ese código ya se ha usado");
  }
  if (vencida(fila, ahora)) return noVale("Ese código ha caducado");
  // OAuth 2.1 ya no pide repetir redirect_uri aquí; si viene, tiene que ser la misma.
  if (client_id !== cliente || (redirect_uri !== undefined && redirect_uri !== destino)) return noVale("El código es de otra petición");
  if (typeof code_verifier !== "string" || !/^[A-Za-z0-9\-._~]{43,128}$/.test(code_verifier)
    || !igualSeguro(createHash("sha256").update(code_verifier).digest("base64url"), reto)) return noVale("El code_verifier no es el de esa petición");

  // `creado` es cuando el dueño dijo que sí: si cambió la contraseña entre medias, ya no vale.
  const conexion = {
    id: fila.conexion, negocio: fila.negocio, usuario: usuarioDe(fila.negocio, "manager"), cliente, destino: hostDe(destino), recurso: para,
    creado: iso(Date.parse(fila.creado)), caduca: iso(Date.parse(fila.creado) + DIAS_CONEXION * 24 * 60 * MIN),
  };
  if (!enPie(conexion, await leerTienda(fila.negocio), ahora)) return noVale("El permiso ya no vale: vuelve a conectar");
  if (!(await gastarClaveConector(fila.huella))) return noVale("Ese código ya se ha usado");
  // Que no crezca sin fin: de más, se corta la más vieja.
  const viejas = (await listConexionesConector(fila.negocio, ahora)).slice(MAX_CONEXIONES - 1).map((c) => c.id);
  await marcarConexionesConector(viejas, { revocado: iso(ahora) });
  await crearConexionConector(conexion);
  await auditar(comoDueno(fila.negocio), fila.negocio, "conector", `conectada desde ${conexion.destino}`);
  return darTokens(conexion, ahora);
}

async function renovar({ refresh_token, client_id }, ahora) {
  const fila = typeof refresh_token === "string" ? await getClaveConector(huella(refresh_token)) : null;
  if (!fila || fila.tipo !== "refresco" || vencida(fila, ahora)) return noVale("Ese token no vale: vuelve a conectar");
  const [conexion, tienda] = await Promise.all([getConexionConector(fila.conexion), leerTienda(fila.negocio)]);
  if (!enPie(conexion, tienda, ahora) || client_id !== conexion.cliente) return noVale("La conexión se ha cortado: vuelve a conectar");
  if (fila.usado && ahora - Date.parse(fila.usado) > SEGUNDOS_REPETIR * 1000) {
    await cortar(conexion.id, conexion.negocio, "cortada: token repetido");
    return noVale("Ese token ya se había usado: vuelve a conectar");
  }
  if (!fila.usado) await gastarClaveConector(fila.huella);
  return darTokens(conexion, ahora);
}

/**
 * POST /api/oauth/token. Los tokens, o `{error, error_description}` de la RFC 6749.
 * @param {Record<string,string>} cuerpo
 */
export async function pedirTokens(cuerpo, ahora = Date.now()) {
  if (!esNuestroRecurso(cuerpo.resource)) return malo("invalid_target", `Solo ${recurso()}`);
  if (!cuerpo.client_id) return malo("invalid_client", "Falta client_id");
  if (cuerpo.grant_type === "authorization_code") return cambiarCodigo(cuerpo, ahora);
  if (cuerpo.grant_type === "refresh_token") return renovar(cuerpo, ahora);
  return malo("unsupported_grant_type", "Solo authorization_code y refresh_token");
}

/** POST /api/oauth/revocar (RFC 7009): cualquiera de los dos tokens corta la conexión entera. */
export async function revocarToken(token) {
  const fila = typeof token === "string" && token ? await getClaveConector(huella(token)) : null;
  if (!fila || !["acceso", "refresco"].includes(fila.tipo)) return;
  const conexion = await getConexionConector(fila.conexion);
  if (conexion && !conexion.revocado) await cortar(conexion.id, conexion.negocio, "desconectada desde Claude");
}

// ---------------------------------------------------------- en cada petición de Claude
const MINUTOS_USADO = 10; // «usado hace…» no necesita más finura que esto

/**
 * De quién es el token de `Authorization`. null si no vale (401). Lanza si la base falla: es un
 * 503, no un 401, o Claude tiraría un permiso bueno.
 * @returns {Promise<{conexion:object, tienda:object, sesion:object}|null>}
 */
export async function permisoDe(token, ahora = Date.now()) {
  if (typeof token !== "string" || !token.startsWith("fiddle_acceso_")) return null;
  const fila = await getClaveConector(huella(token));
  if (!fila || fila.tipo !== "acceso" || vencida(fila, ahora)) return null;
  const [conexion, tienda] = await Promise.all([getConexionConector(fila.conexion), leerTienda(fila.negocio)]);
  if (!enPie(conexion, tienda, ahora)) return null;
  if (!conexion.usado || ahora - Date.parse(conexion.usado) > MINUTOS_USADO * MIN) {
    await marcarConexionesConector([conexion.id], { usado: iso(ahora) }).catch((e) => console.error("[conector] no se pudo apuntar el uso:", e));
  }
  return { conexion, tienda: tienda[0], sesion: comoDueno(conexion.negocio) };
}

// ---------------------------------------------------------- lo que ve el dueño en Ajustes
/**
 * Las conexiones que valen ahora, para la pantalla: sin tokens ni client_id.
 * @param {object} tienda la de getNegocio
 * @returns {Promise<{creado:string, usado:string|null, caduca:string, destino:string}[]>}
 */
export async function conexionesDe(tienda, ahora = Date.now()) {
  const [filas, acceso] = await Promise.all([listConexionesConector(tienda.slug, ahora), getAcceso(comoDueno(tienda.slug).usuario)]);
  return filas
    .filter((c) => enPie(c, [tienda, acceso], ahora))
    .map(({ creado, usado, caduca, destino }) => ({ creado, usado, caduca, destino }));
}

/** «Desconectar» de Ajustes: todas las de la tienda. */
export async function desconectar(slug, sesion) {
  const ids = (await listConexionesConector(slug)).map((c) => c.id);
  await marcarConexionesConector(ids, { revocado: iso(Date.now()) });
  await auditar(sesion, slug, "conector", "desconectada desde Ajustes");
  return ids.length;
}

// ---------------------------------------------------------- confirmar lo que llega a los clientes
export const MINUTOS_CONFIRMAR = 10;

/** El mismo contenido da la misma huella, vengan las claves en el orden que vengan. */
function huellaDe(valor) {
  const ordenado = (v) => (Array.isArray(v) ? v.map(ordenado)
    : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, ordenado(v[k])])) : v);
  return huella(JSON.stringify(ordenado(valor)));
}

/**
 * El id que da la vista previa. Vale una vez, unos minutos, en esta conexión, para esta
 * herramienta y para ESTE contenido. `antes`: cómo estaba lo que se va a cambiar.
 */
export async function nuevaConfirmacion({ conexion, para, contenido, antes = null }, ahora = Date.now()) {
  const id = `ok_${randomBytes(18).toString("base64url")}`;
  await crearClavesConector([{
    huella: huella(id), tipo: "confirmacion", negocio: conexion.negocio, conexion: conexion.id,
    datos: { para, contenido: huellaDe(contenido), antes: huellaDe(antes) },
    creado: iso(ahora), caduca: iso(ahora + MINUTOS_CONFIRMAR * MIN),
  }]);
  return id;
}

/** null si vale (y queda gastada); si no, por qué, para que Claude sepa qué hacer. */
export async function gastarConfirmacion(id, { conexion, para, contenido, antes = null }, ahora = Date.now()) {
  const fila = typeof id === "string" && id ? await getClaveConector(huella(id)) : null;
  const otra = "Prepáralo otra vez.";
  if (!fila || fila.tipo !== "confirmacion" || fila.conexion !== conexion.id || fila.datos.para !== para) return `Esa confirmación no existe. ${otra}`;
  if (fila.usado) return `Esa confirmación ya se usó: puede que ya esté hecho, compruébalo antes. Si no, ${otra.toLowerCase()}`;
  if (vencida(fila, ahora)) return `Esa confirmación ha caducado (${MINUTOS_CONFIRMAR} minutos). ${otra}`;
  if (fila.datos.contenido !== huellaDe(contenido)) return `Esto no es lo que se enseñó en la vista previa. ${otra}`;
  if (fila.datos.antes !== huellaDe(antes)) return `La tienda ha cambiado desde la vista previa. ${otra}`;
  return (await gastarClaveConector(fila.huella)) ? null : `Esa confirmación ya se usó. ${otra}`;
}
