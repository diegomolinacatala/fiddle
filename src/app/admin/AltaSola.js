"use client";

import { useEffect, useState } from "react";
import { C, panel, h2, aviso, campo, botonPequeno, solapa } from "@/app/ui";
import Icono from "@/app/Icono";
import { metrosEntre, METROS_MISMO_LOCAL } from "@/lib/alta";
import { MENSAJES, FIRMAS, mensajeQueToca, textoDeMensaje, enlaceWhatsAppA } from "@/lib/whatsappAlta";
import { avanceDe } from "@/lib/primerosPasos";

// Cómo llegó la tienda si se dio de alta sola desde /alta: quién, dónde y si hay
// otra tienda activa en el mismo local. Sin correo verificado, esto es lo que
// permite fiarse (o no) de un alta: se la llama o se la mira en el mapa.
export default function AltaSola({ negocio, alta, ubicaciones, otras = [] }) {
  if (!alta) return null;
  const lugar = alta.lugar;
  const fecha = new Date(alta.fecha).toLocaleString("es-ES", { dateStyle: "long", timeStyle: "short" });
  const cerca = lugar
    ? otras.filter((o) => (o.ubicaciones || []).some((u) => metrosEntre(lugar, u) < METROS_MISMO_LOCAL))
    : [];
  const mapa = lugar ? `https://www.openstreetmap.org/?mlat=${lugar.lat}&mlon=${lugar.lng}#map=18/${lugar.lat}/${lugar.lng}` : null;
  const fila = { margin: "4px 0", fontSize: 14 };

  return (
    <div style={panel}>
      <h2 style={h2}><Icono nombre="puerta" tam={16} /> Se dio de alta sola el {fecha}</h2>
      {alta.ref && <p style={fila}>Llegó por el enlace <strong>?ref={alta.ref}</strong></p>}
      {alta.nombre && <p style={fila}>{alta.nombre}</p>}
      {alta.email && <p style={fila}><a href={`mailto:${alta.email}`}>{alta.email}</a></p>}
      {alta.telefono && <p style={fila}><a href={`tel:${alta.telefono}`}>{alta.telefono}</a></p>}
      {lugar && (
        <p style={fila}>
          {lugar.direccion || "Sin dirección"}{" "}
          <a href={mapa} target="_blank" rel="noopener noreferrer">Ver en el mapa</a>
        </p>
      )}
      {cerca.length > 0 && (
        <div style={{ ...aviso(false), marginTop: 10 }} role="alert">
          A menos de {METROS_MISMO_LOCAL} m hay otra tienda activa: {cerca.map((o) => o.nombre).join(", ")}. Puede ser el mismo local dado de alta dos veces.
        </div>
      )}
      <p style={{ ...fila, color: C.tenue, fontSize: 12 }}>Sin correo verificado: si algo no cuadra, llámala.</p>
      {negocio && alta.telefono && <Escribirle negocio={negocio} alta={alta} />}
    </div>
  );
}

// Escribirle por WhatsApp (lib/whatsappAlta.js): el mensaje que toca según cómo va,
// con su nombre y el de quien firma. Se abre en WhatsApp y lo manda una persona:
// aquí solo se arma el texto.
const CLAVE_FIRMA = "fiddle:firma-whatsapp";

function Escribirle({ negocio, alta }) {
  const [entra, setEntra] = useState(null); // null: aún no se sabe
  const [firma, setFirma] = useState(FIRMAS[0]);
  const [elegido, setElegido] = useState(null);
  const [texto, setTexto] = useState("");
  const [tocado, setTocado] = useState(false); // lo editó a mano: no se pisa al cambiar la firma

  useEffect(() => {
    try { const f = localStorage.getItem(CLAVE_FIRMA); if (FIRMAS.includes(f)) setFirma(f); } catch { /* sin memoria */ }
    fetch(`/api/admin/accesos?slug=${encodeURIComponent(negocio.slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((a) => setEntra(Boolean(a?.find?.((x) => x.rol === "manager")?.login)))
      .catch(() => setEntra(false));
  }, [negocio.slug]);

  const tarjetas = negocio.clientes || 0;
  const toca = entra === null ? null : mensajeQueToca({ entra, qr: Boolean(avanceDe(negocio)?.qr), tarjetas });
  const id = elegido || toca;

  useEffect(() => {
    if (!id || tocado) return;
    setTexto(textoDeMensaje(id, { alta, tienda: negocio.nombre, firma, tarjetas }));
  }, [id, firma, tocado, alta, negocio.nombre, tarjetas]);

  if (!toca) return null;
  const enlace = enlaceWhatsAppA(alta.telefono, texto);
  const ponFirma = (f) => { setFirma(f); try { localStorage.setItem(CLAVE_FIRMA, f); } catch { /* sin memoria */ } };
  const elegir = (m) => { setElegido(m); setTocado(false); };

  return (
    <div style={{ marginTop: 14, paddingTop: 14, borderTop: `1px solid ${C.borde}` }}>
      <h3 style={{ ...h2, margin: "0 0 8px" }}>Escribirle por WhatsApp</h3>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
        {MENSAJES.map((m) => (
          <button key={m.id} type="button" onClick={() => elegir(m.id)} style={{ ...solapa(m.id === id), fontSize: 12 }} aria-pressed={m.id === id}>
            {m.nombre}{m.id === toca ? " · toca" : ""}
          </button>
        ))}
      </div>
      <textarea value={texto} onChange={(e) => { setTexto(e.target.value); setTocado(true); }} rows={5} style={{ ...campo, fontSize: 14, resize: "vertical" }} aria-label="Mensaje" />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginTop: 8 }}>
        <span style={{ fontSize: 13, color: C.suave }}>Firma</span>
        {FIRMAS.map((f) => (
          <button key={f} type="button" onClick={() => ponFirma(f)} style={{ ...solapa(f === firma), fontSize: 12 }} aria-pressed={f === firma}>{f}</button>
        ))}
        <span style={{ flex: 1 }} />
        {enlace
          ? <a href={enlace} target="_blank" rel="noopener noreferrer" style={{ ...botonPequeno, textDecoration: "none" }}><Icono nombre="movil" tam={14} /> Abrir WhatsApp</a>
          : <span style={{ fontSize: 13, color: C.mal }}>El teléfono no parece válido</span>}
      </div>
    </div>
  );
}
