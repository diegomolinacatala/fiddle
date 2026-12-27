// ============================================================================
// DATOS DE PRUEBA PARA LA WEB DE `dev`
// ----------------------------------------------------------------------------
// La web de dev no tiene base de datos: usa el modo ficheros (store.js) en /tmp
// de Vercel. Para que no arranque vacía, la primera vez que se lee `negocios`,
// `clientes` o `eventos` sale esto: La Delicantería con clientes inventados,
// tres semanas de caja dentro de su horario, con lo raro que hay que poder ver
// (un sello con la tienda cerrada, una corrección, siete sellos de golpe) y una
// plantilla inventada que lleva dos semanas apuntando quién da cada sello.
// Detrás, otros tantos de hace uno o dos meses (ANTES), con lo que el Resumen
// necesita para no salir vacío: quien sigue, quien se enfría, quien vuelve tras
// una pausa, quien vino una vez y quien la sacó y la estrena tarde o nunca. Y
// los `registros` de quien la guardó: en iPhone, en Android o ya quitada.
//
// Se genera al vuelo y con una semilla fija: el mismo despliegue da los mismos
// clientes, y las fechas van respecto a HOY para que siempre parezca reciente.
//
// Lo que se cambie en dev vive en /tmp mientras la función siga despierta: tras
// un rato sin uso o un despliegue nuevo, vuelve a esto. Es para mirar y tocar,
// no para guardar nada.
//
// Solo con DATOS_DE_PRUEBA=1 y NUNCA en producción (`activos`).
// ============================================================================

import { SEMILLAS } from "./negocios";
import { tramosDe, fechaLocal, sumarDias, inicioDelDia, relojLocal, diaDeFecha } from "./horario";
import { codigoLibre } from "./codigo";
import { soloVisitas } from "./crm";
import { TIPO_WEB } from "./push/suscripcion";
import { azar, generarMuestras } from "./tiposDePrueba";
import { generarClasicas } from "./clasicasDePrueba";
import { generarPadel } from "./demoPadel";

// Un Pass Type ID que no es de nadie: el pase de Apple de mentira de los iPhone de dev.
const PASS_TYPE_DEV = "pass.dev.fiddle.ejemplo";

export const activos = () =>
  process.env.DATOS_DE_PRUEBA === "1" && process.env.VERCEL_ENV !== "production";

const NOMBRES = [
  "Ana", "Luis", "Marta", "Pablo", "Lucía", "Javi", "Sara", "Diego", "Carmen", "Hugo",
  "Elena", "Raúl", "Nuria", "Iván", "Paula", null, null, "Andrea", "Óscar", "Irene",
  "Toni", null, "Clara", "Marc", "Alba", "Sergio", null, "Laura", "Dani", "Bea",
];

// Los de hace uno o dos meses (alta de hace ANTES_DIAS[0] a ANTES_DIAS[1] días).
// Sin pasar de diez semanas, lo que ve una tienda en sus primeros meses: así el
// Resumen enseña el puente de activos y la curva de vuelta hasta las cuatro semanas.
const NOMBRES_ANTES = [
  "Rosa", "Manu", "Teresa", "Álvaro", "Inés", null, "Jaime", "Patricia", "Rubén", "Noelia",
  "Adrián", null, "Lorena", "Gonzalo", "Silvia", "Miguel", null, "Eva", "Fernando", "Cristina",
  "Samuel", "Julia", null, "Héctor", "Marina", "Alberto", "Rocío", "Pedro", "Celia", "Nacho",
];
const ANTES_DIAS = [32, 66];

// La plantilla inventada (lib/plantilla.js) y cómo se reparte la caja. Lleva
// DIAS_PLANTILLA días en marcha: lo anterior va sin nombre, como pasará de
// verdad en una tienda que la estrene. Cada uno con su patrón, para que las
// conclusiones tengan algo que decir.
const DIAS_PLANTILLA = 14;
// El PIN de TODOS en dev. Con hash FIJO (sal fija, solo aquí): cada función de
// Vercel arranca con su propia copia de la semilla en /tmp, y un PIN elegido en
// una no existe en las demás (ni la cookie, que lleva la huella del hash): la caja
// pedía el PIN una y otra vez. Con el mismo hash en todas, entra en cualquiera.
// Para ver el «elige tu PIN», el manager se lo quita a alguien desde Plantilla.
export const PIN_DEV = "1234";
const HASH_PIN_DEV = "scrypt$666964646c652d6465762d70696e2d31$873d56773dd6db6c471f7768a5f9e1e71ee22b8078301b872a090844999ec367";
const QUIEN = {
  sebas: "sebas001",   // mañanas entre semana, el más rápido, estrena tarjetas
  andreina: "andre001", // tardes entre semana
  marta: "marta001",   // los sábados y algún cierre (y el sello de después de cerrar)
  jorge: "jorge001",   // suelto, por toda la semana; corrige más que nadie
  lucia: "lucia001",   // nueva: lleva cinco días
};

const serialDe = (r) =>
  "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () => Math.floor(r() * 16).toString(16));

const SLUG = "delicanteria";
let cache = null;

/** { negocios, clientes, eventos } de partida para el modo ficheros de dev. */
export function generar(ahora = Date.now()) {
  const tienda = SEMILLAS[SLUG];
  const { horario } = tienda;
  const zona = horario.zona;
  const metas = tienda.cartillas.map((c) => c.meta);
  const r = azar(20261008);
  const hoy = fechaLocal(ahora, zona);
  const clientes = {};
  const eventos = [];
  const usados = new Set();
  const en = (fecha, minutos) => new Date(inicioDelDia(fecha, zona) + minutos * 60_000);
  const desdePlantilla = sumarDias(hoy, -DIAS_PLANTILLA);
  const desdeLucia = sumarDias(hoy, -5);

  // Quién estaba en la caja en ese momento (null: antes de la plantilla, sin nombre).
  const quienAtiende = (ts) => {
    const { fecha, minutos } = relojLocal(ts.getTime(), zona);
    if (fecha < desdePlantilla) return null;
    if (fecha >= desdeLucia && r() < 0.3) return QUIEN.lucia;
    if (r() < 0.15) return QUIEN.jorge;
    if (diaDeFecha(fecha) === 5) return QUIEN.marta;
    if (minutos < 14 * 60) return r() < 0.85 ? QUIEN.sebas : QUIEN.marta;
    return r() < 0.85 ? QUIEN.andreina : QUIEN.marta;
  };

  const ev = (c, tipo, mensaje, ts, { actor = "caja", empleado = null } = {}) => {
    if (ts.getTime() > ahora) return;
    eventos.push({ serial: c.serial, tipo, mensaje, negocio: SLUG, actor, empleado, ts: ts.toISOString() });
  };
  const sellar = (c, i, ts, quien = quienAtiende(ts)) => {
    const clave = i ? "sellos2" : "sellos";
    const nombre = tienda.cartillas[i].nombre;
    c[clave] += 1;
    ev(c, i ? "sellar2" : "sellar", `Punto ${nombre} ${c[clave]}/${metas[i]}`, ts, { empleado: quien });
    if (c[clave] >= metas[i]) {
      const t = new Date(ts.getTime() + 20_000);
      if (r() < 0.7) {
        c[clave] = 0;
        c.premios += 1;
        ev(c, i ? "canjear2" : "canjear", `Canjeó: ${tienda.cartillas[i].premio}`, t, { empleado: quien });
      } else {
        c[clave] = 0;
        c[i ? "guardados2" : "guardados"] += 1;
        ev(c, i ? "guardar2" : "guardar", `Guardó: ${tienda.cartillas[i].premio}`, t, { empleado: quien });
      }
    }
  };
  // Uno de más, y quien está en la caja lo quita.
  const corregir = (c, i, ts, quien) => {
    const clave = i ? "sellos2" : "sellos";
    c[clave] = Math.max(0, c[clave] - 1);
    ev(c, i ? "restar2" : "restar", `Corrección → ${tienda.cartillas[i].nombre} ${c[clave]}/${metas[i]}`, ts, { empleado: quien });
  };

  // El alta se sortea justo tras el serial: en ese orden, los de siempre salen igual.
  const nuevoCliente = (nombre, sortearAlta) => {
    const serial = serialDe(r);
    const altaHace = sortearAlta();
    const c = {
      serial, negocio: SLUG, auth_token: serialDe(r).replace(/-/g, ""), nombre,
      sellos: 0, sellos2: 0, premios: 0, guardados: 0, guardados2: 0,
      codigo: codigoLibre(usados, serial), origen: r() < 0.8 ? "tap" : "manager",
      visitas: 0, ultima_visita: null, instalado: null, desinstalado: null, mensaje: null, nota: null,
    };
    usados.add(c.codigo);
    clientes[serial] = c;
    return [c, altaHace];
  };
  // Viene cada `cada` días, de hace `desde` a hace `hasta`, dentro del horario. El
  // pase sale en su primera visita si es la del día del alta (`altaHace`).
  const venir = (c, { desde, hasta = 0, cada, altaHace }) => {
    for (let d = desde; d >= hasta; d -= cada) {
      const fecha = sumarDias(hoy, -d);
      const tramos = tramosDe(horario, fecha);
      if (!tramos.length) continue;
      const tramo = tramos[Math.floor(r() * tramos.length)];
      const min = tramo.abre + Math.floor(r() * (tramo.cierra - tramo.abre - 5));
      const ts = en(fecha, min);
      if (d === altaHace) {
        c.creado = new Date(ts.getTime() - 60_000).toISOString();
        ev(c, "alta", c.origen === "manager" ? "Pase emitido en el mostrador" : "Pase emitido", new Date(c.creado), { actor: c.origen });
      }
      if (r() < 0.75) sellar(c, 1, ts);
      if (r() < 0.55) sellar(c, 0, new Date(ts.getTime() + 15_000));
    }
  };
  // Sin visita el día del alta, el pase salió por la mañana (y sin evento, como siempre).
  const cerrarAlta = (c, altaHace) => {
    if (!c.creado) c.creado = en(sumarDias(hoy, -altaHace), 9 * 60).toISOString();
    if (r() < 0.6) c.instalado = c.creado;
  };

  NOMBRES.forEach((nombre, n) => {
    const [c, altaHace] = nuevoCliente(nombre, () => 1 + Math.floor(r() * 21));
    // Cada uno con su ritmo: de casi a diario a una vez por semana.
    venir(c, { desde: altaHace, cada: [1, 2, 3, 5, 7][n % 5], altaHace });
    cerrarAlta(c, altaHace);
  });

  // Lo raro, para que Actividad y Plantilla tengan algo que enseñar.
  const lista = Object.values(clientes);
  const ayer = sumarDias(hoy, -1);
  const ultimoAbierto = [0, 1, 2, 3].map((i) => sumarDias(hoy, -i)).find((f) => tramosDe(horario, f).length && f !== hoy) || ayer;
  const cierre = tramosDe(horario, ultimoAbierto).at(-1)?.cierra ?? 18 * 60;
  // Un sello a los 40 minutos de cerrar: Marta, que cerraba.
  sellar(lista[3], 1, en(ultimoAbierto, cierre + 40), QUIEN.marta);
  // Uno de más, y Jorge lo quita.
  sellar(lista[5], 1, en(ultimoAbierto, 10 * 60 + 12), QUIEN.jorge);
  corregir(lista[5], 1, en(ultimoAbierto, 10 * 60 + 13), QUIEN.jorge);
  // Traía la cartilla de papel: siete cafés de golpe (UNA visita), con Sebas.
  for (let i = 0; i < 7; i += 1) sellar(lista[8], 1, en(ultimoAbierto, 11 * 60 + 2 + i / 6), QUIEN.sebas);
  // Jorge, de lunes a jueves por la tarde, da un sello de más y lo corrige: tres veces en dos semanas.
  let vecesJorge = 0;
  for (let d = 2; d <= DIAS_PLANTILLA && vecesJorge < 3; d += 1) {
    const fecha = sumarDias(hoy, -d);
    if (diaDeFecha(fecha) > 3 || !tramosDe(horario, fecha).length) continue;
    const c = lista[10 + vecesJorge];
    sellar(c, 0, en(fecha, 16 * 60 + 5), QUIEN.jorge);
    corregir(c, 0, en(fecha, 16 * 60 + 6), QUIEN.jorge);
    vecesJorge += 1;
  }

  // Los de hace uno o dos meses, cada uno con su historia. Van al final para que lo
  // de arriba (los recientes, lo raro) salga igual que antes de que existieran.
  NOMBRES_ANTES.forEach((nombre, n) => {
    const [c, altaHace] = nuevoCliente(nombre, () => ANTES_DIAS[0] + Math.floor(r() * (ANTES_DIAS[1] - ANTES_DIAS[0] + 1)));
    const cada = [2, 3, 5, 7][n % 4];
    switch (n % 6) {
      case 0: // sigue a su ritmo
      case 5:
        venir(c, { desde: altaHace, cada, altaHace });
        break;
      case 1: // venía y lleva unas semanas sin aparecer: se enfría
        venir(c, { desde: altaHace, hasta: 15 + (n % 14), cada, altaHace });
        break;
      case 2: // dos o tres visitas, un mes largo fuera y ha vuelto estos días
        venir(c, { desde: altaHace, hasta: altaHace - 14, cada: 7, altaHace });
        venir(c, { desde: 9, cada: 5, altaHace });
        break;
      case 3: // vino el día del alta y no volvió
        venir(c, { desde: altaHace, hasta: altaHace, cada: 1, altaHace });
        break;
      default: // la sacó y no la usó; la mitad la estrena estos días
        if (n % 2) venir(c, { desde: 6, cada: 4, altaHace });
    }
    cerrarAlta(c, altaHace);
  });

  // El resumen de visitas, como lo habría ido llevando registrarVisita.
  for (const v of soloVisitas(eventos)) clientes[v.serial].visitas += 1;
  for (const e of eventos) {
    const c = clientes[e.serial];
    if (e.tipo !== "alta" && !e.tipo.startsWith("restar") && (!c.ultima_visita || e.ts > c.ultima_visita)) c.ultima_visita = e.ts;
  }
  for (const c of lista) c.actualizado = c.ultima_visita || c.creado;

  // En qué teléfono la tienen los que la guardaron (el Resumen, «¿En qué móviles la
  // llevan?»): unos en iPhone, otros en Android y alguno ya la quitó. Con su propia
  // semilla, para que todo lo de arriba salga igual que antes. Sin dispositivos
  // detrás: no hay token al que mandar nada (destinosDeAviso los descarta).
  const enMovil = azar(20261026);
  const registros = [];
  for (const c of Object.values(clientes)) {
    if (!c.instalado) continue;
    if (enMovil() < 0.15) {
      c.desinstalado = new Date((Date.parse(c.instalado) + ahora) / 2).toISOString();
      continue;
    }
    const iphone = enMovil() < 0.55;
    registros.push({
      dispositivo: `dev-${c.serial.slice(0, 8)}`, pass_type: iphone ? PASS_TYPE_DEV : TIPO_WEB,
      serial: c.serial, negocio: SLUG, creado: c.instalado,
    });
  }

  eventos.sort((a, b) => a.ts.localeCompare(b.ts));

  // La fila de la tienda: lo que no esté aquí lo pone la semilla (componerNegocio).
  const alta = (dias) => new Date(inicioDelDia(sumarDias(hoy, -dias), zona)).toISOString();
  const negocios = {
    [SLUG]: {
      slug: SLUG, nombre: tienda.nombre, tipo: tienda.tipo, creado: alta(ANTES_DIAS[1] + 2),
      config: {
        cartillas: tienda.cartillas,
        // Encendida aquí, aunque de partida venga apagada: la plantilla inventada es
        // para ver la pestaña. Apagarla desde el admin de dev no dura (cada función
        // de Vercel tiene su /tmp): para verla apagada, en local.
        plantillaActiva: true,
        // Los primeros pasos del dueño (lib/primerosPasos.js), sin empezar: en dev se
        // prueban con esta tienda. En producción los tienen las tiendas de /alta y las del admin.
        primerosPasos: { desde: alta(1), hechos: [], oculto: false },
        // El plan de arriba (lib/planes.js): como La Delicantería, que va en Pro a propósito.
        plan: "pro",
        // La tarjeta del dueño, encendida solo aquí. Serial y token FIJOS, por lo mismo
        // que el PIN 1234: cada función de Vercel tiene su /tmp y un token inventado en
        // una no valdría en las demás. Son datos inventados de dev, no un secreto de producción.
        tarjetaDueno: {
          activa: true,
          serial: "dueno-delicanteria-3f9c2a7b51d04e68",
          token: "a41c7e90b3d85f2619e0c47a8b5d3f1e72a96c04d8b1e53f",
        },
        plantilla: [
          { id: QUIEN.sebas, nombre: "Sebas", alta: alta(DIAS_PLANTILLA), baja: null, pin: HASH_PIN_DEV, largoPin: PIN_DEV.length },
          { id: QUIEN.andreina, nombre: "Andreina", alta: alta(DIAS_PLANTILLA), baja: null, pin: HASH_PIN_DEV, largoPin: PIN_DEV.length },
          { id: QUIEN.marta, nombre: "Marta", alta: alta(DIAS_PLANTILLA), baja: null, pin: HASH_PIN_DEV, largoPin: PIN_DEV.length },
          { id: QUIEN.jorge, nombre: "Jorge", alta: alta(DIAS_PLANTILLA), baja: null, pin: HASH_PIN_DEV, largoPin: PIN_DEV.length },
          { id: QUIEN.lucia, nombre: "Lucía", alta: alta(5), baja: null, pin: HASH_PIN_DEV, largoPin: PIN_DEV.length },
        ],
      },
    },
  };
  // La misma identidad en todas las instancias de Preview, aunque tengan /tmp distintos.
  if (process.env.VERCEL_ENV === "preview" && process.env.CLAVE_PRUEBAS_COBRO_MANAGER) {
    negocios["pruebas-cobro"] = {
      slug: "pruebas-cobro", nombre: "Café de prueba", tipo: "sellos",
      creado: "2026-12-15T00:00:00Z", config: { plan: "gratis", meta: 8, premio: "Un café" },
    };
  }
  // La tienda para probar la fila de debajo de la banda en un iPhone de verdad.
  Object.assign(negocios, { [PRUEBA]: tiendaDePrueba(alta(1)) });
  for (const c of clientesDePrueba(ahora)) clientes[c.serial] = c;
  for (const { tienda, cliente } of pruebasDeBarras(alta(1), ahora)) {
    negocios[tienda.slug] = tienda;
    clientes[cliente.serial] = cliente;
  }
  return { negocios, clientes, eventos, registros };
}

// ----------------------------------------------------------------------------
// LA TIENDA DE PRUEBA DEL PASE (11-12-2026, lo pidió Víctor)
// Tres cartillas, una promo larga y un cliente por cada caso de la fila de debajo
// de la banda (camposDelPase): sin nada, la promo, PARA TI, un premio, varios, y
// premio con mensaje. Serial FIJO y legible (como el PIN 1234: cada función de
// Vercel tiene su /tmp) para abrir cada uno en el iPhone: /p/<serial> o
// /api/pase/<serial>. El nombre dice qué caso es (lo ve la caja).
// ----------------------------------------------------------------------------
export const PRUEBA = "pruebas-pase";
const PROMO_PRUEBA = "2x1 en tostadas con tomate hasta el viernes por la tarde";

function tiendaDePrueba(creado) {
  return {
    slug: PRUEBA, nombre: "Pruebas del pase", tipo: "sellos", creado,
    config: {
      cartillas: [
        { nombre: "Cookies", marca: "galleta", meta: 8, premio: "cookie gratis", modo: "relleno" },
        { nombre: "Cafés", marca: "taza", meta: 8, premio: "café gratis", modo: "relleno" },
        { nombre: "Navidad", marca: "arbol", meta: 5, premio: "turrón gratis", modo: "relleno" },
      ],
      tema: { estilo: "coffee", doble: "lados" },
      promo: PROMO_PRUEBA,
      plan: "pro",
      acciones: ["sellar", "canjear", "restar"],
    },
  };
}

/** Los casos, por orden. `promos_no` quita la promo (y el PARA TI): así se ven los «Faltan». */
export const CASOS_DE_PRUEBA = [
  { n: 1, nombre: "1 Sin nada", sellos: 3, sellos2: 4, sellos3: 1, promos_no: true },
  { n: 2, nombre: "2 Promo", sellos: 3, sellos2: 4, sellos3: 1 },
  { n: 3, nombre: "3 Para ti", sellos: 3, sellos2: 4, sellos3: 1, mensaje: "Te echamos de menos: el café de hoy, a mitad de precio" },
  { n: 4, nombre: "4 Premio", sellos: 3, sellos2: 8, sellos3: 1, promos_no: true },
  { n: 5, nombre: "5 Varios premios", sellos: 8, sellos2: 2, sellos3: 1, guardados3: 1, promos_no: true },
  { n: 6, nombre: "6 Premio y promo", sellos: 3, sellos2: 8, sellos3: 1 },
  { n: 7, nombre: "7 Premios y para ti", sellos: 8, sellos2: 4, sellos3: 1, guardados2: 1, mensaje: "Hoy la cookie te la invitamos" },
];

const serialDePrueba = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function clientesDePrueba(ahora) {
  const hace = new Date(ahora - 86_400_000).toISOString();
  const usados = new Set();
  return CASOS_DE_PRUEBA.map(({ n, nombre, promos_no, ...saldo }) => {
    const serial = serialDePrueba(n);
    const codigo = codigoLibre(usados, serial);
    usados.add(codigo);
    return {
      serial, negocio: PRUEBA, auth_token: `prueba${String(n).padStart(26, "0")}`, nombre, codigo, origen: "tap",
      sellos: 0, sellos2: 0, sellos3: 0, premios: 0, guardados: 0, guardados2: 0, guardados3: 0, mensaje: null, nota: null,
      ...saldo,
      promos_no: promos_no ? hace : null,
      visitas: 1, ultima_visita: hace, creado: hace, actualizado: hace, instalado: hace, desinstalado: null,
    };
  });
}

// ----------------------------------------------------------------------------
// LAS BARRAS EN FILAS, EN UN IPHONE (11-12-2026, lo pidió Víctor)
// Una tienda por estilo de `tema.barras` (el estilo es de la tienda) con tres
// cartillas en barra y un cliente de serial FIJO: /api/pase/<serial> lo instala.
// ----------------------------------------------------------------------------
export const PRUEBAS_DE_BARRAS = [
  { n: 101, barras: "tramos" },
  { n: 102, barras: "continua" },
  { n: 103, barras: "fichas" },
];

function pruebasDeBarras(creado, ahora) {
  const hace = new Date(ahora - 86_400_000).toISOString();
  return PRUEBAS_DE_BARRAS.map(({ n, barras }) => {
    const slug = `pruebas-barras-${barras}`;
    const serial = serialDePrueba(n);
    return {
      tienda: {
        slug, nombre: `Barras ${barras}`, tipo: "sellos", creado,
        config: {
          cartillas: [
            { nombre: "Tartas", marca: "tarta", meta: 8, premio: "tarta gratis", modo: "barra" },
            { nombre: "Cafés", marca: "taza", meta: 10, premio: "café gratis", modo: "barra" },
            { nombre: "Navidad", marca: "arbol", meta: 6, premio: "turrón gratis", modo: "barra" },
          ],
          tema: { estilo: "coffee", doble: "filas", banda: "degradado", cifras: "gruesas", accent: "#561c24", cardBg: "#561c24", ink: "#ffffff", detalle: "#e5d4c1", barras },
          plan: "pro",
          acciones: ["sellar", "canjear", "restar"],
        },
      },
      cliente: {
        serial, negocio: slug, auth_token: `prueba${String(n).padStart(26, "0")}`, nombre: `Barras ${barras}`, codigo: codigoLibre(new Set(), serial), origen: "tap",
        sellos: 5, sellos2: 5, sellos3: 0, premios: 0, guardados: 0, guardados2: 0, guardados3: 0, mensaje: null, nota: null,
        promos_no: hace, visitas: 1, ultima_visita: hace, creado: hace, actualizado: hace, instalado: null, desinstalado: null,
      },
    };
  });
}

// Lo de siempre y, detrás, una tienda de muestra por cada tipo de tarjeta (tiposDePrueba.js, /muestras) y
// las de la cartilla a pantalla completa (clasicasDePrueba.js). Al final, la demo del club de pádel (demoPadel.js).
function sembrar() {
  const ahora = Date.now(), base = generar(ahora), muestras = generarMuestras(ahora), clasicas = generarClasicas(ahora), padel = generarPadel(ahora);
  return {
    negocios: { ...base.negocios, ...muestras.negocios, ...clasicas.negocios, ...padel.negocios },
    clientes: { ...base.clientes, ...muestras.clientes, ...clasicas.clientes, ...padel.clientes },
    eventos: [...base.eventos, ...muestras.eventos, ...clasicas.eventos, ...padel.eventos].sort((a, b) => a.ts.localeCompare(b.ts)),
    registros: [...base.registros, ...muestras.registros, ...clasicas.registros, ...padel.registros],
    movimientos: muestras.movimientos,
  };
}

/** Lo de partida para un fichero del modo demo, o undefined si no hay. */
export function semillaDe(nombre) {
  if (!activos() || !["negocios", "clientes", "eventos", "registros", "movimientos", "cartera", "cartera_actividad"].includes(nombre)) return undefined;
  cache ||= sembrar();
  return structuredClone(cache[nombre]);
}
