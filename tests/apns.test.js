import { describe, it, expect, beforeAll, afterAll } from "vitest";
import http2 from "node:http2";
import forge from "node-forge";
import { enviarAvisos } from "@/lib/apple/apns";
import { cadenaDePrueba, generarClave } from "../scripts/lib/certs.mjs";

// Servidor HTTP/2 local que imita a APNs, con un certificado propio para «localhost»: el
// cliente lo comprueba de verdad con `ca`. Nada de NODE_TLS_REJECT_UNAUTHORIZED=0, que vale
// para todo el proceso y en un test no diría si la conexión con Apple se comprueba.
function certificadoDeLocalhost() {
  const { keyPem } = generarClave();
  const clave = forge.pki.privateKeyFromPem(keyPem);
  const cert = forge.pki.createCertificate();
  cert.publicKey = forge.pki.setRsaPublicKey(clave.n, clave.e);
  cert.serialNumber = "01";
  cert.validity.notBefore = new Date(Date.now() - 3_600_000);
  cert.validity.notAfter = new Date(Date.now() + 3_600_000);
  const yo = [{ name: "commonName", value: "localhost" }];
  cert.setSubject(yo);
  cert.setIssuer(yo);
  cert.setExtensions([{ name: "basicConstraints", cA: true }, { name: "subjectAltName", altNames: [{ type: 2, value: "localhost" }] }]);
  cert.sign(clave, forge.md.sha256.create());
  return { key: keyPem, cert: forge.pki.certificateToPem(cert) };
}

let servidor;
let host;
let cadena;
let localhost;
const peticiones = [];

const TOKEN_OK = "aa".repeat(32);
const TOKEN_MUERTO = "bb".repeat(32);
const TOKEN_410 = "cc".repeat(32);
const TOKEN_500 = "dd".repeat(32);
const TOKEN_OTRO_TOPIC = "ee".repeat(32);

beforeAll(async () => {
  cadena = cadenaDePrueba({ passTypeId: "pass.dev.sellos" });
  localhost = certificadoDeLocalhost();
  servidor = http2.createSecureServer({ ...localhost, allowHTTP1: false });
  servidor.on("stream", (stream, headers) => {
    let cuerpo = "";
    stream.on("data", (d) => { cuerpo += d; });
    stream.on("end", () => {
      peticiones.push({ headers, cuerpo });
      const token = headers[":path"].split("/").pop();
      const responder = (status, json) => {
        stream.respond({ ":status": status, "content-type": "application/json" });
        stream.end(json ? JSON.stringify(json) : "");
      };
      if (token === TOKEN_OK) return responder(200);
      if (token === TOKEN_MUERTO) return responder(400, { reason: "BadDeviceToken" });
      if (token === TOKEN_410) return responder(410, { reason: "Unregistered" });
      if (token === TOKEN_OTRO_TOPIC) return responder(400, { reason: "DeviceTokenNotForTopic" });
      return responder(500, { reason: "InternalServerError" });
    });
  });
  await new Promise((r) => servidor.listen(0, "127.0.0.1", r));
  host = `https://localhost:${servidor.address().port}`;
});

afterAll(() => new Promise((r) => servidor.close(r)));

describe("enviarAvisos", () => {
  it("manda el push vacío con las cabeceras de Wallet y clasifica respuestas", async () => {
    const r = await enviarAvisos(
      [TOKEN_OK, TOKEN_OK, TOKEN_MUERTO, TOKEN_410, TOKEN_500, TOKEN_OTRO_TOPIC, "no-hex"],
      { cert: cadena.certPem, key: cadena.keyPem, passTypeId: "pass.dev.sellos" },
      { host, ca: localhost.cert },
    );
    expect(r.enviados).toBe(1);
    expect(r.invalidos.sort()).toEqual([TOKEN_MUERTO, TOKEN_410].sort());
    // Token de otro Pass Type ID: error, no se borra (el teléfono sigue ahí).
    expect(r.errores).toEqual(expect.arrayContaining([
      { token: TOKEN_500, estado: 500, razon: "InternalServerError" },
      { token: TOKEN_OTRO_TOPIC, estado: 400, razon: "DeviceTokenNotForTopic" },
    ]));
    expect(r.errores).toHaveLength(2);

    expect(peticiones).toHaveLength(5); // duplicados y tokens no hex se descartan
    const p = peticiones.find((x) => x.headers[":path"] === `/3/device/${TOKEN_OK}`);
    expect(p.headers[":method"]).toBe("POST");
    expect(p.headers["apns-topic"]).toBe("pass.dev.sellos");
    // Prioridad alta: con la 5 el iPhone puede retrasar el aviso horas y el
    // cliente en el mostrador no ve su punto. Con "background" la 10 es un error.
    expect(p.headers["apns-push-type"]).toBe("alert");
    expect(p.headers["apns-priority"]).toBe("10");
    expect(p.cuerpo).toBe("{}");
  });

  it("comprueba con quién habla: un certificado que no es de fiar no recibe ni un token", async () => {
    const antes = peticiones.length;
    const r = await enviarAvisos([TOKEN_OK], { cert: cadena.certPem, key: cadena.keyPem, passTypeId: "x" }, { host });
    expect(r).toMatchObject({ enviados: 0, errores: [{ token: TOKEN_OK, estado: 0 }] });
    expect(peticiones).toHaveLength(antes);
  });

  it("sin tokens no abre conexión", async () => {
    const r = await enviarAvisos([], { cert: "", key: "", passTypeId: "x" }, { host: "https://127.0.0.1:1" });
    expect(r).toEqual({ enviados: 0, invalidos: [], errores: [] });
  });

  it("si no puede conectar, reporta errores sin lanzar", async () => {
    const r = await enviarAvisos([TOKEN_OK], { cert: cadena.certPem, key: cadena.keyPem, passTypeId: "x" }, { host: "https://127.0.0.1:1" });
    expect(r.enviados).toBe(0);
    expect(r.errores).toHaveLength(1);
    expect(r.errores[0].estado).toBe(0);
  });
});
