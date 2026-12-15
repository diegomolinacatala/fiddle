import { queSeLlena } from "../../src/lib/apple/dibujo";

const serie = (n, dibujar) => Array.from({ length:n }, (_, i) => dibujar(i)).join("");
export const estilos = [
  { nombre:"Órbita", marca:"estrella", fondo:"#111532", luz:"#484595",
    trazar: () => serie(21, i => `<ellipse cx="200" cy="104" rx="217" ry="66" transform="rotate(${i*2-20} 200 104)"/>`)
      + serie(40, i => `<circle cx="${i*137%400}" cy="${i*i*31%201}" r="${i%3*.55}"/>`) },
  { nombre:"Botánica", marca:"flor", fondo:"#072d27", luz:"#28725a",
    trazar: () => serie(2, j => `<g transform="translate(${400*j} 0) scale(${1-2*j} 1)">`
      + serie(24, i => `<path d="M-12 212 Q${i*9} 140 ${116-i*5} -4 Q${i*2} 94 -12 212Z"/>`) + "</g>") },
  { nombre:"Decó", marca:"taza", fondo:"#390f21", luz:"#9c3842",
    trazar: () => serie(25, i => `<path d="M0 ${i*10-40} L200 ${i*13-210} L400 ${i*10-40} M0 ${i*10+12} L200 ${i*13+165} L400 ${i*10+12}"/>`) },
];

export function medallon(tarjeta, estilo) {
  const { tinta, parte } = tarjeta;
  const figura = queSeLlena({ marca:estilo.marca, accent:tinta, banda:"oscura" }, 200,104,75,tarjeta.relleno,"nivel");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 208" width="400" height="208">
    <g fill="none" stroke="${tinta}" stroke-width=".75" opacity=".58">${estilo.trazar()}</g>
    <circle cx="200" cy="104" r="87" fill="${estilo.fondo}" stroke="${tinta}"/>
    <g fill="none" stroke="${tinta}">
      ${serie(72,i => `<path transform="rotate(${i*5} 200 104)" d="M200 23v${i%6 ? 4 : 9}"/>`)}
      <circle cx="200" cy="104" r="65" opacity=".25" stroke-width="4"/>
      <circle cx="200" cy="104" r="65" stroke-width="4" stroke-linecap="round" transform="rotate(-90 200 104)" stroke-dasharray="${parte*408.41} 410"/>
    </g>
    ${figura}
    <g fill="${tinta}">${[78,322].map(x => `<path transform="translate(${x} 104)" d="M0 -16Q1 -1 13 0Q1 1 0 16Q-1 1 -13 0Q-1 -1 0 -16"/>`).join("")}</g>
  </svg>`;
}
