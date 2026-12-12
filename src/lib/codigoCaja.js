// ============================================================================
// EL CÓDIGO DE LA CAJA (tienda montada por nosotros)
// ----------------------------------------------------------------------------
// Cuando les dejamos la tarjeta hecha (invitación de alcance "montada",
// lib/invitaciones.js), el dueño elige un PIN de 6 cifras para el móvil de la
// caja (app/invitacion/PinCaja.js): se teclea en el mostrador y se dicta a un empleado.
//
// Seis cifras bastan porque el login limita los fallos por conexión y por tienda
// (lib/limitador.js: 10 por IP y 100 por tienda cada 15 minutos): un millón de
// combinaciones a 100 cada cuarto de hora son meses. Para que eso sea verdad, fuera
// lo que se prueba primero (escaleras, bloques, parejas, capicúas, pocas cifras
// distintas): con un código de esos caería en horas. Y la caja solo suma puntos: no
// ve la tarjeta, ni las promos, ni exporta.
//
// Sin imports: lo usan la página de la invitación (navegador) y el servidor.
// ============================================================================

export const MIN_CIFRAS_CAJA = 6;
export const MAX_CIFRAS_CAJA = 12;

/** Solo las cifras de lo escrito (los espacios de «123 456» no cuentan). */
export const limpiarCodigoCaja = (texto) => String(texto ?? "").replace(/\s+/g, "");

/** ¿Es una escalera (123456, 987654)? Lo primero que prueba cualquiera. */
function esEscalera(s) {
  const pasos = new Set();
  for (let i = 1; i < s.length; i++) pasos.add((Number(s[i]) - Number(s[i - 1]) + 10) % 10);
  return pasos.size === 1 && (pasos.has(1) || pasos.has(9));
}

// Los de 6 cifras que más se prueban y no son escalera ni bloque repetido.
const TIPICOS = new Set(["159753", "147258", "258369", "789456", "456123", "102030", "123321", "654456", "159357", "741852", "963852", "000001", "100000"]);

/** ¿Es un bloque que se repite (121212, 123123, 4545)? */
const esBloque = (s) => {
  for (let n = 1; n <= s.length / 2; n++) if (s.length % n === 0 && s.slice(0, n).repeat(s.length / n) === s) return true;
  return false;
};

/** ¿Cada cifra va doblada (112233, 445566)? */
const esDoblada = (s) => s.length % 2 === 0 && /^(?:(\d)\1)+$/.test(s);

/**
 * Lo que falla en un código de caja, o null si vale.
 * @param {string} texto
 * @returns {string|null}
 */
export function problemaCodigoCaja(texto) {
  const s = limpiarCodigoCaja(texto);
  if (!/^\d*$/.test(s)) return "Solo cifras";
  if (s.length < MIN_CIFRAS_CAJA) return `Al menos ${MIN_CIFRAS_CAJA} cifras`;
  if (s.length > MAX_CIFRAS_CAJA) return `Como mucho ${MAX_CIFRAS_CAJA} cifras`;
  if (/^(\d)\1+$/.test(s)) return "No puede ser la misma cifra repetida";
  // Lo primero que prueba quien quiera entrar: escaleras, bloques, parejas, pocas cifras distintas.
  if (esEscalera(s) || esBloque(s) || esDoblada(s) || TIPICOS.has(s) || s.split("").reverse().join("") === s || new Set(s).size < 3) {
    return "Demasiado fácil de adivinar: mezcla más las cifras";
  }
  return null;
}
