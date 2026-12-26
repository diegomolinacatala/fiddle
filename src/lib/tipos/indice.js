import puntos from "./puntos";
import cashback from "./cashback";
import saldo from "./saldo";
import niveles from "./niveles";
import regalo from "./regalo";
import bono from "./bono";
import socio from "./socio";
import racha from "./racha";
import coleccion from "./coleccion";

// Los tipos de tarjeta, en el orden en que se ofrecen. Un tipo nuevo = su fichero con el
// contrato (contrato.js) y su línea aquí.
export const TIPOS = Object.fromEntries([puntos, cashback, saldo, niveles, regalo, bono, socio, racha, coleccion].map((t) => [t.clave, t]));
