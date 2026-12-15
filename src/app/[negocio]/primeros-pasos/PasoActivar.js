"use client";

import { useState } from "react";
import Escena from "@/app/home/tarjeta/Escena";
import { confirmar } from "@/app/Dialogo";
import { avanceDe, enPruebas, pasosDe } from "@/lib/primerosPasos";
import { Escenario, Panel, usePasos } from "./Marco";
import { armarTienda } from "./tienda";

function Tarjeta({ puntos }) {
  const { n, qr } = usePasos();
  return <Escenario etiqueta="Tu tarjeta">
    <Escena eleccion={{}} armar={armarTienda(n)} puntos={puntos} qr={qr.src} aria-hidden="true" />
  </Escenario>;
}

export function PasoPrueba() {
  const { n, slug, seguir } = usePasos();
  const [probada, probar] = useState(false);
  return <>
    <Tarjeta puntos={probada ? 1 : 0} />
    <Panel titulo={probada ? "Así se ve el primer punto" : "Prueba tu tarjeta"}
      pista="Haz una prueba sin registrar clientes ni contar visitas."
      principal={probada ? { texto: "Confirmar prueba", onClick: seguir } : { texto: "Añadir un punto de prueba", onClick: () => probar(true) }}>
      {enPruebas(n) && <a className="pp-qr-accion" href={"/" + slug} target="_blank" rel="noopener noreferrer">Abrir la demo en otra pestaña</a>}
    </Panel>
  </>;
}

export function PasoActivar() {
  const { n, slug, accent, ir, fila } = usePasos();
  const [ocupado, esperar] = useState(false);
  const [error, avisar] = useState("");
  const siguiente = avanceDe(n)?.siguiente;
  const pendiente = pasosDe(n).find((p) => p.id === siguiente && p.id !== "lanzar");
  const salir = () => window.location.assign("/" + slug + "/manager");

  async function activar() {
    if (!await confirmar({ titulo: "¿Activar tu tarjeta?", texto: "Termina el modo de prueba. Tus clientes podrán obtener su tarjeta con el QR y acumular puntos.", si: "Activar tarjeta", accent })) return;
    esperar(true);
    avisar("");
    try {
      await fila.current;
      const r = await fetch("/api/primeros-pasos?b=" + slug, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lanzar: true }),
      });
      if (!r.ok) throw new Error((await r.json()).error || "No se pudo activar la tarjeta.");
      salir();
    } catch (e) {
      avisar(e.message || "Comprueba la conexión e inténtalo de nuevo.");
      esperar(false);
    }
  }

  return <>
    <Tarjeta />
    <Panel titulo={!enPruebas(n) ? "Tu tarjeta está activa" : pendiente ? "Sigues en modo de prueba" : "¿Todo listo para abrir?"}
      pista={pendiente ? "Completa los pasos pendientes antes de activar la tarjeta." : "Con la tarjeta activa, tus clientes podrán apuntarse desde el QR del mostrador."}
      ahoraNo={false} error={error}
      principal={!enPruebas(n) ? { texto: "Ir a mi panel", onClick: salir }
        : pendiente ? { texto: "Completar · " + pendiente.nombre, onClick: () => ir(pendiente.id) }
        : { texto: "Activar tarjeta", onClick: activar, ocupado }} />
  </>;
}
