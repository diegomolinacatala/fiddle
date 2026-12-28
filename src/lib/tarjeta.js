// ============================================================================
// LO QUE VE EL CLIENTE DE SU TARJETA
// ----------------------------------------------------------------------------
// La página del pase (/p/<serial>) es pública: basta el enlace. Así que lo que
// viaja al navegador del cliente se elige campo a campo, nunca "el objeto
// entero". Fuera quedan la nota interna de la tienda ("el del perro"), el
// historial del CRM, el token del pase, y del negocio el brief y los
// comentarios del admin.
// ============================================================================

/**
 * Sin el NOMBRE: la tarjeta web no lo enseña (como el pase) y esta página y
 * /api/tarjeta/<serial> se abren con el serial, que va en el QR. Una foto del QR
 * no puede decir de quién es. `promos_no` va como sí/no: la tarjeta web, como el
 * pase, no enseña la promo a quien dijo que no.
 * @returns {{serial:string, codigo:string, sellos:number, sellos2:number, sellos3:number, premios:number, guardados:number, guardados2:number, guardados3:number, mensaje:string|null, promos_no:true|null}|null}
 */
export const clienteDeTarjeta = (c) =>
  c && {
    serial: c.serial,
    codigo: c.codigo,
    sellos: c.sellos ?? 0,
    sellos2: c.sellos2 ?? 0,
    sellos3: c.sellos3 ?? 0,
    premios: c.premios ?? 0,
    guardados: c.guardados ?? 0,
    guardados2: c.guardados2 ?? 0,
    guardados3: c.guardados3 ?? 0,
    mensaje: c.mensaje ?? null,
    promos_no: c.promos_no ? true : null,
    // Cuándo se sacó: de ahí salen cuántos de sus puntos fueron regalo (lib/regalo.js).
    creado: c.creado ?? null,
    // Lo que lleva en un tipo de tarjeta nuevo (lib/tipos): puntos, saldo, usos… Es lo que
    // enseña la propia tarjeta, sin nada de quién es.
    programa: sinToques(c.programa),
    programa_v: c.programa_v ?? 0,
  };

// `_i` son los toques ya aplicados (lib/tipos/motor.js): cosa del servidor.
const sinToques = (p) => { if (!p) return null; const { _i, ...resto } = p; void _i; return resto; };

// Desde cuánto se pide el PIN y qué hace solo el dueño son reglas de la caja: a quien tenga una
// foto del QR le dirían cuánto puede gastar sin que se lo pidan. Que no haya PIN sí se dice:
// la tarjeta no puede ofrecer «Tu PIN» si no existe.
const sinReglasDeCaja = (p) => { if (!p) return null; const { pin, soloDueno, ...resto } = p; void soloDueno; return pin === 0 ? { ...resto, pin } : resto; };

/**
 * Lo del negocio que hace falta para pintar la tarjeta y nada más. El horario
 * va para decir "Abierto hasta las 18:30" (app/AbiertoAhora.js); los avisos
 * automáticos, que viven al lado, no.
 */
export const negocioDeTarjeta = (n) =>
  n && {
    slug: n.slug,
    nombre: n.nombre,
    tipo: n.tipo,
    meta: n.meta,
    premio: n.premio,
    cartillas: n.cartillas ?? null,
    // Para marcar en la banda los puntos que se regalaron al empezar (lib/regalo.js).
    regalos: n.regalos ?? [],
    promo: n.promo ?? null,
    tema: n.tema,
    horario: n.horario ?? null,
    // Público a propósito: es lo que la tienda pone en el reverso para que la llamen.
    contacto: n.contacto ?? null,
    // «Invita a un amigo» (lib/amigos.js): si se puede y cuánto se gana. Va en su tarjeta.
    amigos: n.amigos ?? null,
    // Lo que su plan deja (lib/planes.js): la tarjeta web esconde igual que Wallet
    // la promo y el «Abierto hasta…» que no van en él. Solo qué sí y qué no.
    funciones: n.funciones ?? null,
    // La config de su tipo de tarjeta (lib/tipos: porcentaje, premios, precios) y su diseño.
    programa: sinReglasDeCaja(n.programa),
    poster: n.poster ?? null,
    zona: n.zona ?? null,
  };

/**
 * El negocio para el PERSONAL (caja y manager): todo menos lo que es del admin,
 * el brief para Claude y sus comentarios sobre el pase. La caja vive en un móvil
 * de la tienda; lo que se escribe pensando en Claude no tiene por qué ir ahí.
 * Tampoco la plantilla entera (con las bajas y sus fechas): la caja recibe solo
 * los nombres que puede elegir por /api/plantilla/quien, y el manager la ve en
 * su pestaña (lib/plantillaDatos.js).
 */
export const negocioDelPersonal = (n) => {
  if (!n) return n;
  // `tarjetaDueno` lleva el token del pase del dueño y la caja es una cuenta compartida.
  // `comparacion` (lib/comparacion.js) es cosa del admin: la tienda no la ve hasta que se le enciende,
  // y entonces lo que ve son sus resultados (Avisos → Enviados), no la config.
  const { brief: _brief, notas: _notas, plantilla: _plantilla, tarjetaDueno: _tarjetaDueno, alta: _alta, comparacion: _comparacion, correosEnviados: _correosEnviados, ...resto } = n;
  return resto;
};
