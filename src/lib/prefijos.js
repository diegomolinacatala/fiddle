// ============================================================================
// EL PREFIJO DEL TELÉFONO EN /alta
// ----------------------------------------------------------------------------
// Las altas llegan de fuera de España (Perú, Puerto Rico…) y sin prefijo el número
// no dice de dónde es: en Centroamérica son 8 cifras y no pasaban del «de 9 a 15».
// El campo lleva delante la bandera y el prefijo (España de partida), y quien pega o
// escribe el número entero («+52 55…», «0052…») ve cambiar el país solo.
//
// Solo el código ISO y el prefijo: el nombre lo da el navegador en español
// (Intl.DisplayNames), así no hay 240 nombres que mantener. Puro, sin nada del
// servidor: lo usa la pantalla y lo prueban los tests.
// ============================================================================

/**
 * [ISO, prefijo, códigos de área]. Con el prefijo compartido (+1, +7, +44…) el
 * primero de la lista es el que se elige al escribirlo; los de +1 con área propia
 * (Puerto Rico 787…) se reconocen por las tres cifras siguientes.
 * @type {Array<[string, string, string[]?]>}
 */
const DATOS = [
  ["US", "1"], ["CA", "1"],
  ["PR", "1", ["787", "939"]], ["DO", "1", ["809", "829", "849"]], ["JM", "1", ["876", "658"]],
  ["AS", "1", ["684"]], ["AI", "1", ["264"]], ["AG", "1", ["268"]], ["BS", "1", ["242"]], ["BB", "1", ["246"]],
  ["BM", "1", ["441"]], ["VG", "1", ["284"]], ["KY", "1", ["345"]], ["DM", "1", ["767"]], ["GD", "1", ["473"]],
  ["GU", "1", ["671"]], ["MS", "1", ["664"]], ["MP", "1", ["670"]], ["KN", "1", ["869"]], ["LC", "1", ["758"]],
  ["VC", "1", ["784"]], ["SX", "1", ["721"]], ["TT", "1", ["868"]], ["TC", "1", ["649"]], ["VI", "1", ["340"]],
  ["RU", "7"], ["KZ", "7"],
  ["EG", "20"], ["ZA", "27"], ["GR", "30"], ["NL", "31"], ["BE", "32"], ["FR", "33"], ["ES", "34"], ["HU", "36"],
  ["IT", "39"], ["VA", "39"], ["RO", "40"], ["CH", "41"], ["AT", "43"],
  ["GB", "44"], ["GG", "44"], ["IM", "44"], ["JE", "44"],
  ["DK", "45"], ["SE", "46"], ["NO", "47"], ["PL", "48"], ["DE", "49"],
  ["PE", "51"], ["MX", "52"], ["CU", "53"], ["AR", "54"], ["BR", "55"], ["CL", "56"], ["CO", "57"], ["VE", "58"],
  ["MY", "60"], ["AU", "61"], ["ID", "62"], ["PH", "63"], ["NZ", "64"], ["SG", "65"], ["TH", "66"],
  ["JP", "81"], ["KR", "82"], ["VN", "84"], ["CN", "86"], ["TR", "90"], ["IN", "91"], ["PK", "92"], ["AF", "93"],
  ["LK", "94"], ["MM", "95"], ["IR", "98"],
  ["SS", "211"], ["MA", "212"], ["EH", "212"], ["DZ", "213"], ["TN", "216"], ["LY", "218"], ["GM", "220"],
  ["SN", "221"], ["MR", "222"], ["ML", "223"], ["GN", "224"], ["CI", "225"], ["BF", "226"], ["NE", "227"],
  ["TG", "228"], ["BJ", "229"], ["MU", "230"], ["LR", "231"], ["SL", "232"], ["GH", "233"], ["NG", "234"],
  ["TD", "235"], ["CF", "236"], ["CM", "237"], ["CV", "238"], ["ST", "239"], ["GQ", "240"], ["GA", "241"],
  ["CG", "242"], ["CD", "243"], ["AO", "244"], ["GW", "245"], ["IO", "246"], ["SC", "248"], ["SD", "249"],
  ["RW", "250"], ["ET", "251"], ["SO", "252"], ["DJ", "253"], ["KE", "254"], ["TZ", "255"], ["UG", "256"],
  ["BI", "257"], ["MZ", "258"], ["ZM", "260"], ["MG", "261"], ["RE", "262"], ["YT", "262"], ["ZW", "263"],
  ["NA", "264"], ["MW", "265"], ["LS", "266"], ["BW", "267"], ["SZ", "268"], ["KM", "269"], ["SH", "290"],
  ["ER", "291"], ["AW", "297"], ["FO", "298"], ["GL", "299"],
  ["GI", "350"], ["PT", "351"], ["LU", "352"], ["IE", "353"], ["IS", "354"], ["AL", "355"], ["MT", "356"],
  ["CY", "357"], ["FI", "358"], ["BG", "359"], ["LT", "370"], ["LV", "371"], ["EE", "372"], ["MD", "373"],
  ["AM", "374"], ["BY", "375"], ["AD", "376"], ["MC", "377"], ["SM", "378"], ["UA", "380"], ["RS", "381"],
  ["ME", "382"], ["XK", "383"], ["HR", "385"], ["SI", "386"], ["BA", "387"], ["MK", "389"],
  ["CZ", "420"], ["SK", "421"], ["LI", "423"],
  ["FK", "500"], ["BZ", "501"], ["GT", "502"], ["SV", "503"], ["HN", "504"], ["NI", "505"], ["CR", "506"],
  ["PA", "507"], ["PM", "508"], ["HT", "509"], ["GP", "590"], ["BL", "590"], ["MF", "590"], ["BO", "591"],
  ["GY", "592"], ["EC", "593"], ["GF", "594"], ["PY", "595"], ["MQ", "596"], ["SR", "597"], ["UY", "598"],
  ["CW", "599"], ["BQ", "599"],
  ["TL", "670"], ["NF", "672"], ["BN", "673"], ["NR", "674"], ["PG", "675"], ["TO", "676"], ["SB", "677"],
  ["VU", "678"], ["FJ", "679"], ["PW", "680"], ["WF", "681"], ["CK", "682"], ["NU", "683"], ["WS", "685"],
  ["KI", "686"], ["NC", "687"], ["TV", "688"], ["PF", "689"], ["TK", "690"], ["FM", "691"], ["MH", "692"],
  ["KP", "850"], ["HK", "852"], ["MO", "853"], ["KH", "855"], ["LA", "856"], ["BD", "880"], ["TW", "886"],
  ["MV", "960"], ["LB", "961"], ["JO", "962"], ["SY", "963"], ["IQ", "964"], ["KW", "965"], ["SA", "966"],
  ["YE", "967"], ["OM", "968"], ["PS", "970"], ["AE", "971"], ["IL", "972"], ["BH", "973"], ["QA", "974"],
  ["BT", "975"], ["MN", "976"], ["NP", "977"], ["TJ", "992"], ["TM", "993"], ["AZ", "994"], ["GE", "995"],
  ["KG", "996"], ["UZ", "998"],
];

export const PAIS_DE_PARTIDA = "ES";

/**
 * La bandera de un país: un SVG redondo de `public/banderas/` (circle-flags, MIT, cada
 * una de 1-4 KB). No emojis: en Windows salen como dos letras. Un país nuevo en DATOS
 * necesita su fichero ahí (hay un test).
 */
export const banderaUrl = (iso) => `/banderas/${iso.toLowerCase()}.svg`;

const sinAcentos = (t) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function nombreDe(iso) {
  try {
    return new Intl.DisplayNames(["es"], { type: "region" }).of(iso) || iso;
  } catch {
    return iso;
  }
}

/**
 * Todos los países, España primero y luego por nombre.
 * @type {Array<{iso:string, prefijo:string, areas:string[], nombre:string, buscar:string}>}
 */
export const PAISES = (() => {
  const lista = DATOS.map(([iso, prefijo, areas = []]) => {
    const nombre = nombreDe(iso);
    return { iso, prefijo, areas, nombre, buscar: sinAcentos(`${nombre} ${iso}`) };
  });
  const primero = lista.find((p) => p.iso === PAIS_DE_PARTIDA);
  const resto = lista.filter((p) => p !== primero).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  return [primero, ...resto];
})();

export const paisDe = (iso) => PAISES.find((p) => p.iso === iso) || PAISES[0];

/**
 * Lo que se escribe en el buscador de la lista: con cifras («52», «+1 787»), por
 * prefijo, y el que coincide entero primero; con letras, por nombre o código ISO
 * (sin acentos), los que empiezan así primero.
 */
export function filtrarPaises(texto) {
  const t = String(texto || "").trim();
  if (!t) return PAISES;
  const cifras = t.replace(/\D/g, "");
  if (/^[+\d\s()-]+$/.test(t) && cifras) {
    const encaja = (p) => [p.prefijo, ...p.areas.map((a) => p.prefijo + a)].some((c) => c.startsWith(cifras) || cifras.startsWith(c));
    const exacto = (p) => p.prefijo === cifras || p.areas.some((a) => p.prefijo + a === cifras);
    return PAISES.filter(encaja).sort((a, b) => exacto(b) - exacto(a) || a.prefijo.length - b.prefijo.length);
  }
  const q = sinAcentos(t);
  const empieza = PAISES.filter((p) => p.buscar.startsWith(q) || p.iso.toLowerCase() === q);
  const contiene = PAISES.filter((p) => !empieza.includes(p) && p.buscar.includes(q));
  return [...empieza, ...contiene];
}

/**
 * Un número escrito con su prefijo internacional («+52 55 1234 5678», «0034 612…»)
 * → el país y lo que queda. Sin «+» ni «00» delante no toca nada (null): el número
 * es del país elegido. Con +1, el área decide (787 → Puerto Rico) y se queda en el
 * número, que forma parte de él.
 *
 * Con `esperar` (mientras se escribe), no decide hasta ver una cifra después del
 * prefijo (tres con +1, el área): con «+3» aún no sabe si es +34 o +351, y con «+1»
 * cambiar a Estados Unidos le quitaría el 787 de Puerto Rico.
 * @returns {{iso:string, nacional:string}|null}
 */
export function separarPrefijo(escrito, { esperar = false } = {}) {
  const t = String(escrito || "").trim();
  const m = t.match(/^(?:\+|00)\s*([\d\s().-]*)$/);
  if (!m) return null;
  const cifras = m[1].replace(/\D/g, "");
  if (!cifras) return null;
  // El prefijo más largo que encaje: +590 antes que +59, +1 787 antes que +1.
  for (let largo = 3; largo >= 1; largo--) {
    const prefijo = cifras.slice(0, largo);
    const candidatos = PAISES.filter((p) => p.prefijo === prefijo);
    if (!candidatos.length) continue;
    const resto = cifras.slice(largo);
    if (esperar && resto.length < (prefijo === "1" ? 3 : 1)) return null;
    const conArea = candidatos.find((p) => p.areas.some((a) => resto.startsWith(a)));
    // El primero de DATOS con ese prefijo, no el primero por nombre.
    const principal = DATOS.find(([, pre]) => pre === prefijo)[0];
    return { iso: (conArea || paisDe(principal)).iso, nacional: quitarPrefijoEscrito(m[1], largo) };
  }
  return null;
}

// Quita las primeras `n` cifras sin perder los espacios de lo que queda.
function quitarPrefijoEscrito(texto, n) {
  let quedan = n;
  let i = 0;
  while (i < texto.length && quedan > 0) {
    if (/\d/.test(texto[i])) quedan--;
    i++;
  }
  return texto.slice(i).replace(/^[\s).-]+/, "");
}

/** Lo que se manda: «+34 612 345 678». Sin número, vacío (y el formulario dice que falta). */
export function telefonoCompleto(iso, nacional) {
  // Si se quedó escrito con su prefijo («+34» y nada más, o pegado sin que cambiara),
  // manda ese y no «+34 +34…».
  const s = separarPrefijo(nacional);
  if (s) return s.nacional ? telefonoCompleto(s.iso, s.nacional) : "";
  const n = String(nacional || "").trim().replace(/^0+(?=\d)/, (ceros) => (iso === "IT" ? ceros : ""));
  return n ? `+${paisDe(iso).prefijo} ${n}` : "";
}
