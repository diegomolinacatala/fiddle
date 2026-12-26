"use client";

import Icono from "@/app/Icono";
import { TIPOS } from "@/lib/tipos/motor";
import { programaDePartida } from "@/lib/validacion";
import { C, etiqueta, legible, solapa, tinte, RADIO } from "@/app/ui";

// ============================================================================
// ELEGIR EL TIPO DE TARJETA (solo el admin)
// ----------------------------------------------------------------------------
// Uno debajo de otro con para quién es: con nueve en un desplegable nadie sabe cuál le va a
// una tienda. Los de lib/tipos traen su propio nombre, lema e idealPara (un tipo nuevo sale
// aquí solo); la cartilla de puntos y el cupón tienen su código de siempre y se cuentan aquí.
//
// Lo usan «Nueva tienda» y el cambio de tipo de la ficha (TipoTienda.js).
// ============================================================================

const DE_SIEMPRE = [
  { clave: "sellos", nombre: "Cartilla de puntos", lema: "Un punto cada vez y, al llenarla, su premio", icono: "check", idealPara: ["Cafeterías", "Peluquerías y barberías", "Casi cualquier tienda"] },
  { clave: "descuento", nombre: "Cupón de un uso", lema: "Un descuento para que vengan una vez", icono: "nota", idealPara: ["Promociones", "Aperturas"] },
];

/** Los tipos que se pueden elegir. `nuevos`: ¿están abiertos los de lib/tipos? (lo dice el servidor) */
const tiposAElegir = (nuevos) => [...DE_SIEMPRE, ...(nuevos ? Object.values(TIPOS) : [])];

/** Lo que se enseña de un tipo, también si ya no se puede elegir. */
export const fichaDeTipo = (clave) => tiposAElegir(true).find((t) => t.clave === clave) || DE_SIEMPRE[0];

export default function ElegirTipo({ valor, onChange, nuevos, accent }) {
  return (
    <div role="radiogroup" aria-label="Tipo de tarjeta" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(230px, 100%), 1fr))", gap: 8 }}>
      {tiposAElegir(nuevos).map((t) => {
        const on = t.clave === valor;
        return (
          <button key={t.clave} type="button" role="radio" aria-checked={on} onClick={() => onChange(t.clave)} style={{
            display: "flex", gap: 10, alignItems: "flex-start", textAlign: "left", padding: 12, borderRadius: RADIO.fila, cursor: "pointer", font: "inherit", color: C.texto,
            border: `1px solid ${on ? accent : C.borde}`, background: on ? tinte(accent, 8) : C.panel, boxShadow: on ? `inset 0 0 0 1px ${accent}` : "none",
          }}>
            <span style={{ color: on ? legible(accent) : C.suave, display: "inline-flex", marginTop: 1 }}><Icono nombre={t.icono} tam={20} /></span>
            <span style={{ minWidth: 0 }}>
              <strong style={{ display: "block", fontSize: 14, fontWeight: 650 }}>{t.nombre}</strong>
              <span style={{ display: "block", fontSize: 13, lineHeight: 1.4, marginTop: 2 }}>{t.lema}</span>
              <span style={{ display: "block", fontSize: 12, lineHeight: 1.4, marginTop: 4, color: C.suave }}>{t.idealPara.join(" · ")}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

const SECTORES = [["hosteleria", "Hostelería"], ["belleza", "Belleza"], ["comercio", "Comercio"]];
export const SECTOR_DE_PARTIDA = "hosteleria";

/** De qué es la tienda: con qué premios e importes nace la tarjeta. Y cómo se lee, ya con ellos. */
export function ElegirSector({ tipo, valor, onChange, accent }) {
  if (!Object.hasOwn(TIPOS, tipo)) return null;
  return (
    <div style={{ marginTop: 14 }}>
      <div id="sector-tienda" style={{ ...etiqueta, marginTop: 0 }}>Qué tienda es</div>
      <div role="radiogroup" aria-labelledby="sector-tienda" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {SECTORES.map(([id, nombre]) => (
          <button key={id} type="button" role="radio" aria-checked={id === valor} onClick={() => onChange(id)} style={solapa(id === valor, accent)}>{nombre}</button>
        ))}
      </div>
      <p style={{ fontSize: 13.5, lineHeight: 1.5, margin: "10px 0 0" }}>«{TIPOS[tipo].frase(programaDePartida(tipo, valor))}»</p>
    </div>
  );
}
