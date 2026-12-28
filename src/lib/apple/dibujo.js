// ============================================================================
// APPLE WALLET — dibujo del pase (SVG puro)
// ----------------------------------------------------------------------------
// Aquí vive el ASPECTO del pase: la marca del negocio, el logo y la banda
// (strip) con los sellos. Solo genera texto SVG: no toca sharp ni el disco, así
// que lo puede usar tanto el generador del .pkpass (`imagenes.js`, que lo
// rasteriza en el servidor) como la vista previa del manager, que lo pinta tal
// cual en el navegador.
//
// Esa es la gracia de tenerlo separado: lo que el manager ve y lo que acaba
// dentro del .pkpass salen del MISMO dibujo, no de dos maquetas parecidas.
//
// PIEZAS SUELTAS, NO PLANTILLAS CERRADAS
// El aspecto no sale de un "estilo" monolítico, sino de cinco mandos que se
// combinan como se quiera. Cada tienda mezcla los suyos:
//
//   tema.marca   qué se dibuja           taza · vaso · tijeras · pizza · texto…
//   tema.texto   si marca=texto, qué letras/números ("68", "NC")
//   tema.forma   la casilla del sello    circulo · cuadrado · rombo · hexagono…
//   tema.banda   el fondo de la banda    clara · oscura · blanca · degradado…
//   tema.modo    casillas (una por sello) o relleno (se llena la marca entera)
//
// Así una cafetería con casillas cuadradas y un "68" de logo no necesita código
// nuevo: son cinco valores distintos sobre las mismas piezas.
//
// AÑADIR UNA MARCA son tres líneas: una entrada en DIBUJOS con su SVG y su
// nombre en la lista. Sale sola en el logo, en el icono, dentro de los sellos,
// en el modo relleno y en el selector del admin. El logo de verdad de UNA tienda
// (sacado de su manual) va aparte, en marcasPropias.js, y solo lo ve ella.
//
// EL COLOR DEL PASE. Lo que se dibuja (logo, sellos, etiquetas) va en el color
// de la tienda (`accent`), salvo que el tema traiga `detalle`: la tarjeta verde
// con todo en blanco. `accent` no puede ser blanco porque también pinta los
// botones de la caja y de las pantallas, con su texto blanco encima.
//
// Sin <text> en los SVG: en serverless no hay fuentes fiables, las letras se
// dibujan (glifos.js).
// ============================================================================

import { svgTextoCuadrado, anchoDeTexto, ALTO as ALTO_GLIFO, GROSOR } from "./glifos";
import { cartillasDe } from "../cartillas";
import { regaloVisible } from "../regalo";
import { svgTexto, anchoTexto } from "./texto";
import { EM, ALTO_MAYUSCULA } from "./letras";
import { DIBUJOS_PROPIOS, CAJA_PROPIA } from "./marcasPropias";
import { esMarcaPropia, idDeMarca, fotoDe } from "../propios";

export const TAM = {
  icon: 29, // + @2x 58, @3x 87 (obligatorio)
  logo: 50, // cuadrado; Apple permite hasta 160x50
  strip: { storeCard: [375, 123], coupon: [375, 144] },
};

// ------------------------------- marcas -------------------------------
// Dibujos vectoriales en un lienzo de 512x512 (los mismos que los iconos PWA).
// Todos usan UN SOLO color (el que se les pasa), menos `pizza`, que es de
// siempre y va a todo color: así cualquier marca vale sobre cualquier fondo,
// en blanco dentro de un sello o en el color de la tienda sobre la banda.
/** Una elipse girada como trozo de `path` (para recortar huecos con evenodd). */
function elipse(x, y, rx, ry, grados) {
  const a = (grados * Math.PI) / 180;
  const p = (d) => `${(x + d * Math.cos(a)).toFixed(1)} ${(y + d * Math.sin(a)).toFixed(1)}`;
  return `M${p(-rx)} A${rx} ${ry} ${grados} 1 0 ${p(rx)} A${rx} ${ry} ${grados} 1 0 ${p(-rx)} Z`;
}

/**
 * Un croissant: una media luna en cinco gajos que se afinan hacia las puntas. Cada gajo es un
 * trozo de corona (en polares) y el hueco entre ellos es lo que lo separa de «un arco».
 */
function gajosDeCroissant() {
  const cx = 256, cy = 330, R = 126, abre = 112, hueco = 5.5, n = 5;
  const grosor = (g) => 30 + 92 * Math.cos((g / abre) * (Math.PI / 2)) ** 1.3;
  const punto = (g, r) => { const a = (g * Math.PI) / 180; return `${(cx + r * Math.sin(a)).toFixed(1)} ${(cy - r * Math.cos(a)).toFixed(1)}`; };
  const ancho = (2 * abre - hueco * (n - 1)) / n;
  return Array.from({ length: n }, (_, i) => {
    const g0 = -abre + i * (ancho + hueco), g1 = g0 + ancho, pasos = 8;
    const angulos = Array.from({ length: pasos + 1 }, (_, k) => g0 + ((g1 - g0) * k) / pasos);
    const fuera = angulos.map((g) => punto(g, R + grosor(g) * 0.58));
    const dentro = angulos.reverse().map((g) => punto(g, R - grosor(g) * 0.42));
    return `M${fuera.join(" L")} L${dentro.join(" L")} Z`;
  }).join(" ");
}

const DIBUJOS = {
  // ---- cafetería
  // La taza de siempre no se toca (18-12-2026, lo pidió Víctor: le gusta más, y es la de La
  // Delicantería). La otra, más ancha y con el asa gruesa, es una marca aparte.
  taza: (c) => `
    <g stroke="${c}" stroke-width="20" fill="none" stroke-linecap="round">
      <path d="M200 166 q-16 -24 0 -48"/><path d="M244 166 q-16 -24 0 -48"/><path d="M288 166 q-16 -24 0 -48"/>
    </g>
    <path d="M152 200 h184 v84 a92 92 0 0 1 -184 0 z" fill="${c}"/>
    <path d="M316 212 h42 a46 46 0 0 1 0 92 h-42" fill="none" stroke="${c}" stroke-width="24"/>
    <rect x="120" y="356" width="248" height="20" rx="10" fill="${c}"/>`,
  tazon: (c) => `
    <g stroke="${c}" stroke-width="26" fill="none" stroke-linecap="round">
      <path d="M190 156 c-26 -30 26 -52 0 -84"/><path d="M268 156 c-26 -30 26 -52 0 -84"/>
    </g>
    <path d="M110 204 H348 V258 C348 338 296 392 229 392 C162 392 110 338 110 258 Z" fill="${c}" stroke="${c}" stroke-width="12" stroke-linejoin="round"/>
    <path d="M352 232 h22 a50 50 0 0 1 0 100 h-36" fill="none" stroke="${c}" stroke-width="32" stroke-linecap="round"/>
    <rect x="82" y="418" width="294" height="30" rx="15" fill="${c}"/>`,
  // El vaso para llevar: la tapa, y el cuerpo en tres trozos (la faja de cartón en medio).
  vaso: (c) => {
    const lado = (y) => 152 + (y - 160) * 0.085;
    const trozo = (y0, y1) => `M${lado(y0).toFixed(1)} ${y0} H${(512 - lado(y0)).toFixed(1)} L${(512 - lado(y1)).toFixed(1)} ${y1} H${lado(y1).toFixed(1)} Z`;
    return `
    <rect x="166" y="62" width="180" height="34" rx="14" fill="${c}"/>
    <rect x="130" y="100" width="252" height="42" rx="16" fill="${c}"/>
    <path d="${trozo(160, 222)} ${trozo(240, 342)} ${trozo(360, 432)}" fill="${c}" stroke="${c}" stroke-width="10" stroke-linejoin="round"/>`;
  },
  // El vaso de té de burbujas: tapa en cúpula, la pajita gorda y las perlas al fondo (huecos).
  boba: (c) => `
    <path d="M300 34 L278 128" stroke="${c}" stroke-width="30" stroke-linecap="round" fill="none"/>
    <path d="M146 178 C146 104 366 104 366 178 Z" fill="${c}"/>
    <rect x="126" y="184" width="260" height="28" rx="14" fill="${c}"/>
    <path fill-rule="evenodd" fill="${c}" d="M150 226 H362 L338 446 Q336 466 316 466 H196 Q176 466 174 446 Z
      ${[[214, 420], [256, 398], [298, 420], [234, 362], [278, 362], [256, 432]].slice(0, 5).map(([x, y]) => elipse(x, y, 17, 17, 0)).join(" ")}"/>`,
  // El vaso de zumo: la pajita, la rodaja en el borde y la raya del líquido.
  zumo: (c) => `
    <path d="M214 50 L238 168" stroke="${c}" stroke-width="22" stroke-linecap="round" fill="none"/>
    <path fill-rule="evenodd" fill="${c}" d="${elipse(350, 132, 58, 58, 0)} ${elipse(350, 132, 36, 36, 0)}"/>
    <circle cx="350" cy="132" r="15" fill="${c}"/>
    <path fill-rule="evenodd" fill="${c}" d="M160 182 H352 L330 444 Q328 464 308 464 H204 Q184 464 182 444 Z M186 232 H326 L325 246 H187 Z"/>`,
  // La botella (vino, refrescos): el tapón aparte y la etiqueta en hueco.
  botella: (c) => `
    <rect x="228" y="46" width="56" height="36" rx="10" fill="${c}"/>
    <path fill-rule="evenodd" fill="${c}" d="M234 96 H278 V168 C278 216 334 226 334 290 V436 Q334 462 308 462 H204 Q178 462 178 436 V290 C178 226 234 216 234 168 Z
      M206 306 H306 V392 H206 Z"/>`,
  // Dos mitades separadas por la raja en S: relleno, como los demás (antes era solo el contorno
  // y, al lado de una taza maciza, parecía de otra familia).
  grano: (c) => `
    <g transform="rotate(-24 256 256)" fill="${c}">
      <path d="M243 78 A135 179 0 0 0 243 434 C189 372 189 318 243 256 C297 194 297 140 243 78 Z"/>
      <path d="M269 78 A135 179 0 0 1 269 434 C215 372 215 318 269 256 C323 194 323 140 269 78 Z"/>
    </g>`,
  // ---- barbería / peluquería
  tijeras: (c) => `
    <g stroke="${c}" stroke-width="28" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="170" cy="352" r="46"/><circle cx="342" cy="352" r="46"/>
      <path d="M203 320 L378 132"/><path d="M309 320 L134 132"/>
    </g>
    <circle cx="256" cy="262" r="13" fill="${c}"/>`,
  peine: (c) => `
    <rect x="86" y="146" width="340" height="66" rx="22" fill="${c}"/>
    <g fill="${c}">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => `<rect x="${104 + i * 36}" y="212" width="20" height="132" rx="10"/>`).join("")}</g>`,
  poste: (c) => `
    <rect x="196" y="126" width="120" height="262" rx="18" fill="none" stroke="${c}" stroke-width="22"/>
    <g stroke="${c}" stroke-width="20" stroke-linecap="round">
      <path d="M206 202 L306 148"/><path d="M206 272 L306 218"/><path d="M206 342 L306 288"/>
    </g>
    <rect x="170" y="76" width="172" height="40" rx="18" fill="${c}"/>
    <rect x="170" y="396" width="172" height="40" rx="18" fill="${c}"/>`,
  // ---- comida
  pizza: (c) => `
    <path d="M256 118 L398 384 Q256 436 114 384 Z" fill="#ffd54a"/>
    <path d="M114 384 Q256 436 398 384" fill="none" stroke="#e8a44a" stroke-width="22" stroke-linecap="round"/>
    <path d="M256 118 L398 384 Q256 436 114 384 Z" fill="none" stroke="${c}" stroke-width="12"/>
    <circle cx="228" cy="300" r="19" fill="#c1121f"/><circle cx="300" cy="256" r="16" fill="#c1121f"/><circle cx="272" cy="362" r="15" fill="#c1121f"/>`,
  // Pan con sus semillas (huecos), la lechuga que asoma ondulada, la carne y el pan de abajo.
  burger: (c) => `
    <g transform="translate(0 -20)">
    <path fill-rule="evenodd" fill="${c}" d="M106 232 A150 118 0 0 1 406 232 Q406 248 390 248 H122 Q106 248 106 232 Z
      ${[[196, 172, -18], [256, 146, 0], [316, 172, 18], [228, 208, 0], [288, 208, 0]].map(([x, y, g]) => elipse(x, y, 15, 8, g)).join(" ")}"/>
    <path d="M112 282 q24 26 48 0 t48 0 t48 0 t48 0 t48 0 t48 0" fill="none" stroke="${c}" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="100" y="314" width="312" height="46" rx="23" fill="${c}"/>
    <path d="M110 378 H402 V386 A52 52 0 0 1 350 438 H162 A52 52 0 0 1 110 386 Z" fill="${c}"/>
    </g>`,
  croissant: (c) => `
    <path d="${gajosDeCroissant()}" fill="${c}" stroke="${c}" stroke-width="10" stroke-linejoin="round"/>`,
  // La barra de pan, en diagonal, con sus cortes.
  pan: (c) => `
    <g transform="rotate(-32 256 256)">
      <path fill-rule="evenodd" fill="${c}" d="M110 192 H402 A64 64 0 0 1 402 320 H110 A64 64 0 0 1 110 192 Z
        ${[150, 222, 294, 366].map((x) => elipse(x, 256, 12, 42, 28)).join(" ")}"/>
    </g>`,
  // El donut visto desde arriba, con sus virutas (el roscón es el de lado y con frutas).
  donut: (c) => `
    <path fill-rule="evenodd" fill="${c}" d="${elipse(256, 256, 190, 190, 0)} ${elipse(256, 256, 62, 62, 0)}
      ${[[256, 128, 80], [352, 176, 20], [384, 276, 110], [316, 368, 40], [200, 372, 150], [130, 284, 70], [154, 180, 130]].map(([x, y, g]) => elipse(x, y, 24, 9, g)).join(" ")}"/>`,
  // La magdalena: tres pisos de crema, la guinda y el papel rizado (estrías en hueco).
  cupcake: (c) => `
    <circle cx="256" cy="78" r="26" fill="${c}"/>
    <rect x="204" y="116" width="104" height="50" rx="25" fill="${c}"/>
    <rect x="164" y="176" width="184" height="52" rx="26" fill="${c}"/>
    <rect x="128" y="238" width="256" height="56" rx="28" fill="${c}"/>
    <path fill-rule="evenodd" fill="${c}" d="M152 306 H360 L336 452 Q334 464 322 464 H190 Q178 464 176 452 Z
      ${[208, 256, 304].map((x) => `M${x - 8} 336 a8 8 0 0 1 16 0 v92 a8 8 0 0 1 -16 0 z`).join(" ")}"/>`,
  // El taco: la tortilla doblada y el relleno que asoma por arriba.
  taco: (c) => `
    <g fill="${c}">
      ${Array.from({ length: 13 }, (_, k) => 12 + k * 13).map((g) => { const a = (g * Math.PI) / 180; return `<circle cx="${(256 - 190 * Math.cos(a)).toFixed(1)}" cy="${(380 - 190 * Math.sin(a)).toFixed(1)}" r="28"/>`; }).join("")}
    </g>
    <path fill-rule="evenodd" fill="${c}" stroke="${c}" stroke-width="14" stroke-linejoin="round" d="M110 380 A146 146 0 0 1 402 380 Z"/>`,
  // Las patatas: el cartón y los bastones, cada uno a su altura.
  patatas: (c) => `
    <g fill="${c}">
      <rect x="150" y="118" width="34" height="150" rx="9" transform="rotate(-9 167 268)"/>
      <rect x="196" y="78" width="34" height="190" rx="9" transform="rotate(-3 213 268)"/>
      <rect x="240" y="104" width="34" height="164" rx="9"/>
      <rect x="284" y="66" width="34" height="202" rx="9" transform="rotate(3 301 268)"/>
      <rect x="328" y="112" width="34" height="156" rx="9" transform="rotate(9 345 268)"/>
    </g>
    <path d="M140 284 H372 L346 452 Q344 466 330 466 H182 Q168 466 166 452 Z" fill="${c}"/>`,
  // El cuenco de ramen con sus palillos.
  ramen: (c) => `
    <g stroke="${c}" stroke-width="20" stroke-linecap="round" fill="none">
      <path d="M150 206 L404 78"/><path d="M196 214 L432 122"/>
    </g>
    <path d="M76 242 H436 C436 344 360 404 256 404 C152 404 76 344 76 242 Z" fill="${c}" stroke="${c}" stroke-width="12" stroke-linejoin="round"/>
    <rect x="192" y="420" width="128" height="28" rx="14" fill="${c}"/>`,
  // El nigiri: el arroz y, encima, el pescado con sus vetas.
  sushi: (c) => `
    <path fill-rule="evenodd" fill="${c}" d="M70 232 C84 120 428 120 442 232 Q444 244 432 244 H80 Q68 244 70 232 Z
      ${[168, 232, 296, 360].map((x) => elipse(x, 196, 9, 34, 24)).join(" ")}"/>
    <rect x="92" y="260" width="328" height="126" rx="48" fill="${c}"/>`,
  // Mordida arriba a la derecha y pepitas huecas (evenodd): con un solo color, sin
  // el mordisco sería un círculo con puntos y no se leería como galleta.
  galleta: (c) => `
    <path fill-rule="evenodd" fill="${c}" d="M444 236 A190 190 0 1 1 249 72 A50 50 0 0 0 339 91 A50 50 0 0 0 410 150 A50 50 0 0 0 444 236 z
      ${[[178, 196, 26], [290, 206, 22], [212, 300, 25], [328, 296, 28], [146, 318, 18], [262, 384, 23], [352, 372, 18]]
        .map(([x, y, r]) => `M${x - r} ${y} a${r} ${r} 0 1 0 ${r * 2} 0 a${r} ${r} 0 1 0 ${-r * 2} 0 z`).join(" ")}"/>`,
  // La bola con su borde que chorrea, el aro del cucurucho y el cono: tres piezas con hueco.
  helado: (c) => `
    <g transform="translate(0 -46)">
    <path d="M144 240 A112 112 0 0 1 368 240 q-28 40 -56 0 q-28 40 -56 0 q-28 40 -56 0 q-28 40 -56 0 Z" fill="${c}"/>
    <rect x="158" y="282" width="196" height="30" rx="15" fill="${c}"/>
    <path d="M182 330 H330 L268 462 Q256 482 244 462 Z" fill="${c}" stroke="${c}" stroke-width="8" stroke-linejoin="round"/>
    </g>`,
  // La nata que gotea y el bizcocho van separados por un hueco que sigue las
  // gotas: con un solo color, sin él sería un bloque y no se leería como tarta.
  tarta: (c) => {
    const gotas = (dx) => Array.from({ length: 4 }, () => `q${dx / 2} 44 ${dx} 0`).join(" ");
    return `
    <path d="M256 40 C 286 74 284 98 256 98 C 228 98 226 74 256 40 z" fill="${c}"/>
    <rect x="240" y="110" width="32" height="70" rx="10" fill="${c}"/>
    <path d="M104 204 a24 24 0 0 1 24 -24 h256 a24 24 0 0 1 24 24 v32 ${gotas(-76)} z" fill="${c}"/>
    <path d="M104 254 ${gotas(76)} v122 a24 24 0 0 1 -24 24 h-256 a24 24 0 0 1 -24 -24 z" fill="${c}"/>
    <rect x="72" y="414" width="368" height="22" rx="11" fill="${c}"/>`;
  },
  // Un TROZO de tarta de lado, en perspectiva: la punta a la izquierda, la cara de
  // arriba (un triángulo: es lo que dice «trozo» y no «bloque»), el corte con dos
  // bizcochos y la nata entre ellos, la corteza a la derecha y la cereza encima.
  // Un color: las caras se separan con huecos, no con tonos (10-12-2026, Forn Almenar).
  trozo: (c) => `
    <path fill="${c}" d="M40 262 L356 300 Q412 262 458 196 Q380 196 40 262 Z"/>
    <path fill-rule="evenodd" fill="${c}" d="M40 280 L356 318 L356 444 L40 406 Z M40 324 L356 362 L356 380 L40 342 Z"/>
    <path fill-rule="evenodd" fill="${c}" d="M374 316 Q420 280 458 216 L458 342 Q420 406 374 442 Z M374 360 Q420 324 458 260 L458 278 Q420 342 374 378 Z"/>
    <circle cx="372" cy="162" r="36" fill="${c}"/>
    <path d="M380 130 Q386 92 420 68" fill="none" stroke="${c}" stroke-width="16" stroke-linecap="round"/>`,
  // ---- Navidad
  arbol: (c) => `
    <polygon fill="${c}" points="256,58 286,114 344,116 298,150 314,204 256,172 198,204 214,150 168,116 226,114"/>
    <path fill="${c}" d="M256 180 L332 276 H292 L370 368 H142 L220 276 H180 Z"/>
    <rect x="226" y="380" width="60" height="64" rx="10" fill="${c}"/>`,
  // El roscón de Reyes visto un poco desde arriba: el anillo, su canto y las frutas
  // escarchadas recortadas encima (sin ellas sería un donut).
  roscon: (c) => `
    <path fill-rule="evenodd" fill="${c}" d="M256 146 C392 146 470 202 470 264 C470 328 392 376 256 376 C120 376 42 328 42 264 C42 202 120 146 256 146 Z
      M256 228 C318 228 350 246 350 264 C350 284 318 298 256 298 C194 298 162 284 162 264 C162 246 194 228 256 228 Z
      ${[[120, 228, 26, 14, -20], [254, 186, 28, 14, 0], [388, 226, 26, 14, 20], [410, 300, 24, 13, -15], [102, 304, 24, 13, 15], [256, 338, 28, 14, 0]]
        .map(([x, y, rx, ry, g]) => elipse(x, y, rx, ry, g)).join(" ")}"/>
    <path fill="${c}" d="M42 282 C42 344 120 394 256 394 C392 394 470 344 470 282 L470 314 C470 378 392 426 256 426 C120 426 42 378 42 314 Z"/>`,
  // ---- bar
  copa: (c) => `
    <path d="M150 92 H362 C362 214 322 276 268 286 V392 H330 A18 18 0 0 1 330 428 H182 A18 18 0 0 1 182 392 H244 V286 C190 276 150 214 150 92 Z" fill="${c}" stroke="${c}" stroke-width="8" stroke-linejoin="round"/>`,
  // El cóctel: la copa en V, con su aceituna en el palillo.
  coctel: (c) => `
    <path d="M330 76 L292 128" stroke="${c}" stroke-width="14" stroke-linecap="round" fill="none"/>
    <circle cx="338" cy="64" r="26" fill="${c}"/>
    <path d="M112 132 H400 L270 280 V404 H332 A16 16 0 0 1 332 436 H180 A16 16 0 0 1 180 404 H242 V280 Z" fill="${c}" stroke="${c}" stroke-width="12" stroke-linejoin="round"/>`,
  // La espuma va separada del vaso, y el vaso con sus dos estrías (huecos): sin ellas era un bloque.
  jarra: (c) => `
    <path d="M126 196 a40 40 0 0 1 28 -68 a52 52 0 0 1 92 -22 a50 50 0 0 1 86 20 a38 38 0 0 1 22 70 z" fill="${c}"/>
    <path fill-rule="evenodd" fill="${c}" d="M140 214 H340 V416 A28 28 0 0 1 312 444 H168 A28 28 0 0 1 140 416 Z
      M186 268 a10 10 0 0 1 20 0 v104 a10 10 0 0 1 -20 0 z M230 268 a10 10 0 0 1 20 0 v104 a10 10 0 0 1 -20 0 z M274 268 a10 10 0 0 1 20 0 v104 a10 10 0 0 1 -20 0 z"/>
    <path d="M340 252 h32 a50 50 0 0 1 0 100 h-32" fill="none" stroke="${c}" stroke-width="28"/>`,
  // ---- genéricas
  corazon: (c) => `
    <path d="M256 434 C 96 332 62 232 116 168 C 164 110 234 124 256 180 C 278 124 348 110 396 168 C 450 232 416 332 256 434 z" fill="${c}"/>`,
  estrella: (c) => `
    <polygon points="256,104 293,208 404,212 317,280 348,388 256,326 164,388 195,280 108,212 219,208" fill="${c}" stroke="${c}" stroke-width="30" stroke-linejoin="round"/>`,
  // La almohadilla con su forma (ancha abajo, con dos lóbulos) y cuatro dedos inclinados hacia
  // fuera: antes eran cinco óvalos rectos y parecía una flor.
  huella: (c) => `
    <g fill="${c}">
      <path d="M256 262 C318 262 384 326 384 382 C384 432 338 446 300 430 C272 418 240 418 212 430 C174 446 128 432 128 382 C128 326 194 262 256 262 Z"/>
      <ellipse cx="120" cy="246" rx="38" ry="50" transform="rotate(-24 120 246)"/>
      <ellipse cx="392" cy="246" rx="38" ry="50" transform="rotate(24 392 246)"/>
      <ellipse cx="204" cy="150" rx="42" ry="56" transform="rotate(-8 204 150)"/>
      <ellipse cx="308" cy="150" rx="42" ry="56" transform="rotate(8 308 150)"/>
    </g>`,
  pesa: (c) => `
    <g fill="${c}">
      <rect x="120" y="236" width="272" height="40" rx="20"/>
      <rect x="74" y="184" width="58" height="144" rx="20"/><rect x="380" y="184" width="58" height="144" rx="20"/>
      <rect x="36" y="214" width="40" height="84" rx="16"/><rect x="436" y="214" width="40" height="84" rx="16"/>
    </g>`,
  // La pala de pádel: cabeza de gota con sus agujeros, el hueco del corazón y el puño corto.
  // Los agujeros la separan de una raqueta de ping-pong; más de siete se emborronan a 30 px.
  pala: (c) => `
    <g transform="translate(-21 12) rotate(38 256 256)" fill="${c}">
      <path fill-rule="evenodd" d="M256 24 C346 24 400 90 400 168 C400 244 344 288 300 338 L212 338 C168 288 112 244 112 168 C112 90 166 24 256 24 Z
        ${[[256, 84], [194, 116], [318, 116], [256, 150], [194, 182], [318, 182], [256, 216]].map(([x, y]) => elipse(x, y, 19, 19, 0)).join(" ")}
        M228 312 L284 312 L256 266 Z"/>
      <rect x="226" y="354" width="60" height="134" rx="24"/>
    </g>`,
  // La pelota, con las dos costuras en hueco: sin ellas es un círculo cualquiera.
  pelota: (c) => `
    <path fill="${c}" d="M196 85 A181 181 0 0 1 316 85 C268 190 268 322 316 427 A181 181 0 0 1 196 427 C244 322 244 190 196 85 Z"/>
    <path fill="${c}" d="M166 98 A181 181 0 0 0 166 414 C208 316 208 196 166 98 Z M346 98 A181 181 0 0 1 346 414 C304 316 304 196 346 98 Z"/>`,
  // Seis pétalos que no llegan al centro y el botón en medio: los huecos la hacen flor y no trébol.
  flor: (c) => `
    <g fill="${c}">
      ${[0, 60, 120, 180, 240, 300].map((g) => `<ellipse cx="256" cy="130" rx="54" ry="80" transform="rotate(${g} 256 256)"/>`).join("")}
      <circle cx="256" cy="256" r="34"/>
    </g>`,
  libro: (c) => `
    <path d="M92 124 q78 -32 154 10 v296 q-76 -40 -154 -10 z" fill="${c}"/>
    <path d="M420 124 q-78 -32 -154 10 v296 q76 -40 154 -10 z" fill="${c}"/>`,
  // ---- nutrición / suplementos
  bote: (c) => `
    <rect x="150" y="86" width="212" height="62" rx="20" fill="${c}"/>
    <rect x="186" y="148" width="140" height="26" fill="${c}"/>
    <rect x="140" y="174" width="232" height="268" rx="38" fill="none" stroke="${c}" stroke-width="26"/>
    <rect x="168" y="250" width="176" height="92" rx="12" fill="${c}"/>`,
  shaker: (c) => `
    <rect x="200" y="62" width="112" height="30" rx="14" fill="${c}"/>
    <rect x="176" y="92" width="160" height="56" rx="18" fill="${c}"/>
    <path d="M170 158 h172 l22 232 a46 46 0 0 1 -46 50 h-124 a46 46 0 0 1 -46 -50 z" fill="none" stroke="${c}" stroke-width="26"/>
    <g fill="${c}">
      <rect x="208" y="252" width="94" height="18" rx="9"/>
      <rect x="208" y="306" width="64" height="18" rx="9"/>
      <rect x="208" y="360" width="94" height="18" rx="9"/>
    </g>`,
  manzana: (c) => `
    <path d="M256 104 q-10 -42 -74 -48 q6 52 62 64" fill="${c}"/>
    <path d="M258 164 q-4 -48 24 -72" fill="none" stroke="${c}" stroke-width="20" stroke-linecap="round"/>
    <path d="M256 198 C 214 152 130 166 120 252 C 110 338 166 452 224 452 C 242 452 244 442 256 442
             C 268 442 270 452 288 452 C 346 452 402 338 392 252 C 382 166 298 152 256 198 Z" fill="${c}"/>`,
  rayo: (c) => `
    <polygon points="292,66 142,282 236,282 208,446 370,220 270,220" fill="${c}" stroke="${c}" stroke-width="22" stroke-linejoin="round"/>`,
  // ---- letras (glifos.js)
  texto: (c, texto) => svgTextoCuadrado(texto, { cx: 256, cy: 256, alto: 300, color: c }),
};

// Hasta dónde llega la TINTA de cada marca dentro del lienzo de 512: de arriba
// abajo y de izquierda a derecha ([y0, y1, x0, x1]). Solo hace falta en el modo
// relleno, para que "la mitad" sea la mitad de la taza y no la mitad del cuadrado
// que la contiene, y para poner en fila los premios guardados sin huecos raros.
// Las que no estén aquí usan el margen de siempre. Los anchos salen de rasterizar
// cada marca; una marca nueva de relleno los necesita igual.
const CAJA = {
  taza: [100, 378, 120, 416], tazon: [59, 448, 82, 440], vaso: [62, 437, 130, 382], jarra: [86, 444, 114, 436], copa: [88, 432, 146, 366],
  helado: [82, 430, 144, 368], galleta: [72, 452, 65, 446], corazon: [110, 436, 92, 420], burger: [94, 418, 100, 412],
  grano: [84, 428, 113, 399], bote: [86, 455, 127, 385], shaker: [62, 455, 135, 377], manzana: [56, 452, 119, 393],
  rayo: [55, 457, 131, 381], tarta: [40, 436, 72, 440],
  trozo: [68, 444, 40, 458], arbol: [58, 444, 168, 344], roscon: [146, 426, 42, 470],
  boba: [19, 466, 126, 386], zumo: [39, 464, 160, 408], botella: [46, 462, 178, 334], coctel: [38, 442, 106, 406],
  pan: [114, 398, 68, 444], donut: [66, 446, 66, 446], cupcake: [52, 464, 128, 384], taco: [162, 387, 42, 470],
  patatas: [65, 466, 128, 385], ramen: [68, 448, 70, 442], sushi: [148, 386, 69, 443],
  pala: [52, 459, 78, 435], pelota: [75, 436, 73, 438],
  croissant: [128, 389, 91, 421], huella: [94, 437, 79, 433], flor: [50, 462, 72, 440], estrella: [89, 403, 93, 419],
};
const CAJA_POR_DEFECTO = [40, 472, 40, 472];

/** Marcas que se saben dibujar, en el orden en que salen en el selector. */
export const MARCAS = Object.keys(DIBUJOS);
/** Las de una tienda concreta (su logo de verdad): solo salen en su editor (lib/kits.js). */
export const MARCAS_PROPIAS = Object.keys(DIBUJOS_PROPIOS);
const TODAS = { ...DIBUJOS, ...DIBUJOS_PROPIOS };
/** Formas de la casilla de un sello. */
export const FORMAS = ["circulo", "redondeado", "cuadrado", "rombo", "hexagono"];
/** Fondos de la banda. */
export const BANDAS = ["clara", "oscura", "blanca", "degradado", "rayas"];
/**
 * Cómo se REPARTEN dos cartillas en la misma banda: una encima de otra (filas)
 * o una al lado de otra (lados). Cómo cuenta cada una es cosa suya
 * (`cartilla.modo`, cualquiera de MODOS), igual que una tienda de una cartilla.
 * "llenar" es el nombre viejo de "lados con las dos llenándose".
 */
export const MODOS_DOBLES = ["filas", "lados"];

/**
 * Cómo se escribe la cuenta ("5/8"), `tema.cifras`: gruesas (Inter Bold), normales
 * (Inter Medium) o cuadradas. Sin elegir, cada banda sigue con las que llevaba:
 * cuadradas, menos las dos cartillas que se llenan lado a lado, que van normales.
 * Una tienda no cambia de letra por un despliegue.
 */
export const CIFRAS = ["gruesas", "normales", "cuadradas"];
export const cifrasDe = (tema, deSiempre = "cuadradas") => (CIFRAS.includes(tema?.cifras) ? tema.cifras : deSiempre);
/**
 * Cómo se pintan varias cartillas en BARRA una debajo de otra, `tema.barras`
 * (svgStripBarras, 11-12-2026, lo eligió Víctor con Forn Almenar): un tramo por punto
 * con rayas entre filas (de partida), una barra que se llena con una muesca por
 * punto, o cada fila en su ficha con un tramo por punto.
 */
export const BARRAS = ["tramos", "continua", "fichas"];
export const barrasDe = (tema) => (BARRAS.includes(tema?.barras) ? tema.barras : "tramos");
/**
 * Cómo se cuentan los sellos en la banda. Lo básico, a propósito (31-10-2026):
 * las fases de la luna, la constelación, la planta y compañía se quitaron por
 * recargadas. Lo que alguien tuviera guardado con ellos se pinta con el básico
 * que más se le parece (MODOS_RETIRADOS).
 */
export const MODOS = ["casillas", "relleno", "porciones", "pizza", "barra", "anillos", "cifra"];

/** Los modos que ya no se ofrecen, y cuál se pinta en su lugar. */
export const MODOS_RETIRADOS = {
  luna: "anillos", constelacion: "casillas", camino: "casillas", planta: "relleno", mosaico: "relleno",
  torre: "barra", pesas: "barra", pulso: "barra", escalera: "barra", aguja: "cifra",
};

/** El modo que se pinta para un valor guardado: el mismo, su sustituto si se retiró, o null. */
export const resolverModo = (modo) => (MODOS.includes(modo) ? modo : Object.hasOwn(MODOS_RETIRADOS, String(modo)) ? MODOS_RETIRADOS[modo] : null);

/**
 * Los modos, agrupados por LO QUE HACEN. Muchas opciones de golpe no se
 * eligen, se sufren: primero se escoge la idea (se llena, se cierra, es un
 * camino…) y dentro de ella la variante. El orden de cada familia importa: el
 * primero es el que representa a la familia en el selector.
 *
 * Lo que se guarda en el tema sigue siendo SOLO `modo`. La familia se deduce,
 * así que las tiendas de antes no tienen que cambiar nada.
 */
export const FAMILIAS = {
  casillas: ["casillas"],
  llenar: ["relleno"],
  cerrar: ["anillos", "porciones", "pizza"],
  fila: ["barra"],
  marcador: ["cifra"],
};

/** Nombres de familia, en el orden del selector. */
export const NOMBRES_FAMILIA = Object.keys(FAMILIAS);

/** A qué familia pertenece un modo (los desconocidos caen en casillas). */
export const familiaDeModo = (modo) =>
  NOMBRES_FAMILIA.find((f) => FAMILIAS[f].includes(modo)) || "casillas";

/** Las variantes de una familia, o las de casillas si no existe. */
export const modosDeFamilia = (familia) => FAMILIAS[familia] || FAMILIAS.casillas;

// Nombres viejos: antes la marca se llamaba como el estilo que la usaba.
const ALIAS = { coffee: "taza", barber: "tijeras" };

/**
 * Nombre bueno de una marca, o null si no existe. Traduce los nombres viejos,
 * que siguen guardados en los temas de las tiendas de siempre.
 */
export const resolverMarca = (valor) => {
  // Un icono subido por la tienda ("propia:<id>", lib/propios.js): si es suyo lo
  // decide el servidor al guardar; aquí basta con que tenga buena forma.
  if (esMarcaPropia(valor)) return valor;
  const v = ALIAS[valor] || valor;
  return typeof v === "string" && Object.hasOwn(TODAS, v) ? v : null;
};

/** El data URI de un icono propio que el tema lleva dentro (`tema.iconos`), o null. */
const iconoDe = (tema, marca) => {
  const uri = tema?.iconos?.[idDeMarca(marca)];
  return typeof uri === "string" && uri.startsWith("data:image/png;base64,") ? uri : null;
};

/** La marca si se puede dibujar CON ESTE TEMA: un icono propio sin su imagen dentro, no. */
const marcaDibujable = (tema, valor) => {
  const m = resolverMarca(valor);
  return m && esMarcaPropia(m) && !iconoDe(tema, m) ? null : m;
};

/**
 * Un icono propio, de un color como los de DIBUJOS: la imagen guardada es la
 * silueta en blanco sobre transparente y hace de MÁSCARA de un cuadrado del
 * color que toque. Así vale en el logo, dentro de un sello lleno o llenándose.
 * El id de la máscara es el del icono: repetido en varios sellos es el mismo.
 */
function dibujoPropio(tema, marca, color) {
  const uri = iconoDe(tema, marca);
  if (!uri) return "";
  const id = `pm-${idDeMarca(marca)}`;
  return `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512">`
    + `<image href="${uri}" x="0" y="0" width="512" height="512"/></mask></defs>`
    + `<rect width="512" height="512" fill="${color}" mask="url(#${id})"/>`;
}

/**
 * Las piezas con las que se va a dibujar este tema, con sus valores por defecto
 * ya puestos. Es LA regla: un tema guardado antes de que existieran las piezas
 * solo tiene `estilo`, y de ahí salen las que le tocaban entonces, para que se
 * siga pintando igual que el primer día.
 */
export function piezasDeTema(tema = {}) {
  return {
    marca: marcaDibujable(tema, tema.marca) || resolverMarca(tema.estilo) || "taza",
    texto: typeof tema.texto === "string" ? tema.texto : "",
    forma: FORMAS.includes(tema.forma) ? tema.forma : (tema.estilo === "barber" ? "redondeado" : "circulo"),
    banda: BANDAS.includes(tema.banda) || (tema.banda === "foto" && fotoDe(tema)) ? tema.banda : (tema.estilo === "barber" ? "oscura" : "clara"),
    modo: resolverModo(tema.modo) || "casillas",
    doble: tema.doble === "llenar" ? "lados" : MODOS_DOBLES.includes(tema.doble) ? tema.doble : "filas",
  };
}

/**
 * Cómo cuenta UNA de las dos cartillas. Las guardadas antes de que cada una
 * tuviera su modo no lo llevan: casillas, salvo las del viejo "llenar".
 */
export function modoDeCartilla(tema, cartilla) {
  const guardado = resolverModo(cartilla?.modo);
  if (guardado) return guardado;
  return tema?.doble === "llenar" ? "relleno" : "casillas";
}

/** Qué marca toca y con qué texto. */
function marcaDe(tema = {}) {
  const { marca, texto } = piezasDeTema(tema);
  return { nombre: marca, texto };
}

const HEX = /^#[0-9a-f]{6}$/i;

/**
 * El tema tal como se DIBUJA en el pase: con `detalle`, ese es el color del
 * logo, los sellos y las etiquetas (va en `accent` para que el dibujo no tenga
 * que saber nada). Sin él, el de la tienda. Aplicarlo dos veces no cambia nada.
 */
export function temaDelPase(tema = {}) {
  return HEX.test(String(tema.detalle || "")) ? { ...tema, accent: tema.detalle } : tema;
}

/** El color de las etiquetas del pase (Apple, la vista previa y la tarjeta web). */
export const colorDelPase = (tema) => temaDelPase(tema).accent;

/** Luminancia relativa (WCAG) de un #rrggbb; 0 si no se entiende. */
function luz(hex) {
  if (!HEX.test(String(hex || ""))) return 0;
  const [r, g, b] = hex.slice(1).match(/../g).map((x) => {
    const c = parseInt(x, 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const esClaro = (hex) => luz(hex) > 0.6;

/** ¿Pide texto oscuro encima? (blanco, crema…). */
export const esColorClaro = esClaro;

/**
 * La tinta de lo que va ENCIMA del color del pase (la marca dentro de un sello
 * lleno): blanca, salvo que ese color sea claro. Entonces la del fondo de la
 * tarjeta: sello blanco con la galleta verde, sobre la tarjeta verde.
 */
function tintaSobre(tema) {
  if (!esClaro(tema.accent)) return "#ffffff";
  return !tema.cardBg || esClaro(tema.cardBg) ? "#1b1e23" : tema.cardBg;
}

// ------------------------------------------------------------ puntos de regalo
// Los puntos con que la tienda regala la tarjeta (lib/regalo.js) se distinguen de
// los ganados: en casillas, un lacito colgado de cada uno, como el sello de
// «regalo» de una cartilla de papel; en los modos con cuenta, «2 de regalo» bajo
// la cifra. Un paquete con su lazo, dibujado (nada de <text> ni de emojis).

/** Un paquete con lazo, centrado en (cx, cy) y de `lado` de alto, de un color. */
export function svgRegalo(cx, cy, lado, color) {
  const k = lado / 100;
  const x = (v) => n2(cx + (v - 50) * k);
  const y = (v) => n2(cy + (v - 52) * k);
  const caja = (x0, y0, ancho, alto, rx) =>
    `<rect x="${x(x0)}" y="${y(y0)}" width="${n2(ancho * k)}" height="${n2(alto * k)}" rx="${n2(rx * k)}" fill="${color}"/>`;
  // La cinta es el hueco del medio: sale del color de lo que haya detrás.
  const lazo = (lado) => {
    const s = lado;
    return `<path d="M${x(50)} ${y(31)} C${x(50 - 9 * s)} ${y(30)} ${x(50 - 27 * s)} ${y(27)} ${x(50 - 25 * s)} ${y(15)}`
      + ` C${x(50 - 23 * s)} ${y(4)} ${x(50 - 6 * s)} ${y(12)} ${x(50)} ${y(31)} Z" fill="none" stroke="${color}"`
      + ` stroke-width="${n2(8 * k)}" stroke-linejoin="round"/>`;
  };
  return caja(8, 33, 38, 19, 4) + caja(54, 33, 38, 19, 4)
    + caja(14, 56, 32, 38, 4) + caja(54, 56, 32, 38, 4)
    + lazo(1) + lazo(-1);
}

/** El lacito que cuelga de una casilla regalada, arriba a la derecha. */
function lacito(tema, cx, cy, d) {
  const r = d * 0.25;
  const bx = cx + d * 0.36, by = cy - d * 0.36;
  const oscura = esOscura(tema);
  const fondo = oscura ? tema.accent : tintaSobre(tema);
  const tinta = oscura ? "#101013" : tema.accent;
  return `<circle cx="${n2(bx)}" cy="${n2(by)}" r="${n2(r + d * 0.035)}" fill="${tinta}"/>`
    + `<circle cx="${n2(bx)}" cy="${n2(by)}" r="${n2(r)}" fill="${fondo}"/>`
    + svgRegalo(bx, by + r * 0.04, r * 1.25, tinta);
}

/**
 * «2 de regalo» con su paquete, centrado en `cx` y con la línea base en `base`.
 * Encoge si no cabe en `ancho`.
 */
function etiquetaRegalo(n, cx, base, tamMax, ancho, color) {
  const texto = `${n} de regalo`;
  const tamPara = (tam) => tam * 1.25 + anchoTexto(texto, tam);
  const tam = Math.min(tamMax, tamMax * (ancho / tamPara(tamMax)));
  const total = tamPara(tam);
  const x0 = cx - total / 2;
  const alto = tam * 0.98;
  return svgRegalo(x0 + alto / 2, base - alto * 0.5, alto, color)
    + svgTexto(texto, { x: x0 + tam * 1.25, y: base, tam, color, opacidad: 0.9 });
}

/**
 * Lo que cambia en un modo con cuenta cuando hay regalo: la cifra sube un poco y
 * debajo va la etiqueta. Sin regalo, la cifra donde siempre y nada más.
 */
function conEtiqueta(regalo, h, cy) {
  return regalo > 0 ? cy - h * 0.085 : cy;
}
function etiquetaBajoCuenta(regalo, cx, cy, h, ancho, color) {
  if (!(regalo > 0)) return "";
  return etiquetaRegalo(regalo, cx, cy + h * 0.27, h * 0.105, ancho, color);
}

const forma = (tema) => piezasDeTema(tema).forma;
const modo = (tema) => piezasDeTema(tema).modo;
const banda = (tema) => piezasDeTema(tema).banda;
const esOscura = (tema) => banda(tema) === "oscura";

/**
 * Coloca la marca del tema, centrada en (cx, cy) y con lado `lado`.
 * @returns {string} puede ser "" (p. ej. un texto que no se sabe dibujar)
 */
function colocar(tema, color, cx, cy, lado) {
  const { nombre, texto } = marcaDe(tema);
  const cuerpo = esMarcaPropia(nombre) ? dibujoPropio(tema, nombre, color) : TODAS[nombre](color, texto);
  if (!cuerpo) return "";
  return `<g transform="translate(${cx - lado / 2} ${cy - lado / 2}) scale(${lado / 512})">${cuerpo}</g>`;
}

/**
 * La marca suelta, sin <svg> alrededor: para meterla dentro de otro dibujo (las
 * tarjetas a pantalla completa, lib/poster). Con `marca` se dibuja otra que no es
 * la de la tienda (el café de un catálogo de premios).
 */
export const piezaMarca = (tema, color, cx, cy, lado, marca = null) => colocar(conEsaMarca(tema, marca), color, cx, cy, lado);

// Un icono que subió la tienda (`propia:<id>`) también vale: el de una de sus cartillas no es el del logo.
const conEsaMarca = (tema, marca) => (marca && (TODAS[marca] || (esMarcaPropia(marca) && iconoDe(tema, marca))) ? { ...tema, marca } : tema);

// La tinta de las que no están en CAJA (o van flojas), rasterizadas. Aparte y no allí a propósito: CAJA
// coloca la banda de siempre, y moverla cambiaría la tarjeta de quien ya la lleva.
const TINTA = {
  tijeras: [118, 412, 110, 402], peine: [146, 344, 86, 426], poste: [76, 436, 170, 342], pizza: [110, 414, 108, 404],
  arbol: [59, 444, 142, 370], corazon: [131, 434, 92, 420], pesa: [184, 328, 36, 476], libro: [110, 430, 92, 420],
};
const tintaDeTexto = (t) => [100, 412, ...(t.length === 1 ? [157, 355] : t.length === 2 ? [49, 463] : [0, 512])];

/** Dónde tiene la tinta esa marca en su lienzo de 512: para llenarla o centrarla por lo que se ve. */
export function tintaDe(tema, marca = null) {
  const { nombre, texto } = marcaDe(conEsaMarca(tema, marca));
  const [y0, y1, x0 = CAJA_POR_DEFECTO[2], x1 = CAJA_POR_DEFECTO[3]] = nombre === "texto" ? tintaDeTexto(texto) : TINTA[nombre] || CAJA[nombre] || CAJA_PROPIA[nombre] || CAJA_POR_DEFECTO;
  return { nombre, x0, y0, x1, y1 };
}

// La pizza va a todo color y en relieve, en vidrio o en cacao se queda en un triángulo liso: aquí, de uno.
const PIZZA_DE_UN_COLOR = (c) => `
    <path fill-rule="evenodd" fill="${c}" d="M256 110 L374 342 Q256 386 138 342 Z ${elipse(248, 238, 20, 20, 0)} ${elipse(300, 306, 19, 19, 0)} ${elipse(214, 318, 18, 18, 0)}"/>
    <path d="M126 372 Q256 420 386 372" fill="none" stroke="${c}" stroke-width="34" stroke-linecap="round"/>`;

/** Como `piezaMarca`, pero siempre de UN color: para un dibujo que hace de molde (lacre, vidrio, cacao). */
export function siluetaMarca(tema, color, cx, cy, lado, marca = null) {
  if (tintaDe(tema, marca).nombre !== "pizza") return piezaMarca(tema, color, cx, cy, lado, marca);
  return `<g transform="translate(${cx - lado / 2} ${cy - lado / 2}) scale(${lado / 512})">${PIZZA_DE_UN_COLOR(color)}</g>`;
}

const svg = (w, h, cuerpo) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${cuerpo}</svg>`;

// ---------------------------- icono y logo ----------------------------
export function svgIcono(tema) {
  const lado = TAM.icon * 3;
  const oscura = esOscura(tema);
  const fondo = oscura ? "#17171c" : tema.accent;
  const trazo = oscura ? tema.accent : "#ffffff";
  const radio = forma(tema) === "cuadrado" ? 0 : lado * 0.22;
  return svg(lado, lado, `<rect width="${lado}" height="${lado}" rx="${radio}" fill="${fondo}"/>${colocar(tema, trazo, lado / 2, lado / 2, lado * 0.9)}`);
}

export function svgLogo(tema) {
  const lado = TAM.logo * 3;
  return svg(lado, lado, colocar(tema, tema.accent, lado / 2, lado / 2, lado));
}

/**
 * La marca sobre un fondo liso, para lo que no es el pase de Apple: el icono de
 * la tarjeta instalada en Android, el logo de Google Wallet (que lo recorta en
 * círculo) y la insignia de las notificaciones. Mismo dibujo, otro marco.
 *
 * @param {object} tema
 * @param {number} lado  lienzo cuadrado
 * @param {{fondo?:string|null, color?:string, escala?:number, radio?:number}} [opciones]
 *   `fondo` null = transparente; `escala` = qué parte del lado ocupa la marca
 *   (Android recorta los iconos adaptables y Google el logo: hay que dejar aire).
 */
export function svgMarca(tema, lado, { fondo, color, escala = 0.9, radio = 0 } = {}) {
  const oscura = esOscura(tema);
  const relleno = fondo === undefined ? (oscura ? "#17171c" : tema.accent) : fondo;
  const tinta = color || (oscura ? tema.accent : "#ffffff");
  const rect = relleno ? `<rect width="${lado}" height="${lado}" rx="${radio}" fill="${relleno}"/>` : "";
  return svg(lado, lado, rect + colocar(tema, tinta, lado / 2, lado / 2, lado * escala));
}

/**
 * Logo para Google Wallet: la marca en el color de la tienda sobre el fondo de
 * su tarjeta. Google lo recorta en círculo y lo pone ENCIMA de su color de
 * acento: con fondo de acento (como el icono) el círculo desaparecería.
 */
export const svgLogoGoogle = (tema, lado = 660) =>
  svgMarca(tema, lado, { fondo: tema.cardBg || "#ffffff", color: colorDelPase(tema), escala: 0.6 });

/**
 * La misma banda pero opaca, sobre el fondo de la tarjeta. En Apple la banda se
 * pinta sobre `cardBg`; en Google va sobre su color de acento, y una banda
 * "clara" (acento al 10 %) dejaría los sellos del mismo color que el fondo.
 */
export function svgBandaOpaca(svgTexto, fondo) {
  const fin = svgTexto.indexOf(">") + 1;
  return `${svgTexto.slice(0, fin)}<rect width="100%" height="100%" fill="${fondo || "#ffffff"}"/>${svgTexto.slice(fin)}`;
}

// ------------------------------- banda -------------------------------
/**
 * Lo que Wallet puede comerse de cada lado de la banda. El PNG es de 375×123 pero el
 * iPhone lo pinta a 139 de alto en una tarjeta de 360 (lib/vistaWallet.js): escala
 * 1,13 y recorta unos 28 puntos por lado. Lo que tenga que verse entero (casillas)
 * se queda dentro de esto.
 */
export const LATERAL_SEGURO = 0.09;

/**
 * Posiciones de `n` sellos repartidos en filas dentro de w x h. Pura (testeada).
 * `lateral`: el margen de los lados, si es distinto del de arriba y abajo.
 */
export function rejillaSellos(n, w, h, margen, lateral = margen) {
  const filas = n <= 7 ? 1 : n <= 16 ? 2 : 3;
  const columnas = Math.ceil(n / filas);
  const celdaW = (w - lateral * 2) / columnas;
  const celdaH = (h - margen * 2) / filas;
  const diametro = Math.min(celdaW, celdaH) * 0.8;
  return Array.from({ length: n }, (_, i) => ({
    cx: lateral + celdaW * ((i % columnas) + 0.5),
    cy: margen + celdaH * (Math.floor(i / columnas) + 0.5),
    d: diametro,
  }));
}

/**
 * La casilla de un sello, centrada y con los atributos que se le pasen. Es la
 * misma figura llena que vacía: solo cambian el relleno y el trazo.
 */
export function svgCasilla(nombre, cx, cy, lado, atributos) {
  const r = lado / 2;
  if (nombre === "circulo") return `<circle cx="${cx}" cy="${cy}" r="${r}" ${atributos}/>`;
  if (nombre === "rombo") {
    return `<polygon points="${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}" ${atributos}/>`;
  }
  if (nombre === "hexagono") {
    const q = r * 0.5, a = r * 0.866; // hexágono de pie
    const p = [[cx, cy - r], [cx + a, cy - q], [cx + a, cy + q], [cx, cy + r], [cx - a, cy + q], [cx - a, cy - q]];
    return `<polygon points="${p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")}" ${atributos}/>`;
  }
  const rx = nombre === "cuadrado" ? 0 : lado * 0.22;
  return `<rect x="${cx - r}" y="${cy - r}" width="${lado}" height="${lado}" rx="${rx}" ${atributos}/>`;
}

const n2 = (v) => Number(v.toFixed(1));

// ------------------------- ids y degradados -------------------------
/**
 * Prefijo de id propio de ESTE dibujo, para sus degradados y recortes. En el
 * .pkpass cada SVG es un fichero aparte y daría igual, pero el admin pinta
 * muchas bandas en la misma página: sin esto, el degradado de la primera se
 * quedaría con el id y las demás saldrían con su color.
 */
function idDe(tema, meta, sellos) {
  const p = piezasDeTema(tema);
  const color = String(tema.accent || "").replace(/[^0-9a-z]/gi, "");
  return `${p.modo}-${p.marca}-${p.forma}-${p.banda}-${meta}-${sellos}-${color}`;
}

/** Degradado vertical del mismo color: quita la sensación de recorte plano. */
const brillo = (id, color) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">`
  + `<stop offset="0" stop-color="${color}" stop-opacity="1"/>`
  + `<stop offset="1" stop-color="${color}" stop-opacity="0.74"/></linearGradient>`;

/** Resplandor que se apaga hacia fuera, para lo que tiene que "brillar". */
const halo = (id, color) =>
  `<radialGradient id="${id}">`
  + `<stop offset="0.5" stop-color="${color}" stop-opacity="0.38"/>`
  + `<stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;

/**
 * Luz que viene de arriba a la izquierda, en coordenadas del lienzo (no de cada
 * figura): así todas las porciones de una tarta comparten el mismo foco en vez
 * de tener cada una el suyo, que es lo que delata a un dibujo plano.
 */
const foco = (id, color, cx, cy, r) =>
  `<radialGradient id="${id}" gradientUnits="userSpaceOnUse"`
  + ` cx="${n2(cx - r * 0.3)}" cy="${n2(cy - r * 0.35)}" r="${n2(r * 1.7)}">`
  + `<stop offset="0" stop-color="${color}" stop-opacity="1"/>`
  + `<stop offset="1" stop-color="${color}" stop-opacity="0.7"/></radialGradient>`;

/** El fondo de la banda: lo de detrás de los sellos. */
function fondoDeBanda(tema, w, h, id) {
  const a = tema.accent;
  switch (banda(tema)) {
    case "oscura":
      return `<defs><pattern id="${id}-poste" width="36" height="36" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="18" height="36" fill="${a}"/></pattern></defs>
        <rect width="${w}" height="${h}" fill="#101013"/><rect width="18" height="${h}" fill="url(#${id}-poste)"/>`;
    case "blanca":
      return `<rect width="${w}" height="${h}" fill="#ffffff"/>`;
    case "degradado": {
      // Con el detalle claro (crema, blanco) sobre una tarjeta oscura, el degradado de
      // ese color era un velo blanco que apagaba la tarjeta (Efecto, 14-12-2026). Ahí
      // se oscurece: la banda sale como la tarjeta, más honda arriba a la izquierda.
      const [c, o0, o1] = esClaro(a) ? ["#000000", 0.32, 0.06] : [a, 0.28, 0.06];
      return `<defs><linearGradient id="${id}-fondo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="${c}" stop-opacity="${o0}"/><stop offset="1" stop-color="${c}" stop-opacity="${o1}"/>
        </linearGradient></defs><rect width="${w}" height="${h}" fill="url(#${id}-fondo)"/>`;
    }
    case "foto": {
      // Una foto de la tienda (lib/propios.js), a sangre, con un velo del color de
      // la tarjeta para que los sellos se lean encima. `fotoBanda` (el data URI) no
      // se guarda: lo pone quien dibuja (el servidor la lee del almacén, el
      // navegador la pide). Mientras no está, la banda clara de siempre.
      const velo = `<rect width="${w}" height="${h}" fill="${tema.cardBg || "#ffffff"}" opacity="0.45"/>`;
      return typeof tema.fotoBanda === "string" && tema.fotoBanda.startsWith("data:image/")
        ? `<image href="${tema.fotoBanda}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>${velo}`
        : `<rect width="${w}" height="${h}" fill="${a}" opacity="0.10"/>`;
    }
    case "rayas":
      return `<defs><pattern id="${id}-rayas" width="44" height="44" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="44" height="44" fill="${a}" fill-opacity="0.07"/><rect width="22" height="44" fill="${a}" fill-opacity="0.16"/>
        </pattern></defs><rect width="${w}" height="${h}" fill="url(#${id}-rayas)"/>`;
    default:
      return `<rect width="${w}" height="${h}" fill="${a}" opacity="0.10"/>`;
  }
}

/** Una casilla por sello: la cartilla de toda la vida. */
function bandaCasillas(tema, meta, sellos, w, h, lado = 0, regalo = 0) {
  const oscura = esOscura(tema);
  const casilla = forma(tema);
  // Con una marca de varias letras dentro, los sellos se emborronan: se dejan llenos a secas.
  const { nombre, texto } = marcaDe(tema);
  const conMarca = nombre !== "texto" || texto.length === 1;

  // Los lados, con el margen que el iPhone no recorta (`lado`): con cinco casillas por
  // fila (diez puntos) la primera y la última salían cortadas en el Wallet.
  return rejillaSellos(meta, w, h, 36, Math.max(36, w * lado)).map(({ cx, cy, d }, i) => {
    const lleno = i < sellos;
    const deRegalo = lleno && i < regalo ? lacito(tema, cx, cy, d) : "";
    if (oscura) {
      return lleno
        ? svgCasilla(casilla, cx, cy, d, `fill="${tema.accent}" fill-opacity="0.18" stroke="${tema.accent}" stroke-width="4"`)
          + (conMarca ? colocar(tema, tema.accent, cx, cy, d * 0.8) : "") + deRegalo
        : svgCasilla(casilla, cx, cy, d, `fill="none" stroke="#ffffff" stroke-opacity="0.2" stroke-width="3"`);
    }
    return lleno
      ? svgCasilla(casilla, cx, cy, d, `fill="${tema.accent}"`)
        + (conMarca ? colocar(tema, tintaSobre(tema), cx, cy, d * 0.78) : "") + deRegalo
      : svgCasilla(casilla, cx, cy, d - 6, `fill="none" stroke="${tema.accent}" stroke-opacity="0.45" stroke-width="5" stroke-dasharray="14 10"`);
  }).join("");
}

/**
 * Un solo dibujo grande que se LLENA de abajo arriba, un cacho por sello: la
 * taza que se va llenando. No hace falta ninguna imagen a medida ni una marca
 * especial — se pinta la misma marca dos veces, en fantasma y recortada por
 * abajo, así que vale para cualquiera de ellas (hasta para las letras).
 */
function bandaRelleno(tema, meta, sellos, w, h, lado = 0, regalo = 0) {
  const parte = meta > 0 ? Math.min(1, Math.max(0, sellos / meta)) : 0;
  const color = tema.accent;
  const cx = w * 0.32, cy = h / 2;
  // Un id por dibujo: en un <img> cada SVG es un documento aparte, pero la
  // vista previa los mete en la misma página y se pisarían entre ellos.
  const dibujo = queSeLlena(tema, cx, cy, h * 0.84, parte, idDe(tema, meta, sellos));

  // Cuánto llevas, en cifras: el nivel solo se ve "a ojo".
  const sitio = encajar(w * 0.72, w * 0.5, w, lado);
  return dibujo + cuenta(tema, sellos, meta, color, w * 0.72, conEtiqueta(regalo, h, cy), h * 0.34, sitio)
    + etiquetaBajoCuenta(regalo, w * 0.72, cy, h, sitio, color);
}

/**
 * La marca del tema en grande, llenándose de abajo arriba hasta `parte` (0-1).
 * Se pinta dos veces: en fantasma y, encima, recortada por abajo.
 *
 * Se escala por la TINTA, no por el lienzo: así todas las marcas ocupan lo
 * mismo de alto (`altoTinta`), tengan más o menos aire alrededor. Y el corte va
 * también sobre la tinta: media taza es media taza.
 */
export function queSeLlena(tema, cx, cy, altoTinta, parte, id) {
  const oscura = esOscura(tema);
  const color = tema.accent;
  const { nombre } = marcaDe(tema);
  const [y0, y1] = CAJA[nombre] || CAJA_PROPIA[nombre] || CAJA_POR_DEFECTO;
  const lado = (altoTinta * 512) / (y1 - y0);
  const escala = lado / 512;
  const techo = cy - lado / 2 + y0 * escala;
  const suelo = cy - lado / 2 + y1 * escala;
  const alto = (suelo - techo) * parte;

  const recorte = `<clipPath id="${id}"><rect x="${cx - lado / 2}" y="${suelo - alto}" width="${lado}" height="${alto}"/></clipPath>`;
  const fantasma = `<g opacity="${oscura ? 0.22 : 0.16}">${colocar(tema, color, cx, cy, lado)}</g>`;
  const lleno = alto > 0 ? `<g clip-path="url(#${id})">${colocar(tema, color, cx, cy, lado)}</g>` : "";
  return recorte + fantasma + lleno;
}

// --------------------------- geometría circular ---------------------------
// Ángulos en radianes, empezando ARRIBA (-90°) y girando como las agujas del
// reloj: así la primera porción y el primer tramo del anillo salen donde la
// gente espera que salgan.
const RAD = (i, n) => -Math.PI / 2 + (i / n) * Math.PI * 2;
const punto = (cx, cy, r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];

/** Un trozo de tarta, con el vértice en el centro. */
function sector(cx, cy, r, a0, a1) {
  const [x0, y0] = punto(cx, cy, r, a0).map(n2);
  const [x1, y1] = punto(cx, cy, r, a1).map(n2);
  return `M ${n2(cx)} ${n2(cy)} L ${x0} ${y0} A ${n2(r)} ${n2(r)} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1} ${y1} Z`;
}

/** Un arco suelto, sin cerrar (el avance del anillo). */
function arco(cx, cy, r, a0, a1) {
  const [x0, y0] = punto(cx, cy, r, a0).map(n2);
  const [x1, y1] = punto(cx, cy, r, a1).map(n2);
  return `M ${x0} ${y0} A ${n2(r)} ${n2(r)} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1} ${y1}`;
}

/** Círculo entero como `path`: una tarta de una sola porción es la tarta. */
const disco = (cx, cy, r) =>
  `M ${n2(cx - r)} ${n2(cy)} a ${n2(r)} ${n2(r)} 0 1 0 ${n2(r * 2)} 0 a ${n2(r)} ${n2(r)} 0 1 0 ${n2(-r * 2)} 0 Z`;

// Lo que FALTA se pinta con el color del tema sobre banda clara y con blanco
// sobre banda oscura: es la misma regla que ya usaban las casillas.
const tenue = (tema) => (esOscura(tema) ? "#ffffff" : tema.accent);
const opacoHueco = (tema) => (esOscura(tema) ? 0.26 : 0.38);

// El "/8" va más pequeño que la cifra, apoyado en su misma línea base.
const PEQUENO = 5 / 9;
const JUNTO = 0.04;
const anchoCuentaNormal = (hechos, total, tam, grueso) => anchoTexto(hechos, tam, grueso) + tam * JUNTO + anchoTexto(total, tam * PEQUENO, grueso);

/** "5/8" en la letra normal, desde `x` y sobre la línea base `y`. */
const trazarCuentaNormal = (hechos, total, color, x, y, tam, grueso) =>
  svgTexto(hechos, { x, y, tam, color, grueso })
  + svgTexto(total, { x: x + anchoTexto(hechos, tam, grueso) + tam * JUNTO, y, tam: tam * PEQUENO, color, opacidad: 0.6, grueso });

/** La misma, centrada en (cx, cy) y encogida si no cabe en `ancho`. */
function cuentaNormal(hechos, total, color, cx, cy, tamMax, ancho, grueso) {
  const tam = Math.min(tamMax, (tamMax * ancho) / anchoCuentaNormal(hechos, total, tamMax, grueso));
  return trazarCuentaNormal(hechos, total, color, cx - anchoCuentaNormal(hechos, total, tam, grueso) / 2, cy + (tam * ALTO_MAYUSCULA) / EM / 2, tam, grueso);
}

/**
 * La cuenta ("3/8"), en la letra que tenga la tienda (`tema.cifras`). La cuadrada es de
 * ancho fijo, así que "12/30" ocupa casi el doble que "3/8": con `ancho` se le
 * da el hueco que tiene y se encoge sola hasta caber. Sin eso, una cartilla de
 * 20 se sale de la banda.
 */
const cuenta = (tema, sellos, meta, color, cx, cy, alto, ancho) => {
  const texto = `${sellos}/${meta}`;
  const estilo = cifrasDe(tema);
  if (estilo !== "cuadradas") return cuentaNormal(`${sellos}`, `/${meta}`, color, cx, cy, alto * 1.06, ancho, estilo === "gruesas");
  const cabe = (ancho / anchoDeTexto(texto.length)) * (ALTO_GLIFO + GROSOR);
  return svgTextoCuadrado(texto, { cx, cy, alto: Math.min(alto, cabe), color, max: 6 });
};

/**
 * El ancho que puede ocupar la cuenta centrada en `cx` sin pasar del margen seguro de
 * la derecha (`lado`, fracción del ancho). Sin margen, el que se pida.
 */
const encajar = (cx, ancho, w, lado) => (lado ? Math.min(ancho, 2 * (w * (1 - lado) - cx)) : ancho);

/**
 * PORCIONES — una tarta partida en `meta` trozos que se van ganando.
 * A diferencia de las casillas, se ve de un vistazo cuánto falta para CERRAR la
 * figura, que es un gancho distinto: no cuentas sellos, completas algo. Vale
 * para pizza, tarta, helado o menús, y funciona con cualquier `meta`.
 */
function bandaPorciones(tema, meta, sellos, w, h, lado = 0, regalo = 0) {
  const n = Math.max(1, meta);
  const color = tema.accent;
  const cx = w * 0.33, cy = h / 2, r = h * 0.4;
  const id = idDe(tema, meta, sellos);
  // Separación angular entre porciones: los cortes de la tarta.
  const sep = n === 1 ? 0 : Math.min(((Math.PI * 2) / n) * 0.07, 0.05);

  const trozos = Array.from({ length: n }, (_, i) => {
    const d = n === 1 ? disco(cx, cy, r) : sector(cx, cy, r, RAD(i, n) + sep, RAD(i + 1, n) - sep);
    return i < sellos
      ? `<path d="${d}" fill="url(#${id}-tarta)"/>`
      : `<path d="${d}" fill="${color}" fill-opacity="${esOscura(tema) ? 0.1 : 0.12}"`
        + ` stroke="${tenue(tema)}" stroke-opacity="${opacoHueco(tema)}" stroke-width="4"/>`;
  }).join("");

  // El aro de fuera cierra la figura: sin él las porciones flotan sueltas.
  const aro = `<circle cx="${n2(cx)}" cy="${n2(cy)}" r="${n2(r * 1.06)}" fill="none" stroke="${tenue(tema)}" stroke-opacity="0.22" stroke-width="3"/>`;
  return `<defs>${foco(`${id}-tarta`, color, cx, cy, r)}</defs>` + aro + trozos
    + cuenta(tema, sellos, n, color, w * 0.74, conEtiqueta(regalo, h, cy), h * 0.32, encajar(w * 0.74, w * 0.46, w, lado))
    + etiquetaBajoCuenta(regalo, w * 0.74, cy, h, encajar(w * 0.74, w * 0.46, w, lado), color);
}

// Una pizza de verdad no sale del color de la tienda: una pizza verde no es una
// pizza. Igual que la marca `pizza`, estos colores son fijos.
const PIZZA = {
  masaClara: "#f4bf6e", masa: "#dc903f", masaOscura: "#a65e20",
  tomate: "#d0552c", queso: "#ffdf86", quesoClaro: "#fff2bf", quesoBorde: "#f3b944",
  pepperoni: "#b9321f", pepperoniOscuro: "#861c12", albahaca: "#3d8b3d", albahacaClara: "#7cbf68",
  corte: "#6e3410",
};

// Dónde va cada ingrediente, en polares: [fracción del radio, grados desde arriba
// (en el sentido del reloj), y la albahaca su giro]. Fijos, nada de azar: el
// dibujo del manager y el del .pkpass tienen que salir idénticos. Repartidos por
// TODA la pizza y no por porción: así queda igual de bien con 6 trozos que con 12,
// y alguno cae encima de un corte, como en una de verdad.
const PEPPERONI = [[0.22, 35], [0.55, 8], [0.62, 70], [0.5, 130], [0.24, 200], [0.62, 185], [0.58, 252], [0.35, 300], [0.66, 322]];
const ALBAHACA = [[0.42, 100, 35], [0.44, 232, -40], [0.68, 290, 60], [0.12, 120, -10]];
const BURBUJAS = [[0.4, 60, 0.05], [0.72, 112, 0.035], [0.44, 165, 0.045], [0.74, 222, 0.04], [0.16, 300, 0.04], [0.7, 355, 0.035]];

/**
 * PIZZA — una pizza entera, redonda, partida en `meta` trozos: los ganados con
 * todo (masa, tomate, queso, pepperoni y albahaca) y los que faltan como la misma
 * pizza muy desvaída. Sin huecos entre trozos (31-10-2026): se lee como UNA pizza
 * a la que le faltan porciones, no como un abanico. Los cortes son rayas finas.
 */
function bandaPizza(tema, meta, sellos, w, h, lado = 0, regalo = 0) {
  const n = Math.max(1, meta);
  const cx = w * 0.33, cy = h / 2, r = h * 0.42;
  const id = idDe(tema, meta, sellos);
  const llenos = Math.min(Math.max(0, sellos), n);
  const en = (f, grados) => punto(cx, cy, r * f, ((grados - 90) * Math.PI) / 180);

  // Los trozos ganados van seguidos desde arriba: un solo sector para cada parte.
  const parte = (desde, hasta) =>
    hasta - desde >= n ? disco(cx, cy, r * 1.02) : sector(cx, cy, r * 1.02, RAD(desde, n), RAD(hasta, n));

  const pepperoni = PEPPERONI.map(([f, g]) => {
    const [x, y] = en(f, g);
    const rp = r * 0.1;
    return `<circle cx="${n2(x)}" cy="${n2(y)}" r="${n2(rp)}" fill="${PIZZA.pepperoni}"`
      + ` stroke="${PIZZA.pepperoniOscuro}" stroke-width="${n2(rp * 0.14)}"/>`
      + `<circle cx="${n2(x + rp * 0.3)}" cy="${n2(y + rp * 0.25)}" r="${n2(rp * 0.13)}" fill="${PIZZA.pepperoniOscuro}" opacity="0.55"/>`
      + `<circle cx="${n2(x - rp * 0.25)}" cy="${n2(y + rp * 0.35)}" r="${n2(rp * 0.1)}" fill="${PIZZA.pepperoniOscuro}" opacity="0.45"/>`
      + `<ellipse cx="${n2(x - rp * 0.35)}" cy="${n2(y - rp * 0.4)}" rx="${n2(rp * 0.3)}" ry="${n2(rp * 0.16)}" fill="#ffffff" opacity="0.28"/>`;
  }).join("");

  const albahaca = ALBAHACA.map(([f, g, giro]) => {
    const [x, y] = en(f, g);
    const l = r * 0.11;
    return `<g transform="translate(${n2(x)} ${n2(y)}) rotate(${giro})">`
      + `<path d="M 0 ${n2(-l)} Q ${n2(l * 0.62)} 0 0 ${n2(l)} Q ${n2(-l * 0.62)} 0 0 ${n2(-l)} Z" fill="${PIZZA.albahaca}"/>`
      + `<path d="M 0 ${n2(-l * 0.8)} L 0 ${n2(l * 0.8)}" stroke="${PIZZA.albahacaClara}" stroke-width="${n2(l * 0.09)}" stroke-linecap="round"/></g>`;
  }).join("");

  const burbujas = BURBUJAS.map(([f, g, t]) => {
    const [x, y] = en(f, g);
    return `<ellipse cx="${n2(x)}" cy="${n2(y)}" rx="${n2(r * t * 1.4)}" ry="${n2(r * t)}" fill="${PIZZA.quesoClaro}" opacity="0.8"/>`;
  }).join("");

  // La pizza entera; luego se recorta en lo ganado y en lo que falta.
  const pizza = `<circle cx="${n2(cx)}" cy="${n2(cy)}" r="${n2(r)}" fill="url(#${id}-masa)"/>`
    + `<circle cx="${n2(cx)}" cy="${n2(cy)}" r="${n2(r * 0.835)}" fill="${PIZZA.tomate}" opacity="0.85"/>`
    + `<circle cx="${n2(cx)}" cy="${n2(cy)}" r="${n2(r * 0.815)}" fill="url(#${id}-queso)"/>`
    + burbujas + pepperoni + albahaca;

  const defs = `<defs>`
    + `<radialGradient id="${id}-masa" cx="${n2(cx)}" cy="${n2(cy)}" r="${n2(r)}" gradientUnits="userSpaceOnUse">`
    + `<stop offset="0.8" stop-color="${PIZZA.masaClara}"/><stop offset="0.92" stop-color="${PIZZA.masa}"/>`
    + `<stop offset="1" stop-color="${PIZZA.masaOscura}"/></radialGradient>`
    + `<radialGradient id="${id}-queso" cx="${n2(cx)}" cy="${n2(cy)}" r="${n2(r * 0.815)}" gradientUnits="userSpaceOnUse">`
    + `<stop offset="0" stop-color="${PIZZA.quesoClaro}"/><stop offset="0.65" stop-color="${PIZZA.queso}"/>`
    + `<stop offset="1" stop-color="${PIZZA.quesoBorde}"/></radialGradient>`
    + (llenos > 0 ? `<clipPath id="${id}-hecho"><path d="${parte(0, llenos)}"/></clipPath>` : "")
    + (llenos < n ? `<clipPath id="${id}-falta"><path d="${parte(llenos, n)}"/></clipPath>` : "")
    + `</defs>`;

  const hecho = llenos > 0 ? `<g clip-path="url(#${id}-hecho)">${pizza}</g>` : "";
  const falta = llenos < n
    ? `<g clip-path="url(#${id}-falta)" opacity="${esOscura(tema) ? 0.2 : 0.17}">${pizza}</g>`
    : "";
  // Los cortes, de punta a punta: finos, para que se vea UNA pizza partida.
  const cortes = n > 1
    ? Array.from({ length: n }, (_, i) => {
        const [x, y] = punto(cx, cy, r, RAD(i, n));
        return `<line x1="${n2(cx)}" y1="${n2(cy)}" x2="${n2(x)}" y2="${n2(y)}" stroke="${PIZZA.corte}"`
          + ` stroke-opacity="0.4" stroke-width="${n2(Math.max(2, r * 0.016))}" stroke-linecap="round"/>`;
      }).join("")
    : "";

  return defs + falta + hecho + cortes
    + cuenta(tema, sellos, n, tema.accent, w * 0.74, conEtiqueta(regalo, h, cy), h * 0.32, encajar(w * 0.74, w * 0.46, w, lado))
    + etiquetaBajoCuenta(regalo, w * 0.74, cy, h, encajar(w * 0.74, w * 0.46, w, lado), tema.accent);
}

/**
 * BARRA — un tramo por sello, en fila. Es el único modo que aguanta bien una
 * cartilla larga (20, 30 visitas): las casillas a esas alturas se convierten en
 * confeti y la barra se sigue leyendo. Lleva la marca de la tienda a la
 * izquierda para que no sea una barra de carga genérica.
 */
function bandaBarra(tema, meta, sellos, w, h, lado = 0, regalo = 0) {
  const n = Math.max(1, meta);
  const color = tema.accent;
  // Con `lado` (la banda sola en el iPhone) todo se mete dentro de lo que no recorta:
  // la marca, la barra y la cuenta se aprietan un poco. Sin él, como siempre.
  const icono = h * (lado ? 0.48 : 0.56);
  const cxIcono = lado ? w * lado + icono / 2 + w * 0.01 : w * 0.105;
  const cxCuenta = lado ? w * (1 - lado) - w * 0.1 : w * 0.855;
  const anchoCuenta = lado ? w * 0.2 : w * 0.28;
  const x0 = lado ? cxIcono + icono / 2 + w * 0.035 : w * 0.19;
  const x1 = lado ? cxCuenta - anchoCuenta / 2 - w * 0.02 : w * 0.7;
  const alto = h * 0.3, y = h / 2 - alto / 2;
  const hueco = Math.min(10, ((x1 - x0) / n) * 0.22);
  const ancho = (x1 - x0 - hueco * (n - 1)) / n;
  const rx = Math.min(ancho, alto) * 0.28;
  const id = idDe(tema, meta, sellos);

  const tramos = Array.from({ length: n }, (_, i) => {
    const pinta = i < sellos
      ? `fill="url(#${id}-br)"`
      : `fill="${tenue(tema)}" fill-opacity="${esOscura(tema) ? 0.16 : 0.14}"`;
    return `<rect x="${n2(x0 + i * (ancho + hueco))}" y="${n2(y)}" width="${n2(ancho)}"`
      + ` height="${n2(alto)}" rx="${n2(rx)}" ${pinta}/>`;
  }).join("");

  return `<defs>${brillo(`${id}-br`, color)}</defs>` + colocar(tema, color, cxIcono, h / 2, icono)
    + tramos
    + cuenta(tema, sellos, n, color, cxCuenta, conEtiqueta(regalo, h, h / 2), h * 0.3, anchoCuenta)
    + etiquetaBajoCuenta(regalo, cxCuenta, h / 2, h, anchoCuenta, color);
}

/**
 * ANILLOS — un aro que se cierra. Es el modo que aguanta CUALQUIER meta (de 3 a
 * 50) sin cambiar de aspecto, y el único que enseña el progreso como proporción
 * y no como cuenta. Las muescas de fuera dejan contar los sellos cuando son
 * pocos; dentro va la marca de la tienda.
 */
function bandaAnillos(tema, meta, sellos, w, h, lado = 0, regalo = 0) {
  const n = Math.max(1, meta);
  const color = tema.accent;
  const cx = w * 0.32, cy = h / 2;
  const r = h * 0.34, grosor = h * 0.13;
  const parte = Math.min(1, Math.max(0, sellos / n));
  const id = idDe(tema, meta, sellos);

  const pista = `<circle cx="${n2(cx)}" cy="${n2(cy)}" r="${n2(r)}" fill="none"`
    + ` stroke="${tenue(tema)}" stroke-opacity="0.18" stroke-width="${n2(grosor)}"/>`;

  // Un arco de 360° empieza y acaba en el mismo punto, así que no se dibuja:
  // cerrado del todo es un círculo entero.
  const avance = parte >= 1
    ? `<circle cx="${n2(cx)}" cy="${n2(cy)}" r="${n2(r)}" fill="none" stroke="url(#${id}-aro)" stroke-width="${n2(grosor)}"/>`
    : parte > 0
      ? `<path d="${arco(cx, cy, r, RAD(0, 1), RAD(0, 1) + parte * Math.PI * 2)}" fill="none"`
        + ` stroke="url(#${id}-aro)" stroke-width="${n2(grosor)}" stroke-linecap="round"/>`
      : "";

  const muescas = n <= 12
    ? Array.from({ length: n }, (_, i) => {
        const [x, y] = punto(cx, cy, r + grosor * 0.92, RAD(i, n));
        return `<circle cx="${n2(x)}" cy="${n2(y)}" r="${n2(h * 0.022)}" fill="${tenue(tema)}"`
          + ` fill-opacity="${i < sellos ? 0.7 : 0.28}"/>`;
      }).join("")
    : "";

  const defs = `<defs>${halo(`${id}-luz`, color)}`
    + `<linearGradient id="${id}-aro" x1="0" y1="0" x2="1" y2="1">`
    + `<stop offset="0" stop-color="${color}" stop-opacity="0.68"/>`
    + `<stop offset="1" stop-color="${color}" stop-opacity="1"/></linearGradient></defs>`;
  const brilla = parte > 0
    ? `<circle cx="${n2(cx)}" cy="${n2(cy)}" r="${n2(r * 1.85)}" fill="url(#${id}-luz)" opacity="${n2(0.25 + parte * 0.5)}"/>`
    : "";
  return defs + brilla + pista + avance + muescas
    + colocar(tema, color, cx, cy, r * 1.05)
    + cuenta(tema, sellos, n, color, w * 0.74, conEtiqueta(regalo, h, cy), h * 0.32, encajar(w * 0.74, w * 0.46, w, lado))
    + etiquetaBajoCuenta(regalo, w * 0.74, cy, h, encajar(w * 0.74, w * 0.46, w, lado), color);
}

/**
 * CIFRA — sin dibujo ninguno: el número, enorme, y una raya fina debajo. Para
 * marcas que no quieren monerías y para cartillas largas, donde cualquier
 * figura se convierte en confeti.
 */
function bandaCifra(tema, meta, sellos, w, h, lado = 0, regalo = 0) {
  const n = Math.max(1, meta);
  const color = tema.accent;
  const parte = Math.min(1, Math.max(0, sellos / n));
  const unidad = (alto) => alto / (ALTO_GLIFO + GROSOR);

  const grande = `${sellos}`, resto = `/${n}`;
  const altoG = h * 0.54, altoR = h * 0.24;
  const anchoG = anchoDeTexto(grande.length) * unidad(altoG);
  const anchoR = anchoDeTexto(resto.length) * unidad(altoR);
  const hueco = h * 0.08;
  const izq = w * 0.5 - (anchoG + hueco + anchoR) / 2;
  const cy = h * 0.42;

  const raya = `<rect x="${n2(w * 0.12)}" y="${n2(h * 0.8)}" width="${n2(w * 0.76)}" height="${n2(h * 0.055)}"`
    + ` rx="${n2(h * 0.028)}" fill="${tenue(tema)}" fill-opacity="0.16"/>`
    + (parte > 0
      ? `<rect x="${n2(w * 0.12)}" y="${n2(h * 0.8)}" width="${n2(w * 0.76 * parte)}" height="${n2(h * 0.055)}"`
        + ` rx="${n2(h * 0.028)}" fill="${color}"/>`
      : "");

  // El regalo, a la izquierda sobre el principio de la raya (el trozo regalado): el
  // centro es de la cifra.
  const deRegalo = regalo > 0 ? etiquetaRegalo(regalo, w * 0.21, h * 0.72, h * 0.095, w * 0.17, color) : "";
  const estilo = cifrasDe(tema);
  if (estilo !== "cuadradas") return raya + deRegalo + cuentaNormal(grande, resto, color, w * 0.5, cy, altoG * 1.3, w * 0.8, estilo === "gruesas");

  return raya + deRegalo
    + svgTextoCuadrado(grande, { cx: izq + anchoG / 2, cy, alto: altoG, color, max: 3 })
    + svgTextoCuadrado(resto, { cx: izq + anchoG + hueco + anchoR / 2, cy: cy + h * 0.12, alto: altoR, color, max: 4 });
}

// Cada modo es una función con la MISMA firma. Añadir uno son dos líneas: una
// entrada aquí y su nombre en MODOS; sale solo en el selector del admin, en la
// vista previa del manager y en el .pkpass.
const PINTAR_BANDA = {
  casillas: bandaCasillas,
  relleno: bandaRelleno,
  porciones: bandaPorciones,
  pizza: bandaPizza,
  barra: bandaBarra,
  anillos: bandaAnillos,
  cifra: bandaCifra,
};

export function svgStripSellos(temaGuardado, meta, sellos, estado = null, regalo = 0) {
  const tema = temaDelPase(temaGuardado);
  const [w, alto] = TAM.strip.storeCard.map((v) => v * 3);
  const arriba = estado ? ALTO_ESTADO * 3 : 0;
  const h = alto - arriba;
  const llenos = Math.min(Math.max(0, sellos), meta);
  const pintar = PINTAR_BANDA[modo(tema)] || bandaCasillas;
  const id = idDe(tema, meta, llenos);
  return svg(w, alto, lineaDeEstado(tema, estado, w)
    // Sola en la banda, con el margen que el iPhone no recorta (LATERAL_SEGURO). Dentro de
    // las de dos cartillas (trozoDeBanda) no: esas ya dejan su margen fuera.
    + `<g transform="translate(0 ${arriba})">${fondoDeBanda(tema, w, h, id) + pintar(tema, meta, llenos, w, h, LATERAL_SEGURO, Math.min(regalo, llenos))}</g>`);
}

export function svgStripCupon(temaGuardado, usado) {
  const tema = temaDelPase(temaGuardado);
  const [w, h] = TAM.strip.coupon.map((v) => v * 3);
  // Marcas solo a la derecha: a la izquierda Apple pinta el texto del descuento.
  const adornos = [0, 1, 2]
    .map((i) => colocar(tema, "#ffffff", 700 + i * 170, h / 2 + (i % 2 ? 50 : -50), 240))
    .join("");
  return svg(w, h, `
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffd54a"/><stop offset="0.55" stop-color="#ff7a18"/><stop offset="1" stop-color="${tema.accent}"/>
    </linearGradient></defs>
    <rect width="${w}" height="${h}" fill="url(#g)"/>
    <g opacity="${usado ? 0.35 : 1}">${adornos}</g>`);
}

/**
 * Dos cartillas en la misma banda, una por fila y cada una con su marca: la
 * tarjeta de papel con ocho galletas arriba y ocho cafés abajo. Las casillas
 * vacías llevan la marca en fantasma, como la tarjeta impresa antes de sellar:
 * sin ella no se sabría qué fila es cuál hasta el primer sello.
 *
 * Siempre en casillas, sea cual sea el `modo` del tema: una taza que se llena
 * no cabe dos veces en 123 puntos de alto.
 *
 * Margen lateral ancho a propósito: en el iPhone la tarjeta es más estrecha que
 * los 375 puntos de la banda y Wallet recorta los lados. Con ocho casillas por
 * fila pegadas al borde, la primera y la última salían cortadas.
 *
 * @param {object} tema
 * @param {{marca:string, meta:number, sellos:number}[]} filas
 */
export function svgStripCartillas(temaGuardado, filas, estado = null) {
  const tema = temaDelPase(temaGuardado);
  const [w, alto] = TAM.strip.storeCard.map((v) => v * 3);
  const arriba = estado ? ALTO_ESTADO * 3 : 0;
  const h = alto - arriba;
  const margen = estado ? 16 : 24; // arriba y abajo; con la línea de estado, algo menos
  const lateral = w * LATERAL_SEGURO; // ~34 pt por lado: lo que el iPhone puede recortar, y aire
  const altoFila = (h - margen * 2) / filas.length;
  const color = String(tema.accent || "").replace(/[^0-9a-z]/gi, "");
  const id = `cartillas-${banda(tema)}-${color}-${filas.map((f) => `${f.marca}${f.meta}-${f.sellos}`).join("-")}`;

  const cuerpo = filas.map((f, fila) =>
    filaCasillas({ ...tema, forma: f.forma || tema.forma }, f, lateral, margen + altoFila * fila, w - lateral * 2, altoFila)).join("");

  return svg(w, alto, lineaDeEstado(tema, estado, w) + `<g transform="translate(0 ${arriba})">${fondoDeBanda(tema, w, h, id) + cuerpo}</g>`);
}

/**
 * Una fila de casillas de una cartilla, en la caja (x, y, ancho, alto): llenas
 * con su marca y vacías con la marca en fantasma, como la tarjeta impresa.
 */
function filaCasillas(tema, f, x, y, ancho, alto) {
  const oscura = esOscura(tema);
  const casilla = forma(tema);
  const conMarca = { ...tema, marca: f.marca };
  const paso = ancho / f.meta;
  const d = Math.min(paso, alto) * 0.8;
  const cy = y + alto / 2;
  return Array.from({ length: f.meta }, (_, i) => {
    const cx = x + paso * (i + 0.5);
    if (i < Math.min(f.sellos, f.meta)) {
      const deRegalo = i < (f.regalo || 0) ? lacito(tema, cx, cy, d) : "";
      return (oscura
        ? svgCasilla(casilla, cx, cy, d, `fill="${tema.accent}" fill-opacity="0.18" stroke="${tema.accent}" stroke-width="4"`)
          + colocar(conMarca, tema.accent, cx, cy, d * 0.8)
        : svgCasilla(casilla, cx, cy, d, `fill="${tema.accent}"`) + colocar(conMarca, tintaSobre(tema), cx, cy, d * 0.78)) + deRegalo;
    }
    const trazo = oscura ? "#ffffff" : tema.accent;
    return svgCasilla(casilla, cx, cy, d - 6, `fill="none" stroke="${trazo}" stroke-opacity="${oscura ? 0.2 : 0.45}" stroke-width="4" stroke-dasharray="12 9"`)
      + `<g opacity="${oscura ? 0.16 : 0.2}">${colocar(conMarca, trazo, cx, cy, d * 0.62)}</g>`;
  }).join("");
}

/**
 * Un modo cualquiera dentro de un trozo de la banda: el mismo dibujo que en una
 * tienda de una cartilla, pero en su caja. Va en un <svg> anidado, que recorta
 * lo que se salga, y con los ids renombrados: dos cartillas con el mismo modo y
 * la misma marca no pueden compartir degradados ni recortes.
 */
// La forma de caja que aguanta cada modo (ancho ÷ alto). Más estrecha que el
// mínimo, el dibujo se come la cifra (la tarta mide lo que el alto); más ancha
// que el máximo, una figura redonda se queda sola en una punta. Lo medido en
// las hojas de prueba: las de dibujo redondo, entre 2,6 y 3,6; la barra lleva
// la marca a la izquierda y pide 3; las de fila se estiran lo que haga falta.
const ASPECTO = {
  relleno: [2.5, 3.6], porciones: [2.6, 3.6], pizza: [2.6, 3.6], anillos: [2.6, 3.6], cifra: [1, 4.5],
  barra: [3, Infinity],
};

function trozoDeBanda(tema, modo, f, x0, y0, anchoCaja, altoCaja, sufijo) {
  // La caja del modo, centrada en la que le toca: ni más estrecha ni más ancha de lo que aguanta.
  const [minimo, maximo] = ASPECTO[modo] || [1, Infinity];
  let ancho = anchoCaja;
  let alto = altoCaja;
  if (ancho / alto < minimo) alto = ancho / minimo;
  if (ancho / alto > maximo) ancho = alto * maximo;
  const x = x0 + (anchoCaja - ancho) / 2;
  const y = y0 + (altoCaja - alto) / 2;
  const pintar = PINTAR_BANDA[modo] || bandaCasillas;
  const temaTrozo = { ...tema, marca: f.marca, modo, forma: f.forma || tema.forma };
  const llenos = Math.min(Math.max(0, f.sellos), f.meta);
  const cuerpo = pintar(temaTrozo, f.meta, llenos, ancho, alto)
    .replace(/id="([^"]+)"/g, `id="$1-${sufijo}"`)
    .replace(/url\(#([^)]+)\)/g, `url(#$1-${sufijo})`);
  return `<svg x="${n2(x)}" y="${n2(y)}" width="${n2(ancho)}" height="${n2(alto)}" overflow="hidden">${cuerpo}</svg>`;
}

/**
 * DOS CARTILLAS, CADA UNA CON SU MODO. Arriba y abajo (`filas`) o una al lado de
 * otra (`lados`). Dos combinaciones tienen dibujo propio, el de siempre: dos
 * filas de casillas (svgStripCartillas) y dos dibujos que se llenan con las
 * cuentas en el centro (svgStripLlenar). El resto, cada cartilla pinta su modo
 * en su mitad, con una raya fina entre las dos.
 *
 * Margen lateral ancho: Wallet recorta los lados de la banda en el iPhone.
 */
export function svgStripDoble(temaGuardado, filas, estado = null) {
  const tema = temaDelPase(temaGuardado);
  const { doble } = piezasDeTema(tema);
  const modos = filas.map((f) => modoDeCartilla(tema, f));
  if (doble === "filas" && modos.every((m) => m === "casillas")) return svgStripCartillas(tema, filas, estado);
  if (doble === "filas" && modos.every((m) => m === "barra")) return svgStripBarras(tema, filas, estado);
  if (doble === "lados" && modos.every((m) => m === "relleno")) {
    return filas.length > 2 ? svgStripTres(tema, filas, estado) : svgStripLlenar(tema, filas, estado);
  }

  const [w, alto] = TAM.strip.storeCard.map((v) => v * 3);
  const arriba = estado ? ALTO_ESTADO * 3 : 0;
  const h = alto - arriba;
  const hex = String(tema.accent || "").replace(/[^0-9a-z]/gi, "");
  const id = `doble-${doble}-${banda(tema)}-${hex}-${filas.map((f, i) => `${modos[i]}${f.marca}${f.meta}-${f.sellos}`).join("-")}`;
  const lateral = w * 0.06;
  let cuerpo;
  let raya;
  // Una raya entre cada dos cartillas: una con dos, dos con tres.
  const entre = filas.slice(1).map((_, i) => (i + 1) / filas.length);
  if (doble === "filas") {
    const margen = estado ? 10 : 18;
    const altoFila = (h - margen * 2) / filas.length;
    cuerpo = filas.map((f, i) => (modos[i] === "casillas"
      ? filaCasillas({ ...tema, forma: f.forma || tema.forma }, f, w * 0.09, margen + altoFila * i, w * 0.82, altoFila)
      : trozoDeBanda(tema, modos[i], f, lateral, margen + altoFila * i, w - lateral * 2, altoFila, `${id}-${i}`))).join("");
    raya = entre.map((p) => `<rect x="${n2(w * 0.2)}" y="${n2(margen + (h - margen * 2) * p - 1.5)}" width="${n2(w * 0.6)}" height="3" rx="1.5" fill="${tenue(tema)}" fill-opacity="0.16"/>`).join("");
  } else {
    const trozo = (w - lateral * 2) / filas.length;
    cuerpo = filas.map((f, i) => trozoDeBanda(tema, modos[i], f, lateral + trozo * i, 0, trozo, h, `${id}-${i}`)).join("");
    raya = entre.map((p) => `<rect x="${n2(lateral + (w - lateral * 2) * p - 3)}" y="${n2(h * 0.2)}" width="6" height="${n2(h * 0.6)}" rx="3" fill="${tenue(tema)}" fill-opacity="0.2"/>`).join("");
  }
  return svg(w, alto, lineaDeEstado(tema, estado, w)
    + `<g transform="translate(0 ${arriba})">${fondoDeBanda(tema, w, h, id) + cuerpo + raya}</g>`);
}

/**
 * Dos cartillas que se LLENAN, una a cada lado: la galleta a la izquierda y la
 * taza a la derecha, en el mismo orden que sus campos bajo la banda (COOKIES |
 * CAFÉS). La cuenta de cada una va hacia el centro, pegada a SU dibujo, y una
 * raya fina las separa: "5/8 | 3/8" se lee como dos marcadores, no como una
 * fracción rara.
 *
 * Los dibujos no van al borde: Wallet recorta los lados de la banda en el iPhone.
 *
 * @param {object} tema
 * @param {{marca:string, meta:number, sellos:number}[]} filas  (dos)
 */
export function svgStripLlenar(temaGuardado, filas, estado = null) {
  const tema = temaDelPase(temaGuardado);
  const [w, alto] = TAM.strip.storeCard.map((v) => v * 3);
  const arriba = estado ? ALTO_ESTADO * 3 : 0;
  const h = alto - arriba;
  const color = tema.accent;
  const hex = String(color || "").replace(/[^0-9a-z]/gi, "");
  // Los premios guardados de cada una, dibujados bajo su cuenta (como mucho
  // GUARDADOS_A_LA_VISTA): solo los que tiene, sin huecos claros para los que no.
  const enBanda = filas.map((f) => Math.min(GUARDADOS_A_LA_VISTA, Math.max(0, f.guardados || 0)));
  const id = `llenar-${banda(tema)}-${hex}-${filas.map((f, i) => `${f.marca}${f.meta}-${f.sellos}g${enBanda[i]}`).join("-")}`;
  const cy = h / 2;
  const centro = w / 2;

  // Con la línea de estado arriba hay menos alto: los dibujos encogen con él.
  // Y no más grandes: una taza con asa es más ancha que alta y se comería la cifra.
  const altoTinta = h * 0.6;
  const lados = [w * 0.2, w * 0.8];
  const dibujos = filas.map((f, i) => {
    const parte = f.meta > 0 ? Math.min(1, Math.max(0, f.sellos / f.meta)) : 0;
    return queSeLlena({ ...tema, marca: f.marca }, lados[i], cy, altoTinta, parte, `${id}-${i}`);
  }).join("");

  const raya = `<rect x="${n2(centro - 3)}" y="${n2(h * 0.26)}" width="6" height="${n2(h * 0.48)}" rx="3"`
    + ` fill="${tenue(tema)}" fill-opacity="0.22"/>`;

  // La cifra grande y "/8" pequeño, apoyados en la misma línea base. Entre el
  // dibujo y la raya caben "5/8" a tamaño entero; "12/20" no: las dos cuentas
  // encogen lo mismo (si una fuera más grande, parecería que importa más).
  const hueco = w * 0.04;
  const sitio = w * 0.5 - hueco - w * 0.315;
  const textos = filas.map((f) => [String(Math.min(Math.max(0, f.sellos), f.meta)), `/${f.meta}`]);
  const estilo = cifrasDe(tema, "normales");
  const grueso = estilo === "gruesas";
  const anchoA = (tam, [hechos, total]) => anchoCuentaNormal(hechos, total, tam * 0.36, grueso);
  const escala = Math.min(1, ...textos.map((t) => sitio / anchoA(h, t)));
  const grande = h * 0.36 * escala;
  // Con guardados, la cuenta sube para que cifra y dibujitos queden centrados juntos;
  // las dos a la misma altura aunque solo un lado tenga, como marcadores gemelos.
  const altoMini = h * 0.13, separa = h * 0.06;
  const sube = enBanda.some((g) => g > 0) ? (separa + altoMini) / 2 : 0;
  const base = cy + (grande * ALTO_MAYUSCULA) / EM / 2 - sube;
  const cuentas = textos.map(([hechos, total], i) => {
    if (estilo === "cuadradas") {
      const cx = i === 0 ? centro - hueco - sitio / 2 : centro + hueco + sitio / 2;
      return cuenta(tema, hechos, total.slice(1), color, cx, cy - sube, h * 0.2, sitio);
    }
    const ancho = anchoCuentaNormal(hechos, total, grande, grueso);
    const x = i === 0 ? centro - hueco - ancho : centro + hueco;
    return trazarCuentaNormal(hechos, total, color, x, base, grande, grueso);
  }).join("");
  // Pegados a la raya, como la cuenta (el de la izquierda, de la raya hacia fuera),
  // y colocados por su TINTA: una taza con asa no ocupa lo que su lienzo. Si tres
  // no caben en el hueco de la cuenta, encogen los dos lados lo mismo.
  const marcas = filas.map((f) => tintaDeMarca({ ...tema, marca: f.marca }));
  const separaMini = altoMini * 0.3;
  const anchoFila = (m, n) => n * altoMini * m.ancho + Math.max(0, n - 1) * separaMini;
  const encoge = Math.min(1, ...marcas.map((m, i) => (enBanda[i] ? sitio / anchoFila(m, enBanda[i]) : 1)));
  const alto1 = altoMini * encoge, separa1 = separaMini * encoge;
  const cyMini = base + separa + altoMini / 2;
  const guardados = filas.map((f, i) => {
    const { ancho, centroX, lado } = marcas[i];
    const tinta = alto1 * ancho;
    return Array.from({ length: enBanda[i] }, (_, k) => {
      const borde = i === 0 ? centro - hueco - k * (tinta + separa1) - tinta : centro + hueco + k * (tinta + separa1);
      const cx = borde + tinta / 2 - centroX * alto1;
      return colocar({ ...tema, marca: f.marca }, color, cx, cyMini, lado * alto1);
    }).join("");
  }).join("");

  return svg(w, alto, lineaDeEstado(tema, estado, w)
    + `<g transform="translate(0 ${arriba})">${fondoDeBanda(tema, w, h, id) + dibujos + raya + cuentas + guardados}</g>`);
}

/**
 * TRES cartillas que se LLENAN, una por columna: el dibujo arriba y su cuenta
 * debajo (al lado, como en svgStripLlenar, no caben tres). Una raya fina entre
 * columnas. Los premios guardados no se dibujan: no hay sitio, y ya los dice el
 * campo de cada una bajo la banda («2 gratis»).
 *
 * Las columnas no van al borde: Wallet recorta los lados de la banda en el iPhone
 * (lo que se ve va de x=42 a x=333 de 375).
 *
 * @param {object} tema
 * @param {{marca:string, meta:number, sellos:number}[]} filas  (tres)
 */
export function svgStripTres(temaGuardado, filas, estado = null) {
  const tema = temaDelPase(temaGuardado);
  const [w, alto] = TAM.strip.storeCard.map((v) => v * 3);
  const arriba = estado ? ALTO_ESTADO * 3 : 0;
  const h = alto - arriba;
  const hex = String(tema.accent || "").replace(/[^0-9a-z]/gi, "");
  const id = `tres-${banda(tema)}-${hex}-${filas.map((f) => `${f.marca}${f.meta}-${f.sellos}`).join("-")}`;
  const centros = [0.22, 0.5, 0.78].map((p) => w * p);
  // Como dos lado a lado: sin elegir, la cifra normal (la cuadrada se come la columna).
  const conCifras = { ...tema, cifras: cifrasDe(tema, "normales") };
  const cuerpo = filas.map((f, i) => {
    const t = { ...conCifras, marca: f.marca };
    const llenos = Math.min(Math.max(0, f.sellos), f.meta);
    const parte = f.meta > 0 ? llenos / f.meta : 0;
    // Una marca ancha (el roscón) no puede salirse de su columna ni de lo que Wallet no recorta.
    const altoTinta = Math.min(h * 0.46, (w * 0.2) / tintaDeMarca(t).ancho);
    return queSeLlena(t, centros[i], h * 0.4, altoTinta, parte, `${id}-${i}`)
      + cuenta(t, llenos, f.meta, tema.accent, centros[i], h * 0.83, h * 0.15, w * 0.18);
  }).join("");
  const raya = [0.36, 0.64].map((p) => `<rect x="${n2(w * p - 3)}" y="${n2(h * 0.2)}" width="6" height="${n2(h * 0.6)}" rx="3" fill="${tenue(tema)}" fill-opacity="0.2"/>`).join("");
  return svg(w, alto, lineaDeEstado(tema, estado, w)
    + `<g transform="translate(0 ${arriba})">${fondoDeBanda(tema, w, h, id) + cuerpo + raya}</g>`);
}

/**
 * Dos o tres cartillas en BARRA, una por fila, en columnas comunes: los iconos en
 * una (bajo el punto de «● Abierto hasta…»), las barras empiezan y acaban en el
 * mismo sitio y las cuentas van a la derecha, todas del mismo tamaño. Antes cada
 * fila era una banda de barra suelta: iconos diminutos, rayas que no casaban con
 * nada y cuentas de tamaños distintos. El estilo, `tema.barras` (BARRAS). Colores
 * planos: el brillo de bandaBarra en tramos tan finos parecía sucio.
 */
export function svgStripBarras(temaGuardado, filas, estado = null) {
  const tema = temaDelPase(temaGuardado);
  const variante = barrasDe(tema);
  const [w, alto] = TAM.strip.storeCard.map((v) => v * 3);
  const arriba = estado ? ALTO_ESTADO * 3 : 0;
  const h = alto - arriba;
  const color = tema.accent;
  const hex = String(color || "").replace(/[^0-9a-z]/gi, "");
  const id = `barras-${variante}-${banda(tema)}-${hex}-${filas.map((f) => `${f.marca}${f.meta}-${f.sellos}`).join("-")}`;
  // Los iconos empiezan donde el punto de «● Abierto hasta…» (su borde: el aro de
  // lineaDeEstado, 5 puntos antes de la frase): una sola columna a la izquierda.
  const izq = Math.max(w * LATERAL_SEGURO, (X_ESTADO - 5 - 3.4 * 2 - 1.5) * 3);
  const der = w - izq;
  const margen = estado ? 14 : 22;
  const altoFila = (h - margen * 2) / filas.length;
  const grueso = cifrasDe(tema, "gruesas") !== "normales";

  // La cuenta, igual de grande en todas las filas: la que más ocupa manda.
  const cuentas = filas.map((f) => [String(Math.min(Math.max(0, f.sellos), f.meta)), `/${f.meta}`]);
  const tamMax = altoFila * 0.5;
  const anchoMax = Math.max(...filas.map((f) => anchoCuentaNormal(String(f.meta), `/${f.meta}`, tamMax, grueso)));
  const tope = w * 0.15; // «10/10» no se come la barra
  const tam = Math.min(tamMax, (tamMax * tope) / anchoMax);
  const anchoCuenta = Math.max(...filas.map((f) => anchoCuentaNormal(String(f.meta), `/${f.meta}`, tam, grueso)));

  const icono = altoFila * (variante === "fichas" ? 0.62 : 0.72);
  const xIcono = izq + (variante === "fichas" ? altoFila * 0.2 : 0) + icono / 2;
  const x0 = xIcono + icono / 2 + w * 0.03;
  const x1 = der - (variante === "fichas" ? altoFila * 0.2 : 0) - anchoCuenta - w * 0.035;

  const cuerpo = filas.map((f, i) => {
    const cy = margen + altoFila * (i + 0.5);
    const n = Math.max(1, f.meta);
    const llenos = Math.min(Math.max(0, f.sellos), n);
    const t = { ...tema, marca: f.marca };
    let marcas = "";
    if (variante === "fichas") {
      const alto = altoFila * 0.84;
      marcas += `<rect x="${n2(izq)}" y="${n2(cy - alto / 2)}" width="${n2(der - izq)}" height="${n2(alto)}" rx="${n2(alto / 2)}" fill="${tenue(tema)}" fill-opacity="0.1"/>`;
    }
    if (variante === "continua") {
      const alto = altoFila * 0.2;
      const y = cy - alto / 2;
      const largo = x1 - x0;
      marcas += `<rect x="${n2(x0)}" y="${n2(y)}" width="${n2(largo)}" height="${n2(alto)}" rx="${n2(alto / 2)}" fill="${tenue(tema)}" fill-opacity="0.16"/>`;
      if (llenos > 0) marcas += `<rect x="${n2(x0)}" y="${n2(y)}" width="${n2(largo * (llenos / n))}" height="${n2(alto)}" rx="${n2(alto / 2)}" fill="${color}"/>`;
      // Una muesca entre punto y punto: la barra se sigue pudiendo contar.
      marcas += Array.from({ length: n - 1 }, (_, k) => {
        const x = x0 + (largo * (k + 1)) / n;
        return `<rect x="${n2(x - 2)}" y="${n2(y)}" width="4" height="${n2(alto)}" fill="${tema.cardBg || "#000000"}" fill-opacity="${k + 1 < llenos ? 0.55 : 0.35}"/>`;
      }).join("");
    } else {
      // tramos y fichas: un tramo por punto (en fichas, dentro de la ficha de la fila).
      const alto = altoFila * 0.26;
      const hueco = Math.min(12, ((x1 - x0) / n) * 0.2);
      const ancho = (x1 - x0 - hueco * (n - 1)) / n;
      const rx = Math.min(ancho, alto) * 0.4;
      marcas += Array.from({ length: n }, (_, k) => `<rect x="${n2(x0 + k * (ancho + hueco))}" y="${n2(cy - alto / 2)}" width="${n2(ancho)}" height="${n2(alto)}" rx="${n2(rx)}"`
        + (k < llenos ? ` fill="${color}"/>` : ` fill="${tenue(tema)}" fill-opacity="0.16"/>`)).join("");
    }
    const [hechos, total] = cuentas[i];
    const xCuenta = x1 + w * 0.035 + anchoCuenta - anchoCuentaNormal(hechos, total, tam, grueso);
    return marcas + colocar(t, color, xIcono, cy, icono)
      + trazarCuentaNormal(hechos, total, color, xCuenta, cy + (tam * ALTO_MAYUSCULA) / EM / 2, tam, grueso);
  }).join("");

  const rayas = variante === "fichas" ? "" : filas.slice(1).map((_, i) => {
    const y = margen + altoFila * (i + 1);
    return `<rect x="${n2(izq)}" y="${n2(y - 1.5)}" width="${n2(der - izq)}" height="3" rx="1.5" fill="${tenue(tema)}" fill-opacity="0.14"/>`;
  }).join("");

  return svg(w, alto, lineaDeEstado(tema, estado, w)
    + `<g transform="translate(0 ${arriba})">${fondoDeBanda(tema, w, h, id) + rayas + cuerpo}</g>`);
}

/** Cuántos premios guardados se dibujan bajo la cuenta; los demás los dice su campo («5 gratis»). */
export const GUARDADOS_A_LA_VISTA = 3;

/**
 * La tinta de una marca por cada punto de alto: `lado` (el lienzo de 512),
 * `ancho` y `centroX` (lo que se aparta del centro del lienzo), para colocarla
 * por lo que se ve y no por el cuadrado que la contiene.
 */
function tintaDeMarca(tema) {
  const { nombre } = marcaDe(tema);
  const [y0, y1, x0 = CAJA_POR_DEFECTO[2], x1 = CAJA_POR_DEFECTO[3]] = CAJA[nombre] || CAJA_PROPIA[nombre] || CAJA_POR_DEFECTO;
  const lado = 512 / (y1 - y0);
  return { lado, ancho: ((x1 - x0) / 512) * lado, centroX: (((x0 + x1) / 2 - 256) / 512) * lado };
}

// ------------------------------------------------------ abierto / cerrado
// Un pase no tiene sitio para una línea bajo el nombre de la tienda: la cabecera
// es logo + nombre + campos a la derecha. Así que se DIBUJA en lo alto de la
// banda, sobre el color de la tarjeta (el mismo `backgroundColor` del pase): se
// lee como parte de la cabecera y la "foto" de la banda siguen siendo los
// sellos, que bajan un poco para dejarle sitio.
//
// Un punto verde o rojo y la frase, como en Mapas. Las letras son las de Inter
// dibujadas (lib/apple/texto.js): nada de <text>, que en serverless no hay fuentes.

/** Alto de la línea, en puntos (de los 123 de la banda). */
export const ALTO_ESTADO = 22;
// Dónde empieza la frase: bajo el nombre de la tienda, que en el iPhone va a la
// derecha del logo; el punto queda colgando a su izquierda, como en Mapas.
// Wallet recorta algo los lados de la banda, así que no se pega al borde.
const X_ESTADO = 56;
const TAM_ESTADO = 12.5;
// Los de sistema de iOS: se ven en tarjetas claras y oscuras (como AbiertoAhora).
const PUNTO_ESTADO = { abierta: "#34c759", cerrada: "#ff453a" };

function lineaDeEstado(tema, estado, w) {
  if (!estado) return "";
  const alto = ALTO_ESTADO * 3;
  const tam = TAM_ESTADO * 3;
  const base = alto * 0.66;
  const r = 3.4 * 3;
  const x = X_ESTADO * 3;
  const tinta = tema.ink || "#111111";
  const cx = x - r - 5 * 3;
  const cy = n2(base - tam * 0.36);
  // Con un aro blanco: el verde y el rojo chocan con fondos de su mismo tono
  // (la tarjeta verde, la caramelo, una foto) y el aro los separa de cualquiera.
  return `<rect width="${w}" height="${alto}" fill="${tema.cardBg || "#ffffff"}"/>`
    + `<circle cx="${cx}" cy="${cy}" r="${n2(r + 1.5 * 3)}" fill="#ffffff"/>`
    + `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${estado.abierta ? PUNTO_ESTADO.abierta : PUNTO_ESTADO.cerrada}"/>`
    + svgTexto(estado.texto, { x, y: base, tam, color: tinta, opacidad: 0.72 });
}

/** La banda que le toca a este cliente, con su tamaño en puntos. */
/**
 * `estado` ({abierta, texto} de estadoParaPase): la línea "● Abierto hasta las
 * 14:00" en lo alto. Solo en el pase de Wallet y su vista previa; la tarjeta web
 * lo dice sola (AbiertoAhora). Los cupones no la llevan: su banda va bajo el
 * descuento, no bajo el nombre.
 */
export function stripDelPase(negocio, cliente, { estado = null } = {}) {
  const esCupon = negocio.tipo === "descuento";
  const [ancho, alto] = esCupon ? TAM.strip.coupon : TAM.strip.storeCard;
  let dibujo;
  if (esCupon) dibujo = svgStripCupon(negocio.tema, (cliente.premios || 0) > 0);
  else if (negocio.cartillas) {
    // Los de regalo, en la primera cartilla (lib/regalo.js): solo las casillas los marcan.
    const regalo = regaloVisible(negocio, cliente);
    const filas = cartillasDe(cliente, negocio).map((f, i) => (i === 0 && regalo ? { ...f, regalo } : f));
    dibujo = svgStripDoble(negocio.tema, filas, estado);
  }
  else dibujo = svgStripSellos(negocio.tema, negocio.meta, Math.min(cliente.sellos ?? 0, negocio.meta), estado, regaloVisible(negocio, cliente));
  return { svg: dibujo, ancho, alto };
}

/** SVG -> data URI, para pintarlo en un <img>. */
export const comoDataUri = (svgTexto) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(svgTexto)}`;
