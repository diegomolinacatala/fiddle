import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { DIAS_COPIAS } from "@/lib/legal";

// La copia nocturna (docs/COPIAS.md) vive en un YAML que no puede importar
// lib/legal.js: aquí se comprueba que guarda lo que promete /privacidad, y que
// sale cifrada (el repo es público y los artefactos los baja cualquiera).
const yml = readFileSync(path.join(process.cwd(), ".github/workflows/copia-base.yml"), "utf8");

describe("copia de la base", () => {
  it("dura lo que dice /privacidad", () => {
    const dias = [...yml.matchAll(/retention-days:\s*(\d+)/g)].map((m) => Number(m[1]));
    expect(dias).toEqual([DIAS_COPIAS]);
  });

  it("solo sube lo cifrado, y el claro se borra", () => {
    expect(yml).toMatch(/age --recipient "\$COPIA_CLAVE_PUBLICA"/);
    expect(yml).toMatch(/shred -u "\$claro"/);
    // El claro va fuera de la carpeta que se sube.
    expect(yml).toMatch(/claro="\$RUNNER_TEMP\//);
    expect(yml).toMatch(/path: copia\//);
  });
});
