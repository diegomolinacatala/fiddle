import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  MAX_REGALO, regaloValido, normalizarRegalos, regaloVigente, conRegalo, regaloDeAlta,
  regaloVisible, recienEmpezada, regaloRepetido, textoRegalo, regalosDeEjemplo,
} from "@/lib/regalo";
import { componerNegocio } from "@/lib/negocios";
import { fusionar } from "@/lib/unaTarjeta";
import { camposDelPase } from "@/lib/apple/pase";
import { stripDelPase } from "@/lib/apple/dibujo";
import { patchNegocio } from "@/lib/validacion";
import { clienteDeTarjeta, negocioDeTarjeta } from "@/lib/tarjeta";

const AYER = "2026-12-12T10:00:00.000Z";
const HOY = "2026-12-13T10:00:00.000Z";
const MANANA = "2026-12-14T10:00:00.000Z";

const tienda = (regalos, extra = {}) => componerNegocio("cafe", {
  nombre: "Café", tipo: "sellos", config: { meta: 8, premio: "café gratis", regalos, ...extra },
});
const cliente = (o) => ({ serial: "s", sellos: 0, premios: 0, guardados: 0, guardados2: 0, ...o });

describe("la regla del regalo (pura)", () => {
  it("nunca llena la cartilla ni pasa del máximo", () => {
    expect(regaloValido(2, 8)).toBe(2);
    expect(regaloValido(8, 8)).toBe(MAX_REGALO);
    expect(regaloValido(3, 2)).toBe(1);
    expect(regaloValido(-4, 8)).toBe(0);
    expect(regaloValido("2", 8)).toBe(2);
    expect(regaloValido(99)).toBe(MAX_REGALO);
  });

  it("limpia la lista guardada y la ordena", () => {
    expect(normalizarRegalos(null)).toEqual([]);
    expect(normalizarRegalos([{ n: 3, desde: HOY }, { n: 2, desde: AYER }, { n: 1, desde: "no" }, null]))
      .toEqual([{ n: 2, desde: AYER }, { n: 3, desde: HOY }]);
  });

  it("apunta un cambio con su fecha y no repite si no cambia", () => {
    const una = conRegalo([], 2, AYER);
    expect(una).toEqual([{ n: 2, desde: AYER }]);
    expect(conRegalo(una, 2, HOY)).toEqual(una);
    expect(conRegalo(una, 0, HOY)).toEqual([{ n: 2, desde: AYER }, { n: 0, desde: HOY }]);
    // Apagado sin haberlo encendido nunca: nada que apuntar.
    expect(conRegalo([], 0, HOY)).toEqual([]);
  });

  it("cada tarjeta recibe lo que se regalaba cuando se sacó", () => {
    const n = tienda([{ n: 2, desde: AYER }, { n: 3, desde: MANANA }]);
    expect(regaloVigente(n)).toBe(3);
    expect(regaloDeAlta(n, "2026-12-01T00:00:00.000Z")).toBe(0); // de antes del regalo
    expect(regaloDeAlta(n, HOY)).toBe(2);
    expect(regaloDeAlta(n, MANANA)).toBe(3);
    expect(regaloDeAlta(n, null)).toBe(0);
  });

  it("los regalados se marcan hasta el primer premio", () => {
    const n = tienda([{ n: 2, desde: AYER }]);
    expect(regaloVisible(n, cliente({ sellos: 2, creado: HOY }))).toBe(2);
    expect(regaloVisible(n, cliente({ sellos: 5, creado: HOY }))).toBe(2);
    expect(regaloVisible(n, cliente({ sellos: 1, creado: HOY }))).toBe(1); // la caja quitó uno
    expect(regaloVisible(n, cliente({ sellos: 3, creado: HOY, premios: 1 }))).toBe(0);
    expect(regaloVisible(n, cliente({ sellos: 0, creado: HOY, guardados: 1 }))).toBe(0);
    // Los que ya tenían tarjeta antes de encenderlo: sus puntos no fueron regalo.
    expect(regaloVisible(n, cliente({ sellos: 4, creado: "2026-11-01T00:00:00.000Z" }))).toBe(0);
  });

  it("recién empezada: solo con los de regalo y nada más", () => {
    const n = tienda([{ n: 2, desde: AYER }]);
    expect(recienEmpezada(n, cliente({ sellos: 2, creado: HOY }))).toBe(true);
    expect(recienEmpezada(n, cliente({ sellos: 3, creado: HOY }))).toBe(false);
    expect(recienEmpezada(tienda([]), cliente({ sellos: 0, creado: HOY }))).toBe(false);
  });

  it("un cupón no regala puntos", () => {
    const cupon = componerNegocio("cupon", { nombre: "C", tipo: "descuento", config: { premio: "20%", regalos: [{ n: 2, desde: AYER }] } });
    expect(regaloVigente(cupon)).toBe(0);
    expect(regaloVisible(cupon, cliente({ sellos: 0, creado: HOY }))).toBe(0);
  });

  it("textos y ejemplo", () => {
    expect(textoRegalo(1)).toBe("1 punto de regalo");
    expect(textoRegalo(2)).toBe("2 puntos de regalo");
    expect(regalosDeEjemplo(0)).toEqual([]);
    expect(regalosDeEjemplo(2)[0].n).toBe(2);
  });
});

describe("al fusionar dos tarjetas del mismo cliente", () => {
  it("el regalo cuenta una vez", () => {
    const n = tienda([{ n: 2, desde: AYER }]);
    const viejo = cliente({ serial: "v", sellos: 5, creado: HOY });
    const nuevo = cliente({ serial: "n", sellos: 2, creado: MANANA });
    expect(regaloRepetido(n, viejo, nuevo)).toBe(2);
    expect(fusionar(viejo, nuevo, n).sellos).toBe(5);
  });

  it("si la vieja era de antes del regalo, el de la nueva se queda", () => {
    const n = tienda([{ n: 2, desde: AYER }]);
    const viejo = cliente({ serial: "v", sellos: 3, creado: "2026-11-01T00:00:00.000Z" });
    const nuevo = cliente({ serial: "n", sellos: 2, creado: HOY });
    expect(fusionar(viejo, nuevo, n).sellos).toBe(5);
  });

  it("y nunca más de una vez: quitar y volver a sacar la tarjeta no da puntos sin fin", () => {
    const n = tienda([{ n: 2, desde: AYER }]);
    // La de antes del regalo ya se juntó una vez (y ahí se llevó los suyos); sigue siendo «de antes».
    const viejo = cliente({ serial: "v", sellos: 5, creado: "2026-11-01T00:00:00.000Z" });
    const nuevo = cliente({ serial: "n", sellos: 2, creado: HOY });
    expect(fusionar(viejo, nuevo, n, { yaJunta: true }).sellos).toBe(5);
  });
});

describe("en el pase", () => {
  const n = tienda([{ n: 2, desde: AYER }]);

  it("recién sacada, la etiqueta lo dice; con el primer punto, vuelve a PREMIO", () => {
    const recien = camposDelPase(cliente({ sellos: 2, creado: HOY }), n).secondaryFields[0];
    expect(recien).toMatchObject({ key: "premio", label: "2 PUNTOS DE REGALO", value: "Faltan 6 · café gratis" });
    const luego = camposDelPase(cliente({ sellos: 3, creado: HOY }), n).secondaryFields[0];
    expect(luego).toMatchObject({ label: "PREMIO", value: "Faltan 5 · café gratis" });
  });

  it("el reverso lo cuenta mientras los tenga", () => {
    const atras = (c) => camposDelPase(c, n).backFields.map((f) => f.key);
    expect(atras(cliente({ sellos: 4, creado: HOY }))).toContain("regalo");
    expect(atras(cliente({ sellos: 4, creado: HOY, premios: 1 }))).not.toContain("regalo");
  });

  it("la banda marca los regalados y la de siempre no cambia sin regalo", () => {
    const con = stripDelPase(n, cliente({ sellos: 2, creado: HOY })).svg;
    const sin = stripDelPase(tienda([]), cliente({ sellos: 2, creado: HOY })).svg;
    const antes = stripDelPase(n, cliente({ sellos: 2, creado: "2026-11-01T00:00:00.000Z" })).svg;
    expect(con).not.toBe(sin);
    expect(antes).toBe(sin);
  });

  it("también en los modos con cuenta y con varias cartillas", () => {
    for (const modo of ["relleno", "porciones", "barra", "anillos", "cifra"]) {
      const m = tienda([{ n: 2, desde: AYER }], { tema: { modo } });
      const con = stripDelPase(m, cliente({ sellos: 2, creado: HOY })).svg;
      const sin = stripDelPase(m, cliente({ sellos: 2, creado: HOY, premios: 1 })).svg;
      expect(con, modo).not.toBe(sin);
      expect(con, modo).not.toContain("<text");
    }
    const dos = tienda([{ n: 2, desde: AYER }], {
      tema: { modo: "casillas" },
      cartillas: [
        { nombre: "Cookies", marca: "galleta", meta: 8, premio: "cookie gratis" },
        { nombre: "Cafés", marca: "taza", meta: 8, premio: "café gratis" },
      ],
    });
    expect(stripDelPase(dos, cliente({ sellos: 2, creado: HOY })).svg)
      .not.toBe(stripDelPase(dos, cliente({ sellos: 2, creado: HOY, premios: 1 })).svg);
  });

  it("la tarjeta web recibe lo justo para pintarlo", () => {
    expect(negocioDeTarjeta(n).regalos).toEqual([{ n: 2, desde: AYER }]);
    expect(clienteDeTarjeta(cliente({ creado: HOY })).creado).toBe(HOY);
  });
});

describe("lo que manda el manager", () => {
  it("acepta de 0 al máximo y rechaza lo demás", () => {
    expect(patchNegocio({ regalo: 2 }, []).patch).toEqual({ regalo: 2 });
    expect(patchNegocio({ regalo: 0 }, []).patch).toEqual({ regalo: 0 });
    expect(patchNegocio({ regalo: MAX_REGALO + 1 }, []).error).toBeTruthy();
    expect(patchNegocio({ regalo: "x" }, []).error).toBeTruthy();
  });
});

describe("en la base (ficheros)", () => {
  let dir, store, wallet;
  beforeEach(async () => {
    vi.resetModules();
    dir = mkdtempSync(path.join(tmpdir(), "sellos-regalo-"));
    vi.stubEnv("DATA_DIR", dir);
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("APPLE_PASS_TYPE_ID", "");
    await import("./tiendasDePrueba.js");
    store = await import("@/lib/store");
    wallet = await import("@/lib/wallet");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  });

  it("guardar el regalo lo apunta con fecha y las tarjetas nuevas nacen con él", async () => {
    const antes = (await wallet.emitirPase("nube")).cliente;
    expect(antes.sellos).toBe(0);

    const n = await store.saveNegocio("nube", { regalo: 2 });
    expect(n.regalos).toHaveLength(1);
    expect(n.regalos[0].n).toBe(2);
    // Guardar otra cosa no mueve la fecha del regalo.
    expect((await store.saveNegocio("nube", { regalo: 2, premio: "otro café" })).regalos).toEqual(n.regalos);

    const { cliente: nuevo } = await wallet.emitirPase("nube");
    expect(nuevo.sellos).toBe(2);
    const negocio = await store.getNegocio("nube");
    expect(regaloVisible(negocio, nuevo)).toBe(2);
    expect(regaloVisible(negocio, await store.getCliente(antes.serial))).toBe(0);
  });

  it("nunca llena la cartilla aunque la meta sea corta", async () => {
    const n = await store.saveNegocio("nube", { meta: 3, regalo: 5 });
    expect(regaloVigente(n)).toBe(2);
  });
});

describe("un cliente de antes del regalo que saca la tarjeta una y otra vez", () => {
  it("se lleva los puntos de regalo una sola vez", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "sellos-regalo-dos-"));
    vi.resetModules();
    vi.stubEnv("DATA_DIR", dir);
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("APPLE_PASS_TYPE_ID", "");
    try {
      await import("./tiendasDePrueba.js");
      const store = await import("@/lib/store");
      const { emitirPase } = await import("@/lib/wallet");
      const { unificarTarjeta } = await import("@/lib/unaTarjeta");
      const guardarEnIphone = (serial) => unificarTarjeta({ ...store, notificarCliente: async () => {} }, { dispositivo: "iphone", negocio: "nube", serial });
      const primera = (await emitirPase("nube")).cliente;
      await store.saveCliente({ ...primera, sellos: 1 });
      await guardarEnIphone(primera.serial);
      await new Promise((r) => setTimeout(r, 5));
      await store.saveNegocio("nube", { regalo: 2 });
      const puntos = [];
      for (let i = 0; i < 3; i++) {
        const { cliente: otra } = await emitirPase("nube");
        await guardarEnIphone(otra.serial);
        puntos.push((await store.getCliente(otra.serial)).sellos);
      }
      expect(puntos).toEqual([3, 3, 3]);
    } finally {
      vi.unstubAllEnvs();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
