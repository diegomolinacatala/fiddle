/**
 * Varias cosas a la vez, esperando a que acaben TODAS. Si alguna falla, lanza su error (el de la
 * primera de la lista) cuando las demás ya han terminado: con Promise.all se responde al primer
 * fallo y, en Vercel, lo que quedaba a medias muere con la función.
 * @template T
 * @param {(Promise<T>|T)[]} cosas
 * @returns {Promise<T[]>}
 */
export async function todas(cosas) {
  const hechas = await Promise.allSettled(cosas);
  const fallo = hechas.find((h) => h.status === "rejected");
  if (fallo) throw fallo.reason;
  return hechas.map((h) => h.value);
}
