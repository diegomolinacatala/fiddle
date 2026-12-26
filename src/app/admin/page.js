"use client";

import { DIAS_BAJA_TIENDA } from "@/lib/legal";
import SelectorColor from "@/app/SelectorColor";
import Icono from "@/app/Icono";
import MarcaTienda from "@/app/MarcaTienda";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import LogoutButton from "@/app/LogoutButton";
import BotonTema from "@/app/BotonTema";
import { ESTILOS_GENERALES, MARCAS, FORMAS, BANDAS, MODOS, temaPorDefecto } from "@/lib/negocios";
import Selector from "@/app/admin/Selector";
import ElegirTipo, { ElegirSector, fichaDeTipo, SECTOR_DE_PARTIDA } from "@/app/admin/ElegirTipo";
import { conPrograma } from "@/lib/tipos/motor";
import EstadoIntegracion from "@/app/admin/EstadoIntegracion";
import ClaveNueva from "@/app/ClaveNueva";
import Invitar from "@/app/admin/Invitar";
import Planes from "@/app/admin/Planes";
import Interesados from "@/app/admin/Interesados";
import Web from "@/app/admin/Web";
import Correos from "@/app/admin/Correos";
import { marcarYo } from "@/lib/analiticaCliente";
import { PLANES_DE_PARTIDA, PLAN_POR_DEFECTO } from "@/lib/planes";
import { vistaMarca, vistaForma, vistaBanda, vistaModo, vistaPlantilla, ROTULO, ROTULO_PLANTILLA } from "@/app/admin/vistas";
import { C, pagina, panel, campo, etiqueta, h2, titulo, botonPrimario, botonSecundario, botonPequeno, aviso, solapa } from "@/app/ui";
import { NumeroVisto } from "@/app/useVisto";
import EstiloModerno from "@/app/EstiloModerno";
import MenuMas from "@/app/admin/MenuMas";
import Capsula from "@/app/Capsula";
import { ORDENES, FILTROS, ordenarTiendas, diasSinVisitas, DIAS_PARADA } from "@/lib/importanciaTiendas";
import { haceTexto } from "@/lib/crm";
import { confirmar as preguntar } from "@/app/Dialogo";

// ============================================================================
// ADMIN DE LA PLATAFORMA — lista de tiendas
// ----------------------------------------------------------------------------
// Aquí no se lleva una tienda: se llevan TODAS. Crear, entrar a editar, archivar
// y (desde la pestaña de archivadas) borrar del todo.
//
// Crear pide cuatro datos y un BRIEF en texto libre: el brief es para Claude,
// que luego rellena lo que falte. La idea es poder montar una tienda a mano sin
// tener que pedirlo todo por chat.
// ============================================================================

const fechaBorrado = (archivadoEn) =>
  new Date(Date.parse(archivadoEn) + DIAS_BAJA_TIENDA * 86400000).toLocaleDateString("es-ES", { day: "numeric", month: "long" });

const AZUL = "#2563eb";
// Aparte: lleva las dos caras de la tarjeta y el QR, y casi nunca se abre.
const Tarjetas = dynamic(() => import("@/app/admin/Tarjetas"), { ssr: false });

// «activas» es Tiendas; las archivadas se abren desde dentro de Tiendas.
const PESTANAS = [
  ["activas", "Tiendas"],
  ["tarjetas", "Tarjetas"],
  ["planes", "Planes"],
  ["interesados", "Interesados"],
  ["web", "Web"],
  ["correos", "Correos"],
];

export default function Admin() {
  const [pestana, setPestana] = useState("activas");
  const [negocios, setNegocios] = useState(null);
  const [tiposNuevos, setTiposNuevos] = useState(false); // ¿se pueden elegir los de lib/tipos? (en producción aún no)
  const [abriendo, setAbriendo] = useState(false);
  const [msg, setMsg] = useState(null);
  const [error, setError] = useState(null);
  const [borrando, setBorrando] = useState(null); // {slug, modo} que se está confirmando
  const [creada, setCreada] = useState(null); // tienda recién creada: sus contraseñas, una vez
  // Cómo se ve la lista: con muchas tiendas, las que importan arriba (lib/importanciaTiendas.js).
  const [orden, setOrden] = useState("importancia");
  const [filtro, setFiltro] = useState("todas");
  const [buscar, setBuscar] = useState("");
  const vistas = negocios ? ordenarTiendas(negocios, { orden, filtro, buscar }) : null;

  // «Plataforma → Planes» desde la ficha de una tienda llega con #planes. El tablero
  // de tareas tiene su página (/admin/tareas); #tareas es el marcador de antes.
  useEffect(() => {
    // Quien entra aquí es Víctor o Diego: este navegador ya no cuenta en la web (lib/analitica.js).
    marcarYo(true);
    const desdeEnlace = window.location.hash.slice(1);
    if (["planes", "tarjetas"].includes(desdeEnlace)) setPestana(desdeEnlace);
    if (desdeEnlace === "tareas") window.location.replace("/admin/tareas");
  }, []);
  const deTiendas = pestana === "activas" || pestana === "archivadas";
  useEffect(() => { if (deTiendas) cargar(pestana); }, [pestana]);

  async function cargar(cual = pestana) {
    setNegocios(null);
    try {
      const r = await fetch(`/api/admin/negocios?archivados=${cual === "archivadas" ? 1 : 0}`);
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "No se pudo cargar");
      setNegocios(d);
      setTiposNuevos(r.headers.get("x-tipos-nuevos") === "1");
      setError(null);
    } catch (e) {
      setError(String(e?.message || e));
      setNegocios([]);
    }
  }

  function flash(m) { setMsg(m); setTimeout(() => setMsg(null), 3500); }

  async function archivar(slug, modo) {
    const r = await fetch(`/api/admin/negocios?slug=${slug}&modo=${modo}`, { method: "DELETE" });
    const d = await r.json();
    if (!r.ok) return flash(d.error || "Error");
    flash(modo === "archivar" ? "Tienda archivada" : "Tienda recuperada");
    cargar();
  }

  // Archivar saca la tienda de todas partes (ni caja ni tarjetas nuevas): con un toque
  // sin querer en «Más» se cerraba una tienda que paga. Se pregunta antes.
  async function pedirArchivar(n) {
    const si = await preguntar({
      titulo: `¿Archivar ${n.nombre}?`,
      texto: `Deja de salir en todas partes y su caja no podrá entrar. Se borra sola, con sus clientes, a los ${DIAS_BAJA_TIENDA} días; hasta entonces se recupera desde Archivadas.`,
      si: "Archivar", peligro: true, accent: AZUL,
    });
    if (si) archivar(n.slug, "archivar");
  }

  async function confirmado(n, modo, escrito) {
    const mandar = async (perder) => {
      const r = await fetch(
        `/api/admin/negocios?slug=${n.slug}&modo=${modo}&confirmar=${encodeURIComponent(escrito)}${perder ? "&perder=1" : ""}`,
        { method: "DELETE" },
      );
      return { r, d: await r.json() };
    };
    let { r, d } = await mandar(false);
    // Hay clientes con saldo o usos pagados: el servidor dice cuántos y cuánto, y no borra
    // nada sin este segundo sí (api/admin/negocios/cambioDeTipo.js).
    if (r.status === 409 && d.confirmar) {
      const si = await preguntar({
        titulo: "Hay clientes con dinero en la tarjeta", texto: d.error,
        si: modo === "borrar" ? "Borrar igualmente" : "Vaciar igualmente", peligro: true, accent: AZUL,
      });
      if (!si) return;
      ({ r, d } = await mandar(true));
    }
    if (!r.ok) return flash(d.error || "Error");
    setBorrando(null);
    flash(modo === "borrar" ? `"${n.nombre}" borrada · ${d.clientes} cliente(s)` : `${d.clientes} tarjeta(s) borradas y anuladas en los teléfonos`);
    cargar();
  }

  const confirmar = (n, modo) =>
    setBorrando(borrando?.slug === n.slug && borrando.modo === modo ? null : { slug: n.slug, modo });

  return (
    <main style={pagina}>
      <EstiloModerno />
      <div style={{ width: `min(${pestana === "tarjetas" ? 1240 : 960}px, 100%)` }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <h1 style={titulo}>Plataforma</h1>
          {/* `relative`: el desplegable del estado se coloca contra este grupo, no contra su
              botón, y en el móvil no se sale por la izquierda. */}
          <div style={{ display: "flex", gap: 8, alignItems: "center", position: "relative" }}>
            {/* Certificados, base de datos, avisos, cifrado: casi siempre bien, así que un
                piloto en la esquina que se pone rojo si algo falla. */}
            <EstadoIntegracion accent={AZUL} />
            <BotonTema />
            <LogoutButton />
          </div>
        </header>

        {/* Solo navegación: la cápsula de arriba (app/Capsula.js). Crear y ver las archivadas
            viven dentro de Tiendas, que es donde se buscan. */}
        <Capsula
          etiqueta="Plataforma"
          activa={deTiendas ? "activas" : pestana}
          onCambiar={setPestana}
          style={{ margin: "18px 0 16px" }}
          pestanas={[
            ...PESTANAS.map(([id, texto]) => ({ id, texto })),
            { id: "tareas", texto: "Tareas", href: "/admin/tareas" },
            { id: "crm", texto: "CRM", href: "/admin/crm" },
          ]}
        />

        {pestana === "archivadas" && (
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
            <button type="button" onClick={() => setPestana("activas")} style={{ ...botonPequeno, display: "inline-flex", alignItems: "center", gap: 4 }}>
              <Icono nombre="volver" tam={14} /> Tiendas
            </button>
            <strong style={{ fontSize: 15 }}>Archivadas</strong>
          </div>
        )}

        {creada && (
          <div style={{ ...panel, marginBottom: 14 }}>
            <strong>{creada.nombre}: accesos</strong>
            {creada.accesos
              ? <ClaveNueva accesos={creada.accesos} onCerrar={() => setCreada(null)} />
              : <p style={{ color: C.mal, fontSize: 14, margin: "8px 0 0" }}>
                  No se pudieron crear las contraseñas. Genéralas desde <a href={`/admin/${creada.slug}`}>su ficha</a>.
                </p>}
            {/* Lo normal tras crearla: que el dueño elija las suyas. */}
            <Invitar slug={creada.slug} />
          </div>
        )}

        {pestana === "tarjetas" && <Tarjetas accent={AZUL} flash={flash} />}
        {pestana === "planes" && <Planes accent={AZUL} flash={flash} />}
        {pestana === "interesados" && <Interesados accent={AZUL} flash={flash} />}
        {pestana === "web" && <Web flash={flash} />}
        {pestana === "correos" && <Correos accent={AZUL} flash={flash} />}

        {deTiendas && error && <div style={{ ...aviso(false), marginBottom: 14 }}>{error}</div>}
        {deTiendas && negocios === null && <p style={{ color: C.suave }}>Cargando…</p>}
        {deTiendas && negocios?.length === 0 && (
          <p style={{ color: C.suave }}>
            {pestana === "archivadas" ? "No hay tiendas archivadas." : "Todavía no hay tiendas. Crea la primera."}
          </p>
        )}

        {deTiendas && negocios?.length > 1 && (
          <div style={{ display: "grid", gap: 10, marginBottom: 12 }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input type="search" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar tienda"
                aria-label="Buscar tienda" style={{ ...campo, flex: "1 1 200px", width: "auto" }} />
              <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 14, color: C.suave }}>
                Ordenar por
                <select value={orden} onChange={(e) => setOrden(e.target.value)} style={{ ...campo, width: "auto" }}>
                  {ORDENES.map(([id, texto]) => <option key={id} value={id}>{texto}</option>)}
                </select>
              </label>
            </div>
            <div role="group" aria-label="Filtrar tiendas" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {FILTROS.map(([id, texto]) => (
                <button key={id} type="button" onClick={() => setFiltro(id)} aria-pressed={filtro === id}
                  style={{ ...solapa(filtro === id), fontSize: 13, padding: "0.35rem 0.75rem" }}>
                  {texto}
                </button>
              ))}
            </div>
          </div>
        )}
        {deTiendas && negocios?.length > 0 && vistas?.length === 0 && (
          <p style={{ color: C.suave }}>Ninguna tienda con ese filtro.</p>
        )}

        <div style={{ display: "grid", gap: 12 }}>
          {deTiendas && vistas?.map((n) => (
            <div key={n.slug} style={{ ...panel, display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
              <MarcaTienda tema={n.tema} tam={40} icono />
              <div style={{ flex: 1, minWidth: 180 }}>
                <div style={{ fontWeight: 650 }}>{n.nombre}</div>
                <div style={{ fontSize: 13, color: C.suave }}>
                  /{n.slug} · {conPrograma(n) ? fichaDeTipo(n.tipo).nombre.toLowerCase() : <>{n.tipo === "descuento" ? "cupón" : `cartilla de ${n.meta}`} · {n.premio}</>}
                </div>
                <div style={{ fontSize: 12, color: C.tenue, marginTop: 2 }}>
                  Plan {PLANES_DE_PARTIDA[n.planId || PLAN_POR_DEFECTO].nombre}{n.plan ? "" : " (sin elegir)"}
                  {" · "}<NumeroVisto id={`admin:${n.slug}:clientes`} valor={n.clientes} /> cliente{n.clientes === 1 ? "" : "s"}{n.cupo ? ` de ${n.cupo.max}` : ""}
                  {` · ${n.activos30 ?? 0} con visita en 30 días`}
                  {n.nuevos30 ? ` · ${n.nuevos30} nueva${n.nuevos30 === 1 ? "" : "s"}` : ""}
                  {n.enMovil ? ` · ${n.enMovil} en el móvil` : ""}
                  {n.brief ? " · con brief" : " · sin brief"}
                  {Object.keys(n.notas || {}).length ? ` · ${Object.keys(n.notas).length} comentario(s)` : ""}
                </div>
                <UltimaVisita n={n} />
                {pestana === "archivadas" && (
                  <div style={{ fontSize: 12, color: C.mal, marginTop: 2 }}>
                    {n.archivadoEn
                      ? `Se borra sola el ${fechaBorrado(n.archivadoEn)}, con sus clientes.`
                      : `Archivada antes de que contara el plazo: los ${DIAS_BAJA_TIENDA} días empiezan en la próxima limpieza.`}
                  </div>
                )}
              </div>
              {pestana === "activas" ? (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <a href={`/admin/${n.slug}`} style={{ ...botonPrimario(AZUL), textDecoration: "none" }}>Editar</a>
                  <a href={`/${n.slug}/manager`} style={{ ...botonSecundario, textDecoration: "none" }}>Manager</a>
                  <a href={`/${n.slug}/caja`} style={{ ...botonSecundario, textDecoration: "none" }}>Caja</a>
                  {/* Lo que no se hace a diario (y lo que borra) no va al lado de «Caja»: tras «Más». */}
                  <MenuMas etiqueta={`Más acciones de ${n.nombre}`} opciones={[
                    { texto: "Archivar", accion: () => pedirArchivar(n) },
                    n.clientes > 0 && { texto: "Vaciar tarjetas", peligro: true, accion: () => confirmar(n, "vaciar") },
                  ]} />
                </div>
              ) : (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button onClick={() => archivar(n.slug, "desarchivar")} style={botonSecundario}>Recuperar</button>
                  {n.clientes > 0 && <button onClick={() => confirmar(n, "vaciar")} style={{ ...botonSecundario, color: C.mal }}>Vaciar tarjetas</button>}
                  <button onClick={() => confirmar(n, "borrar")} style={{ ...botonPrimario("#b42318") }}>
                    Borrar del todo
                  </button>
                </div>
              )}

              {borrando?.slug === n.slug && (
                <Confirmar key={borrando.modo} negocio={n} modo={borrando.modo} onCancelar={() => setBorrando(null)}
                  onConfirmar={(escrito) => confirmado(n, borrando.modo, escrito)} />
              )}
            </div>
          ))}
        </div>

        {pestana === "activas" && negocios && (
          abriendo ? (
            <NuevaTienda
              tiposNuevos={tiposNuevos}
              onCancelar={() => setAbriendo(false)}
              onCreada={(n) => { setAbriendo(false); setCreada(n); flash(`"${n.nombre}" creada`); cargar(); }}
            />
          ) : (
            <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => setAbriendo(true)}
                style={{ ...botonPequeno, flex: "1 1 200px", background: "transparent", border: `1px dashed ${C.bordeFuerte}`, color: C.suave, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "0.6rem 0.8rem" }}
              >
                <Icono nombre="mas" tam={14} /> Nueva tienda
              </button>
              <button type="button" onClick={() => setPestana("archivadas")} style={{ ...botonPequeno, padding: "0.6rem 0.9rem" }}>
                Archivadas
              </button>
            </div>
          )
        )}

        {pestana === "archivadas" && negocios?.length > 0 && (
          <p style={{ fontSize: 13, color: C.suave, marginTop: 14 }}>
            Una tienda archivada no aparece en ningún sitio y sus páginas dejan de responder. A los
            {" "}{DIAS_BAJA_TIENDA} días se borra sola (lo que promete el aviso de privacidad y el contrato):
            primero se anulan sus tarjetas en los teléfonos y al día siguiente se borra todo. Recuperarla antes
            lo para. Borrar del todo es lo mismo, ya.
          </p>
        )}

        {msg && <div role="status" style={toast}>{msg}</div>}
      </div>
    </main>
  );
}

// ------------------------------------------- borrar del todo / vaciar tarjetas
// Hay que escribir el identificador exacto. No es por ceremonia: los dos se llevan
// por delante los clientes y su historial, y no se puede deshacer.
const CONFIRMAR = {
  borrar: {
    titulo: (n) => `Borrar «${n.nombre}» para siempre`,
    texto: (n) => (
      <>
        Se borran también sus <strong>{n.clientes} cliente(s)</strong> y su historial. Los pases que
        ya estén en un teléfono dejan de actualizarse (para anularlos, vacía antes sus tarjetas y
        espera un día). Esto no se puede deshacer.
      </>
    ),
    boton: "Borrar del todo",
  },
  vaciar: {
    titulo: (n) => `Borrar las tarjetas de «${n.nombre}»`,
    texto: (n) => (
      <>
        Sus <strong>{n.clientes} cliente(s)</strong> se borran con {conPrograma(n) ? "lo que llevan" : "sus puntos"} y su historial; la tienda se
        queda como está. En el iPhone y en Google Wallet la tarjeta pasa a caducada: quitarla del
        teléfono es cosa de cada uno. Esto no se puede deshacer.
      </>
    ),
    boton: "Vaciar tarjetas",
  },
};

// Lo primero que se mira para saber si una tienda está viva: cuándo vino alguien.
// En rojo si lleva más de DIAS_PARADA sin nadie (o nunca ha venido nadie).
function UltimaVisita({ n }) {
  const dias = diasSinVisitas(n);
  const parada = dias === null || dias > DIAS_PARADA;
  return (
    <div style={{ fontSize: 12, marginTop: 2, color: parada ? C.mal : C.suave }}>
      {dias === null ? "Sin visitas todavía" : `Última visita ${haceTexto(dias)}`}
    </div>
  );
}

function Confirmar({ negocio, modo, onCancelar, onConfirmar }) {
  const [escrito, setEscrito] = useState("");
  const coincide = escrito.trim() === negocio.slug;
  const t = CONFIRMAR[modo];
  return (
    <div style={{ width: "100%", marginTop: 12, padding: 14, borderRadius: 10, background: C.malFondo, border: `1px solid ${C.malBorde}` }}>
      <strong style={{ color: "#b42318", fontSize: 14 }}>{t.titulo(negocio)}</strong>
      <p style={{ fontSize: 13, color: C.texto, margin: "6px 0 10px" }}>{t.texto(negocio)}</p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <input
          value={escrito}
          onChange={(e) => setEscrito(e.target.value)}
          placeholder={`escribe "${negocio.slug}"`}
          autoFocus
          style={{ ...campo, width: "auto", flex: "1 1 200px" }}
        />
        <button disabled={!coincide} onClick={() => onConfirmar(escrito.trim())}
          style={{ ...botonPrimario("#b42318"), opacity: coincide ? 1 : 0.45, cursor: coincide ? "pointer" : "default" }}>
          {t.boton}
        </button>
        <button onClick={onCancelar} style={botonSecundario}>Cancelar</button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------ nueva tienda
function NuevaTienda({ onCreada, onCancelar, tiposNuevos }) {
  const [f, setF] = useState({
    slug: "", nombre: "", tipo: "sellos", sector: SECTOR_DE_PARTIDA, meta: 8, premio: "", brief: "",
    tema: temaPorDefecto({ estilo: "coffee" }),
  });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const setTema = (k, v) => setF((p) => ({ ...p, tema: { ...p.tema, [k]: v } }));
  // Elegir plantilla parte de cero: sus colores, su marca y sus casillas.
  const cambiarPlantilla = (estilo) => setF((p) => ({ ...p, tema: temaPorDefecto({ estilo, texto: p.tema.texto }) }));

  // Los tipos de lib/tipos nacen con su premio, sus importes y su diseño: aquí solo el color y
  // la marca, y lo demás lo cambia el dueño en «Editar tarjeta».
  const esPrograma = conPrograma(f);

  // El identificador sale del nombre, pero se puede cambiar a mano.
  function ponNombre(v) {
    const auto = f.slug === sugerirSlug(f.nombre);
    setF((p) => ({ ...p, nombre: v, slug: auto || !p.slug ? sugerirSlug(v) : p.slug }));
  }

  async function crear(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/admin/negocios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // El servidor pide las piezas sueltas, no el tema entero.
        body: JSON.stringify({
          slug: f.slug, nombre: f.nombre, tipo: f.tipo, brief: f.brief,
          ...(esPrograma ? { sector: f.sector } : { meta: f.meta, premio: f.premio }),
          estilo: f.tema.estilo, emoji: f.tema.emoji, accent: f.tema.accent,
          marca: f.tema.marca, texto: f.tema.texto, forma: f.tema.forma,
          banda: f.tema.banda, modo: f.tema.modo,
        }),
      });
      const d = await r.json();
      if (!r.ok) return setError(d.error || "No se pudo crear");
      onCreada(d);
    } catch (err) {
      setError(String(err?.message || err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={crear} style={{ ...panel, marginTop: 12 }}>
      <h2 style={h2}>Nueva tienda</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(180px, 100%), 1fr))", gap: 12 }}>
        <div>
          <label style={{ ...etiqueta, marginTop: 0 }}>Nombre</label>
          <input value={f.nombre} onChange={(e) => ponNombre(e.target.value)} placeholder="Panadería Rosa" style={campo} autoFocus />
        </div>
        <div>
          <label style={{ ...etiqueta, marginTop: 0 }}>Identificador (URL)</label>
          <input value={f.slug} onChange={(e) => set("slug", e.target.value)} placeholder="panaderia-rosa" style={campo} />
        </div>
        <div>
          <label style={{ ...etiqueta, marginTop: 0 }}>Color</label>
          <SelectorColor valor={f.tema.accent} onChange={(hex) => setTema("accent", hex)} etiqueta="Color de la tienda" />
        </div>
        {f.tipo === "sellos" && (
          <div>
            <label style={{ ...etiqueta, marginTop: 0 }}>Puntos para el premio</label>
            <input type="number" min={1} max={50} value={f.meta} onChange={(e) => set("meta", Number(e.target.value))} style={campo} />
          </div>
        )}
        {!esPrograma && (
          <div>
            <label style={{ ...etiqueta, marginTop: 0 }}>{f.tipo === "descuento" ? "Descuento" : "Premio"}</label>
            <input value={f.premio} onChange={(e) => set("premio", e.target.value)} placeholder={f.tipo === "descuento" ? "20% en la tarta" : "croissant gratis"} style={campo} />
          </div>
        )}
      </div>

      <div style={{ ...etiqueta, marginTop: 16 }}>Tipo de tarjeta</div>
      <ElegirTipo valor={f.tipo} onChange={(t) => set("tipo", t)} nuevos={tiposNuevos} accent={AZUL} />
      <ElegirSector tipo={f.tipo} valor={f.sector} onChange={(s) => set("sector", s)} accent={AZUL} />

      {/* El aspecto: se elige VIÉNDOLO, no leyendo nombres. */}
      {!esPrograma && <Selector
        titulo="Plantilla"
        valor={f.tema.estilo}
        opciones={ESTILOS_GENERALES}
        rotulos={ROTULO_PLANTILLA}
        vista={vistaPlantilla}
        onChange={cambiarPlantilla}
        ancho={132}
      />}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(190px, 100%), 1fr))", gap: 12, alignItems: "flex-end" }}>
        <Selector
          titulo="Marca"
          valor={f.tema.marca}
          opciones={MARCAS}
          rotulos={ROTULO}
          vista={(m) => vistaMarca(f.tema, m)}
          onChange={(m) => setTema("marca", m)}
        />
        {f.tema.marca === "texto" && (
          <div>
            <label style={etiqueta}>Letras o números</label>
            <input
              value={f.tema.texto || ""}
              onChange={(e) => setTema("texto", e.target.value.toUpperCase().slice(0, 4))}
              placeholder="68"
              style={{ ...campo, letterSpacing: 2 }}
            />
          </div>
        )}
        {f.tipo === "sellos" && (
          <>
            <Selector
              titulo="Cómo se cuentan los puntos"
              valor={f.tema.modo}
              opciones={MODOS}
              rotulos={ROTULO}
              vista={(m) => vistaModo(f.tema, m, f.meta)}
              onChange={(m) => setTema("modo", m)}
              ancho={150}
            />
            {f.tema.modo !== "relleno" && (
              <Selector
                titulo="Casilla de cada punto"
                valor={f.tema.forma}
                opciones={FORMAS}
                rotulos={ROTULO}
                vista={(x) => vistaForma(f.tema, x)}
                onChange={(x) => setTema("forma", x)}
                ancho={120}
              />
            )}
            <Selector
              titulo="Banda"
              valor={f.tema.banda}
              opciones={BANDAS}
              rotulos={ROTULO}
              vista={(b) => vistaBanda(f.tema, b)}
              onChange={(b) => setTema("banda", b)}
              ancho={150}
            />
          </>
        )}
      </div>

      <label style={etiqueta}>Brief para Claude</label>
      <textarea
        value={f.brief}
        onChange={(e) => set("brief", e.target.value)}
        rows={4}
        placeholder="Cuenta qué es esta tienda, cómo quieres su tarjeta, qué premio tiene sentido, qué tono… Claude lo usará para rellenar el resto."
        style={{ ...campo, resize: "vertical", fontFamily: "inherit" }}
      />

      {error && <div style={{ ...aviso(false), marginTop: 12 }}>{error}</div>}
      <div style={{ marginTop: 14, display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="submit" disabled={busy} aria-busy={busy || undefined} style={botonPrimario(AZUL)}>{busy ? "Creando…" : "Crear tienda"}</button>
        <button type="button" onClick={onCancelar} style={botonSecundario}>Cancelar</button>
      </div>
    </form>
  );
}

const sugerirSlug = (nombre) =>
  String(nombre).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32);


const toast = {
  position: "fixed", bottom: 24, left: "50%", transform: "translateX(-50%)",
  background: C.toastFondo, color: C.toastTexto, padding: "10px 18px", borderRadius: 10,
  fontWeight: 500, maxWidth: "90vw", textAlign: "center", boxShadow: "0 6px 20px rgba(16,20,28,.25)",
};
