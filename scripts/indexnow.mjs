// ============================================================================
// npm run indexnow — avisa a Bing (y a Yandex, Seznam, Naver…) de las páginas de la web
// ----------------------------------------------------------------------------
// ChatGPT busca sobre todo con Bing, y Bing no tenía fiddle.es (19-12-2026: «site:fiddle.es»
// no daba nada). IndexNow es la manera de decirle «estas páginas existen o han cambiado»
// sin esperar a que pase su robot. Se lanza a mano tras un despliegue a producción que
// cambie la web (/home, el blog, las páginas por ciudad).
//
// Lee las direcciones del sitemap de producción: lo que se avisa es lo que se publica.
// La llave es pública a propósito (así funciona IndexNow): el fichero public/<llave>.txt
// demuestra que el aviso es nuestro. Si se cambia, se cambian los dos.
//
//   npm run indexnow            -> todas las del sitemap
//   npm run indexnow -- /home/blog/mi-articulo   -> solo esas
// ============================================================================
import { readdirSync } from "node:fs";

const WEB = "https://www.fiddle.es";
const llave = readdirSync(new URL("../public/", import.meta.url))
  .map((f) => f.match(/^([0-9a-f]{32})\.txt$/)?.[1])
  .find(Boolean);
if (!llave) {
  console.error("No hay llave de IndexNow en public/ (<32 hex>.txt).");
  process.exit(1);
}

const pedidas = process.argv.slice(2);
let urls;
if (pedidas.length) {
  urls = pedidas.map((r) => new URL(r, WEB).href);
} else {
  const xml = await (await fetch(`${WEB}/sitemap.xml`)).text();
  urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
}
if (!urls.length) {
  console.error("El sitemap no trae direcciones.");
  process.exit(1);
}

// Antes de avisar, que la llave se vea en producción: si no, Bing descarta el aviso.
const enWeb = await fetch(`${WEB}/${llave}.txt`).then((r) => (r.ok ? r.text() : "")).catch(() => "");
if (enWeb.trim() !== llave) {
  console.error(`${WEB}/${llave}.txt no está en producción todavía (¿falta el PR dev → main?).`);
  process.exit(1);
}

const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: new URL(WEB).host, key: llave, keyLocation: `${WEB}/${llave}.txt`, urlList: urls }),
});
// 200 = recibido, 202 = recibido y la llave aún se está comprobando.
console.log(`IndexNow: ${res.status} ${res.statusText} — ${urls.length} direcciones`);
if (!res.ok) {
  console.error(await res.text());
  process.exit(1);
}
