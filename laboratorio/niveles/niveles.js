export const niveles = [
  { nombre: "Socio", desde: 0, descuento: 0, tinta: "#ffba97" },
  { nombre: "Plata", desde: 5, descuento: 5, tinta: "#e1e9fa" },
  { nombre: "Oro", desde: 12, descuento: 10, tinta: "#ffda85" },
  { nombre: "Diamante", desde: 25, descuento: 15, tinta: "#96fff2" },
];

// Solo el aro se reinicia al subir. La figura conserva el progreso total.
export function tarjetaDeNivel(puntos) {
  const indice = niveles.findLastIndex(n => puntos >= n.desde);
  const actual = niveles[indice];
  const siguiente = niveles[indice + 1];
  const faltan = siguiente ? siguiente.desde - puntos : 0;
  return {
    ...actual, puntos, siguiente, faltan,
    relleno: Math.min(1, puntos / niveles.at(-1).desde), parte: siguiente ? (puntos - actual.desde) / (siguiente.desde - actual.desde) : 1,
    progreso: siguiente ? `${faltan} ${faltan === 1 ? "punto" : "puntos"} para ${siguiente.nombre}` : "Nivel máximo alcanzado",
  };
}
