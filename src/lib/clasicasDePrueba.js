import { componerNegocio } from "./negocios";
import { codigoLibre } from "./codigo";
import { cartillasDe } from "./cartillas";
import { fechaLocal, sumarDias, inicioDelDia } from "./horario";
import { TIPO_WEB } from "./push/suscripcion";
import { CLASICAS, ejemplosClasicos } from "./poster/clasicas";

// ============================================================================
// LA CARTILLA DE SIEMPRE A PANTALLA COMPLETA, DE MUESTRA (solo la web de dev y local)
// ----------------------------------------------------------------------------
// Como tiposDePrueba.js, pero para la cartilla de puntos (con una y con tres cartillas): una
// tienda inventada de cada, un cliente por estado y uno por diseño, para instalarlos
// en un iPhone desde /muestras. Aparte porque aquellas las mueve el motor de los tipos nuevos
// y estas no lo tienen.
//
// SERIALES FIJOS, lejos de los de los tipos (que van por miles, del 1 en adelante):
//   90001..  un cliente por estado (poster/clasicas.js, ejemplosClasicos)
//   90011..  uno por diseño, todos con el primer estado
// ============================================================================

export const PRIMER_DISENO = 11, MAX_DISENOS = 40;
const DIA = 86_400_000, ZONA = "Europe/Madrid";
const semana = [...Array(6).fill([{ abre: "08:00", cierra: "20:00" }]), null];

const MUESTRAS = [
  {
    clave: "cartilla", base: 90_000, titulo: CLASICAS.sellos.nombre, frase: "Un punto por visita. Al completar la tarjeta, invita la casa.",
    nombre: "Café Dos Luces", tipo: "sellos", diseno: "lacre",
    config: { meta: 8, premio: "café gratis", tema: { estilo: "coffee", marca: "taza", accent: "#9a3b26", cardBg: "#fdf4ea", ink: "#3d2416" } },
  },
  {
    clave: "cartillas", base: 91_000, titulo: "Tres tarjetas en una", frase: "Cookies, cafés y bollería, cada una con su premio, en la misma tarjeta.",
    nombre: "Obrador Harina Fina", tipo: "sellos", diseno: "vidrio",
    config: {
      cartillas: [
        { nombre: "Cookies", marca: "galleta", meta: 8, premio: "cookie gratis" },
        { nombre: "Cafés", marca: "taza", meta: 8, premio: "café gratis" },
        { nombre: "Bollería", marca: "croissant", meta: 10, premio: "croissant gratis" },
      ],
      tema: { estilo: "panaderia", marca: "croissant", accent: "#1f5c46", cardBg: "#f6f3e8", ink: "#17392c" },
    },
  },
];

export const CLAVES_CLASICAS = MUESTRAS.map((m) => m.clave);
export const muestraClasica = (clave) => MUESTRAS.find((m) => m.clave === clave) || null;
export const slugClasico = (clave) => `muestra-${clave}`;
const serial = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
/** El serial del cliente `k` de una de estas tiendas. */
export const serialClasico = (clave, k) => serial(muestraClasica(clave).base + k);

const filaDe = (m, creado) => ({
  slug: slugClasico(m.clave), nombre: m.nombre, tipo: m.tipo, creado,
  config: {
    ...m.config, acciones: ["sellar", "canjear", "restar"],
    poster: { diseno: m.diseno, paleta: null }, horario: { zona: ZONA, semana }, zona: ZONA, plan: "pro",
    contacto: { telefono: "600 000 000", web: "https://example.com" },
    brief: `Tienda de muestra de «${m.titulo}» a pantalla completa, inventada. Ver /muestras.`,
  },
});

/** Las visitas que llevaron a ese estado: una cada tres días, a media mañana, de atrás adelante. */
function historia(cliente, negocio, hoy) {
  const puntos = cartillasDe(cliente, negocio).flatMap((c) => Array.from({ length: c.sellos }, (_, i) => ({ tipo: c.indice ? `sellar${c.indice + 1}` : "sellar", mensaje: `Punto ${negocio.cartillas ? `${c.nombre} ` : ""}${i + 1}/${c.meta}` })));
  return puntos.map((p, i) => ({ ...p, ts: inicioDelDia(sumarDias(hoy, -1 - 3 * (puntos.length - 1 - i)), ZONA) + 11 * 3_600_000 }));
}

/** Lo que siembra datosDePrueba.js: las tiendas con sus clientes. */
export function generarClasicas(ahora = Date.now()) {
  const todo = { negocios: {}, clientes: {}, eventos: [], registros: [] }, hoy = fechaLocal(ahora, ZONA), creado = new Date(ahora - 120 * DIA).toISOString();
  for (const m of MUESTRAS) {
    const fila = filaDe(m, creado), negocio = componerNegocio(fila.slug, fila), ejemplos = ejemplosClasicos(negocio), usados = new Set();
    todo.negocios[fila.slug] = fila;
    const quienes = [
      ...ejemplos.map((e, i) => ({ k: i + 1, ...e })),
      ...Array.from({ length: MAX_DISENOS }, (_, i) => ({ k: PRIMER_DISENO + i, nombre: `Diseño ${i + 1}`, cliente: ejemplos[0].cliente })),
    ];
    for (const { k, nombre, cliente } of quienes) {
      const s = serial(m.base + k), codigo = codigoLibre(usados, s);
      usados.add(codigo);
      const saldo = { sellos: 0, sellos2: 0, sellos3: 0, premios: 0, guardados: 0, guardados2: 0, guardados3: 0, ...cliente };
      const visitas = historia(saldo, negocio, hoy), alta = Math.min(ahora - 2 * DIA, (visitas[0]?.ts ?? ahora) - 3_600_000);
      const iso = (t) => new Date(t).toISOString(), ultima = visitas.length ? iso(visitas.at(-1).ts) : null;
      const apunte = (ts, resto) => ({ serial: s, negocio: fila.slug, empleado: null, ts: iso(ts), ...resto });
      todo.eventos.push(apunte(alta, { tipo: "alta", mensaje: "Pase emitido", actor: "tap" }), ...visitas.map((v) => apunte(v.ts, { tipo: v.tipo, mensaje: v.mensaje, actor: "caja" })));
      todo.clientes[s] = {
        serial: s, negocio: fila.slug, auth_token: `muestra${String(m.base + k).padStart(25, "0")}`, nombre, codigo, origen: "tap",
        ...saldo, mensaje: null, nota: null, promos_no: null, visitas: visitas.length, ultima_visita: ultima, creado: iso(alta), actualizado: ultima || iso(alta), instalado: iso(alta), desinstalado: null,
      };
      // Con un teléfono de mentira: si no, al instalar dos diseños en un iPhone se fundirían en uno (tiposDePrueba.js).
      todo.registros.push({ dispositivo: `muestra-${m.base + k}`, pass_type: TIPO_WEB, serial: s, negocio: fila.slug, creado: iso(alta) });
    }
  }
  return todo;
}

/**
 * Los diseños de una de estas tiendas, en el orden de la galería (que fija sus seriales).
 * @param {typeof import("./poster/catalogo").catalogoDeDisenos} catalogo  llega de fuera: arrastra
 *   las letras dibujadas y esto lo carga el store de toda la app.
 */
export function disenosClasicos(clave, catalogo) {
  const m = muestraClasica(clave), negocio = componerNegocio(slugClasico(clave), filaDe(m, new Date(0).toISOString()));
  return catalogo(m.tipo, { tema: negocio.tema, negocio }).slice(0, MAX_DISENOS);
}

/** El diseño con que se instaló una de estas tarjetas ({diseno, paleta}), o null si no es de aquí. */
export function disenoClasico(suSerial, catalogo) {
  const n = Number(/^00000000-0000-4000-8000-(\d{12})$/.exec(String(suSerial))?.[1] || 0);
  const m = MUESTRAS.find((x) => n >= x.base + PRIMER_DISENO && n < x.base + PRIMER_DISENO + MAX_DISENOS);
  const d = m && disenosClasicos(m.clave, catalogo)[n - m.base - PRIMER_DISENO];
  return d ? { diseno: d.id, paleta: d.paleta } : null;
}
