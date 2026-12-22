import cumbre from "./cumbre";
import orbita from "./orbita";
import cartel from "./cartel";
import moneda from "./moneda";
import marea from "./marea";
import recibo from "./recibo";
import metal from "./metal";
import aurora from "./aurora";
import billete from "./billete";
import gema from "./gema";
import lingote from "./lingote";
import emblema from "./emblema";
import lazo from "./lazo";
import fiesta from "./fiesta";
import carta from "./carta";
import ticket from "./ticket";
import bandeja from "./bandeja";
import troquel from "./troquel";
import credencial from "./credencial";
import neon from "./neon";
import esfera from "./esfera";
import fuego from "./fuego";
import cadena from "./cadena";
import bloques from "./bloques";
import pasaporte from "./pasaporte";
import vitrina from "./vitrina";
import album from "./album";
import tinta from "./tinta";
import ondas from "./ondas";

// Los diseños a pantalla completa. Un diseño nuevo = su fichero (ver moneda.js, que es el de
// referencia) y su línea aquí. SOLO servidor: arrastran las letras dibujadas. En el orden en
// que se ofrecen, tres por tipo; los dos últimos valen para casi todos.
export const DISENOS = Object.fromEntries([
  cumbre, orbita, cartel,
  moneda, marea, recibo,
  metal, aurora, billete,
  gema, lingote, emblema,
  lazo, fiesta, carta,
  ticket, bandeja, troquel,
  credencial, neon, esfera,
  fuego, cadena, bloques,
  pasaporte, vitrina, album,
  tinta, ondas,
].map((d) => [d.id, d]));
