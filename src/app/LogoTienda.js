import { svgLogo, svgLogoGoogle, comoDataUri, temaDelPase } from "@/lib/apple/dibujo";
import { logoImagenDe, logoAnchoDe, rutaLogoImagen, rutaLogoAncho } from "@/lib/logo";

// ============================================================================
// EL LOGO, COMO LO PINTA CADA WALLET
// ----------------------------------------------------------------------------
// Dibujo (svgLogo / svgLogoGoogle) o la imagen propia de la tienda
// (lib/logo.js), con las mismas reglas que el servidor al hacer el .pkpass y el
// logo de Google (lib/logoImagen.js): una imagen opaca va a sangre, con
// esquinas; con transparencias, centrada sobre el fondo de la tarjeta.
// ============================================================================

/** El de arriba a la izquierda del pase de Apple (y de la tarjeta web). */
export function LogoApple({ tema, tam = 32, style }) {
  const logo = logoImagenDe(tema);
  if (!logo) return <img src={comoDataUri(svgLogo(temaDelPase(tema)))} alt="" width={tam} height={tam} style={{ display: "block", ...style }} />;
  return (
    <img
      src={rutaLogoImagen(tema, tam * 3)}
      alt=""
      width={tam}
      height={tam}
      style={{ display: "block", objectFit: "contain", borderRadius: logo.opaco ? tam * 0.18 : 0, ...style }}
    />
  );
}

/** El círculo de Google Wallet. */
export function LogoGoogle({ tema, tam = 66, style }) {
  const logo = logoImagenDe(tema);
  if (!logo) {
    return <img src={comoDataUri(svgLogoGoogle(tema, tam * 2))} alt="" width={tam} height={tam} style={{ borderRadius: "50%", display: "block", ...style }} />;
  }
  return (
    <span style={{ width: tam, height: tam, borderRadius: "50%", background: tema.cardBg || "#fff", overflow: "hidden", display: "grid", placeItems: "center", ...style }}>
      <img
        src={rutaLogoImagen(tema, tam * 3)}
        alt=""
        style={logo.opaco ? { width: "100%", height: "100%", objectFit: "cover" } : { width: "62%", height: "62%", objectFit: "contain" }}
      />
    </span>
  );
}

/**
 * El de la CABECERA del pase de Apple (y de la tarjeta web): el logo ancho si lo
 * hay, `tam` de alto y su proporción de ancho; si no, el cuadrado de siempre.
 * Con el ancho, la cabecera no lleva el nombre al lado (`logoAnchoDe`), como el pase.
 */
export function LogoCabecera({ tema, tam = 32, style }) {
  const ancho = logoAnchoDe(tema);
  if (!ancho) return <LogoApple tema={tema} tam={tam} style={style} />;
  const w = Math.round(tam * ancho.ancho * 100) / 100;
  return (
    <img
      src={rutaLogoAncho(tema, w * 3)}
      alt=""
      width={w}
      height={tam}
      style={{ display: "block", objectFit: "contain", ...style }}
    />
  );
}

/** La cabecera de Google con logo ancho: en vez del círculo y el nombre. */
export function LogoAnchoGoogle({ tema, alto = 56, style }) {
  const ancho = logoAnchoDe(tema);
  if (!ancho) return null;
  return <img src={rutaLogoAncho(tema, alto * ancho.ancho * 3)} alt="" style={{ display: "block", height: alto, width: "auto", maxWidth: "100%", objectFit: "contain", ...style }} />;
}
