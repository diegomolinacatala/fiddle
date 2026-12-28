import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const SRC = path.resolve(__dirname, "../src");
const relativo = (f) => path.relative(SRC, f).replaceAll("\\", "/");

/**
 * Los ficheros de src que arrastra uno con sus `import` (los `import()` no: van aparte): lo que
 * se baja el navegador al abrir su pantalla. Un `export { x } from` solo cuenta si se pide x:
 * webpack se salta los demás (`sideEffects` en next.config.mjs).
 * @param {string} entrada  desde src: "app/p/[serial]/Tarjeta.js"
 */
export function arrastra(entrada) {
  const vistos = new Map(); // fichero -> nombres que ya se le han pedido
  const ver = (fichero, nombres) => {
    const antes = vistos.get(fichero);
    if (antes && nombres.every((n) => antes.has(n))) return;
    const pedidos = new Set([...(antes ?? []), ...nombres]);
    vistos.set(fichero, pedidos);
    for (const [, verbo, que, de] of readFileSync(fichero, "utf8").matchAll(/^(import|export)\s+([^;"]*?)\s*from\s+"([^"]+)"/gm)) {
      const base = de.startsWith("@/") ? path.join(SRC, de.slice(2)) : de.startsWith(".") ? path.resolve(path.dirname(fichero), de) : null;
      const destino = base && [base, `${base}.js`, path.join(base, "index.js")].find((f) => f.endsWith(".js") && existsSync(f));
      if (!destino) continue; // de node_modules
      const suyos = (que.match(/\{([^}]*)\}/)?.[1] ?? "").split(",").map((n) => n.trim().split(/\s+as\s+/)[0]).filter(Boolean);
      const siguen = verbo === "import" ? suyos : suyos.filter((n) => pedidos.has(n));
      if (verbo === "import" || siguen.length) ver(destino, siguen);
    }
  };
  ver(path.join(SRC, entrada), []);
  return [...vistos.keys()].map(relativo);
}

/** Los módulos nuestros que alguien importa sin nombres (`import "./x"`): solo por lo que hacen al cargarse. */
export function importadosSinNombres() {
  return readdirSync(SRC, { recursive: true }).filter((f) => f.endsWith(".js")).flatMap((f) =>
    [...readFileSync(path.join(SRC, f), "utf8").matchAll(/^\s*import\s+"((?:@\/|\.)[^"]+)"/gm)].map(([, de]) => `${f.replaceAll("\\", "/")} -> ${de}`));
}
