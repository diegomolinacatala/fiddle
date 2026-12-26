"use client";

import MarcaTienda from "@/app/MarcaTienda";
import SelectorColor from "@/app/SelectorColor";
import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import PaseVista from "@/app/PaseVista";
import LogoutButton from "@/app/LogoutButton";
import BotonTema from "@/app/BotonTema";
import Accesos from "@/app/admin/Accesos";
import DatosLegales from "@/app/admin/DatosLegales";
import CorreosTienda from "@/app/admin/CorreosTienda";
import PlantillaTienda from "@/app/admin/PlantillaTienda";
import ComparacionTienda from "@/app/admin/ComparacionTienda";
import TarjetaDuenoAdmin from "@/app/admin/TarjetaDuenoAdmin";
import PlanTienda from "@/app/admin/PlanTienda";
import TipoTienda from "@/app/admin/TipoTienda";
import AltaSola from "@/app/admin/AltaSola";
import UsoTienda from "@/app/admin/UsoTienda";
import { MARCAS, FORMAS, BANDAS, ESTILOS_GENERALES, estilosDelKit, MODOS_DOBLES, NOMBRES_FAMILIA, familiaDeModo, modosDeFamilia, temaPorDefecto } from "@/lib/negocios";
import { kitDe } from "@/lib/kits";
import { conPrograma } from "@/lib/tipos/motor";
import Selector from "@/app/admin/Selector";
import Cartillas from "@/app/admin/Cartillas";
import { vistaMarca, vistaForma, vistaBanda, vistaModo, vistaFamilia, vistaPlantilla, vistaDoble, ROTULO, ROTULO_MODO, ROTULO_FAMILIA, ROTULO_PLANTILLA, ROTULO_DOBLE } from "@/app/admin/vistas";
import { C, pagina, panel, campo, etiqueta, h2, titulo, subtitulo, botonPrimario, botonSecundario, aviso } from "@/app/ui";
import EstiloModerno from "@/app/EstiloModerno";

// ============================================================================
// ADMIN — una tienda
// ----------------------------------------------------------------------------
// Dos mitades:
//   IZQUIERDA  los datos que se editan a mano (nombre, cartilla, colores) y el
//              BRIEF en texto libre para Claude.
//   DERECHA    el pase, en Apple y en Google, con MODO COMENTARIOS: se toca
//              cualquier campo y se escribe "esto debería ser X". Las notas se
//              guardan con la tienda, así Claude ve de un vistazo qué cambiar
//              y dónde, sin tener que adivinarlo del chat.
// ============================================================================

const AZUL = "#2563eb";

// La vista previa de los tipos de lib/tipos: la misma que ve el dueño en Tienda.
const VistaConEjemplos = dynamic(() => import("@/app/[negocio]/manager/VistaConEjemplos"));

export default function AdminNegocio() {
  const { slug } = useParams();
  const [n, setN] = useState(null);
  const [tiposNuevos, setTiposNuevos] = useState(false); // ¿se pueden elegir los de lib/tipos? (en producción aún no)
  const [otras, setOtras] = useState([]); // las demás tiendas activas (para ver si un alta está en un local ya ocupado)
  const [error, setError] = useState(null);
  const [msg, setMsg] = useState(null);
  const [origin, setOrigin] = useState("");
  const [comentando, setComentando] = useState(false);
  const [campoActivo, setCampoActivo] = useState(null); // { clave, etiqueta }
  const [borrador, setBorrador] = useState("");
  // Con kit de marca (lib/kits.js), sus diseños y sus dibujos van primero.
  const estilos = [...estilosDelKit(slug), ...ESTILOS_GENERALES];
  const marcas = [...Object.keys(kitDe(slug)?.marcas || {}), ...MARCAS];

  useEffect(() => { setOrigin(window.location.origin); if (slug) cargar(); }, [slug]);

  async function cargar() {
    try {
      const r = await fetch("/api/admin/negocios?archivados=0");
      const lista = await r.json();
      if (!r.ok) throw new Error(lista.error || "No se pudo cargar");
      const encontrado = lista.find((x) => x.slug === slug);
      if (!encontrado) throw new Error("Esa tienda no existe o está archivada");
      setN(encontrado);
      setTiposNuevos(r.headers.get("x-tipos-nuevos") === "1");
      setOtras(lista.filter((x) => x.slug !== slug));
    } catch (e) {
      setError(String(e?.message || e));
    }
  }

  function flash(m) { setMsg(m); setTimeout(() => setMsg(null), 3000); }
  const set = (k, v) => setN((p) => ({ ...p, [k]: v }));
  const setTema = (k, v) => setN((p) => ({ ...p, tema: { ...p.tema, [k]: v } }));

  // Cambiar de plantilla re-siembra la paleta entera (el servidor hace lo mismo
  // al guardar); solo se conserva el texto de la marca, que es de la tienda.
  const cambiarPlantilla = (estilo) =>
    setN((p) => ({ ...p, tema: temaPorDefecto({ estilo, texto: p.tema.texto }) }));

  async function guardar() {
    const r = await fetch("/api/admin/negocios", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slug,
        nombre: n.nombre,
        meta: n.meta,
        premio: n.premio,
        cartillas: n.cartillas ?? null,
        brief: n.brief,
        tema: {
          // Todos los colores: el servidor re-siembra la plantilla y lo que no venga
          // pisaría el fondo y el texto que el manager eligió en su editor.
          estilo: n.tema.estilo, emoji: n.tema.emoji, accent: n.tema.accent,
          // En los tipos nuevos ese texto lo escribe el tipo (con sus condiciones de hoy) mientras nadie
          // ponga el suyo. Mandarlo desde aquí lo dejaría fijo; no mandarlo re-siembra el de la plantilla.
          atras: conPrograma(n) && n.tema.atrasDe !== n.tipo ? null : n.tema.atras,
          cardBg: n.tema.cardBg, ink: n.tema.ink, pageInk: n.tema.pageInk, detalle: n.tema.detalle || null,
          marca: n.tema.marca, texto: n.tema.texto || "", forma: n.tema.forma,
          banda: n.tema.banda, modo: n.tema.modo, doble: n.tema.doble, cifras: n.tema.cifras, barras: n.tema.barras, google: n.tema.google,
        },
      }),
    });
    const d = await r.json();
    if (!r.ok) return flash(d.error || "Error al guardar");
    setN((p) => ({ ...d, clientes: p.clientes }));
    flash(`Guardado${d.aviso?.proveedor === "apple" ? ` · ${d.aviso.enviadas}/${d.aviso.total} iPhone avisados` : ""}${d.aviso?.google ? ` · ${d.aviso.google} en Google Wallet` : ""}`);
  }

  // --------- comentarios sobre campos del pase ---------
  function abrirCampo(clave, etiqueta) {
    setCampoActivo({ clave, etiqueta });
    setBorrador(n.notas?.[clave] || "");
  }

  async function guardarNota(texto) {
    const r = await fetch("/api/admin/negocios", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, nota: { clave: campoActivo.clave, texto } }),
    });
    const d = await r.json();
    if (!r.ok) return flash(d.error || "Error");
    setN((p) => ({ ...p, notas: d.notas }));
    setCampoActivo(null);
    flash(texto ? "Comentario guardado" : "Comentario borrado");
  }

  // Cliente de mentira, a medida de la cartilla que se está editando.
  const clienteVista = useMemo(() => ({
    serial: "ejemplo-0000-0000-0000-000000000000",
    codigo: "ABC",
    nombre: "Cliente",
    sellos: Math.max(1, Math.round((n?.meta || 1) * 0.6)),
    sellos2: Math.max(1, Math.round((n?.cartillas?.[1]?.meta || 1) * 0.3)),
    sellos3: n?.cartillas?.[2] ? Math.max(1, Math.round(n.cartillas[2].meta * 0.4)) : 0,
    premios: 0,
  }), [n?.meta, n?.cartillas]);

  if (error) return <main style={pagina}><div style={{ width: "min(700px, 100%)" }}><a href="/admin" style={volver}>← Plataforma</a><div style={{ ...aviso(false), marginTop: 12 }}>{error}</div></div></main>;
  if (!n) return <main style={pagina}><p style={{ color: C.suave }}>Cargando…</p></main>;

  const notas = Object.entries(n.notas || {});
  // Con un tipo de lib/tipos, la meta, el premio, las cartillas y las casillas no son de su
  // tarjeta: lo suyo (y su diseño) se cambia en «Editar tarjeta», en su manager.
  const esPrograma = conPrograma(n);

  return (
    <main style={pagina}>
      <EstiloModerno />
      <div style={{ width: "min(1080px, 100%)" }}>
        <a href="/admin" style={volver}>← Plataforma</a>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginTop: 6 }}>
          <div>
            <h1 style={{ ...titulo, display: "flex", alignItems: "center", gap: 10 }}><MarcaTienda tema={n.tema} tam={34} icono /> {n.nombre}</h1>
            <p style={subtitulo}>/{n.slug} · {n.clientes} cliente{n.clientes === 1 ? "" : "s"}</p>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <BotonTema />
            <LogoutButton />
          </div>
        </header>

        <div style={{ marginTop: 18 }}><Accesos slug={n.slug} /></div>
        {n.alta && <div style={{ marginTop: 18 }}><AltaSola negocio={n} alta={n.alta} ubicaciones={n.ubicaciones} otras={otras} /></div>}
        <div style={{ marginTop: 18 }}><UsoTienda slug={n.slug} /></div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(320px, 100%), 1fr))", gap: 20, marginTop: 18, alignItems: "start" }}>
          {/* Su plan primero: dice qué se puede encender en los dos de al lado (lib/planes.js). */}
          <PlanTienda n={n} accent={AZUL} flash={flash} onCambio={(d) => setN((x) => ({ ...x, plan: d.plan, planId: d.planId, planBase: d.planBase, cortesia: d.cortesia, funciones: d.funciones, cupo: d.cupo }))} />
          {/* En producción, mientras los tipos nuevos no estén abiertos, no hay nada que elegir. */}
          {(tiposNuevos || esPrograma) && (
            <TipoTienda key={n.tipo} n={n} nuevos={tiposNuevos} accent={AZUL} flash={flash} onCambio={(d) => setN((p) => ({ ...d, clientes: p.clientes }))} />
          )}
          <PlantillaTienda slug={n.slug} on={n.plantillaActiva === true} fueraDelPlan={n.funciones?.plantilla === false} accent={AZUL} flash={flash} onCambio={(v) => set("plantillaActiva", v)} />
          <ComparacionTienda slug={n.slug} comparacion={n.comparacion} accent={AZUL} flash={flash} onCambio={(v) => set("comparacion", v)} />
          <TarjetaDuenoAdmin slug={n.slug} accent={AZUL} flash={flash} />
          <DatosLegales slug={n.slug} legal={n.legal} accent={AZUL} flash={flash} onGuardado={(legal) => set("legal", legal)} />
          <CorreosTienda slug={n.slug} negocio={n} accent={AZUL} flash={flash} onGuardado={(v) => set("correoDueno", v)} />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(320px, 100%), 1fr))", gap: 20, marginTop: 18, alignItems: "start" }}>
          {/* ------------------------------------------------ datos */}
          <section style={panel}>
            <h2 style={h2}>Datos</h2>
            <label style={{ ...etiqueta, marginTop: 0 }}>Nombre</label>
            <input value={n.nombre} onChange={(e) => set("nombre", e.target.value)} style={campo} />

            {!n.cartillas && !esPrograma && <div style={{ display: "flex", gap: 12 }}>
              {n.tipo !== "descuento" && (
                <div style={{ flex: 1 }}>
                  <label style={etiqueta}>Puntos</label>
                  <input type="number" min={1} max={50} value={n.meta} onChange={(e) => set("meta", Number(e.target.value))} style={campo} />
                </div>
              )}
              <div style={{ flex: 2 }}>
                <label style={etiqueta}>{n.tipo === "descuento" ? "Descuento" : "Premio"}</label>
                <input value={n.premio} onChange={(e) => set("premio", e.target.value)} style={campo} />
              </div>
            </div>}

            {n.tipo !== "descuento" && !esPrograma && (
              <Cartillas
                negocio={n}
                // La primera cartilla es la de siempre: meta y premio la siguen, y la vista previa también.
                onChange={(cartillas) => setN((p) => ({ ...p, cartillas, ...(cartillas ? { meta: cartillas[0].meta, premio: cartillas[0].premio } : {}) }))}
              />
            )}

            <div style={{ display: "flex", gap: 12 }}>
              <div style={{ flex: 1 }}>
                <label style={etiqueta}>Color</label>
                <SelectorColor valor={n.tema.accent} onChange={(hex) => setTema("accent", hex)} etiqueta="Color de la tienda" />
              </div>
            </div>

            {!esPrograma && <>
              <Selector
                titulo="Plantilla"
                valor={estilos.includes(n.tema.estilo) ? n.tema.estilo : estilos[0]}
                opciones={estilos}
                rotulos={ROTULO_PLANTILLA}
                vista={vistaPlantilla}
                onChange={cambiarPlantilla}
                ancho={132}
              />
              <p style={{ fontSize: 12, color: C.tenue, margin: "6px 0 0" }}>
                Cambiarla vuelve a poner los colores de esa plantilla. Lo de abajo se retoca después.
              </p>
            </>}

            <div style={{ display: "flex", gap: 12, alignItems: "flex-end" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <Selector
                  titulo="Marca"
                  valor={n.tema.marca}
                  opciones={marcas}
                  rotulos={ROTULO}
                  vista={(m) => vistaMarca(n.tema, m)}
                  onChange={(m) => setTema("marca", m)}
                />
              </div>
              {n.tema.marca === "texto" && (
                <div style={{ flex: 1, minWidth: 0 }}>
                  <label style={etiqueta}>Letras o números</label>
                  <input
                    value={n.tema.texto || ""}
                    onChange={(e) => setTema("texto", e.target.value.toUpperCase().slice(0, 4))}
                    placeholder="68"
                    style={{ ...campo, letterSpacing: 2 }}
                  />
                </div>
              )}
            </div>

            {n.tipo !== "descuento" && !esPrograma && (
              <>
                {/* Con dos cartillas: una fila de casillas por cartilla, o dos dibujos que se llenan. */}
                {n.cartillas && <Selector
                  titulo="Cómo se cuentan las dos"
                  valor={n.tema.doble || "filas"}
                  opciones={MODOS_DOBLES}
                  rotulos={ROTULO_DOBLE}
                  vista={(m) => vistaDoble(n.tema, m, n.cartillas)}
                  onChange={(m) => setTema("doble", m)}
                  ancho={170}
                />}
                {!n.cartillas && <Selector
                  titulo="Cómo se cuentan los puntos"
                  valor={familiaDeModo(n.tema.modo)}
                  opciones={NOMBRES_FAMILIA}
                  rotulos={ROTULO_FAMILIA}
                  vista={(f) => vistaFamilia(n.tema, f, n.meta)}
                  onChange={(f) => setTema("modo", modosDeFamilia(f)[0])}
                  ancho={150}
                />}
                {!n.cartillas && modosDeFamilia(familiaDeModo(n.tema.modo)).length > 1 && (
                  <Selector
                    titulo="Variante"
                    valor={n.tema.modo}
                    opciones={modosDeFamilia(familiaDeModo(n.tema.modo))}
                    rotulos={ROTULO_MODO}
                    vista={(m) => vistaModo(n.tema, m, n.meta)}
                    onChange={(m) => setTema("modo", m)}
                    ancho={150}
                  />
                )}
                <div style={{ display: "flex", gap: 12 }}>
                  {(n.cartillas ? n.tema.doble !== "llenar" : n.tema.modo === "casillas") && (
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <Selector
                        titulo="Casilla de cada punto"
                        valor={n.tema.forma}
                        opciones={FORMAS}
                        rotulos={ROTULO}
                        vista={(f) => vistaForma(n.tema, f)}
                        onChange={(f) => setTema("forma", f)}
                        ancho={120}
                      />
                    </div>
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <Selector
                      titulo="Banda"
                      valor={n.tema.banda}
                      opciones={BANDAS}
                      rotulos={ROTULO}
                      vista={(b) => vistaBanda(n.tema, b)}
                      onChange={(b) => setTema("banda", b)}
                      ancho={150}
                    />
                  </div>
                </div>
              </>
            )}

            <label style={etiqueta}>Texto del reverso</label>
            <input value={n.tema.atras} onChange={(e) => setN((p) => ({ ...p, tema: { ...p.tema, atras: e.target.value, ...(conPrograma(p) ? { atrasDe: p.tipo } : {}) } }))} style={campo} />

            <label style={etiqueta}>Brief para Claude</label>
            <textarea
              value={n.brief}
              onChange={(e) => set("brief", e.target.value)}
              rows={6}
              placeholder="Qué es esta tienda, cómo debería verse su tarjeta, qué premio encaja, qué tono…"
              style={{ ...campo, resize: "vertical", fontFamily: "inherit" }}
            />

            <div style={{ display: "flex", gap: 10, marginTop: 16, flexWrap: "wrap" }}>
              <button onClick={guardar} style={botonPrimario(AZUL)}>Guardar</button>
              <a href={`/${n.slug}/manager`} style={{ ...botonSecundario, textDecoration: "none" }}>Abrir manager</a>
              <a href={`/${n.slug}/caja`} style={{ ...botonSecundario, textDecoration: "none" }}>Abrir caja</a>
              <a href={`/${n.slug}/imprimir`} style={{ ...botonSecundario, textDecoration: "none" }}>Imprimir mostrador</a>
            </div>
          </section>

          {/* ------------------------------------------ pase + notas */}
          <section style={panel}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 12 }}>
              <h2 style={{ ...h2, margin: 0 }}>El pase</h2>
              {!esPrograma && <button
                type="button"
                onClick={() => { setComentando((v) => !v); setCampoActivo(null); }}
                style={comentando ? botonPrimario(AZUL) : botonSecundario}
              >
                {comentando ? "Salir de comentarios" : "Comentar campos"}
              </button>}
            </div>

            {comentando && (
              <p style={{ fontSize: 13, color: C.suave, margin: "0 0 12px" }}>
                Toca cualquier campo del pase y escribe qué debería poner. Las notas se guardan con la
                tienda: Claude las lee todas juntas.
              </p>
            )}

            {esPrograma ? <VistaConEjemplos negocio={n} origin={origin} /> : <PaseVista
              negocio={n}
              cliente={clienteVista}
              qrTexto={`${origin}/w/${clienteVista.serial}`}
              notas={n.notas}
              onCampo={comentando ? abrirCampo : null}
              campoActivo={campoActivo?.clave || null}
              pie={comentando ? "Modo comentarios: toca un campo." : undefined}
            />}

            {campoActivo && (
              <div style={{ ...panel, marginTop: 14, background: C.panelSuave }}>
                <div style={{ fontSize: 12, color: C.tenue, textTransform: "uppercase", letterSpacing: 0.8 }}>
                  {campoActivo.etiqueta}
                </div>
                <div style={{ fontSize: 11, color: C.tenue, fontFamily: "ui-monospace, Menlo, monospace", marginBottom: 8 }}>
                  {campoActivo.clave}
                </div>
                <textarea
                  value={borrador}
                  onChange={(e) => setBorrador(e.target.value)}
                  rows={3}
                  autoFocus
                  placeholder="esto debería ser…"
                  style={{ ...campo, resize: "vertical", fontFamily: "inherit" }}
                />
                <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                  <button onClick={() => guardarNota(borrador.trim())} style={botonPrimario(AZUL)}>Guardar</button>
                  <button onClick={() => setCampoActivo(null)} style={botonSecundario}>Cancelar</button>
                  {n.notas?.[campoActivo.clave] && (
                    <button onClick={() => guardarNota("")} style={{ ...botonSecundario, color: C.mal }}>Borrar nota</button>
                  )}
                </div>
              </div>
            )}

            {notas.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <div style={{ ...etiqueta, marginTop: 0 }}>Comentarios ({notas.length})</div>
                {notas.map(([clave, texto]) => (
                  <div key={clave} style={{ padding: "8px 0", borderBottom: `1px solid ${C.borde}` }}>
                    <code style={{ fontSize: 11, color: C.tenue }}>{clave}</code>
                    <div style={{ fontSize: 14 }}>{texto}</div>
                  </div>
                ))}
                <button
                  onClick={() => {
                    const txt = notas.map(([k, v]) => `${k}: ${v}`).join("\n");
                    navigator.clipboard?.writeText(txt).then(() => flash("Comentarios copiados"), () => flash(txt));
                  }}
                  style={{ ...botonSecundario, marginTop: 10 }}
                >
                  Copiar todos
                </button>
              </div>
            )}
          </section>
        </div>

        {msg && <div role="status" style={toast}>{msg}</div>}
      </div>
    </main>
  );
}

// Alto de dedo (36 px) aunque el texto sea pequeño.
const volver = { fontSize: 13, color: C.suave, textDecoration: "none", display: "inline-flex", alignItems: "center", minHeight: 36 };
const toast = {
  position: "fixed", bottom: 24, left: "50%", transform: "translateX(-50%)",
  background: C.toastFondo, color: C.toastTexto, padding: "10px 18px", borderRadius: 10,
  fontWeight: 500, maxWidth: "90vw", textAlign: "center", boxShadow: "0 6px 20px rgba(16,20,28,.25)",
};
