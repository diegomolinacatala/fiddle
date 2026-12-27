import { ICONOS } from "@/app/home/tarjeta/opciones";

// El premio que pega con cada icono, para las tarjetas de ejemplo: un croissant no regala un
// corte de pelo. Los de «Diseña tu tarjeta» (ICONOS) mandan; aquí, los que esa demo no ofrece.
const OTROS = {
  tazon: "café gratis", botella: "bebida gratis", coctel: "cóctel gratis", croissant: "croissant gratis", taco: "taco gratis",
  patatas: "patatas gratis", ramen: "ramen gratis", sushi: "bandeja gratis", tarta: "tarta gratis", pizza: "pizza gratis", roscon: "roscón gratis",
  tijeras: "corte gratis", peine: "peinado gratis", poste: "afeitado gratis", pesa: "sesión gratis", pala: "partido gratis", pelota: "bote de pelotas gratis", shaker: "batido gratis", bote: "batido gratis",
  huella: "baño gratis", flor: "ramo gratis", libro: "libro gratis", manzana: "fruta gratis", arbol: "regalo gratis", rayo: "carga gratis",
};
export const premioDeMarca = (marca) => ICONOS.find((i) => i.id === marca)?.premio || OTROS[marca] || "regalo gratis";
