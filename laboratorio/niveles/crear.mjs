// Desde la raíz: node laboratorio/niveles/crear.mjs
import { build } from "vite";
import { mkdir, readFile, writeFile } from "node:fs/promises";
const carpeta = "laboratorio/niveles";
const [{ output }] = await build({ configFile:false, build:{
  write:false, lib:{ entry:carpeta+"/demo.js", formats:["iife"], name:"Niveles" }
}});
await mkdir("out/niveles", { recursive:true });
const pagina = await readFile(carpeta+"/index.html","utf8");
await writeFile("out/niveles/Niveles.html", pagina.replace("/* demo */", () => output[0].code));
