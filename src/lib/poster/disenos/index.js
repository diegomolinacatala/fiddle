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
import lacre from "./lacre";
import vidrio from "./vidrio";
import vaquero from "./vaquero";
import horno from "./horno";
import pop from "./pop";
import pista from "./pista";
import pala from "./pala";
import cana from "./cana";
import marcador from "./marcador";
import globo from "./globo";
import dobles from "./dobles";

// Los diseños a pantalla completa. Un diseño nuevo = su fichero (ver moneda.js, que es el de
// referencia) y su línea aquí. SOLO servidor: arrastran las letras dibujadas. En el orden en
// que se ofrecen, tres por tipo; Tinta y Ondas valen para casi todos. Luego, los cinco
// de la cartilla de puntos de siempre (../clasicas.js) y los de un sector (`sector`), hechos para enseñarlos
// a esos negocios: valen para la cartilla, pero no se ofrecen a todos los dueños (../especiales.js).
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
  lacre, vidrio, vaquero, horno, pop,
  pista, pala, cana, marcador, globo, dobles,
].map((d) => [d.id, d]));
