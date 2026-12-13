// ============================================================================
// EL CRM DE /admin/crm Y LAS TIENDAS DEL VAULT, A LA PAR
// ----------------------------------------------------------------------------
//   npm run cartera -- <carpeta del vault>              enseña lo que cambiaría
//   npm run cartera -- <carpeta del vault> --aplicar    lo cambia
//
// Lee `Tiendas/`, `Personas/` y `Citas/` de una copia del vault (recién traída con
// `git pull --rebase`) y el CRM de la base de `.env.local` (sin Supabase, los ficheros
// de `DATA_DIR`). La cuenta está en `src/lib/sincroniaCartera.js`. No hace commit en
// el vault: eso, después, con un mensaje que diga qué cambió.
// ============================================================================

import { readFileSync, existsSync, readdirSync, statSync, writeFileSync, renameSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

const env = path.join(raiz, ".env.local");
if (existsSync(env)) {
  for (const linea of readFileSync(env, "utf8").split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(linea);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const args = process.argv.slice(2);
const aplicar = args.includes("--aplicar");
const vault = args.find((a) => !a.startsWith("--"));
if (!vault || !existsSync(path.join(vault, "Tiendas"))) {
  console.error("Uso: npm run cartera -- <carpeta del vault> [--aplicar]   (la carpeta tiene que llevar Tiendas/)");
  process.exit(1);
}

const store = await import("../src/lib/store.js");
const { planDeCartera, resumenDelPlan, escribirTienda } = await import("../src/lib/sincroniaCartera.js");

const git = (...a) => execFileSync("git", ["-C", vault, ...a], { encoding: "utf8" }).trim();
const tocadas = new Set(git("-c", "core.quotepath=off", "status", "--porcelain").split("\n").filter(Boolean)
  .map((l) => l.slice(3).split(" -> ").pop().replace(/^"|"$/g, "")));

function leerCarpeta(nombre, conFecha = false) {
  const carpeta = path.join(vault, nombre);
  if (!existsSync(carpeta)) return [];
  return readdirSync(carpeta).filter((f) => f.endsWith(".md")).map((f) => {
    const archivo = `${nombre}/${f}`;
    const ruta = path.join(vault, archivo);
    const editado = !conFecha ? null : tocadas.has(archivo)
      ? statSync(ruta).mtime.toISOString()
      : git("log", "-1", "--format=%cI", "--", archivo) || statSync(ruta).mtime.toISOString();
    return { archivo, texto: readFileSync(ruta, "utf8"), editado };
  });
}

const notas = leerCarpeta("Tiendas", true);
if (!notas.length) {
  console.error("Tiendas/ está vacía: no se sincroniza nada (¿copia del vault a medias?).");
  process.exit(1);
}
const personas = leerCarpeta("Personas");
const citas = leerCarpeta("Citas", true);

const [cuentas, actividades] = await Promise.all([store.listCartera(), store.listActividades()]);
const hoy = new Date().toISOString().slice(0, 10);
const plan = planDeCartera({ notas, personas, citas, cuentas, actividades, hoy, nuevoId: randomUUID });

console.log(`CRM: ${store.hasSupabase() ? "Supabase" : "ficheros locales"} · ${cuentas.length} cafeterías, ${actividades.length} en el historial. Vault: ${notas.length} tiendas, ${personas.length} personas, ${citas.length} citas.`);
console.log(resumenDelPlan(plan));
const nombreDe = (id) => cuentas.find((c) => c.id === id)?.nombre || id;
const detalle = [
  ...plan.importar.map((i) => `  + al CRM: ${i.cuenta.nombre}`),
  ...plan.crearNota.map((c) => `  + al vault: ${c.archivo}`),
  ...plan.cambiarNota.map((c) => `  ~ ${c.archivo}: ${[...Object.keys(c.props), c.historial.anadir.length && `+${c.historial.anadir.length} historial`, c.historial.marcar.length && `${c.historial.marcar.length} líneas marcadas`, c.historial.quitar.length && `-${c.historial.quitar.length} historial`].filter(Boolean).join(", ")}`),
  ...plan.cambiarFila.filter((c) => c.tocar).map((c) => `  ~ CRM «${nombreDe(c.id)}»: ${Object.keys(c.cambios).filter((k) => k !== "vault").join(", ")}`),
  ...plan.renombrar.map((r) => `  > ${r.de} -> ${r.a}`),
];
if (detalle.length) console.log(detalle.join("\n"));

if (!aplicar) {
  console.log("\nNo se ha tocado nada. Para hacerlo: lo mismo con --aplicar.");
  process.exit(0);
}

// Las personas llevan teléfonos y van cifradas. Con la base de verdad y sin la clave,
// `cifrar` las dejaría en claro (fuera de producción no lanza): el 13-12-2026 pasó así.
// Sin clave tampoco se leen las que cifró la web, y se pisarían con lo del vault.
const tocaPersonas = plan.importar.some((i) => i.cuenta.personas?.length) || plan.cambiarFila.some((c) => "personas" in c.cambios);
if (store.hasSupabase() && !process.env.CIFRADO_CLAVE && tocaPersonas) {
  console.error("Falta CIFRADO_CLAVE (la de producción) en .env.local: hay personas que guardar y saldrían en claro. No se ha tocado nada.");
  process.exit(1);
}

const leer = (archivo) => readFileSync(path.join(vault, archivo), "utf8");
const escribir = (archivo, texto) => writeFileSync(path.join(vault, archivo), texto);

// Primero el vault (las notas llevan el `crm:` de las filas que van a nacer) y luego la base.
for (const { archivo, props, historial } of plan.cambiarNota) escribir(archivo, escribirTienda(leer(archivo), { props, historial }));
for (const { archivo, texto, lineas } of plan.crearNota) {
  escribir(archivo, lineas?.length ? escribirTienda(texto, { historial: { anadir: lineas } }) : texto);
}
for (const { cuenta } of plan.importar) await store.crearCuenta(cuenta);
for (const { id, cambios, tocar } of plan.cambiarFila) await store.cambiarCuenta(id, cambios, { tocar });
for (const { id, archivo, base } of plan.crearNota) await store.cambiarCuenta(id, { vault: { archivo, base } }, { tocar: false });
for (const { autor, ...a } of plan.crearActividad) await store.crearActividad(a, { autor });
for (const { id, cambios } of plan.cambiarActividad) await store.cambiarActividad(id, cambios);
for (const { id } of plan.borrarActividad) await store.borrarActividad(id);

// Renombrar como lo hace Obsidian: el archivo y cada [[enlace]] que lo nombra.
for (const { de, a } of plan.renombrar) {
  renameSync(path.join(vault, de), path.join(vault, a));
  const viejo = path.basename(de, ".md");
  const nuevo = path.basename(a, ".md");
  const patron = new RegExp(`\\[\\[${viejo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=[\\]|#])`, "g");
  for (const f of todasLasNotas(vault)) {
    const texto = readFileSync(f, "utf8");
    if (patron.test(texto)) writeFileSync(f, texto.replace(patron, `[[${nuevo}`));
    patron.lastIndex = 0;
  }
}

console.log("\nHecho. En el vault queda por hacer commit y push de lo cambiado (git status).");

function todasLasNotas(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name.startsWith(".")) return [];
    const ruta = path.join(dir, e.name);
    return e.isDirectory() ? todasLasNotas(ruta) : e.name.endsWith(".md") ? [ruta] : [];
  });
}
