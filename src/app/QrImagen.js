"use client";

import { useEffect, useState } from "react";

// QR generado EN EL NAVEGADOR. Antes se pedía a api.qrserver.com, lo que
// mandaba el serial del cliente (su identidad) a un tercero.
//
// La librería va aparte: el hueco ya está reservado y nada más de la pantalla la espera. Lo
// que tiene que verse nada más abrir (la tarjeta del cliente) llega pintado del servidor
// (lib/imagenQr.js).
const hechos = new Map(); // `lado texto` -> data URI: volver a montarlo no parpadea

export default function QrImagen({ texto, lado = 170, style }) {
  const clave = `${lado} ${texto}`;
  const [src, setSrc] = useState(() => hechos.get(clave) ?? null);

  useEffect(() => {
    if (!texto) return;
    let vivo = true;
    const hecho = hechos.get(clave);
    if (hecho) { setSrc(hecho); return; }
    import("qrcode")
      .then(({ default: QRCode }) => QRCode.toDataURL(texto, { width: lado * 2, margin: 1, errorCorrectionLevel: "M" }))
      .then((url) => { hechos.set(clave, url); if (vivo) setSrc(url); })
      .catch(() => vivo && setSrc(null));
    return () => { vivo = false; };
  }, [clave, texto, lado]);

  if (!src) return <div style={{ width: lado, height: lado, ...style }} />;
  return <img src={src} alt="Código QR" width={lado} height={lado} style={style} />;
}
