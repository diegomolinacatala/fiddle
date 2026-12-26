"use client";

import { C, panel, tinte } from "@/app/ui";
import Info from "@/app/Info";
import { enlaceWhatsApp } from "@/app/home/datos";

// Sin la comparación (lib/comparacion.js, la enciende el admin): de quien recibió
// cada aviso, cuántos vinieron a sumar un punto en las 48 h siguientes. La cifra a la
// vista; que eso no demuestra que vinieran POR el aviso, y que pueden pedirnos
// probarlo de verdad, en la (?).

const fecha = (iso) => new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short" });

/** `programa`: la tienda tiene un tipo nuevo de tarjeta (lib/tipos), y venir no es siempre sumar un punto. */
export default function Vuelta({ vuelta, programa = false }) {
  // Un envío fuera del historial que se lee no tiene ni cifra ni fecha: fuera.
  const filas = vuelta.filas.filter((f) => f.envios || f.listaEl);
  if (!filas.length) return null;
  return (
    <section style={{ ...panel, marginBottom: 16 }}>
      <h3 style={{ margin: 0, fontSize: 16, display: "flex", alignItems: "center", gap: 8 }}>
        ¿Cuántos volvieron tras el aviso?
        <Info etiqueta="Qué cuenta esto">
          Cuenta a quien recibió el aviso y {programa ? "usó su tarjeta en la caja" : "vino a sumar un punto"} en las 48 horas siguientes. No demuestra que viniera
          por el aviso: muchos habrían venido igual. Para saberlo de verdad, en cada envío se deja a una parte al azar sin
          el aviso y se compara cuánto vienen unos y otros.{" "}
          <a href={enlaceWhatsApp("Hola, queremos probar a comparar los avisos en nuestra tienda.")} target="_blank" rel="noreferrer" style={{ color: "inherit", fontWeight: 600 }}>
            Pídenos probarlo
          </a>.
        </Info>
      </h3>
      <div style={{ display: "grid", gap: 12, marginTop: 12 }}>
        {filas.map((f) => <Fila key={f.clave} f={f} />)}
      </div>
    </section>
  );
}

function Fila({ f }) {
  const pendiente = !f.envios;
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 14 }}>
        <span style={{ fontWeight: 600, minWidth: 0 }}>{f.etiqueta}</span>
        <strong style={{ whiteSpace: "nowrap", color: pendiente ? C.tenue : C.texto }}>
          {pendiente ? `Se sabrá el ${fecha(f.listaEl)}` : `${f.volvieron} de ${f.n} · ${Math.round(f.tasa * 100)} %`}
        </strong>
      </div>
      <div style={{ fontSize: 12.5, color: C.tenue, marginTop: 2 }}>
        {f.automatico
          ? `Automático · ${f.veces === 1 ? `el ${fecha(f.hasta)}` : `${f.veces} envíos del ${fecha(f.desde)} al ${fecha(f.hasta)}`}`
          : `A mano · ${fecha(f.hasta)} · «${f.texto}»`}
        {!pendiente && " · volvieron en 48 h"}
      </div>
      {!pendiente && (
        <div style={{ height: 6, borderRadius: 3, background: tinte(C.ok, 15), marginTop: 6 }}>
          <div style={{ height: 6, borderRadius: 3, width: `${Math.round(f.tasa * 100)}%`, background: C.ok }} />
        </div>
      )}
    </div>
  );
}
