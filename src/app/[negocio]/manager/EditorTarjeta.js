"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import SelectorColor from "@/app/SelectorColor";
import Info from "@/app/Info";
import Icono from "@/app/Icono";
import { PALETAS } from "@/app/home/tarjeta/opciones";
import PaseVista from "@/app/PaseVista";
import { LogoApple, LogoGoogle, LogoCabecera, LogoAnchoGoogle } from "@/app/LogoTienda";
import Encuadre, { abrirImagen } from "./Encuadre";
import DisenosDeMarca from "./DisenosDeMarca";
import { apuntarUso } from "../UsoPanel";
import { comoDataUri, colorDelPase, cifrasDe, BARRAS, barrasDe, piezasDeTema, modoDeCartilla, resolverModo } from "@/lib/apple/dibujo";
import { MARCAS, FORMAS, BANDAS, ESTILOS_GENERALES, NOMBRES_FAMILIA, familiaDeModo, modosDeFamilia, temaPorDefecto } from "@/lib/negocios";
import { kitDe } from "@/lib/kits";
import { contactoEditable, normalizarContacto } from "@/lib/contacto";
import { recuadros } from "@/lib/botones";
import BotonesBajoTarjeta from "@/app/BotonesBajoTarjeta";
import PanelBoton from "./PanelBoton";
import { fondoGoogle } from "@/lib/google/pase";
import { logoImagenDe, logoAnchoDe, LOGO_MIN } from "@/lib/logo";
import { fotoDe, rutaFoto, marcaDeIcono, esMarcaPropia, idDeMarca, MAX_PROPIOS } from "@/lib/propios";
import {
  vistaMarca, vistaForma, vistaBanda, vistaModo, vistaFamilia, vistaPlantilla, vistaDoble,
  ROTULO, ROTULO_MODO, ROTULO_FAMILIA, ROTULO_PLANTILLA, ROTULO_BARRAS,
} from "@/app/admin/vistas";
import { C, campo, etiqueta, botonPrimario, botonSecundario } from "@/app/ui";
import { confirmarTarjetas } from "./confirmarTarjetas";
import { confirmar } from "@/app/Dialogo";
import { FilaInterruptor } from "@/app/Interruptor";
import { conAbierto } from "@/lib/planes";
import { CLASICAS } from "@/lib/poster/clasicas";
import AMedida from "@/app/AMedida";
import { MAX_REGALO, regaloValido, regaloVigente, regalosDeEjemplo, CREADO_DE_EJEMPLO } from "@/lib/regalo";

// ============================================================================
// EDITOR DE LA TARJETA (manager)
// ----------------------------------------------------------------------------
// La tarjeta en el centro, en Apple Y en Google a la vez (en pantallas
// estrechas, una y un conmutador). Se toca un trozo (el logo, el nombre, los
// sellos, el premio, el fondo…) y se abre a su lado un panel con SOLO lo de ese
// trozo: lo de Apple a la izquierda, lo de Google a la derecha. Lo que es de
// las dos (casi todo) cambia en las dos; lo que solo existe en una (el fondo de
// Google, la línea "Abierto" dibujada en la banda de Apple) lo dice el panel.
//
// Las tarjetas son PaseVista, las de siempre (camposDelPase, stripDelPase,
// construirClase…): lo que se ve aquí es lo que llega al teléfono. Los campos
// son las claves del modo comentarios del admin ("apple.premio",
// "google.puntos"…); `seccionDe` dice qué panel abre cada una.
//
// UNA, DOS O TRES CARTILLAS se cambia aquí. Quitar una no borra nada: se
// aparca con su nombre y su premio, y los sellos de cada cliente se quedan
// donde estaban (ver patchNegocio). Lo que NO se cambia aquí es cupón ↔
// cartilla: el pase de Apple no puede cambiar de tipo una vez instalado.
//
// DOS CAJONES en cada sitio donde se elige algo (logo, sellos, fondo de la
// banda, colores): PREDETERMINADOS, lo de todos, y TUYOS, lo de esta tienda y
// de nadie más (lib/propios.js): su kit de marca (lib/kits.js) y lo que ha
// subido ella: imágenes de logo, iconos propios (valen de logo y dentro de los
// sellos) y fotos para el fondo de la banda. Subir algo lo deja en «Tuyos» y
// ya elegido; la tarjeta no cambia hasta «Guardar». Que nadie más lo use lo
// comprueba el servidor al guardar.
//
// CLÁSICA O ESPECIAL (26-12-2026, `d.poster`, lib/poster/especiales.js): se elige en su pestaña, que con las
// dos se llama «Estilo». Con una especial, Estilo es su galería y Color las paletas: nada más que tocar. Los
// premios, los dibujos de cada punto y el logo son los mismos. Solo si `pantallaCompleta` (lo dice el servidor).
// ============================================================================

// Solo se bajan si se eligen: a casi ninguna tienda le hacen falta.
const DisenosDeCartilla = dynamic(() => import("./Disenos").then((m) => m.DisenosDeCartilla));
const ColoresDeCartilla = dynamic(() => import("./Disenos").then((m) => m.ColoresDeCartilla));

// La paleta del kit de la tienda, para cada selector de color sin pasarla a mano.
const Paleta = createContext([]);
// Lo que ha subido la tienda (GET /api/propios) y cómo cambiarlo.
const Propios = createContext({ lista: { logos: [], iconos: [], fondos: [] }, setLista: () => {}, slug: null });

/** Los dibujos de todos (sin los de ningún kit: esos van en «Tuyos»). */
const PREDETERMINADAS = MARCAS;
/** Los de su kit de marca, y luego sus iconos subidos. */
const marcasTuyas = (kit, lista) => [...Object.keys(kit?.marcas || {}), ...lista.iconos.map((x) => marcaDeIcono(x.id))];
/** El tema con los iconos subidos dentro (`tema.iconos`): así se dibujan en las miniaturas y en la vista previa. */
export const conIconos = (tema, lista) => (lista.iconos.length
  ? { ...tema, iconos: { ...(tema.iconos || {}), ...Object.fromEntries(lista.iconos.map((x) => [x.id, x.uri])) } }
  : tema);

/** Qué panel abre cada trozo de la tarjeta. */
export function seccionDe(clave) {
  const k = String(clave).replace(/^(apple|google)\./, "");
  if (k === "fondo") return "colores";
  if (k === "logo" || k === "cabecera") return "logo";
  if (k === "nombre") return "nombre";
  if (k === "banda" || k === "puntos" || k === "puntos2") return "sellos";
  if (k === "estado") return "estado";
  if (/^premio\d?$/.test(k) || k === "listo" || k === "descuento" || k === "reverso.premios") return "premio";
  if (k === "como" || k === "reverso.como") return "reverso";
  if (k === "promo" || k.startsWith("mensaje.")) return "promo";
  if (/boton\d$/.test(k)) return k.slice(-6); // "boton1" y "boton2": los de debajo de la tarjeta
  if (/^(reverso|enlace)\.(telefono|web|instagram|contacto)$/.test(k)) return "contacto";
  if (/^(reverso|enlace)\.(resena|amigos)$/.test(k)) return k.split(".")[1];
  if (["canjeados", "guardados", "nivel", "reverso.guardadosDetalle"].includes(k)) return "contador";
  return "fijo"; // QR, código, titular, estado del cupón, privacidad
}

const TITULO = {
  colores: "Colores y plantilla", logo: "Logo", nombre: "Nombre de la tienda", sellos: "Cartillas y puntos",
  estado: "«Abierto ahora»", premio: "Premio", reverso: "«Cómo funciona»", contacto: "Contacto",
  promo: "Promo", contador: "Premios del cliente", fijo: "Lo pone la tarjeta",
};

// La que se añade al pasar a dos, si no había ninguna aparcada.
const SEGUNDA_NUEVA = { nombre: "Cafés", marca: "taza", meta: 8, premio: "café gratis", modo: "casillas" };
// La tercera, de partida, la de temporada (lo que pidió Forn Almenar, 10-12-2026).
const TERCERA_NUEVA = { nombre: "Navidad", marca: "arbol", meta: 5, premio: "turrón gratis", modo: "casillas" };

/**
 * La paleta del kit de la tienda, a mano de cada selector de color del editor, y lo que ha subido.
 * Lo usan los dos editores: el de siempre y el de los tipos nuevos (EditorPrograma.js).
 * @param {{slug:string, children:(lista:object) => React.ReactNode}} props
 */
export function LoDeLaTienda({ slug, children }) {
  const [lista, setLista] = useState({ logos: [], iconos: [], fondos: [] });
  useEffect(() => {
    fetch(`/api/propios?b=${slug}`).then((r) => (r.ok ? r.json() : null)).then((l) => l && setLista(l)).catch(() => {});
  }, [slug]);
  return (
    <Paleta.Provider value={kitDe(slug)?.colores || []}>
      <Propios.Provider value={{ lista, setLista, slug }}>
        {children(lista)}
      </Propios.Provider>
    </Paleta.Provider>
  );
}

export default function EditorTarjeta(props) {
  return <LoDeLaTienda slug={props.slug}>{(lista) => <Editor {...props} lista={lista} />}</LoDeLaTienda>;
}

function Editor({ inicial, slug, origin, estado, onCerrar, onGuardado, lista, onConfirmarDiseno, pantallaCompleta = false }) {
  // Qué pestaña se ve. Una sola manera de editar (18-12-2026): antes había un «paso a paso» y
  // una «personalización avanzada» que eran dos editores distintos de lo mismo.
  const [pestana, setPestana] = useState("premios");
  const [entera, setEntera] = useState(false); // en el móvil, la tarjeta entera o solo lo de arriba
  // El contacto se edita como TEXTO (lo que va escribiendo) y se limpia al pintar y al guardar.
  const deInicio = useMemo(() => ({ ...inicial, contacto: contactoEditable(inicial.contacto), regalo: regaloVigente(inicial) }), [inicial]);
  const [d, setD] = useState(deInicio);
  const [activo, setActivo] = useState(null); // { clave, lado: "izq" | "der" }
  const [cual, setCual] = useState(0);        // qué cartilla se edita, con dos
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);
  const [ancho, setAncho] = useState(1280);
  const lado = useRef("der");
  const miniaturas = useRef({}); // las de los diseños, para no volver a dibujarlas al cambiar de pestaña
  const ultimoDiseno = useRef(inicial.poster || null); // el que vuelve si se quita y se pone otra vez
  const tarjeta = useRef(null);

  const esCupon = d.tipo === "descuento";
  const cambiado = JSON.stringify(lo(d)) !== JSON.stringify(lo(deInicio));
  // La vista previa enseña el contacto limpio; mientras uno está a medio escribir, el último que valía.
  const contactoLimpio = normalizarContacto(d.contacto);
  const ultimoBueno = useRef(inicial.contacto ?? null);
  if (!contactoLimpio.error) ultimoBueno.current = contactoLimpio.contacto;
  // Con un teléfono a medias no se guarda: el panel ya dice qué le pasa.
  const listo = cambiado && !contactoLimpio.error;
  // Con los iconos subidos dentro del tema: uno recién subido aún no está guardado en él.
  // El regalo que de verdad cabe con la meta de ahora, y la tarjeta de ejemplo lo lleva puesto.
  const regalo = esCupon ? 0 : regaloValido(d.regalo, d.cartillas?.[0]?.meta ?? d.meta);
  const vista = useMemo(
    () => ({ ...d, tema: conIconos(d.tema, lista), contacto: ultimoBueno.current, regalos: regalosDeEjemplo(regalo) }),
    [d, lista, contactoLimpio.error, regalo],
  );
  // La línea de abierto/cerrado: la del reloj, salvo que se haya apagado aquí.
  const estadoVista = conAbierto(d) ? estado : null; // apagado o fuera de su plan (lib/planes.js)

  // Tres disposiciones: las dos tarjetas a la vez, una con conmutador, o el móvil.
  const disposicion = ancho >= 1180 ? "doble" : ancho >= 860 ? "una" : "movil";

  // Pantalla completa: la página de detrás no se mueve mientras se edita.
  useEffect(() => {
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const tecla = (e) => { if (e.key === "Escape") setActivo(null); };
    const medida = () => setAncho(window.innerWidth);
    medida();
    document.addEventListener("keydown", tecla);
    window.addEventListener("resize", medida);
    return () => {
      document.body.style.overflow = antes;
      document.removeEventListener("keydown", tecla);
      window.removeEventListener("resize", medida);
    };
  }, []);

  const setTema = (k, v) => setD((p) => ({ ...p, tema: { ...p.tema, [k]: v } }));
  const set = (k, v) => setD((p) => ({ ...p, [k]: v }));
  // Con dos cartillas, la primera ES la meta y el premio de la tienda (lib/cartillas.js).
  const setCartilla = (i, k, v) => setD((p) => {
    const cartillas = p.cartillas.map((c, j) => (j === i ? { ...c, [k]: v } : c));
    return { ...p, cartillas, meta: cartillas[0].meta, premio: cartillas[0].premio };
  });
  // Otra plantilla: sus colores y su dibujo. El nombre, los sellos, el premio y
  // el logo propio se quedan. El fondo de Google, también, salvo que el diseño
  // traiga el suyo (los de un kit de marca).
  const plantilla = (estilo) => setD((p) => {
    const base = temaPorDefecto({ estilo, texto: p.tema.texto });
    return { ...p, tema: { ...base, logoImagen: p.tema.logoImagen ?? null, logoAncho: p.tema.logoAncho ?? null, fondoFoto: p.tema.fondoFoto ?? null, abierto: p.tema.abierto, google: base.google ?? p.tema.google } };
  });

  // Todas las cartillas cuentan igual (10-12-2026, lo pidió Víctor), y cómo se
  // colocan sale de ahí: casillas y barras, una debajo de otra (una barra es una
  // fila: tres lado a lado no caben); lo que se llena o se cierra, una al lado de
  // otra. Nada de elegir las dos cosas por separado.
  const colocacion = (modo) => (["casillas", "barra"].includes(resolverModo(modo) || "casillas") ? "filas" : "lados");
  const ponCuenta = (k, v) => setD((p) => {
    const tema = { ...p.tema, [k]: v };
    if (!p.cartillas) return { ...p, tema };
    const cartillas = p.cartillas.map((c) => ({ ...c, [k]: v }));
    return { ...p, cartillas, tema: { ...tema, doble: colocacion(cartillas[0].modo) } };
  });

  // ---- una, dos o tres cartillas
  // Lo que se quita se aparca detrás de lo que queda, sin perder lo que ya estaba
  // aparcado de más (una tercera aparcada sigue ahí al pasar luego a una).
  const aparcadas = (p) => (p.cartillas ? [...p.cartillas, ...(p.cartillasAparcadas || []).slice(p.cartillas.length)] : p.cartillasAparcadas);
  function aCuantas(n) {
    if (n === 1) return aUna();
    setD((p) => {
      const t = p.tema;
      const marcaSellos = t.marca === "texto" ? "estrella" : t.marca;
      const guardadas = aparcadas(p) || [];
      // La primera es la cartilla de siempre: su meta y su premio, los de ahora.
      const primera = p.cartillas?.[0] || { ...(guardadas[0] || { nombre: "Puntos", marca: marcaSellos, modo: t.modo, forma: t.forma }), meta: Math.min(p.meta, 20), premio: p.premio };
      // Las que entran cuentan como la que ya estaba (con una sola, como el tema).
      const modo = (p.cartillas ? p.cartillas[0].modo : t.modo) || "casillas";
      const forma = (p.cartillas ? p.cartillas[0].forma : t.forma) || t.forma;
      const nuevas = [primera, guardadas[1] || SEGUNDA_NUEVA, guardadas[2] || TERCERA_NUEVA].slice(0, n).map((c) => ({ ...c, modo, forma }));
      return {
        ...p, cartillas: nuevas, cartillasAparcadas: guardadas.length > n ? guardadas : p.cartillasAparcadas,
        tema: { ...t, doble: colocacion(modo) },
      };
    });
    setCual((c) => Math.min(c, n - 1));
  }
  function aUna() {
    setD((p) => ({
      ...p,
      cartillas: null,
      cartillasAparcadas: aparcadas(p),
      meta: p.cartillas[0].meta,
      premio: p.cartillas[0].premio,
      // La única cuenta como contaba la primera.
      tema: { ...p.tema, modo: p.cartillas[0].modo || p.tema.modo, forma: p.cartillas[0].forma || p.tema.forma },
    }));
  }

  // Con el panel de sellos o de premio abierto y un regalo puesto, la tarjeta de ejemplo es
  // una recién sacada (lleva justo el regalo): así se ve «N PUNTOS DE REGALO» en el pase.
  const verRegalo = regalo > 0 && pestana === "premios";
  const deEjemplo = (conRegalo) => {
    const aMedias = (meta) => Math.max(1, Math.round((meta || 1) * 0.6));
    return {
      serial: "ejemplo-0000-0000-0000-000000000000",
      codigo: "ABC",
      nombre: "Cliente",
      sellos: conRegalo ? regalo : aMedias(d.cartillas?.[0]?.meta ?? d.meta),
      sellos2: d.cartillas?.[1] ? aMedias(d.cartillas[1].meta) - 1 : 0,
      sellos3: d.cartillas?.[2] ? Math.max(1, aMedias(d.cartillas[2].meta) - 2) : 0,
      // El 1 enseña el contador de premios; con regalo, la tarjeta es de alguien sin ninguno.
      premios: regalo > 0 ? 0 : 1,
      ...(regalo > 0 ? { creado: CREADO_DE_EJEMPLO } : {}),
    };
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const cliente = useMemo(() => deEjemplo(verRegalo), [d.meta, d.cartillas, regalo, verRegalo]);

  // La galería de especiales son cinco dibujos del servidor: se va pidiendo al abrir el editor (si ya lleva una)
  // o al acercarse a su pestaña, y al llegar está puesta.
  const adelantada = useRef(false);
  const adelantar = () => {
    if (!pantallaCompleta || esCupon || adelantada.current) return;
    adelantada.current = true;
    import("./Disenos").then((m) => m.adelantarDisenos({ slug, guardada: inicial, cliente: deEjemplo(false) })).catch(() => {});
  };
  useEffect(() => {
    if (!inicial.poster) return undefined;
    const t = setTimeout(adelantar, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  void lado; void apuntar;

  function abrir(clave) {
    setActivo({ clave, lado: "izq" });
    setPestana(PESTANA_DE[seccionDe(clave)] || "mas");
    apuntarUso(`Editor: ${clave}`);
    // Tocar el campo de una cartilla ("CAFÉS · Faltan 4") la deja elegida en el panel.
    if (/premio3$/.test(clave)) setCual(2);
    else if (/premio2$/.test(clave)) setCual(1);
    else if (/\.premio$/.test(clave)) setCual(0);
  }

  // En "una" y en el móvil, el panel sale del lado del trozo tocado. En "doble",
  // del lado de su tarjeta: Apple a la izquierda, Google a la derecha.
  function apuntar(e) {
    const r = tarjeta.current?.getBoundingClientRect();
    if (r) lado.current = e.clientX < r.left + r.width / 2 ? "izq" : "der";
  }

  async function salir() {
    if (cambiado && !(await confirmar({ titulo: "¿Salir sin guardar?", texto: "Los cambios de la tarjeta se pierden.", si: "Salir sin guardar", no: "Seguir editando", peligro: true }))) return;
    onCerrar();
  }

  async function guardar() {
    if (!(await confirmarTarjetas(d.tema.accent))) return;
    setGuardando(true);
    setError(null);
    try {
      const t = d.tema;
      const r = await fetch(`/api/negocio?b=${slug}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: d.nombre,
          // El tema ENTERO: con `estilo` el servidor re-siembra la plantilla y
          // lo que no vaya aquí volvería a ser el de la plantilla.
          tema: {
            estilo: t.estilo, emoji: t.emoji, atras: t.atras,
            accent: t.accent, cardBg: t.cardBg, ink: t.ink, pageInk: t.pageInk, detalle: t.detalle || null,
            marca: t.marca, texto: t.texto || "", forma: t.forma, banda: t.banda, modo: t.modo, doble: t.doble, cifras: t.cifras, barras: t.barras,
            abierto: t.abierto !== false, google: t.google || "acento", logoImagen: logoImagenDe(t), logoAncho: logoAnchoDe(t), fondoFoto: fotoDe(t),
          },
          contacto: d.contacto,
          ...(esCupon
            ? { premio: d.premio }
            : d.cartillas
              ? { cartillas: d.cartillas.map(({ nombre, marca, meta, premio, modo, forma }) => ({ nombre, marca, meta, premio, modo, forma })) }
              : { cartillas: null, cartillasAparcadas: d.cartillasAparcadas, meta: d.meta, premio: d.premio }),
          ...(pantallaCompleta && !esCupon ? { poster: d.poster ?? null } : {}),
          // Acotado a la meta que se guarda: si bajó, el regalo ya no cabría.
          ...(esCupon ? {} : { regalo }),
        }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "No se pudo guardar");
      onGuardado(data);
    } catch (e) {
      setError(String(e?.message || e));
    } finally {
      setGuardando(false);
    }
  }

  const kit = kitDe(slug);
  // De la banda a la pantalla completa y vuelta. Vuelve el que había; el primero, el de partida.
  const ponPantalla = (entera) => setD((p) => {
    if (p.poster) ultimoDiseno.current = p.poster;
    return { ...p, poster: entera ? ultimoDiseno.current || { diseno: CLASICAS.sellos.diseno, paleta: "marca" } : null };
  });
  const entero = Boolean(pantallaCompleta && !esCupon && d.poster);
  const ctx = { pantallaCompleta, entero, ponPantalla, guardadas: miniaturas, d, set, setTema, setCartilla, ponCuenta, plantilla, esCupon, slug, elegida: cual, setElegida: setCual, aCuantas, inicial, estado, kit, cliente };
  // Con las dos clases de tarjeta, «Puntos» es más que cómo se cuentan: ahí se elige cuál.
  const pestanas = PESTANAS.map(([id, nombre]) => [id, esCupon ? ({ premios: "Descuento", puntos: "Dibujo" }[id] || nombre) : id === "puntos" && pantallaCompleta ? "Estilo" : nombre]);
  const seccionActiva = activo ? seccionDe(activo.clave) : null;
  // En los primeros pasos, sin nada que guardar, el botón confirma el diseño tal cual.
  const confirma = Boolean(onConfirmarDiseno) && !cambiado;

  // Los dos recuadros de debajo de la tarjeta de Apple. En el móvil la tarjeta va recortada: salen bajo ella.
  const casillas = recuadros(d.contacto.botones ? d.contacto : vista.contacto, entero);
  const casilla = /^boton/.test(pestana) ? Number(pestana.slice(-1)) - 1 : null;
  const losBotones = <BotonesBajoTarjeta recuadros={casillas} activo={casilla} onElegir={(i) => abrir(`apple.boton${i + 1}`)} />;

  const tarjetaDe = (plataforma) => (
    <PaseVista
      negocio={vista}
      cliente={cliente}
      qrTexto={`${origin}/w/${cliente.serial}`}
      estado={estadoVista}
      onCampo={abrir}
      campoActivo={activo?.clave || null}
      plataforma={plataforma}
      botones={disposicion === "movil" ? null : losBotones}
    />
  );

  return (
    <div style={capa} role="dialog" aria-modal="true" aria-label="Editar tarjeta">
      <style>{CSS}</style>
      <header style={barra}>
        <strong className="ed-titulo" style={{ flex: 1, minWidth: 0, fontSize: 16 }}>Editar tarjeta</strong>
        {cambiado && <button type="button" onClick={() => { setD(deInicio); setActivo(null); }} style={chip}>Deshacer todo</button>}
        <button type="button" onClick={salir} style={botonSecundario}>Cancelar</button>
        <button type="button" onClick={confirma ? onConfirmarDiseno : guardar} disabled={(!listo && !confirma) || guardando} data-uso="Editor: Guardar" aria-busy={guardando || undefined} title={contactoLimpio.error || undefined}
          style={{ ...botonPrimario(d.tema.accent), opacity: listo || confirma ? 1 : 0.5, cursor: listo || confirma ? "pointer" : "default" }}>
          {guardando ? "Guardando…" : confirma ? "Confirmar diseño" : "Guardar"}
        </button>
      </header>
      {error && <div style={{ background: C.malFondo, color: C.mal, padding: "8px 16px", fontSize: 14 }}>{error}</div>}

      {/* La tarjeta a un lado y, al otro, cinco pestañas con pocas opciones cada una (como
          «Diseña tu tarjeta» de la web). Tocar un trozo de la tarjeta lleva a su pestaña. */}
      <div className="ed2-cuerpo">
        <section className={`ed2-vista${entera ? " ed2-entera" : ""}`} aria-label="Así queda">
          {disposicion === "doble" ? ["apple", "google"].map((pl) => (
            <div key={pl} style={{ minWidth: 0, width: 330 }}>
              <div style={rotuloTel}>{pl === "apple" ? "iPhone · Apple Wallet" : "Android · Google Wallet"}</div>
              {tarjetaDe(pl)}
            </div>
          )) : <div style={{ minWidth: 0, width: "min(340px, 100%)" }}>{tarjetaDe(null)}</div>}
          <button type="button" className="ed2-ver" onClick={() => setEntera((v) => !v)} style={chip}>{entera ? "Encoger" : "Ver entera"}</button>
        </section>

        <section className="ed2-controles">
          {disposicion === "movil" && <div style={{ margin: "-8px 0 14px" }}>{losBotones}</div>}
          <div role="tablist" aria-label="Qué cambiar" className="ed2-pestanas" style={{ "--n": pestanas.length, "--i": Math.max(0, pestanas.findIndex(([id]) => id === pestana)) }}>
            {casilla === null && <span className="ed2-pildora" aria-hidden />}
            {pestanas.map(([id, nombre]) => (
              <button key={id} type="button" role="tab" aria-selected={pestana === id} onPointerEnter={id === "puntos" ? adelantar : undefined} onClick={() => { setPestana(id); setActivo(null); apuntarUso(`Editor: ${id}`); }}>{nombre}</button>
            ))}
          </div>
          <div key={pestana} className="ed2-panel" role="tabpanel">
            {pestana === "premios" && <PanelPremios {...ctx} />}
            {pestana === "puntos" && <PanelPuntos {...ctx} />}
            {pestana === "color" && (entero ? <ColoresDeCartilla {...ctx} /> : <PanelColor {...ctx} />)}
            {pestana === "marca" && (
              <>
                <Nombre d={d} set={set} />
                <Apartado titulo="Logo"><PanelLogo {...ctx} /></Apartado>
              </>
            )}
            {casilla !== null && (
              <PanelBoton boton={casillas[casilla]} numero={casilla + 1} telefono={d.contacto.telefono}
                onChange={(b) => set("contacto", { ...d.contacto, botones: casillas.map((c, i) => (i === casilla ? b : c)) })} />
            )}
            {pestana === "mas" && (
              <>
                {["promo", "contador", "resena", "amigos", "fijo"].includes(seccionActiva) && <Seccion cual={seccionActiva} clave={activo.clave} {...ctx} />}
                {!entero && <Apartado titulo="«Abierto ahora»"><PanelEstado d={d} setTema={setTema} estado={estado} slug={slug} /></Apartado>}
                <Apartado titulo="La información de la tarjeta" texto="Lo que lee el cliente al tocar la (i) en el iPhone o al abrir los detalles en Android.">
                  <Seccion cual="reverso" {...ctx} />
                  <Seccion cual="contacto" {...ctx} />
                </Apartado>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

// Las pestañas, en el orden en que se piensa una tarjeta: qué se gana, cómo se cuenta, de
// qué color, de quién es. «Más» es lo que se pone una vez.
const PESTANAS = [["premios", "Premios"], ["puntos", "Puntos"], ["color", "Color"], ["marca", "Marca"], ["mas", "Más"]];
/** A qué pestaña lleva cada trozo de la tarjeta (las secciones de `seccionDe`). */
const PESTANA_DE = { colores: "color", logo: "marca", nombre: "marca", sellos: "puntos", premio: "premios", boton1: "boton1", boton2: "boton2" };

/** Lo que se guarda: para saber si hay algo que guardar. */
const lo = (n) => ({ nombre: n.nombre, meta: n.meta, premio: n.premio, cartillas: n.cartillas, tema: n.tema, contacto: n.contacto, regalo: regaloValido(n.regalo, n.meta), poster: n.poster ?? null });

// ------------------------------------------------------------ las secciones
export function Seccion(props) {
  const { cual: seccion, clave, d, set, setTema, plantilla, esCupon, slug, estado } = props;
  const t = d.tema;

  if (seccion === "logo") return <PanelLogo {...props} />;
  if (seccion === "estado") return <PanelEstado d={d} setTema={setTema} estado={estado} slug={slug} />;

  if (seccion === "nombre") {
    return (
      <>
        <Nombre d={d} set={set} />
        <Color titulo="Color del texto (Apple)" valor={t.ink} onChange={(v) => setTema("ink", v)}
          ayuda="En Google el texto lo pone Google, blanco o negro según el fondo." />
      </>
    );
  }

  if (seccion === "premio") {
    if (d.cartillas) {
      return (
        <>
          {d.cartillas.map((c, i) => (
            <div key={i} style={{ marginTop: i ? 14 : 4 }}>
              <label style={{ ...etiqueta, marginTop: 0 }}>Premio · {c.nombre}</label>
              <input value={c.premio} maxLength={64} onChange={(e) => props.setCartilla(i, "premio", e.target.value)} style={campo} />
              <label style={etiqueta}>Puntos para conseguirlo</label>
              <Numero valor={c.meta} max={20} onChange={(v) => props.setCartilla(i, "meta", v)} />
            </div>
          ))}
        </>
      );
    }
    return (
      <>
        <label style={{ ...etiqueta, marginTop: 4 }}>{esCupon ? "Descuento" : "Qué se lleva el cliente"}</label>
        <input value={d.premio} maxLength={128} onChange={(e) => set("premio", e.target.value)}
          placeholder={esCupon ? "20% en la tarta" : "café gratis"} style={campo} />
        {!esCupon && (
          <>
            <label style={etiqueta}>Puntos para conseguirlo</label>
            <Numero valor={d.meta} max={50} onChange={(v) => set("meta", v)} />
          </>
        )}
      </>
    );
  }

  if (seccion === "reverso") {
    return (
      <>
        <label style={{ ...etiqueta, marginTop: 4 }}>Cómo funciona</label>
        <textarea value={t.atras || ""} maxLength={200} rows={4} onChange={(e) => setTema("atras", e.target.value)}
          style={{ ...campo, resize: "vertical", fontFamily: "inherit" }} />
        <p style={{ ...ayuda, textAlign: "right" }}>{(t.atras || "").length}/200</p>
      </>
    );
  }

  if (seccion === "contacto") {
    const { error } = normalizarContacto(d.contacto);
    const poner = (k, v) => set("contacto", { ...d.contacto, [k]: v });
    return (
      <>
        <label style={etiqueta}>Teléfono</label>
        <input value={d.contacto.telefono} onChange={(e) => poner("telefono", e.target.value)} inputMode="tel" placeholder="+34 960 00 00 00" maxLength={20} style={campo} />
        <label style={etiqueta}>Web</label>
        <input value={d.contacto.web} onChange={(e) => poner("web", e.target.value)} inputMode="url" placeholder="latienda.es" maxLength={120} style={campo} />
        <label style={etiqueta}>Instagram</label>
        <input value={d.contacto.instagram} onChange={(e) => poner("instagram", e.target.value)} placeholder="@latienda" maxLength={60} style={campo} />
        {error && <p style={{ ...ayuda, color: C.mal }}>{error}</p>}
      </>
    );
  }

  if (seccion === "promo") {
    return (
      <p style={ayuda}>
        Los mensajes se escriben en{" "}
        <a href={`/${slug}/avisos`} style={{ color: d.tema.accent, fontWeight: 600 }}>Avisos</a>.
      </p>
    );
  }

  if (seccion === "resena" || seccion === "amigos") {
    const [texto, sitio, donde] = seccion === "resena" ? ["El enlace de tus reseñas se pone en", "avisos", "Avisos"] : ["Las invitaciones se encienden en", "ajustes", "Ajustes"];
    return (
      <p style={ayuda}>
        {texto}{" "}
        <a href={`/${slug}/${sitio}`} style={{ color: d.tema.accent, fontWeight: 600 }}>{donde}</a>.
      </p>
    );
  }

  if (seccion === "contador") {
    return (
      <>
        <Color titulo="Color de las etiquetas" valor={colorDelPase(t)} onChange={colorDelPaseA(t, setTema)} />
      </>
    );
  }

  void clave;
  return (
    <p style={ayuda}>
      Esto lo pone la tarjeta sola: es de cada cliente.
    </p>
  );
}

// ------------------------------------------------------------- colores
/**
 * Cambiar "el color del logo, los sellos y las etiquetas": el de detalles si la
 * tarjeta lo tiene aparte; si no, el de la tienda, como siempre.
 */
const colorDelPaseA = (t, setTema) => (v) => setTema(t.detalle ? "detalle" : "accent", v);

// Las plantillas («Cafetería», «Club de socios»…) ya no se ofrecen (18-12-2026, lo pidió Víctor:
// eran lo peor del editor). En su sitio, las paletas de «Diseña tu tarjeta» (/home/tarjeta): un
// toque pone fondo, texto y color de la tienda que se leen bien juntos. Los diseños del kit de
// marca de una tienda siguen arriba, y los colores sueltos, plegados para quien los busque.
/** Pone en el tema una de las PALETAS de la web. */
export const ponerPaleta = (setTema, p) => { setTema("cardBg", p.cardBg); setTema("ink", p.ink); setTema("accent", p.accent); setTema("detalle", p.detalle || null); };

/** Las PALETAS de la web, a un toque. `apagadas`: la tarjeta va ahora con otros colores (los de un diseño). */
export function Paletas({ t, alElegir, apagadas = false }) {
  const igual = (x, y) => String(x || "").toLowerCase() === String(y || "").toLowerCase();
  return (
    <div role="radiogroup" aria-label="Color de la tarjeta" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(44px, 1fr))", gap: 8 }}>
      {PALETAS.map((p) => {
        const puesta = !apagadas && igual(t.cardBg, p.cardBg) && igual(t.accent, p.accent);
        return (
          <button key={p.id} type="button" role="radio" aria-checked={puesta} aria-label={p.nombre} title={p.nombre} onClick={() => alElegir(p)} className="ed2-color"
            style={{ background: p.cardBg, color: p.ink, boxShadow: puesta ? `0 0 0 2px ${C.fondo}, 0 0 0 4px ${C.texto}` : `inset 0 0 0 1px ${C.bordeFuerte}` }}>
            {puesta ? "✓" : ""}
          </button>
        );
      })}
    </div>
  );
}

function PanelColor({ d, setTema, plantilla, kit, slug, cliente }) {
  const t = d.tema;
  const { lista } = useContext(Propios);
  const google = t.google || "acento";
  const fondoG = fondoGoogle(t);
  const aparte = Boolean(t.detalle);
  const poner = (p) => ponerPaleta(setTema, p);
  return (
    <>
      {kit && (
        <Apartado titulo="Tus diseños" sinRaya>
          <DisenosDeMarca d={d} slug={slug} cliente={cliente} plantilla={plantilla} />
        </Apartado>
      )}
      <Apartado titulo="Color" sinRaya={!kit}>
        <Paletas t={t} alElegir={poner} />
        <details className="ed2-plegado">
          <summary>Elegir cada color</summary>
          <Color titulo="Fondo" valor={t.cardBg} onChange={(v) => setTema("cardBg", v)} />
          <Color titulo="Texto" valor={t.ink} onChange={(v) => setTema("ink", v)} />
          <Legible fondo={t.cardBg} texto={t.ink} accent={colorDelPase(t)} onArreglar={(v) => setTema("ink", v)} />
          <label style={{ ...etiqueta, display: "flex", alignItems: "center", gap: 8 }}>
            Color de la tienda
            <Info etiqueta="Dónde se usa">Los botones de la caja y de tus pantallas. También el logo, los puntos y las etiquetas de la tarjeta, salvo que les des otro.</Info>
          </label>
          <ColorSolo titulo="Color de la tienda" valor={t.accent} onChange={(v) => setTema("accent", v)} />
          <label style={etiqueta}>Logo, puntos y etiquetas</label>
          <Segmentos
            valor={aparte ? "otro" : "tienda"}
            opciones={[["tienda", "El de la tienda"], ["otro", "Otro"]]}
            onChange={(v) => setTema("detalle", v === "otro" ? t.detalle || t.accent : null)}
          />
          {aparte && <ColorSolo titulo="Color del logo, los puntos y las etiquetas" valor={t.detalle} onChange={(v) => setTema("detalle", v)} />}
        </details>
      </Apartado>

      <Apartado titulo="Fondo de los puntos">
        <FondoBanda t={conIconos(t, lista)} setTema={setTema} />
      </Apartado>

      <Apartado titulo="En Google Wallet" texto="Google solo deja elegir el fondo: el texto lo pone él, en blanco o negro. Por eso las dos tarjetas pueden no verse del mismo color.">
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ width: 54, height: 34, borderRadius: 8, background: fondoG, border: `1px solid ${C.borde}`, display: "grid", placeItems: "center", color: textoSobre(fondoG), fontSize: 12, fontWeight: 700, flexShrink: 0 }}>Aa</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <Segmentos
              valor={/^#/.test(google) ? "otro" : google}
              opciones={[["acento", "El de la tienda"], ["tarjeta", "Como Apple"], ["otro", "Otro"]]}
              onChange={(v) => setTema("google", v === "otro" ? (/^#/.test(google) ? google : t.accent) : v)}
            />
          </div>
        </div>
        {/^#/.test(google) && <ColorSolo titulo="Color del fondo en Google" valor={google} onChange={(v) => setTema("google", v)} />}
      </Apartado>
    </>
  );
}

/** Un selector de color sin su etiqueta (la lleva encima quien lo usa). */
export function ColorSolo(props) {
  return <div className="ed2-sin-etiqueta"><Color {...props} /></div>;
}

// ---------------------------------------------------------------- logo
// `soloImagen`: la tarjeta de los tipos nuevos dibuja SIEMPRE el icono, también con logo subido
// (EditorPrograma lo elige aparte), así que aquí solo va la imagen y se quita con su botón.
export function PanelLogo({ clave, d, set, setTema, kit, soloImagen = false }) {
  const t = d.tema;
  const { lista, setLista, slug } = useContext(Propios);
  const imagen = logoImagenDe(t);
  const ancho = logoAnchoDe(t);
  const { encuadrar, ventana } = useEncuadre(t, d.nombre);
  // «Subiendo…» solo mientras sube de verdad, no mientras se encuadra.
  const ocupado = (que, f) => async (...a) => { setSubiendo(que); try { return await f(...a); } finally { setSubiendo(null); } };
  const [subiendo, setSubiendo] = useState(null);
  const [error, setError] = useState(null);
  const entradaLogo = useRef(null);
  const tc = conIconos(t, lista);

  // Encuadrada (un blob ya recortado, `e=1`) o, si el navegador no sabe abrirla, tal cual.
  async function mandarLogo(cuerpo, encuadrada) {
    const r = await fetch(`/api/logo?b=${slug}${encuadrada ? "&e=1" : ""}`, { method: "POST", headers: { "Content-Type": cuerpo.type || "image/png" }, body: cuerpo });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || "No se pudo subir");
    // Ancho: el de la cabecera, y lo cuadrado se queda. Cuadrado: el de siempre.
    const nuevo = data.logoAncho || data.logoImagen;
    if (data.logoAncho) setTema("logoAncho", data.logoAncho);
    else { setTema("logoImagen", data.logoImagen); setTema("logoAncho", null); }
    setLista((l) => ({ ...l, logos: [{ id: nuevo.id, opaco: Boolean(nuevo.opaco), ...(nuevo.ancho ? { ancho: nuevo.ancho } : {}) }, ...l.logos.filter((x) => x.id !== nuevo.id)] }));
  }

  async function subirLogo(fichero) {
    if (!fichero) return;
    if (entradaLogo.current) entradaLogo.current.value = "";
    setError(null);
    try {
      await encuadrar(fichero, "logo", ocupado("logo", (cuerpo) => mandarLogo(cuerpo, true)),
        ocupado("logo", async (f) => mandarLogo(await prepararImagen(f, { min: LOGO_MIN }), false)));
    } catch (e) {
      setError(String(e?.message || e));
    }
  }

  // Lo cuadrado (dibujo, icono o imagen) no quita el logo ancho: con él, es lo
  // que va donde hace falta un cuadrado. El ancho se quita con su botón.
  const elegirMarca = (m) => { setTema("marca", m); if (imagen) setTema("logoImagen", null); };

  return (
    <>
      {clave === "google.cabecera" && <Nombre d={d} set={set} />}
      {/* Arriba, SU imagen; debajo, un dibujo. Antes eran dos cajones con dos botones de subir
          («Imagen de logo» e «Icono propio») que nadie distinguía. */}
      <label style={{ ...etiqueta, marginTop: 4, display: "flex", alignItems: "center", gap: 8 }}>
        Tu imagen
        <Info etiqueta="Qué subir">Tu logo tal cual, cuadrado o a lo ancho, de al menos {LOGO_MIN} píxeles. {soloImagen
          ? "Va en el icono de los avisos, en Google Wallet y en tus pantallas. En la tarjeta del iPhone sale el dibujo de arriba."
          : "Los puntos siguen siendo un dibujo: se elige en Premios."}</Info>
      </label>
      <div style={rejilla(78)}>
        {lista.logos.map((l) => {
          if (l.ancho) {
            const logoAncho = { id: l.id, b: slug, ancho: l.ancho };
            return (
              <Tuyo key={l.id} tipo="logos" id={l.id} elegido={ancho?.id === l.id} onElegir={() => setTema("logoAncho", logoAncho)} rotulo="A lo ancho">
                <span style={{ height: 38, display: "grid", placeItems: "center", width: "100%" }}>
                  <LogoCabecera tema={{ ...t, logoAncho }} tam={Math.min(38, 70 / l.ancho)} />
                </span>
              </Tuyo>
            );
          }
          const temaLogo = { ...t, logoImagen: { id: l.id, b: slug, opaco: l.opaco } };
          return (
            <Tuyo key={l.id} tipo="logos" id={l.id} elegido={imagen?.id === l.id} onElegir={() => setTema("logoImagen", temaLogo.logoImagen)} rotulo="Tu logo">
              <LogoApple tema={temaLogo} tam={38} />
            </Tuyo>
          );
        })}
        <Subir onClick={() => entradaLogo.current?.click()} ocupado={subiendo === "logo"} texto={subiendo === "logo" ? "Subiendo…" : "Subir logo"} />
      </div>
      {!soloImagen && (
        <>
          <label style={etiqueta}>O un dibujo</label>
          <ElegirDibujo kit={kit} tema={{ ...tc, texto: t.texto || "AB" }} valor={imagen ? null : t.marca} onChange={elegirMarca} ancho={44} />
        </>
      )}
      <input ref={entradaLogo} type="file" accept="image/png,image/jpeg,image/webp,image/heic,image/heif" hidden onChange={(e) => subirLogo(e.target.files?.[0])} />
      {ventana}

      {ancho && (
        <div style={{ ...cajaSuave, marginTop: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <div style={{ textAlign: "center" }}>
              <LogoCabecera tema={t} tam={30} style={{ background: t.cardBg, padding: 6, borderRadius: 8, boxSizing: "content-box" }} />
              <div style={miniRotulo}>Apple</div>
            </div>
            <div style={{ textAlign: "center" }}>
              <span style={{ display: "block", background: fondoGoogle(t), padding: 6, borderRadius: 8 }}><LogoAnchoGoogle tema={t} alto={30} /></span>
              <div style={miniRotulo}>Google</div>
            </div>
            <div style={{ textAlign: "center" }}>
              <LogoApple tema={t} tam={30} style={{ background: t.cardBg, padding: 4, borderRadius: 8 }} />
              <div style={miniRotulo}>Cuadrado</div>
            </div>
            <Info etiqueta="Dónde va cada uno">A lo ancho va arriba en Apple (sin el nombre al lado: tu logo ya lo dice) y en Google en lugar del círculo. Donde hace falta un cuadrado (el icono de los avisos, la lista de Google) va el que elijas aquí.</Info>
          </div>
          <button type="button" onClick={() => setTema("logoAncho", null)} style={{ ...botonSecundario, marginTop: 8 }}>Quitar el logo ancho</button>
        </div>
      )}

      {imagen && (
        <div style={{ ...cajaSuave, marginTop: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ textAlign: "center" }}>
              <LogoApple tema={t} tam={40} style={{ background: t.cardBg, padding: 4, borderRadius: 8 }} />
              <div style={miniRotulo}>Apple</div>
            </div>
            <div style={{ textAlign: "center" }}>
              <LogoGoogle tema={t} tam={48} />
              <div style={miniRotulo}>Google</div>
            </div>
            <Info etiqueta="Cómo se coloca">{imagen.opaco
              ? "Es cuadrada y sin transparencias: en Google y en el icono va a sangre (Google la recorta en círculo)."
              : "Tiene transparencias: va centrada sobre el fondo de la tarjeta, con aire alrededor."}</Info>
          </div>
          {soloImagen && <button type="button" onClick={() => setTema("logoImagen", null)} style={{ ...botonSecundario, marginTop: 8 }}>Quitar tu logo</button>}
        </div>
      )}
      {error && <p style={{ ...ayuda, color: C.mal }}>{error}</p>}

      {!soloImagen && !imagen && t.marca === "texto" && (
        <>
          <label style={etiqueta}>Letras o números</label>
          <input value={t.texto || ""} onChange={(e) => setTema("texto", e.target.value.toUpperCase().slice(0, 4))}
            placeholder="68" title="Hasta cuatro, sin tildes" style={{ ...campo, letterSpacing: 2 }} maxLength={4} />
                  </>
      )}
      
    </>
  );
}

/**
 * Sube algo a «Tuyos» (/api/propios) y deja la lista al día.
 * @returns {Promise<string>} el id de lo subido
 */
async function subirPropio(slug, tipo, fichero, setLista, nombreFichero = null) {
  // Con nombre aparte, `fichero` ya viene encuadrado (un blob listo): tal cual.
  const cuerpo = nombreFichero != null
    ? fichero
    : tipo === "fondos"
      ? await prepararImagen(fichero, { min: 600, lado: 2000, formato: "image/jpeg" })
      : await prepararImagen(fichero, { min: 64 });
  const nombre = encodeURIComponent(String(nombreFichero ?? fichero.name ?? "").slice(0, 40));
  const r = await fetch(`/api/propios?b=${slug}&tipo=${tipo}&nombre=${nombre}`, { method: "POST", headers: { "Content-Type": cuerpo.type || "image/png" }, body: cuerpo });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || "No se pudo subir");
  const { id, ...lista } = data;
  setLista(lista);
  return id;
}

/** Una pieza de «Tuyos»: se elige tocándola; lo subido se puede quitar de la lista (si no está puesto). */
function Tuyo({ tipo, id, elegido, onElegir, rotulo, children, compacto = false }) {
  const { setLista, slug } = useContext(Propios);
  const [error, setError] = useState(null);
  async function quitar(e) {
    e.stopPropagation();
    if (!(await confirmar({ titulo: "¿Quitarlo de «Tuyos»?", texto: "Si lo quieres otra vez, tendrás que subirlo.", si: "Quitarlo", peligro: true }))) return;
    const r = await fetch(`/api/propios?b=${slug}&tipo=${tipo}&id=${id}`, { method: "DELETE" });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) return setError(data.error || "No se pudo quitar");
    setLista(data);
  }
  return (
    <div style={{ position: "relative", minWidth: 0 }}>
      <button type="button" onClick={onElegir} aria-pressed={elegido} title={error || rotulo} aria-label={compacto ? rotulo : undefined}
        style={{ ...opcion(elegido), width: "100%", ...(compacto ? { padding: 4, justifyContent: "center", height: 46 } : null) }}>
        {children}
        {!compacto && <span style={{ fontSize: 11, lineHeight: 1.2, color: elegido ? C.texto : C.suave, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "100%" }}>{error || rotulo}</span>}
      </button>
      {tipo && !elegido && (
        <button type="button" onClick={quitar} aria-label={`Quitar ${rotulo}`} style={quitarTuyo}>×</button>
      )}
    </div>
  );
}

function Subir({ onClick, texto, ocupado = false }) {
  return (
    <button type="button" onClick={onClick} disabled={ocupado} aria-busy={ocupado || undefined}
      style={{ ...opcion(false), border: `2px dashed ${C.bordeFuerte}`, background: C.panel }}>
      <span style={{ height: 38, display: "grid", placeItems: "center", fontSize: 26, color: C.suave }}>{ocupado ? <span className="giro" /> : "+"}</span>
      <span style={{ fontSize: 11, lineHeight: 1.2, color: C.suave }}>{texto}</span>
    </button>
  );
}

const MINIMOS = { logo: LOGO_MIN, icono: 64, foto: 600 };

/**
 * Subir con encuadre (Encuadre.js): `encuadrar(fichero, tipo, subir, sinEncuadre)`
 * abre la ventana y espera a que se use o se cancele. `subir(blob, info)` manda lo
 * encuadrado (si falla, el error sale en la ventana y se puede reintentar). Si el
 * navegador no sabe abrir la imagen (HEIC en algunos), `sinEncuadre(fichero)`: como antes.
 */
function useEncuadre(tema, nombre) {
  const [abierto, setAbierto] = useState(null);
  async function encuadrar(fichero, tipo, subir, sinEncuadre) {
    const imagen = await abrirImagen(fichero);
    if (!imagen) return sinEncuadre(fichero);
    const min = MINIMOS[tipo];
    const lado = tipo === "foto" ? imagen.width : Math.max(imagen.width, imagen.height);
    if (lado < min) {
      throw new Error(`La imagen es muy pequeña (${imagen.width}×${imagen.height}). Hace falta al menos ${min} píxeles${tipo === "foto" ? " de ancho" : " de lado"}.`);
    }
    return new Promise((fin) => setAbierto({ imagen, tipo, subir, fin }));
  }
  const ventana = abierto && (
    <Encuadre
      imagen={abierto.imagen}
      tipo={abierto.tipo}
      tema={tema}
      nombre={nombre}
      onListo={async (blob, info) => { await abierto.subir(blob, info); setAbierto(null); abierto.fin(); }}
      onCancelar={() => { setAbierto(null); abierto.fin(); }}
    />
  );
  return { encuadrar, ventana };
}

/**
 * La foto del móvil puede pesar 8 MB y venir tumbada: aquí se gira según su
 * EXIF y se reduce a 1024 px antes de subirla (en PNG, para no perder la
 * transparencia). Si el navegador no sabe abrirla (HEIC en algunos), va tal cual
 * y que decida el servidor.
 */
async function prepararImagen(fichero, { min = LOGO_MIN, lado = 1024, formato = "image/png" } = {}) {
  let bmp;
  try {
    bmp = await createImageBitmap(fichero, { imageOrientation: "from-image" });
  } catch {
    if (fichero.size > 4 * 1024 * 1024) throw new Error("Esa imagen no se puede abrir aquí y pesa más de 4 MB. Prueba con un PNG o un JPG.");
    return fichero;
  }
  if (Math.max(bmp.width, bmp.height) < min) {
    throw new Error(`La imagen es muy pequeña (${bmp.width}×${bmp.height}). Hace falta al menos ${min} píxeles de lado.`);
  }
  const k = Math.min(1, lado / Math.max(bmp.width, bmp.height));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.round(bmp.width * k);
  lienzo.height = Math.round(bmp.height * k);
  lienzo.getContext("2d").drawImage(bmp, 0, 0, lienzo.width, lienzo.height);
  // Las fotos en JPG: un PNG de 2000 px pasaría de los 4 MB que admite el servidor.
  return new Promise((ok, mal) => lienzo.toBlob((b) => (b ? ok(b) : mal(new Error("No se pudo preparar la imagen"))), formato, 0.9));
}

// -------------------------------------------------------------- sellos
function PanelPremios(props) {
  const { d, set, setCartilla, esCupon, elegida, setElegida, aCuantas, inicial, slug } = props;
  const t = d.tema;
  const { lista } = useContext(Propios);
  const tc = conIconos(t, lista);

  if (esCupon) {
    return (
      <>
        <label style={{ ...etiqueta, marginTop: 4 }}>Descuento</label>
        <input value={d.premio} maxLength={128} onChange={(e) => set("premio", e.target.value)} placeholder="20% en la tarta" style={campo} />
      </>
    );
  }

  // Lo que el cliente va llenando: una lista de cartillas, cada una con su premio.
  // Se piensa en este orden: QUÉ se gana (cartillas), y luego CÓMO se ve la banda.
  const varias = Boolean(d.cartillas);
  const cuantas = d.cartillas?.length || 1;
  const i = Math.min(elegida, cuantas - 1);
  // -1: todas plegadas (tocar la abierta la cierra).
  // Con una sola, su cartilla es la tienda: meta, premio y el dibujo del tema.
  const filas = varias ? d.cartillas : [{ nombre: null, meta: d.meta, premio: d.premio, marca: t.marca }];
  // La que volvería al añadir otra (aparcada antes, con los puntos de cada cliente).
  const vuelve = cuantas < 3 ? d.cartillasAparcadas?.[cuantas] : null;

  return (
    <>
      <Apartado titulo={varias ? "Tus premios" : "Tu premio"} sinRaya
        texto="Cada premio se consigue juntando sus puntos. Puedes tener hasta tres a la vez (por ejemplo, cafés y cookies).">
        <div style={{ display: "grid", gap: 8 }}>
          {filas.map((c, j) => {
            const abierta = j === i;
            const ultima = varias && j === cuantas - 1;
            return (
              <div key={j} style={tarjetaCartilla(abierta)}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <button type="button" onClick={() => setElegida(abierta ? -1 : j)} aria-expanded={abierta} style={cabeceraCartilla}>
                    <img src={comoDataUri(vistaMarca(tc, c.marca))} alt="" style={{ width: 30, height: 30, objectFit: "contain", flexShrink: 0 }} />
                    <span style={{ minWidth: 0, flex: 1 }}>
                      <span style={{ display: "block", fontWeight: 650, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {varias ? c.nombre || `Cartilla ${j + 1}` : "Puntos"}
                      </span>
                      <span style={{ display: "block", fontSize: 12, color: C.suave, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {c.meta} puntos → {c.premio || "sin premio"}
                      </span>
                    </span>
                    <span aria-hidden style={{ color: C.tenue, fontSize: 12 }}>{abierta ? "▲" : "▼"}</span>
                  </button>
                  {ultima && (
                    <button type="button" onClick={() => aCuantas(cuantas - 1)} style={quitarCartilla} aria-label={`Quitar ${c.nombre}`}>Quitar</button>
                  )}
                </div>
                {abierta && (
                  <div style={{ padding: "2px 12px 14px" }}>
                    {varias && (
                      <>
                        <label style={{ ...etiqueta, marginTop: 4 }}>Nombre</label>
                        <input value={c.nombre} maxLength={24} onChange={(e) => setCartilla(j, "nombre", e.target.value)} placeholder="Cafés" style={campo} />
                      </>
                    )}
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
                      <div style={{ flex: "1 1 150px", minWidth: 0 }}>
                        <label style={{ ...etiqueta, marginTop: varias ? undefined : 4 }}>Premio</label>
                        <input value={c.premio} maxLength={varias ? 64 : 128} placeholder="café gratis"
                          onChange={(e) => (varias ? setCartilla(j, "premio", e.target.value) : set("premio", e.target.value))} style={campo} />
                      </div>
                      <div style={{ flex: "0 0 auto" }}>
                        <label style={{ ...etiqueta, marginTop: varias ? undefined : 4 }}>Puntos para el premio</label>
                        <Numero valor={c.meta} max={varias ? 20 : 50} onChange={(v) => (varias ? setCartilla(j, "meta", v) : set("meta", v))} />
                      </div>
                    </div>
                    {j === 0 && <RegaloAlEmpezar d={d} set={set} setCartilla={setCartilla} inicial={inicial} varias={varias} />}
                    <DibujoDeCartilla {...props} tc={tc} j={j} />
                  </div>
                )}
              </div>
            );
          })}
          {cuantas < 3 && (
            <button type="button" onClick={() => { aCuantas(cuantas + 1); setElegida(cuantas); }} style={anadirCartilla}>
              {vuelve ? `+ Volver a poner «${vuelve.nombre}» (con sus puntos)` : "+ Añadir otro premio"}
            </button>
          )}
        </div>
        <AvisoCartillas d={d} inicial={inicial} slug={slug} />
      </Apartado>

    </>
  );
}

// Cómo se cuentan: los seis de «Diseña tu tarjeta» y la pizza, cada uno pintado con la banda de
// verdad de esta tienda. Antes eran familias con variantes: dos niveles para elegir una cosa.
const MODOS_OFRECIDOS = ["relleno", "casillas", "anillos", "porciones", "barra", "cifra", "pizza"];
const NOMBRE_MODO = { relleno: "Se llena", casillas: "Casillas", anillos: "Un aro", porciones: "Porciones", barra: "Una barra", cifra: "La cifra", pizza: "Pizza" };
// De las cinco casillas, dos: el rombo y el hexágono casi no se distinguían y el cuadrado
// recto desentonaba. Quien tenga otra guardada la sigue viendo (y elegida).
const FORMAS_OFRECIDAS = ["circulo", "redondeado"];
// Fondos: liso y degradado. Las rayas y el oscuro (con su franja a la izquierda) quedaban
// mal; como las formas, lo guardado se sigue pintando y sale aquí mientras esté puesto.
const BANDAS_OFRECIDAS = ["clara", "degradado"];
const conLaPuesta = (lista, puesta, todas) => (puesta && !lista.includes(puesta) && todas.includes(puesta) ? [...lista, puesta] : lista);

/**
 * Las dos clases de tarjeta (lib/poster/especiales.js). La clásica se cambia pieza a pieza; la
 * especial ya está dibujada: se elige cuál y nada más. Y la que no está, se pide.
 */
function PanelPuntos(props) {
  const { d, esCupon, pantallaCompleta, entero, ponPantalla } = props;
  if (esCupon || !pantallaCompleta) return <PuntosEnLaBanda {...props} />;
  return (
    <>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <Segmentos valor={entero ? "especial" : "clasica"} opciones={[["clasica", "Clásica"], ["especial", "Especial"]]} fuerte accent={d.tema.accent}
            onChange={(v) => { ponPantalla(v === "especial"); apuntarUso(`Editor: ${v === "especial" ? "especial" : "clásica"}`); }} />
        </div>
        <Info etiqueta="Clásica o especial">La clásica la cambias pieza a pieza. Las especiales ya están dibujadas: eliges una y sale con tu nombre, tu icono y tu premio. Ocupan la tarjeta entera en los iPhone con iOS 27; en los de antes, el mismo dibujo va en la banda.</Info>
      </div>
      {entero ? <DisenosDeCartilla {...props} /> : <PuntosEnLaBanda {...props} />}
      <AMedida de={d.nombre} plan={d.planBase} className="ed2-medida" clic="Editor: a medida" />
    </>
  );
}

function PuntosEnLaBanda(props) {
  const { d, setTema, ponCuenta, esCupon, kit } = props;
  const t = d.tema;
  const { lista } = useContext(Propios);
  const tc = conIconos(t, lista);

  if (esCupon) {
    return (
      <>
        <label style={{ ...etiqueta, marginTop: 4 }}>Dibujo de la banda</label>
        <ElegirDibujo kit={kit} tema={tc} valor={t.marca} onChange={(m) => setTema("marca", m)} ancho={78} />
      </>
    );
  }

  const varias = Boolean(d.cartillas);
  const c = varias ? d.cartillas[0] : null;
  const modo = resolverModo(varias ? modoDeCartilla(t, c) : t.modo) || "casillas";
  const forma = (varias ? c.forma || t.forma : t.forma) || "circulo";
  const temaDe = varias ? { ...tc, marca: c.marca, modo, forma } : tc;
  const meta = varias ? c.meta : d.meta;
  const enFilas = (m) => ["casillas", "barra"].includes(m);
  const vista = (m) => (varias
    ? vistaDoble({ ...tc, doble: enFilas(m) ? "filas" : "lados" }, enFilas(m) ? "filas" : "lados", d.cartillas.map((x) => ({ ...x, modo: m })))
    : vistaModo(temaDe, m, meta));
  const vistaBarras = (barras) => vistaDoble({ ...tc, barras }, "filas", d.cartillas.map((x) => ({ ...x, modo: "barra" })));
  const porDefecto = varias && piezasDeTema(t).doble === "lados" && d.cartillas.every((x) => modoDeCartilla(t, x) === "relleno") ? "normales" : "cuadradas";
  return (
    <>
      <Opciones opciones={conLaPuesta(MODOS_OFRECIDOS, modo, MODOS_OFRECIDOS)} valor={modo} rotulos={NOMBRE_MODO} vista={vista} onChange={(m) => ponCuenta("modo", m)} ancho={132} />
      {modo === "casillas" && (
        <>
          <label style={etiqueta}>Casilla</label>
          <Opciones opciones={conLaPuesta(FORMAS_OFRECIDAS, forma, FORMAS)} valor={forma} rotulos={ROTULO} vista={(x) => vistaForma(t, x)} onChange={(x) => ponCuenta("forma", x)} ancho={92} />
        </>
      )}
      {varias && modo === "barra" && (
        <>
          <label style={etiqueta}>Estilo de las barras</label>
          <Opciones opciones={BARRAS} valor={barrasDe(t)} rotulos={ROTULO_BARRAS} vista={vistaBarras} onChange={(v) => setTema("barras", v)} ancho={132} />
        </>
      )}
      {modo !== "casillas" && (
        <>
          <label style={etiqueta}>Números</label>
          <Segmentos valor={cifrasDe(t, porDefecto)} opciones={[["gruesas", "Gruesos"], ["normales", "Normales"], ["cuadradas", "Cuadrados"]]} onChange={(v) => setTema("cifras", v)} />
        </>
      )}
    </>
  );
}

/**
 * Los puntos que la tienda regala a cada tarjeta nueva (lib/regalo.js). Solo la
 * primera cartilla. Se acota con la meta: el regalo nunca llena la cartilla.
 */
function RegaloAlEmpezar({ d, set, setCartilla, inicial, varias }) {
  const meta = d.meta;
  const regalo = regaloValido(d.regalo, meta);
  const maxMeta = varias ? 20 : 50;
  // Las visitas que costaba el premio al abrir el editor: lo que «seguir igual» conserva.
  const metaInicial = inicial.cartillas?.[0]?.meta ?? inicial.meta;
  const visitasAntes = metaInicial - regaloVigente(inicial);
  const metaIgual = visitasAntes + regalo;
  const puedeSubir = regalo > 0 && d.meta - regalo < visitasAntes && metaIgual <= maxMeta;
  // Con varias, la primera cartilla ES la meta de la tienda (setCartilla las mantiene juntas).
  const ponMeta = (v) => (varias ? setCartilla(0, "meta", v) : set("meta", v));

  return (
    <div style={{ marginTop: 4 }}>
      <label style={{ ...etiqueta, display: "flex", alignItems: "center", gap: 8 }}>
        Puntos de regalo al empezar
        <Info etiqueta="Para qué sirven">Con camino hecho, el cliente vuelve más. Con la misma meta el premio llega antes: súbela si quieres que cueste lo mismo. Vale para las tarjetas que se saquen a partir de ahora.</Info>
      </label>
      <Numero valor={regalo} min={0} max={regaloValido(MAX_REGALO, meta)} onChange={(v) => set("regalo", regaloValido(v, meta))} />
      {regalo > 0 && <p style={ayuda}>Un cliente nuevo empieza en {regalo}/{meta}.</p>}
      {puedeSubir && (
        <>
          <button type="button" onClick={() => ponMeta(metaIgual)} style={chip}>
            Que sigan siendo {visitasAntes} visitas: meta a {metaIgual}
          </button>
          <p style={{ ...ayuda, fontSize: 11.5 }}>Subir la meta también cuenta para quien ya tiene tarjeta.</p>
        </>
      )}
    </div>
  );
}

/** El dibujo de los puntos de UNA cartilla: lo único de cómo se ve que es suyo. */
function DibujoDeCartilla({ d, setTema, setCartilla, kit, tc, j }) {
  const varias = Boolean(d.cartillas);
  return (
    <>
      <label style={etiqueta}>Dibujo de cada punto</label>
      <ElegirDibujo key={j} kit={kit} tema={tc} valor={varias ? d.cartillas[j].marca : d.tema.marca}
        onChange={(m) => (varias ? setCartilla(j, "marca", m) : setTema("marca", m))} ancho={44} sinTexto={varias} />
    </>
  );
}

/** Un trozo del panel con su título: lo que separa «qué» de «cómo se ve». */
export function Apartado({ titulo, texto, sinRaya = false, children }) {
  return (
    <section style={sinRaya ? { marginTop: 2 } : { marginTop: 18, paddingTop: 14, borderTop: `1px solid ${C.borde}` }}>
      <h3 style={{ margin: "0 0 10px", fontSize: 14, fontWeight: 700, color: C.texto, display: "flex", alignItems: "center", gap: 8 }}>
        {titulo}
        {texto && <Info etiqueta={`Qué es «${titulo}»`}>{texto}</Info>}
      </h3>
      {children}
    </section>
  );
}

/** El dibujo de los sellos (o del cupón): los de todos o los tuyos (kit e iconos subidos). */
export function ElegirDibujo({ kit, tema, valor, onChange, ancho, sinTexto = false, compacto = false }) {
  const { lista, setLista, slug } = useContext(Propios);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState(null);
  const entrada = useRef(null);
  const tuyas = marcasTuyas(kit, lista);
  const { encuadrar, ventana } = useEncuadre(tema, "");

  async function subir(fichero) {
    if (!fichero) return;
    if (entrada.current) entrada.current.value = "";
    setError(null);
    const ocupado = (f) => async (...a) => { setSubiendo(true); try { return await f(...a); } finally { setSubiendo(false); } };
    try {
      await encuadrar(fichero, "icono", ocupado(async (cuerpo) => onChange(marcaDeIcono(await subirPropio(slug, "iconos", cuerpo, setLista, fichero.name)))),
        ocupado(async (f) => onChange(marcaDeIcono(await subirPropio(slug, "iconos", f, setLista)))));
    } catch (e) {
      setError(String(e?.message || e));
    }
  }

  // Una sola rejilla (18-12-2026): lo de la tienda delante, luego los de todos y, al final, el
  // «+» para subir el suyo. Antes eran dos cajones («Predeterminados» / «Tuyos») y dos páginas
  // que pasar con el dedo para elegir un icono.
  const deTodos = sinTexto ? PREDETERMINADAS.filter((m) => m !== "texto") : PREDETERMINADAS;
  return (
    <>
      <div style={rejilla(ancho)} className="ed2-iconos">
        {tuyas.map((m) => (
          <Tuyo key={m} compacto tipo={esMarcaPropia(m) ? "iconos" : null} id={idDeMarca(m)} elegido={valor === m} onElegir={() => onChange(m)}
            rotulo={ROTULO[m] || lista.iconos.find((x) => marcaDeIcono(x.id) === m)?.nombre || "Tu icono"}>
            <img src={comoDataUri(vistaMarca(tema, m))} alt="" style={miniaturaIcono} />
          </Tuyo>
        ))}
        {deTodos.map((m) => (
          <button key={m} type="button" onClick={() => onChange(m)} aria-pressed={m === valor} title={ROTULO[m] || m} aria-label={ROTULO[m] || m} style={{ ...opcion(m === valor), padding: 4, justifyContent: "center", height: 46 }}>
            <img src={comoDataUri(vistaMarca(tema, m))} alt="" style={miniaturaIcono} />
          </button>
        ))}
        {lista.iconos.length < MAX_PROPIOS.iconos && (
          <button type="button" onClick={() => entrada.current?.click()} disabled={subiendo} aria-busy={subiendo || undefined} title="Subir tu icono" aria-label="Subir tu icono"
            style={{ ...opcion(false), padding: 4, justifyContent: "center", height: 46, border: `2px dashed ${C.bordeFuerte}`, background: "transparent", color: C.suave }}>
            {subiendo ? <span className="giro" /> : <Icono nombre="mas" tam={20} grosor={2.2} />}
          </button>
        )}
      </div>
      <input ref={entrada} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden onChange={(e) => subir(e.target.files?.[0])} />
      {ventana}
      {error && <p style={{ ...ayuda, color: C.mal }}>{error}</p>}
    </>
  );
}

/** El fondo de la banda: los de siempre o una foto tuya, con un velo para que los sellos se lean. */
function FondoBanda({ t, setTema }) {
  const { lista, setLista, slug } = useContext(Propios);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState(null);
  const entrada = useRef(null);
  const foto = t.banda === "foto" ? fotoDe(t) : null;
  const ponerFoto = (id) => { setTema("fondoFoto", { id, b: slug }); setTema("banda", "foto"); };
  const { encuadrar, ventana } = useEncuadre(t, "");

  async function subir(fichero) {
    if (!fichero) return;
    if (entrada.current) entrada.current.value = "";
    setError(null);
    const ocupado = (f) => async (...a) => { setSubiendo(true); try { return await f(...a); } finally { setSubiendo(false); } };
    try {
      await encuadrar(fichero, "foto", ocupado(async (cuerpo) => ponerFoto(await subirPropio(slug, "fondos", cuerpo, setLista, fichero.name))),
        ocupado(async (f) => ponerFoto(await subirPropio(slug, "fondos", f, setLista))));
    } catch (e) {
      setError(String(e?.message || e));
    }
  }

  const rotulos = { ...ROTULO, clara: "Liso" };
  return (
    <>
      <div style={rejilla(104)}>
        {conLaPuesta(BANDAS_OFRECIDAS, t.banda, BANDAS).map((b) => (
          <button key={b} type="button" onClick={() => setTema("banda", b)} aria-pressed={t.banda === b} style={opcion(t.banda === b)}>
            <img src={comoDataUri(vistaBanda(t, b))} alt="" style={miniatura} />
            <span style={{ fontSize: 11, lineHeight: 1.2, color: t.banda === b ? C.texto : C.suave }}>{rotulos[b] || b}</span>
          </button>
        ))}
        {lista.fondos.map((f) => (
          <Tuyo key={f.id} tipo="fondos" id={f.id} elegido={foto?.id === f.id} onElegir={() => ponerFoto(f.id)} rotulo={f.nombre || "Tu foto"}>
            <img src={rutaFoto({ id: f.id, b: slug })} alt="" style={{ ...miniatura, width: "100%", objectFit: "cover", borderRadius: 4 }} />
          </Tuyo>
        ))}
        {lista.fondos.length < MAX_PROPIOS.fondos && (
          <Subir onClick={() => entrada.current?.click()} ocupado={subiendo} texto={subiendo ? "Subiendo…" : "Tu foto"} />
        )}
      </div>
      <input ref={entrada} type="file" accept="image/png,image/jpeg,image/webp,image/heic,image/heif" hidden onChange={(e) => subir(e.target.files?.[0])} />
      {ventana}
      {error && <p style={{ ...ayuda, color: C.mal }}>{error}</p>}
    </>
  );
}

/**
 * Lo que pasa al quitar una cartilla (de tres a dos, o a una), dicho antes de
 * guardar: nada se borra, y cuántos clientes tienen algo en la que se aparca.
 * Recuperarla es el «+ Volver a poner…» de la lista de cartillas.
 */
function AvisoCartillas({ d, inicial, slug }) {
  const [cuenta, setCuenta] = useState(null);
  const ahora = d.cartillas?.length || 1;
  const antes = inicial.cartillas?.length || 1;
  // La primera que se quita (la segunda o la tercera), si se quita alguna.
  const quitada = ahora < antes ? inicial.cartillas[ahora] : null;
  const indice = quitada ? ahora + 1 : null; // 2 o 3: sellos2 / sellos3

  useEffect(() => {
    if (!indice) return;
    setCuenta(null);
    fetch(`/api/clientes?b=${slug}&segunda=1&cartilla=${indice}`).then((r) => (r.ok ? r.json() : null)).then(setCuenta).catch(() => {});
  }, [indice, slug]);

  if (quitada) {
    const nombres = inicial.cartillas.slice(ahora).map((x) => `«${x.nombre}»`).join(" y ");
    const nombre = quitada.nombre;
    return (
      <div style={{ ...cajaAviso, marginTop: 10 }}>
        <strong>{nombres} no se {antes - ahora > 1 ? "borran" : "borra"}.</strong> Los puntos de cada cliente se quedan guardados:
        no se ven en la tarjeta ni se pueden sumar, pero vuelven tal cual si la vuelves a poner.
        {cuenta && (cuenta.conSellos > 0 || cuenta.conGuardados > 0) && (
          <div style={{ marginTop: 6 }}>
            Ahora mismo: {cuenta.conSellos} {cuenta.conSellos === 1 ? "cliente tiene" : "clientes tienen"} puntos de {nombre.toLowerCase()}
            {cuenta.conGuardados > 0 && ` y ${cuenta.conGuardados} ${cuenta.conGuardados === 1 ? "tiene un premio guardado" : "tienen premios guardados"} que no podrán usar mientras tanto`}.
          </div>
        )}
      </div>
    );
  }
  return null;
}

// En la tarjeta solo al tocar su línea en la vista previa: su sitio es Tienda, en
// su propia fila (al fondo de los colores nadie lo encontraba, 31-10-2026).
function InterruptorAbierto({ d, setTema, estado }) {
  const on = d.tema.abierto !== false;
  return (
    <FilaInterruptor
      on={on} onClick={() => setTema("abierto", !on)} accent={d.tema.accent} style={{ marginTop: 14 }}
      titulo="«● Abierto hasta las…» en la tarjeta"
      texto={!d.horario
        ? "Hace falta tu horario: ponlo en la pestaña Tienda."
        : !estado
          ? "Sale cuando el reloj de los avisos está en marcha (lo dice la pestaña Avisos)."
          : on
            ? `En Apple va arriba de la banda; en Google, el primero de los detalles. Ahora diría: «${estado.texto}».`
            : "Apagado: la banda usa todo su alto y Google no lo lleva."}
    />
  );
}

function PanelEstado({ d, setTema, estado, slug }) {
  return (
    <>
      <InterruptorAbierto d={d} setTema={setTema} estado={estado} />
    </>
  );
}

// ------------------------------------------------------------- piezas
export function Nombre({ d, set }) {
  return (
    <>
      <label style={{ ...etiqueta, marginTop: 4 }}>Nombre de la tienda</label>
      <input value={d.nombre} maxLength={60} onChange={(e) => set("nombre", e.target.value)} style={campo} />
    </>
  );
}

function Bloque({ titulo, children }) {
  return (
    <div style={{ marginTop: 14, paddingTop: 10, borderTop: `1px solid ${C.borde}` }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: C.texto }}>{titulo}</div>
      {children}
    </div>
  );
}

/** Botones en fila para elegir uno (una/dos cartillas, cuál se edita…). */
export function Segmentos({ valor, opciones, onChange, fuerte = false, accent = "#2563eb" }) {
  return (
    <div role="radiogroup" style={{ display: "flex", gap: 4, padding: 3, background: C.fondo, border: `1px solid ${C.borde}`, borderRadius: 10 }}>
      {opciones.map(([id, texto]) => {
        const on = id === valor;
        return (
          <button key={id} type="button" role="radio" aria-checked={on} onClick={() => onChange(id)} style={{
            flex: 1, minWidth: 0, padding: "7px 8px", borderRadius: 8, border: 0, cursor: "pointer", fontSize: 13,
            fontWeight: on ? 650 : 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
            background: on ? (fuerte ? accent : C.panel) : "transparent",
            color: on ? (fuerte ? "#fff" : C.texto) : C.suave,
            boxShadow: on ? "0 1px 3px rgba(16,20,28,.16)" : "none",
          }}>{texto}</button>
        );
      })}
    </div>
  );
}

/** Todas las opciones a la vista, dibujadas: el panel ya ES el menú. */
// `compacto`: como el teclado de emojis. Solo el dibujo (el nombre, al pasar por
// encima), un alto fijo de FILAS_TECLADO y páginas que se deslizan a los lados con
// sus puntos debajo. Los dibujos de los puntos, con su nombre, ocupaban tres pantallas.
function Opciones({ opciones, valor, vista, rotulos, onChange, ancho = 92, compacto = false }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${ancho}px, 1fr))`, gap: compacto ? 4 : 6 }}>
      {opciones.map((o) => (
        <button key={o} type="button" onClick={() => onChange(o)} aria-pressed={o === valor} title={rotulos?.[o] || o}
          aria-label={compacto ? rotulos?.[o] || o : undefined} style={{ ...opcion(o === valor), ...(compacto ? { padding: 4 } : null) }}>
          <img src={comoDataUri(vista(o))} alt="" style={{ height: compacto ? 30 : 38, maxWidth: "100%", objectFit: "contain", display: "block" }} />
          {!compacto && <span style={{ fontSize: 11, lineHeight: 1.2, color: o === valor ? C.texto : C.suave }}>{rotulos?.[o] || o}</span>}
        </button>
      ))}
    </div>
  );
}

function Color({ titulo, valor, onChange, ayuda: texto }) {
  const paleta = useContext(Paleta);
  return (
    <div>
      <label style={etiqueta}>{titulo}</label>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        {/* Nuestra ventana (con el hexadecimal dentro), no la del sistema. */}
        <SelectorColor valor={valor} onChange={onChange} etiqueta={titulo} />
        {/* Los de su manual de marca, a un toque. */}
        {paleta.map((m) => {
          const puesto = String(valor || "").toLowerCase() === m.hex;
          return (
            <button key={m.hex} type="button" onClick={() => onChange(m.hex)} title={m.nombre} aria-label={`${titulo}: ${m.nombre}`} aria-pressed={puesto}
              style={{ width: 30, height: 30, borderRadius: "50%", background: m.hex, cursor: "pointer", padding: 0, flexShrink: 0,
                border: `1px solid ${C.bordeFuerte}`, boxShadow: puesto ? "0 0 0 2px #fff, 0 0 0 4px #2563eb" : "none" }} />
          );
        })}
      </div>
      {texto && <p style={ayuda}>{texto}</p>}
    </div>
  );
}

function Numero({ valor, max, min = 1, onChange }) {
  const cambiar = (v) => onChange(Math.max(min, Math.min(max, Math.round(Number(v) || min))));
  return (
    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
      <button type="button" onClick={() => cambiar(valor - 1)} style={paso} aria-label="Uno menos">−</button>
      <input type="number" min={min} max={max} value={valor} onChange={(e) => cambiar(e.target.value)} style={{ ...campo, textAlign: "center", width: 56, padding: "8px 4px" }} />
      <button type="button" onClick={() => cambiar(valor + 1)} style={paso} aria-label="Uno más">+</button>
    </div>
  );
}

// Un color bonito que no se lee no sirve: se avisa, no se prohíbe.
function Legible({ fondo, texto, accent, onArreglar }) {
  const malTexto = contraste(fondo, texto) < 3;
  const malAccent = contraste(fondo, accent) < 1.8;
  if (!malTexto && !malAccent) return null;
  // El arreglo de un toque: blanco o casi negro, el que más se lea.
  const mejor = contraste(fondo, "#ffffff") >= contraste(fondo, "#1b1e23") ? "#ffffff" : "#1b1e23";
  return (
    <div style={{ ...ayuda, color: C.mal, background: C.malFondo, padding: "8px 10px", borderRadius: 8, marginTop: 12, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <span style={{ flex: 1, minWidth: 140 }}>
        {malTexto ? "El texto casi no se lee sobre este fondo." : "Las etiquetas y los puntos se pierden en el fondo: prueba otro color de la tienda."}
      </span>
      {malTexto && (
        <button type="button" onClick={() => onArreglar(mejor)} style={{ ...chip, minHeight: 32, padding: "4px 12px" }}>
          Texto {mejor === "#ffffff" ? "blanco" : "oscuro"}
        </button>
      )}
    </div>
  );
}

function contraste(a, b) {
  const luz = (hex) => {
    const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || "");
    if (!m) return 1;
    const [r, g, bl] = m.slice(1).map((x) => {
      const c = parseInt(x, 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

// Lo mismo que hace Google: texto blanco o negro según el fondo.
function textoSobre(hex) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || "");
  if (!m) return "#fff";
  const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? "#202124" : "#fff";
}

// ------------------------------------------------------------- estilos
// DOBLE: panel | Apple | Google | panel. UNA: panel | tarjeta | panel. En el
// móvil la tarjeta ocupa todo y el panel sube desde abajo (como mucho la mitad).
export const CSS = `
.ed2-cuerpo { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr) minmax(340px, 440px); }
.ed2-vista { overflow-y: auto; padding: 24px 20px 40px; display: flex; gap: 24px; justify-content: center; align-items: flex-start; }
.ed2-ver { display: none; }
.ed2-controles { overflow-y: auto; padding: 16px 18px 48px; border-left: 1px solid var(--c-borde); background: var(--c-panel); }
.ed2-pestanas { position: sticky; top: -16px; z-index: 3; display: grid; grid-template-columns: repeat(var(--n), 1fr); padding: 4px; margin: -4px 0 16px;
  border-radius: 12px; background: var(--c-panelSuave); border: 1px solid var(--c-borde); }
.ed2-pestanas button { position: relative; z-index: 1; border: 0; background: none; font: inherit; font-size: 13px; font-weight: 600; padding: 9px 2px; min-height: 40px;
  color: var(--c-suave); cursor: pointer; border-radius: 9px; transition: color .2s; }
.ed2-pestanas button[aria-selected="true"] { color: var(--c-texto); }
.ed2-pildora { position: absolute; top: 4px; bottom: 4px; left: 4px; width: calc((100% - 8px) / var(--n)); border-radius: 9px; background: var(--c-panel);
  box-shadow: 0 1px 4px rgba(16,20,28,.16); transform: translateX(calc(var(--i) * 100%)); transition: transform .28s cubic-bezier(.3,.7,.2,1); }
.ed2-panel { animation: ed2-entra .22s ease-out; }
@keyframes ed2-entra { from { opacity: 0; transform: translateY(6px); } }
.ed2-color { height: 44px; border-radius: 50%; border: 0; cursor: pointer; font-size: 16px; font-weight: 700; transition: transform .15s, box-shadow .15s; }
.ed2-color:hover { transform: scale(1.08); }
.ed2-medida { display: flex; flex-wrap: wrap; justify-content: center; gap: 2px 7px; margin-top: 18px; padding: 14px 12px; border-radius: 12px; border: 1.5px dashed ${C.bordeFuerte}; color: ${C.suave}; font-size: 14px; text-decoration: none; }
.ed2-medida b { color: ${C.texto}; font-weight: 640; }
.ed2-plegado { margin-top: 14px; }
.ed2-plegado summary { cursor: pointer; font-size: 13px; font-weight: 600; color: var(--c-suave); padding: 6px 0; }
.ed2-sin-etiqueta > div > label { display: none; }
@media (max-width: 859px) {
  .ed2-cuerpo { display: block; overflow-y: auto; }
  .ed2-vista { position: sticky; top: 0; z-index: 4; max-height: 44vh; overflow: hidden; padding: 12px 16px 0; background: var(--c-fondo); border-bottom: 1px solid var(--c-borde); }
  .ed2-vista.ed2-entera { position: static; max-height: none; padding-bottom: 56px; }
  .ed2-ver { display: inline-flex; align-items: center; position: absolute; right: 12px; bottom: 10px; z-index: 5; box-shadow: 0 2px 10px rgba(16,20,28,.18); }
  .ed2-vista { position: sticky; }
  .ed2-controles { overflow: visible; border-left: 0; }
  .ed2-pestanas { top: 0; }
  .ed2-solo-ancho { display: none !important; }
}
@media (min-width: 860px) { .ed2-solo-movil { display: none !important; } }
@media (prefers-reduced-motion: reduce) { .ed2-panel { animation: none; } .ed2-pildora { transition: none; } }
.ed-cuerpo { flex: 1; overflow-y: auto; display: grid; gap: 20px; padding: 20px 20px 40px; align-items: start; }
.ed-doble { grid-template-columns: minmax(250px, 330px) minmax(0, 340px) minmax(0, 340px) minmax(250px, 330px); justify-content: center; }
.ed-doble-izq { grid-template-columns: minmax(320px, 460px) minmax(0, 340px) minmax(0, 340px); }
.ed-doble-der { grid-template-columns: minmax(0, 340px) minmax(0, 340px) minmax(320px, 460px); }
.ed-doble .ed-panel { max-width: 460px; }
.ed-teclado { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; overscroll-behavior-x: contain; }
.ed-teclado::-webkit-scrollbar { display: none; }
.ed-una { grid-template-columns: minmax(0, 1fr) minmax(280px, 340px) minmax(0, 1fr); }
.ed-centro { min-width: 0; }
.ed-lado { min-width: 0; position: sticky; top: 0; }
.ed-abajo { grid-column: 1 / -1; display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }
.ed-panel { background: ${C.panel}; border: 1px solid ${C.borde}; border-radius: 14px; padding: 16px; max-height: calc(100vh - 110px); overflow-y: auto; box-shadow: 0 12px 32px rgba(16,20,28,.12); max-width: 380px; }
.ed-una .ed-panel-izq { margin-left: auto; }
.ed-pista { color: ${C.suave}; font-size: 13px; line-height: 1.5; padding: 14px; border: 1px dashed ${C.bordeFuerte}; border-radius: 12px; }
.ed-una .ed-abajo { margin-top: 14px; }
@media (max-width: 859px) {
  .ed-titulo { flex-basis: 100% !important; }
  .ed-una { grid-template-columns: minmax(0, 1fr); padding: 16px 16px 55vh; gap: 12px; }
  .ed-lado { position: static; }
  .ed-una .ed-lado:first-child { display: none; }
  .ed-una .ed-lado:has(.ed-panel-izq) { display: block; }
  .ed-panel { position: fixed; left: 0; right: 0; bottom: 0; max-width: none; max-height: 52vh; border-radius: 16px 16px 0 0; z-index: 2; margin: 0; }
}
`;

export const capa = { position: "fixed", inset: 0, zIndex: 1200, background: C.fondo, display: "flex", flexDirection: "column", color: C.texto };
export const barra = { display: "flex", alignItems: "center", gap: 10, padding: "12px 16px", background: C.panel, borderBottom: `1px solid ${C.borde}`, flexWrap: "wrap" };
const cerrar = { width: 36, height: 36, borderRadius: 8, border: `1px solid ${C.borde}`, background: C.panel, fontSize: 20, lineHeight: 1, cursor: "pointer", color: C.suave };
export const chip = { padding: "8px 14px", borderRadius: 999, border: `1px solid ${C.borde}`, background: C.panel, fontSize: 13, cursor: "pointer", color: C.texto, minHeight: 36 };
export const ayuda = { fontSize: 12, color: C.suave, margin: "6px 0 0", lineHeight: 1.45 };
const lista = { margin: "8px 0 0", paddingLeft: 18, display: "grid", gap: 4 };
const rotuloTel = { fontSize: 12, fontWeight: 650, color: C.suave, textAlign: "center", marginBottom: 8, letterSpacing: 0.3 };
const miniRotulo = { fontSize: 10.5, color: C.tenue, marginTop: 4 };
export const cajaSuave = { background: C.panelSuave, border: `1px solid ${C.borde}`, borderRadius: 10, padding: 10 };
const cajaAviso = { background: C.ojoFondo, border: `1px solid ${C.ojoBorde}`, borderRadius: 10, padding: "10px 12px", fontSize: 12.5, lineHeight: 1.45, color: C.ojoTexto };
const rejilla = (ancho) => ({ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${ancho}px, 1fr))`, gap: 6 });
const miniaturaIcono = { height: 30, maxWidth: "100%", objectFit: "contain", display: "block" };
const miniatura = { height: 38, maxWidth: "100%", objectFit: "contain", display: "block" };
const quitarTuyo = {
  position: "absolute", top: 2, right: 2, width: 20, height: 20, borderRadius: 6, border: `1px solid ${C.borde}`,
  background: C.panel, color: C.suave, fontSize: 13, lineHeight: 1, cursor: "pointer", padding: 0,
};
const tarjetaCartilla = (abierta) => ({ border: `${abierta ? 2 : 1}px solid ${abierta ? C.azul : C.borde}`, borderRadius: 12, background: C.panel, overflow: "hidden" });
const cabeceraCartilla = { flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", border: 0, background: "transparent", cursor: "pointer", textAlign: "left", color: C.texto };
const quitarCartilla = { border: 0, background: "transparent", color: C.mal, fontSize: 12.5, cursor: "pointer", padding: "6px 12px 6px 4px" };
const anadirCartilla = { padding: "10px 12px", borderRadius: 12, border: `1.5px dashed ${C.bordeFuerte}`, background: "transparent", color: C.suave, fontSize: 13.5, fontWeight: 600, cursor: "pointer", textAlign: "left" };
export const paso = { width: 40, height: 40, borderRadius: 8, border: `1px solid ${C.borde}`, background: C.panel, fontSize: 18, cursor: "pointer", flexShrink: 0 };
export const opcion = (activa) => ({
  display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
  padding: 6, borderRadius: 10, cursor: "pointer", textAlign: "center", minWidth: 0,
  border: `2px solid ${activa ? C.azul : "transparent"}`,
  background: activa ? C.azulFondo : C.panelSuave,
});
