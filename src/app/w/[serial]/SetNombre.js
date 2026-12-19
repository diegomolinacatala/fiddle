"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Icono from "@/app/Icono";
import { C } from "@/app/ui";

// El nombre del cliente se escribe EN la cabecera de la ficha (18-12-2026, lo pidió Víctor):
// sin nombre es un hueco donde escribir; con nombre, el nombre, que se toca y se cambia. Antes
// era un campo con su botón «Guardar» al pie, debajo de todo. Se guarda al salir del campo o
// con Intro: un botón menos en una pantalla que se usa con prisa.
export default function SetNombre({ serial, nombre, accent }) {
  const router = useRouter();
  const [valor, setValor] = useState(nombre || "");
  const [guardado, setGuardado] = useState(nombre || "");
  const [estado, setEstado] = useState(null); // null | "guardando" | "hecho" | texto del error
  const [dentro, setDentro] = useState(false);
  const campo = useRef(null);

  async function guardar() {
    const limpio = valor.trim();
    setValor(limpio);
    if (limpio === guardado) return;
    setEstado("guardando");
    try {
      const res = await fetch(`/api/cliente/${serial}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre: limpio }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setEstado(data.error || "No se ha guardado");
        return;
      }
      setGuardado(limpio);
      setEstado("hecho");
      setTimeout(() => setEstado((e) => (e === "hecho" ? null : e)), 1600);
      router.refresh();
    } catch {
      setEstado("No se ha guardado: sin conexión");
    }
  }

  const error = estado && !["guardando", "hecho"].includes(estado) ? estado : null;
  // Vacío se ve como un campo (borde y fondo); con nombre, como un titular hasta que se toca.
  const comoCampo = dentro || !valor;
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ position: "relative" }}>
        <input
          ref={campo}
          value={valor}
          onChange={(e) => { setValor(e.target.value); if (error) setEstado(null); }}
          onFocus={() => setDentro(true)}
          onBlur={() => { setDentro(false); guardar(); }}
          onKeyDown={(e) => {
            if (e.key === "Enter") campo.current?.blur();
            if (e.key === "Escape") { setValor(guardado); setTimeout(() => campo.current?.blur()); }
          }}
          placeholder="Añadir nombre"
          aria-label="Nombre del cliente"
          aria-invalid={error ? true : undefined}
          maxLength={48}
          enterKeyHint="done"
          autoComplete="off"
          autoCapitalize="words"
          className="ficha-nombre"
          style={{
            display: "block", width: "100%", font: "inherit", fontSize: 16, fontWeight: 600, color: C.texto, lineHeight: 1.25,
            padding: "5px 30px 5px 9px", margin: "-1px 0 1px -1px", borderRadius: 9, outline: "none", textOverflow: "ellipsis",
            border: `1px solid ${error ? C.mal : dentro ? accent || C.bordeFuerte : comoCampo ? C.bordeFuerte : "transparent"}`,
            background: comoCampo ? C.panel : "transparent",
            transition: "border-color .15s, background .15s",
          }}
        />
        <span aria-hidden style={{ position: "absolute", right: 9, top: "50%", transform: "translateY(-50%)", display: "inline-flex", pointerEvents: "none", color: estado === "hecho" ? C.ok : C.tenue, opacity: estado === "hecho" || (!dentro && valor) ? 1 : 0, transition: "opacity .2s" }}>
          <Icono nombre={estado === "hecho" ? "check" : "editar"} tam={estado === "hecho" ? 16 : 13} grosor={estado === "hecho" ? 2.6 : 2} />
        </span>
      </div>
      <span role="status" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>{estado === "hecho" ? "Nombre guardado" : ""}</span>
      {error && <div role="alert" style={{ fontSize: 12, color: C.mal, padding: "0 9px" }}>{error}</div>}
    </div>
  );
}
