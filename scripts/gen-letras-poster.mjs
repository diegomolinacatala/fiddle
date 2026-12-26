// ============================================================================
// Genera src/lib/poster/letras/<fuente>.js: los contornos de las letras con que se
// escribe en las tarjetas a pantalla completa (lib/poster). Mismo motivo que
// gen-letras.mjs: en serverless no hay fuentes fiables y en un SVG del pase no puede
// ir <text>, así que la fuente se convierte UNA vez en trazos.
//
// Las fuentes NO son dependencias del proyecto (solo hacen falta aquí). Para volver a
// generar, por ejemplo tras añadir una letra a CARACTERES:
//
//   npm i --prefix <carpeta> @fontsource/inter @fontsource/instrument-serif \
//     @fontsource/barlow-condensed @fontsource/jetbrains-mono @fontsource/unbounded \
//     @fontsource/fredoka opentype.js@1.3.4
//   node scripts/gen-letras-poster.mjs <carpeta>
//
// Todas con licencia SIL Open Font License 1.1 (se permite incrustarlas).
// ============================================================================

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const carpeta = process.argv[2];
if (!carpeta) throw new Error("Falta la carpeta con las fuentes: node scripts/gen-letras-poster.mjs <carpeta>");
const require = createRequire(path.join(path.resolve(carpeta), "x.js"));
const opentype = require("opentype.js");
const SALIDA = new URL("../src/lib/poster/letras/", import.meta.url);

// id en el código -> paquete, fichero y de quién es.
const FUENTES = {
  sans: ["inter", "inter-latin-500-normal", "Inter Medium © The Inter Project Authors"],
  sansGruesa: ["inter", "inter-latin-800-normal", "Inter ExtraBold © The Inter Project Authors"],
  serif: ["instrument-serif", "instrument-serif-latin-400-normal", "Instrument Serif © The Instrument Serif Project Authors"],
  serifCursiva: ["instrument-serif", "instrument-serif-latin-400-italic", "Instrument Serif Italic © The Instrument Serif Project Authors"],
  estrecha: ["barlow-condensed", "barlow-condensed-latin-700-normal", "Barlow Condensed Bold © The Barlow Project Authors"],
  estrechaCursiva: ["barlow-condensed", "barlow-condensed-latin-800-italic", "Barlow Condensed ExtraBold Italic © The Barlow Project Authors"],
  mono: ["jetbrains-mono", "jetbrains-mono-latin-500-normal", "JetBrains Mono Medium © The JetBrains Mono Project Authors"],
  monoGruesa: ["jetbrains-mono", "jetbrains-mono-latin-800-normal", "JetBrains Mono ExtraBold © The JetBrains Mono Project Authors"],
  ancha: ["unbounded", "unbounded-latin-700-normal", "Unbounded Bold © The Unbounded Project Authors"],
  redonda: ["fredoka", "fredoka-latin-600-normal", "Fredoka SemiBold © The Fredoka Project Authors"],
};

const CARACTERES = [...new Set([
  "abcdefghijklmnopqrstuvwxyz",
  "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  "áéíóúüñçàèòïÁÉÍÓÚÜÑÇÀÈÒÏ",
  "0123456789",
  " .,:;·…-–—/+×=%€$&#@*!¡?¿'’\"“”()«»°ºª",
].join(""))];

mkdirSync(SALIDA, { recursive: true });
for (const [id, [paquete, fichero, credito]] of Object.entries(FUENTES)) {
  const buf = readFileSync(require.resolve(`@fontsource/${paquete}/files/${fichero}.woff`));
  const fuente = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  const em = fuente.unitsPerEm;
  const glifos = {};
  const faltan = [];
  for (const c of CARACTERES) {
    const g = fuente.charToGlyph(c);
    if (!g || g.index === 0) { faltan.push(c); continue; }
    glifos[c] = [Math.round(g.advanceWidth), g.getPath(0, 0, em).toPathData(0)];
  }
  // Solo el ajuste que se nota (más del 1,5 % del em): el resto pesa y no se ve.
  const kern = {};
  for (const a of Object.keys(glifos)) for (const b of Object.keys(glifos)) {
    const v = fuente.getKerningValue(fuente.charToGlyph(a), fuente.charToGlyph(b));
    if (Math.abs(v) > em * 0.015) kern[a + b] = Math.round(v);
  }
  const mayuscula = Math.round(fuente.tables.os2.sCapHeight || fuente.charToGlyph("H").getPath(0, 0, em).getBoundingBox().y2 * -1 || em * 0.7);
  const js = `// GENERADO por scripts/gen-letras-poster.mjs — no editar a mano.
// ${credito}, SIL Open Font License 1.1.
export default { em: ${em}, mayuscula: ${mayuscula}, glifos: ${JSON.stringify(glifos)}, kern: ${JSON.stringify(kern)} };
`;
  writeFileSync(new URL(`${id}.js`, SALIDA), js);
  console.log(`${id}: ${Object.keys(glifos).length} glifos, ${Object.keys(kern).length} pares, ${(js.length / 1024).toFixed(0)} KB${faltan.length ? `, faltan ${faltan.join("")}` : ""}`);
}
