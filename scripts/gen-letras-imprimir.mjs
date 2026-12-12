// ============================================================================
// Genera src/lib/imprimibles/letras.js: los contornos de Inter Medium y Bold para
// escribir los imprimibles del mostrador (lib/imprimibles) sin <text>.
//
// El mismo SVG se pinta en el navegador (la vista previa) y en el servidor (el
// PDF, con sharp): en serverless no hay fuentes, así que las letras van en datos,
// como en lib/apple/letras.js. Si un texto necesita otra letra, se añade a
// CARACTERES y se vuelve a ejecutar:
//
//   node scripts/gen-letras-imprimir.mjs
//
// Inter es de The Inter Project Authors, con licencia SIL Open Font License 1.1.
// ============================================================================

import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import opentype from "opentype.js";

const require = createRequire(import.meta.url);
const SALIDA = new URL("../src/lib/imprimibles/letras.js", import.meta.url);
const PESOS = { medio: 500, grueso: 700 };

const CARACTERES = [
  "abcdefghijklmnopqrstuvwxyz",
  "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  "áéíóúàèìòùïüñçÁÉÍÓÚÀÈÌÒÙÏÜÑÇ",
  "0123456789",
  " .,;:·-–—/¡!¿?()'’\"«»%€&+@#*×",
].join("");

const leer = (peso) => {
  const buf = readFileSync(require.resolve(`@fontsource/inter/files/inter-latin-${peso}-normal.woff`));
  return opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
};

const salida = {};
let em = 2048;
let altoMayuscula = 0;
for (const [nombre, peso] of Object.entries(PESOS)) {
  const f = leer(peso);
  em = f.unitsPerEm;
  altoMayuscula = Math.round(f.tables.os2.sCapHeight || 0.727 * em);
  const glifos = {};
  for (const c of CARACTERES) {
    const g = f.charToGlyph(c);
    if (!g || g.index === 0) throw new Error(`Inter ${peso} no tiene «${c}»`);
    glifos[c] = [Math.round(g.advanceWidth), g.getPath(0, 0, em).toPathData(0)];
  }
  const kern = {};
  for (const a of CARACTERES) {
    for (const b of CARACTERES) {
      const v = f.getKerningValue(f.charToGlyph(a), f.charToGlyph(b));
      if (v) kern[a + b] = v;
    }
  }
  salida[nombre] = { glifos, kern };
}

const js = `// ============================================================================
// GENERADO por scripts/gen-letras-imprimir.mjs — no editar a mano.
//
// Contornos de Inter Medium y Bold (© The Inter Project Authors, SIL Open Font
// License 1.1, https://github.com/rsms/inter) para los imprimibles del mostrador.
// Unidades de la fuente: ${em} por em, línea base en y=0.
// ============================================================================

export const EM = ${em};
export const ALTO_MAYUSCULA = ${altoMayuscula};

/** peso -> { glifos: carácter -> [avance, trazo], kern: par -> ajuste } */
export const LETRAS = ${JSON.stringify(salida)};
`;
writeFileSync(SALIDA, js);
console.log(`ok: ${CARACTERES.length} letras, ${(js.length / 1024).toFixed(0)} KB`);
