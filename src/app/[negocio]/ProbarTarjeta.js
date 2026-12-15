"use client";

import { useState } from "react";
import CaraDelPase from "@/app/CaraDelPase";
import { tintaClara } from "@/app/ui";
import { colorDelPase } from "@/lib/apple/dibujo";
import { ACCIONES, claveDe } from "@/lib/acciones";
import { sellosDeAlta } from "@/lib/regalo";

// El QR impreso sirve antes y después del lanzamiento. Hasta entonces el saldo
// solo vive en esta pantalla, sin serial, cookies, visitas ni acceso a la caja.
export default function ProbarTarjeta({ negocio, creado }) {
  const inicial = { creado, sellos: sellosDeAlta(negocio), premios: 0 };
  const [cliente, cambiar] = useState(inicial);
  const [mensaje, indicar] = useState("");
  const cupon = negocio.tipo === "descuento";
  const fondo = colorDelPase(negocio.tema) || "#184333";
  const filas = negocio.cartillas?.length ? negocio.cartillas : [negocio];

  function probar(clave) {
    const resultado = ACCIONES[clave].aplicar(cliente, negocio);
    if (resultado.cliente) cambiar(resultado.cliente);
    indicar(resultado.mensaje);
  }

  return (
    <>
      <h1 className="titulo">{negocio.nombre}</h1>
      <p className="promesa"><span>Tarjeta de prueba</span><span>Prueba cómo funciona. Nada se guarda.</span></p>
      <div className="pase"><CaraDelPase cliente={cliente} negocio={negocio} ancho={320} /></div>
      <div className="formulario">
        {filas.map((fila, i) => {
          const llena = (cliente[claveDe("sellos", i)] || 0) >= fila.meta;
          const accion = cupon || llena ? "canjear" : "sellar";
          return (
            <button type="button" className="boton" key={i} disabled={cupon && cliente.premios > 0}
              style={{ background: fondo, color: tintaClara(fondo) ? "#161616" : "#fff" }}
              onClick={() => probar(claveDe(accion, i))}>
              {cupon ? "Usar cupón" : llena ? "Canjear premio" : "Añadir punto"}
              {filas.length > 1 && ` · ${fila.nombre || fila.premio || i + 1}`}
            </button>
          );
        })}
        <p role="status">{mensaje}</p>
        <button type="button" style={{ background: "none", border: 0, color: "inherit", textDecoration: "underline", padding: 12, cursor: "pointer" }}
          onClick={() => { cambiar(inicial); indicar("Prueba reiniciada"); }}>Volver a empezar</button>
      </div>
    </>
  );
}
