import { beforeAll, afterEach, describe, expect, it, vi } from "vitest";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import forge from "node-forge";
import { PKPass } from "passkit-generator";
import { cadenaDePrueba, aBase64 } from "../scripts/lib/certs.mjs";

// ============================================================================
// EL .PKPASS, MÁS BARATO PERO IGUAL (28-12-2026)
// ----------------------------------------------------------------------------
// El manifest y el zip se hacen con lo nativo de Node (lib/apple/firmaNativa.js y zip.js) en vez de con el
// JavaScript de forge y de do-not-zip. Aquí se comprueba que sale LO MISMO: si cambiara un byte del zip o un
// resumen del manifest, el iPhone rechazaría la tarjeta sin decir por qué.
// ============================================================================

let cadena, sha1DeForge, leerDeForge;
beforeAll(() => {
  cadena = cadenaDePrueba();
  // Los de forge, ANTES de que nadie cargue firmar.js (que los cambia al importarse): por eso se importa dentro.
  sha1DeForge = forge.md.sha1.create;
  leerDeForge = forge.pki.certificateFromPem;
});
afterEach(() => vi.unstubAllEnvs());

const bytes = (n) => Buffer.from(Array.from({ length: n }, (_, i) => (i * 167 + (i >> 5)) & 255));
const llaves = () => ({ wwdr: cadena.wwdrPem, signerCert: cadena.certPem, signerKey: cadena.keyPem });
const json = () => Buffer.from(JSON.stringify({
  formatVersion: 1, passTypeIdentifier: cadena.passTypeId, teamIdentifier: cadena.teamId,
  serialNumber: "s1", organizationName: "fiddle", description: "Prueba ñ", storeCard: {},
}));

describe("el zip", () => {
  it("es byte a byte el de passkit, con ficheros de todos los tamaños", async () => {
    const { zipDe, empaquetar } = await import("@/lib/apple/zip");
    const pase = new PKPass({ "pass.json": json(), "icon.png": bytes(1), "strip.png": bytes(255), "strip@2x.png": bytes(65_537), "logo.png": bytes(4096) }, llaves());
    const suyo = pase.getAsBuffer();
    expect(zipDe(pase.getAsRaw()).equals(suyo)).toBe(true);
    expect(empaquetar(pase).equals(suyo)).toBe(true);
    expect(zipDe({}).equals(Buffer.from(createRequire(import.meta.url)("do-not-zip").toArray([])))).toBe(true);
  });
});

describe("el SHA-1 y los certificados", () => {
  it("el resumen es el de forge: entero, a trozos, a medias, vacío y con acentos", async () => {
    const { instalarFirmaNativa } = await import("@/lib/apple/firmaNativa");
    instalarFirmaNativa();
    expect(forge.md.sha1.create).not.toBe(sha1DeForge);
    const [mio, suyo] = [forge.md.sha1.create, sha1DeForge].map((crear) => {
      const md = crear(), pasos = [md.digest().toHex()];
      for (const n of [1, 55, 56, 64, 5000]) { md.update(bytes(n).toString("binary")); pasos.push(md.digest().toHex(), md.messageLength, [...md.fullMessageLength]); }
      md.start().update("ñandú €", "utf8");
      return [...pasos, md.digest().toHex(), md.algorithm, md.blockLength, md.digestLength];
    });
    expect(mio).toEqual(suyo);
    expect(forge.md.sha1.create().update("abc").digest().toHex()).toBe(createHash("sha1").update("abc").digest("hex"));
  });

  it("los certificados se leen una vez, y uno ilegible falla siempre", () => {
    const leido = forge.pki.certificateFromPem(cadena.certPem);
    expect(forge.pki.certificateFromPem(cadena.certPem)).toBe(leido);
    const der = (c) => forge.asn1.toDer(forge.pki.certificateToAsn1(c)).toHex();
    expect(der(leido)).toBe(der(leerDeForge(cadena.certPem)));
    for (let i = 0; i < 2; i++) expect(() => forge.pki.certificateFromPem("-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----")).toThrow();
  });

  it("firmar muchos pases seguidos no va dejando nada en los certificados recordados", async () => {
    for (const [k, v] of [["APPLE_PASS_TYPE_ID", cadena.passTypeId], ["APPLE_TEAM_ID", cadena.teamId], ["APPLE_PASS_CERT", aBase64(cadena.certPem)], ["APPLE_PASS_KEY", aBase64(cadena.keyPem)], ["APPLE_WWDR_CERT", aBase64(cadena.wwdrPem)]]) vi.stubEnv(k, v);
    const { generarPkpass } = await import("@/lib/apple/firmar");
    const { SEMILLAS } = await import("@/lib/negocios");
    const negocio = { ...SEMILLAS.nube, promo: null, ubicaciones: [] }, cliente = { serial: "s", negocio: "nube", sellos: 2, premios: 0, auth_token: "b".repeat(48) };
    const largos = [];
    for (let i = 0; i < 4; i++) largos.push((await generarPkpass(cliente, negocio)).length);
    expect(new Set(largos).size).toBe(1);
  });
});
