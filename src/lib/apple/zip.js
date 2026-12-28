import zlib from "node:zlib";

// ============================================================================
// APPLE WALLET — el zip del .pkpass
// ----------------------------------------------------------------------------
// Un .pkpass es un zip SIN comprimir (las imágenes ya van en PNG). passkit-generator lo
// arma con `do-not-zip`, que va byte a byte por listas de JavaScript y las copia enteras con
// cada fichero: en una tarjeta a pantalla completa (1,2 MB) eran más de 100 ms de CPU. Aquí se
// calcula el tamaño, se reserva una vez y se copia. Sale el MISMO zip, byte a byte
// (tests/apple-empaquetado.test.js).
// ============================================================================

const LOCAL = 30, CENTRAL = 46, FINAL = 22; // lo que ocupa cada cabecera, sin el nombre

/** Lo que llevan igual las dos cabeceras de un fichero: versión 1.0, sin comprimir y sin fecha. */
function comun(zip, en, { crc, datos, nombre }) {
  zip.writeUInt16LE(10, en);
  zip.writeUInt32LE(crc, en + 10);
  zip.writeUInt32LE(datos.length, en + 14);
  zip.writeUInt32LE(datos.length, en + 18);
  zip.writeUInt16LE(nombre.length, en + 22);
}

/**
 * @param {Record<string, Buffer>} ficheros
 * @returns {Buffer}
 */
export function zipDe(ficheros) {
  const lista = Object.entries(ficheros).map(([ruta, datos]) => ({ nombre: Buffer.from(ruta, "latin1"), datos, crc: zlib.crc32(datos) }));
  const deFicheros = lista.reduce((n, f) => n + LOCAL + f.nombre.length + f.datos.length, 0);
  const deIndice = lista.reduce((n, f) => n + CENTRAL + f.nombre.length, 0);
  const zip = Buffer.alloc(deFicheros + deIndice + FINAL);

  let en = 0, indice = deFicheros;
  for (const f of lista) {
    zip.writeUInt32LE(0x02014b50, indice);
    zip.writeUInt16LE(20, indice + 4);
    comun(zip, indice + 6, f);
    zip.writeUInt32LE(en, indice + 42);
    f.nombre.copy(zip, indice + CENTRAL);
    indice += CENTRAL + f.nombre.length;

    zip.writeUInt32LE(0x04034b50, en);
    comun(zip, en + 4, f);
    f.nombre.copy(zip, en + LOCAL);
    f.datos.copy(zip, en + LOCAL + f.nombre.length);
    en += LOCAL + f.nombre.length + f.datos.length;
  }

  zip.writeUInt32LE(0x06054b50, indice);
  zip.writeUInt16LE(lista.length, indice + 8);
  zip.writeUInt16LE(lista.length, indice + 10);
  zip.writeUInt32LE(deIndice, indice + 12);
  zip.writeUInt32LE(deFicheros, indice + 16);
  return zip;
}

/** El .pkpass de un pase de passkit, ya firmado. Con un Node sin `crc32` (antes del 20.15), el zip de passkit. */
export const empaquetar = (pase) => (zlib.crc32 ? zipDe(pase.getAsRaw()) : pase.getAsBuffer());
