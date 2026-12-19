"use client";

import { C, panel, tinte } from "@/app/ui";
import { MINIMO_FIABLE, MINIMO_ENVIO } from "@/lib/comparacion";

// ¿Trajo visitas el aviso, o habrían venido igual? Solo sale si el admin encendió
// la comparación para la tienda (lib/comparacion.js): en cada envío, una parte al
// azar se quedó sin él. Lo que vino de más quien lo recibió es lo que trajo.
// Las reglas automáticas suman todos sus envíos; lo mandado a mano, cada uno aparte.

const pct = (x) => `${Math.round(x * 100)} %`;
const uno = (x) => x.toLocaleString("es-ES", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const fecha = (iso) => new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
const personas = (n) => `${n} ${n === 1 ? "persona" : "personas"}`;

export default function Comparacion({ comparacion }) {
  const { porcentaje, filas } = comparacion;
  return (
    <section style={{ ...panel, marginBottom: 16 }}>
      <h3 style={{ margin: 0, fontSize: 16 }}>¿Cuántas visitas trajo cada aviso?</h3>
      <p style={{ margin: "4px 0 14px", fontSize: 13.5, color: C.suave, lineHeight: 1.45 }}>
        En cada envío a {MINIMO_ENVIO} personas o más, {porcentaje} de cada 100, al azar, se quedan sin el aviso. Comparando cuánto vienen unos y otros
        se ve lo que trajo el aviso, y no lo que habría pasado igual.
      </p>
      {!filas.length && (
        <p style={{ margin: 0, fontSize: 14, color: C.suave }}>Aún no ha salido ningún aviso desde que se compara.</p>
      )}
      <div style={{ display: "grid", gap: 14 }}>
        {filas.map((f) => <Fila key={f.clave} f={f} />)}
      </div>
    </section>
  );
}

function Fila({ f }) {
  return (
    <article style={{ border: `1px solid ${C.borde}`, borderRadius: 12, padding: 14 }}>
      <div style={{ fontWeight: 600, fontSize: 14.5 }}>{f.etiqueta}</div>
      <div style={{ fontSize: 12.5, color: C.tenue, marginTop: 2 }}>
        {f.automatico
          ? `Automático · ${f.veces} ${f.veces === 1 ? "envío" : "envíos"} ${f.veces === 1 ? `el ${fecha(f.hasta)}` : `del ${fecha(f.desde)} al ${fecha(f.hasta)}`}`
          : `A mano · ${fecha(f.hasta)} · «${f.texto}»`}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(260px, 100%), 1fr))", gap: 14, marginTop: 12 }}>
        {f.ventanas.map((v) => <Ventana key={v.dias} v={v} />)}
      </div>
    </article>
  );
}

function Ventana({ v }) {
  const titulo = <div style={{ fontSize: 11, fontWeight: 600, color: C.tenue, textTransform: "uppercase", letterSpacing: 0.6 }}>En {v.dias} días</div>;
  if (!v.envios) {
    return (
      <div>
        {titulo}
        <p style={{ margin: "6px 0 0", fontSize: 13.5, color: C.suave }}>
          {v.listaEl ? `Se sabrá el ${fecha(v.listaEl)}.` : "Sin datos de esas fechas."}
        </p>
      </div>
    );
  }
  const { reciben: r, apartados: a, diferencia: d } = v;
  const max = Math.max(r.tasa, a.tasa, 0.01);
  return (
    <div>
      {titulo}
      <Lado nombre="Recibieron el aviso" l={r} ancho={r.tasa / max} color={C.ok} />
      <Lado nombre="No lo recibieron" l={a} ancho={a.tasa / max} color={C.tenue} />
      <p style={{ margin: "8px 0 0", fontSize: 13.5, lineHeight: 1.45 }}>
        {d.extra > 0
          ? <>Unas <strong>{d.extra} {d.extra === 1 ? "visita" : "visitas"} más</strong> gracias al aviso ({d.tasa >= 0 ? "+" : ""}{Math.round(d.tasa * 100)} puntos de los que vinieron).</>
          : <><strong>No trajo visitas de más</strong>: por persona, quien lo recibió no vino más veces que quien no.</>}
      </p>
      <p style={{
        margin: "6px 0 0", fontSize: 12.5, lineHeight: 1.4,
        color: v.pocos ? C.ojoTexto : C.suave,
      }}>
        {v.pocos
          ? `Aún son pocos para fiarse: ${personas(a.n)} sin el aviso (hacen falta unas ${MINIMO_FIABLE}). La diferencia puede ser casualidad.`
          : v.clara ? "Con estos números, la diferencia es clara." : "Con estos números, la diferencia aún puede ser casualidad."}
      </p>
    </div>
  );
}

function Lado({ nombre, l, ancho, color }) {
  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13 }}>
        <span>{nombre} <span style={{ color: C.tenue }}>· {personas(l.n)}</span></span>
        <strong>{pct(l.tasa)} vino</strong>
      </div>
      <div style={{ height: 6, borderRadius: 3, background: tinte(color, 15), marginTop: 4 }}>
        <div style={{ height: 6, borderRadius: 3, width: `${Math.round(ancho * 100)}%`, background: color }} />
      </div>
      <div style={{ fontSize: 12, color: C.suave, marginTop: 3 }}>{uno(l.porPersona)} visitas por persona</div>
    </div>
  );
}
