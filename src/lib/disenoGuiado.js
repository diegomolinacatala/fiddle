import { temaPorDefecto } from "./negocios";

// Una plantilla visual no debe reescribir las condiciones de la promoción.
export function aplicarDiseno(tema, estilo) {
  const base = temaPorDefecto({ estilo, texto: tema.texto });
  return {
    ...base, atras: tema.atras, abierto: tema.abierto, doble: tema.doble,
    google: tema.google ?? base.google, logoImagen: tema.logoImagen ?? null,
    logoAncho: tema.logoAncho ?? null, fondoFoto: tema.fondoFoto ?? null,
  };
}
