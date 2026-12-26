// Mira los diseños a pantalla completa sin móvil: los rasteriza como quedan en el iPhone (con el
// QR, el panel y los campos encima) y los junta en una hoja PNG.
//   node scripts/ver-poster.mjs --diseno moneda                       todas sus paletas y ejemplos
//   node scripts/ver-poster.mjs --tipo cashback                       todos los diseños de un tipo
//   … --paleta noche --ejemplo 1 --marca taza --accent "#c2552d" --salida ruta.png --ancho 320
//   … --banda                                                        la banda (iOS 26) y la de Google
//   … --muestra                                                      con vistas de muestra (scripts/muestras-poster.mjs)
//   node scripts/ver-poster.mjs --tipo sellos                         la cartilla de siempre: sellos, sellos2 y sellos3 (dos o
//                                                                    tres cartillas en un pase)
//   … --meta 12 --premio "corte gratis"                              solo en la de siempre
//   … --arte                                                         solo el dibujo, sin lo de Wallet
import { createServer } from "vite";
import path from "node:path";
import { mkdirSync } from "node:fs";
import sharp from "sharp";
import { MUESTRAS } from "./muestras-poster.mjs";

const args = process.argv.slice(2);
const op = (n, def = null) => { const i = args.indexOf(`--${n}`); return i < 0 ? def : args[i + 1]?.startsWith("--") || args[i + 1] === undefined ? true : args[i + 1]; };

const cartillas = [{ nombre: "Cookies", marca: "galleta", meta: 8, premio: "cookie gratis" }, { nombre: "Cafés", marca: "taza", meta: 8, premio: "café gratis" }, { nombre: "Bollería", marca: "croissant", meta: 10, premio: "croissant gratis" }];
const DE_SIEMPRE = {
  sellos: { tipo: "sellos", meta: 8, premio: "café gratis" },
  sellos2: { tipo: "sellos", meta: 8, premio: "cookie gratis", cartillas: cartillas.slice(0, 2) },
  sellos3: { tipo: "sellos", meta: 8, premio: "cookie gratis", cartillas },
};

const raiz = path.resolve(import.meta.dirname, "..");
// Vite solo para resolver los imports como Next (sin extensión, con @/): no levanta nada.
const vite = await createServer({ root: raiz, configFile: false, logLevel: "error", server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true }, appType: "custom", resolve: { alias: { "@": path.join(raiz, "src") } } });
try {
  const cargar = (f) => vite.ssrLoadModule(`/src/lib/${f}`);
  // Un diseño suelto se carga de su fichero: no hace falta que esté ya en el índice.
  const pedidos = op("diseno") ? String(op("diseno")).split(",") : null;
  const DISENOS = pedidos
    ? Object.fromEntries(await Promise.all(pedidos.map(async (d) => [d, (await cargar(`poster/disenos/${d}.js`)).default])))
    : (await cargar("poster/disenos/index.js")).DISENOS;
  const { posterConVista, arteDe, bandaDe } = await cargar("poster/render.js");
  const { simular } = await cargar("poster/simular.js");
  const { vale } = await cargar("poster/dibujar.js");
  const { TIPOS, normalizarPrograma, camposDePrograma, contexto, vistaDePrograma } = await cargar("tipos/motor.js");
  const { temaPorDefecto } = await cargar("negocios.js");
  const { vistaClasica, ejemplosClasicos } = await cargar("poster/clasicas.js");
  const { camposDelPoster } = await cargar("apple/pase.js");

  const accent = op("accent", "#1f5c46"), marca = op("marca", "taza"), nombre = op("nombre", "Café Lumbre");
  const deTipo = (tipo) => {
    const tema = { ...temaPorDefecto({ estilo: "coffee" }), accent, marca };
    if (DE_SIEMPRE[tipo]) {
      const negocio = { slug: "muestra", nombre, tema, poster: { diseno: "x" }, ...DE_SIEMPRE[tipo], ...(op("meta") ? { meta: Number(op("meta")) } : {}), ...(op("premio") ? { premio: op("premio") } : {}) };
      return ejemplosClasicos(negocio).map((e) => {
        const cliente = { serial: "00000000-0000-4000-8000-000000000001", codigo: "K7M", ...e.cliente }, c = camposDelPoster(cliente, negocio);
        return { negocio, ejemplo: e.nombre, vista: vistaClasica(cliente, negocio), campos: { cabecera: c.headerFields[0], principales: c.primaryFields, pie: c.footerFields[0] } };
      });
    }
    if (op("muestra") || !TIPOS[tipo]) return MUESTRAS[tipo].map(([ejemplo, vista, campos]) => ({ negocio: { slug: "muestra", nombre, tipo, tema }, ejemplo, vista, campos }));
    const negocio = { slug: "muestra", nombre, tipo, tema, programa: normalizarPrograma(tipo, null) };
    const ctx = contexto(negocio);
    return TIPOS[tipo].ejemplos(negocio.programa, ctx).map((e) => {
      const cliente = { serial: "00000000-0000-4000-8000-000000000001", codigo: "K7M", programa: { [tipo]: e.estado } };
      return { negocio, ejemplo: e.nombre, vista: vistaDePrograma(cliente, negocio, ctx), campos: camposDePrograma(cliente, negocio, ctx) };
    });
  };
  const casos = [];
  for (const d of Object.values(DISENOS)) {
    const tipo = op("tipo") || d.tipos[0];
    const muestras = deTipo(tipo).filter((m) => vale(d, m.vista));
    if (!muestras.length) { if (op("diseno")) console.error(`${d.id} no vale para ${tipo}: necesita ${d.necesita}`); continue; }
    const paletas = op("paleta") ? String(op("paleta")).split(",") : op("tipo") && !op("diseno") ? [d.paleta] : [...Object.keys(d.paletas), "marca"];
    const elegidas = op("ejemplo") != null ? [muestras[Number(op("ejemplo"))]] : op("tipo") && !op("diseno") ? muestras.slice(0, 1) : null;
    // Sin elegir: cada paleta con el primer ejemplo, y los demás ejemplos con la de partida.
    if (elegidas) for (const m of elegidas) for (const x of paletas) casos.push({ d, m, paleta: x });
    else { for (const x of paletas) casos.push({ d, m: muestras[0], paleta: x }); for (const m of muestras.slice(1)) casos.push({ d, m, paleta: d.paleta }); }
  }
  const ancho = Number(op("ancho", 320)), trozos = [];
  for (const { d, m, paleta } of casos) {
    const t = performance.now();
    const poster = posterConVista(m.negocio, m.vista, d, paleta);
    if (op("banda")) {
      trozos.push(await sharp(await bandaDe(poster, [375, 123], 2)).resize(ancho * 2).png().toBuffer(), await sharp(await bandaDe(poster, [1032, 336], 1)).resize(ancho * 2).png().toBuffer());
    } else if (op("arte")) trozos.push(await sharp(await arteDe(poster)).resize(ancho).png().toBuffer());
    else trozos.push(await sharp(await simular(poster, { campos: m.campos, qr: "https://www.fiddle.es/w/00000000-0000-4000-8000-000000000001", codigo: "K7M" })).resize(ancho).png().toBuffer());
    const peso = op("banda") ? "" : ` · arte @3x ${Math.round((await arteDe(poster)).length / 1024)} KB`;
    console.log(`${trozos.length}. ${d.id} / ${paleta} / ${m.negocio.tipo}: ${m.ejemplo} · ${Math.round(performance.now() - t)} ms${peso}`);
  }
  if (!trozos.length) throw new Error("Nada que dibujar");
  const metas = await Promise.all(trozos.map((b) => sharp(b).metadata()));
  const w = Math.max(...metas.map((x) => x.width)), h = Math.max(...metas.map((x) => x.height)), hueco = 18;
  const cols = Math.min(op("banda") ? 2 : Number(op("columnas", 5)), trozos.length), filas = Math.ceil(trozos.length / cols);
  const salida = path.resolve(op("salida", path.join(raiz, ".data", "poster", `${op("diseno") || op("tipo") || "todos"}.png`)));
  mkdirSync(path.dirname(salida), { recursive: true });
  await sharp({ create: { width: cols * (w + hueco) + hueco, height: filas * (h + hueco) + hueco, channels: 3, background: "#d9dbe0" } })
    .composite(trozos.map((input, i) => ({ input, left: hueco + (i % cols) * (w + hueco), top: hueco + Math.floor(i / cols) * (h + hueco) }))).png().toFile(salida);
  console.log(salida);
} finally {
  await vite.close();
}
