"use client";

import { useEffect, useMemo, useState } from "react";
import Info from "@/app/Info";
import Icono from "@/app/Icono";
import {
  actividadDelRango, diaCompleto, zonaDe, diaCortoTexto, MODOS, periodoDe, periodoDeFechas, moverPeriodo,
  periodoAnterior, comparable, enCurso, nombrePeriodo, rangoCorto, mesTexto, textoComparacion, cuentasQueSalen,
} from "@/lib/actividad";
import { tipoDe } from "@/lib/tipos/motor";
import { euros } from "@/lib/tipos/contrato";
import { cambio } from "@/lib/crm";
import { csvActividad, QUE } from "@/lib/exportar";
import { quienTexto } from "@/lib/plantilla";
import { fechaLocal, relojLocal, sumarDias } from "@/lib/horario";
import { cartillasDe } from "@/lib/cartillas";
import { Cifra } from "./piezas";
import Exportar, { bajarCsv } from "./Exportar";
import { C, panel, campo, h2, botonPequeno, chipCodigo, solapa } from "@/app/ui";

// ============================================================================
// ACTIVIDAD: ¿CUADRA CON LA CAJA?
// ----------------------------------------------------------------------------
// Un día de la tienda, una semana o un mes: cuántos puntos y premios salieron,
// a qué hora y quién los dio. Es lo que el dueño pone al lado de los tickets:
// cada punto debería tener su compra. De un día se ve cada movimiento; de varios,
// una fila por día, y tocarla abre ese día. Las cuentas, en lib/actividad.js;
// aquí solo se enseñan.
//
// Con un tipo nuevo de tarjeta (lib/tipos) lo que se cuadra es dinero: cuánto entró en
// la caja por la tarjeta y cuánto saldo se dio y se gastó, del libro (`d.movimientos`).
// Lo que se deshizo sale tachado con su anulación al lado, y no cuenta en ninguna suma.
// ============================================================================

// El modo que se usó la última vez, en este navegador: quien mira la semana cada
// lunes no tiene que volver a elegirla. Solo el modo; las fechas, siempre las de hoy.
const RECORDAR_MODO = "fiddle-actividad-modo";

/** «+1,25 €», «-12 €»: lo que cambió el saldo. */
const conSigno = (centimos) => `${centimos > 0 ? "+" : ""}${euros(centimos)}`;
/** Una cuenta de lib/actividad.js, escrita: euros o usos. */
const escrita = (cuenta, dinero) => (cuenta.dinero ? euros(dinero[cuenta.clave]) : dinero[cuenta.clave]);
/** «1.552,30 €» entero en su cuadro: sin esto, el «€» se iba solo a la línea de abajo. */
const enUnaLinea = (texto) => ({ whiteSpace: "nowrap", fontSize: String(texto).length > 8 ? 22 : undefined });
// Con menos de 10 € detrás, un porcentaje no dice nada (como `tendenciaMin` con las visitas).
const MIN_COMPARAR = 1000;
const SIN_LIBRO = [];

export default function Actividad({ d, n, slug, accent, onVerFicha }) {
  const zona = zonaDe(n);
  const ahora = Date.now();
  const hoy = fechaLocal(ahora, zona);
  const [periodo, setPeriodo] = useState(() => periodoDe("dia", hoy));

  useEffect(() => {
    let modo = null;
    try { modo = localStorage.getItem(RECORDAR_MODO); } catch {}
    if (modo === "semana" || modo === "mes") setPeriodo(periodoDe(modo, hoy));
    // Solo al entrar: luego manda lo que se toque.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function elegirModo(modo) {
    // Se queda en el día que se miraba: el martes 7 en Semana es su semana.
    const ancla = periodo.hasta > hoy ? hoy : periodo.hasta;
    setPeriodo(periodoDe(modo, ancla));
    try { localStorage.setItem(RECORDAR_MODO, modo); } catch {}
  }

  // El primer día del que está TODO (ver historialCompletoDesde en crmDatos).
  const primero = useMemo(() => {
    const desde = d.historialCompletoDesde;
    if (!desde) return null;
    const f = fechaLocal(Date.parse(desde), zona);
    return diaCompleto(f, zona, desde) ? f : sumarDias(f, 1);
  }, [d.historialCompletoDesde, zona]);

  const tipo = tipoDe(n);
  const libro = tipo ? d.movimientos || SIN_LIBRO : null;
  const cuentas = useMemo(() => (tipo ? cuentasQueSalen(tipo, libro) : SIN_LIBRO), [tipo, libro]);
  // En un bono o un saldo no hay nada que canjear: esa columna sería siempre cero.
  const conCanjes = Object.values(tipo?.acciones || {}).some((a) => a.papel === "premio");
  const cartillas = n.tipo === "descuento" ? [] : cartillasDe({}, n);
  const dos = cartillas.length > 1;
  const cuantas = Math.max(1, cartillas.length);
  const hasta = periodo.hasta > hoy ? hoy : periodo.hasta; // de esta semana, hasta hoy: el resto no ha pasado
  const unDia = periodo.desde === hasta;
  const act = useMemo(
    () => actividadDelRango(d.eventos, periodo.desde, hasta, { zona, horario: n.horario, cartillas: cuantas, movimientos: libro }),
    [d.eventos, periodo.desde, hasta, zona, n.horario, cuantas, libro],
  );

  // Las flechas: contra el periodo anterior, si existía la tienda y está entero en el panel.
  const primeraAlta = useMemo(() => Math.min(...d.clientes.map((c) => Date.parse(c.creado)).filter(Boolean)), [d.clientes]);
  const anterior = periodoAnterior(periodo, hoy, relojLocal(ahora, zona).minutos);
  const comparar = !unDia && comparable(anterior, { zona, primeraAlta, completoDesde: d.historialCompletoDesde });
  const { desde: aDesde, hasta: aHasta, hastaMinutos } = anterior;
  const antes = useMemo(
    () => (comparar ? actividadDelRango(d.eventos, aDesde, aHasta, { zona, horario: n.horario, cartillas: cuantas, hastaMinutos, movimientos: libro }) : null),
    [comparar, d.eventos, aDesde, aHasta, hastaMinutos, zona, n.horario, cuantas, libro],
  );
  const flecha = (ahoraN, antesN) => (antes ? cambio(ahoraN, antesN) : null);

  const porSerial = useMemo(() => new Map(d.clientes.map((c) => [c.serial, c])), [d.clientes]);
  const codigoDe = (serial) => porSerial.get(serial)?.codigo || "—";

  const completo = diaCompleto(periodo.desde, zona, d.historialCompletoDesde);
  const t = act.totales;
  const premios = t.porCartilla.reduce((a, k) => a + k.premios, 0);
  const guardados = t.porCartilla.reduce((a, k) => a + k.guardados, 0);
  const sumaAntes = (campo) => antes?.totales.porCartilla.reduce((a, k) => a + k[campo], 0);
  const cerrada = unDia && act.porDia[0]?.cerrado;
  const textoFechas = unDia ? hasta.split("-").reverse().join("/") : rangoCorto(periodo.desde, hasta);

  // Una fecha tecleada a mano (el calendario ya no deja) se queda dentro de lo que hay:
  // un «0001-01-01» sería un rango de 740.000 días.
  const acotar = (f) => (f > hoy ? hoy : primero && f < primero ? primero : f);

  const anteriorP = moverPeriodo(periodo, -1);
  const siguiente = moverPeriodo(periodo, 1);
  const puedeAtras = !primero || anteriorP.hasta >= primero;
  const puedeAdelante = siguiente.desde <= hoy;
  const actual = periodo.modo !== "fechas" && enCurso(periodo, hoy);
  const VOLVER = { dia: "Hoy", semana: "Esta semana", mes: "Este mes" };

  // Las columnas de dinero (o de usos) de cada movimiento: las mismas cuentas de arriba, una a una.
  const sale = (clave) => cuentas.some((c) => c.clave === clave);
  const importes = [
    sale("cobrado") && { titulo: "Cobrado", campo: "cobrado", escribir: euros },
    (sale("sumado") || sale("gastado")) && { titulo: "Saldo", campo: "centimos", escribir: conSigno },
    sale("usos") && { titulo: "Usos", campo: "unidades", escribir: (u) => `${u > 0 ? "+" : ""}${u}` },
  ].filter(Boolean);

  function descargar() {
    const csv = csvActividad({ fecha: periodo.desde, filas: act.filas, codigoDe, negocio: n, cuentas, quienDe: (f) => quienTexto(f, n.plantilla) });
    const que = unDia ? periodo.desde : `${periodo.desde}-${hasta}`;
    bajarCsv({ csv, fichero: `${slug}-actividad-${que}.csv`, slug, cuantos: act.filas.length, que: `actividad-${que}` });
  }

  return (
    // minmax(0, 1fr): sin él, una tabla ancha ensancha la rejilla y la página entera se sale en el móvil.
    <div style={{ display: "grid", gap: 18, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <section style={panel}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <div role="group" aria-label="Periodo" style={{ display: "flex", gap: 6 }}>
            {MODOS.map(([modo, texto]) => (
              <button key={modo} type="button" aria-pressed={periodo.modo === modo} onClick={() => elegirModo(modo)} style={modoBtn(periodo.modo === modo, accent)}>
                {texto}
              </button>
            ))}
          </div>

          {periodo.modo === "fechas" ? (
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <input
                type="date" value={periodo.desde} min={primero || undefined} max={hoy} aria-label="Desde"
                onChange={(e) => e.target.value && setPeriodo(periodoDeFechas(acotar(e.target.value), periodo.hasta))}
                style={fechaCampo}
              />
              <span style={{ color: C.tenue }}>a</span>
              <input
                type="date" value={periodo.hasta} min={primero || undefined} max={hoy} aria-label="Hasta"
                onChange={(e) => e.target.value && setPeriodo(periodoDeFechas(periodo.desde, acotar(e.target.value)))}
                style={fechaCampo}
              />
            </div>
          ) : (
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <button type="button" onClick={() => setPeriodo(anteriorP)} disabled={!puedeAtras} aria-label="Anterior" style={flechaBtn}>‹</button>
              {periodo.modo === "dia" ? (
                <input
                  type="date" value={periodo.desde} max={hoy} min={primero || undefined} aria-label="Día"
                  onChange={(e) => e.target.value && setPeriodo(periodoDe("dia", acotar(e.target.value)))}
                  style={fechaCampo}
                />
              ) : (
                <span style={etiquetaRango}>
                  {periodo.modo === "mes" ? mesTexto(periodo.desde) : rangoCorto(periodo.desde, periodo.hasta)}
                </span>
              )}
              <button type="button" onClick={() => setPeriodo(siguiente)} disabled={!puedeAdelante} aria-label="Siguiente" style={flechaBtn}>›</button>
              {!actual && (
                <button type="button" onClick={() => setPeriodo(periodoDe(periodo.modo, hoy))} style={botonPequeno}>{VOLVER[periodo.modo]}</button>
              )}
            </div>
          )}

          {periodo.modo !== "fechas" && (
            <button type="button" onClick={() => setPeriodo(periodoDeFechas(periodo.desde, hasta))} style={enlace}>Otras fechas</button>
          )}

          <span style={{ flex: 1 }} />
          <Exportar
            cuantos={completo ? act.filas.length : 0} accent={accent} onDescargar={descargar}
            titulo={`Descargar los ${act.filas.length} movimientos del ${textoFechas}`}
            explicacion={<>
              <p style={parrafo}>
                Una fila por movimiento: {unDia ? "" : "día, "}hora, código de la tarjeta, qué se hizo{cuentas.length ? ", el importe" : ""} y quién. Se abre con <strong>Excel</strong>,
                Numbers o Google Sheets, para ponerla al lado de los tickets.
              </p>
              <p style={{ ...parrafo, color: C.tenue }}>No lleva nombres de clientes. Queda apuntado que la descargaste.</p>
            </>}
          />
        </div>

        <h2 style={{ ...h2, margin: "18px 0 14px", display: "flex", alignItems: "center", gap: 8 }}>
          {nombrePeriodo(periodo, hoy)}
          <Info etiqueta="Para qué sirve">
            {!tipo ? "Cada punto debería ser una compra: compara estas cifras con los tickets."
              : cuentas.some((c) => c.clave === "cobrado") ? "«Cobrado» es lo que ha entrado en la caja con la tarjeta: tiene que cuadrar con lo que has cobrado por ella."
                : "Cada movimiento debería ser una compra: compara estas cifras con los tickets."} Si no cuadran, abajo está cada {unDia ? "movimiento con su hora" : "día: tócalo para ver sus movimientos"}.
          </Info>
        </h2>

        {!completo ? (
          <p style={nota}>
            {unDia ? "De ese día" : "Del principio de ese periodo"} ya no están todos los movimientos en el panel. Elige uno más reciente.
          </p>
        ) : !act.filas.length ? (
          <p style={nota}>{cerrada ? "La tienda cerraba ese día y no" : "No"} hubo movimientos en la caja.</p>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
            {cartillas.map((k, i) => (
              <Cifra
                key={k.clave} label={dos ? `Puntos · ${k.nombre}` : "Puntos dados"} valor={t.porCartilla[i].sellos} accent={accent}
                cambio={flecha(t.porCartilla[i].sellos, antes?.totales.porCartilla[i].sellos)}
                pie={t.porCartilla[i].quitados ? `y ${t.porCartilla[i].quitados} quitado${t.porCartilla[i].quitados === 1 ? "" : "s"} al corregir` : "en la caja"}
              />
            ))}
            {tipo ? (
              <CifrasDelTipo cuentas={cuentas} act={act} antes={antes} flecha={flecha} accent={accent} />
            ) : (
              <Cifra
                label={n.tipo === "descuento" ? "Cupones usados" : "Premios"} valor={premios} cambio={flecha(premios, sumaAntes("premios"))}
                pie={guardados ? `y ${guardados} guardado${guardados === 1 ? "" : "s"} para otro día` : "entregados"}
              />
            )}
            <Cifra label="Clientes" valor={t.atendidos} cambio={flecha(t.atendidos, antes?.totales.atendidos)} pie="distintos en la caja" />
            <Cifra label="Tarjetas nuevas" valor={t.altas} cambio={flecha(t.altas, antes?.totales.altas)} pie={unDia ? "altas del día" : "altas en esos días"} />
          </div>
        )}
        {completo && t.fueraDeHorario > 0 && (
          <p style={{ ...nota, marginTop: 14, background: C.ojoFondo, borderColor: C.ojoBorde, color: C.ojoTexto }}>
            {t.fueraDeHorario === 1 ? "Un movimiento" : `${t.fueraDeHorario} movimientos`} con la tienda cerrada, según el
            horario. {unDia ? "Están marcados abajo." : "Abre su día para verlos marcados."}
          </p>
        )}
      </section>

      {completo && !unDia && act.filas.length > 0 && (
        <DiaADia porDia={act.porDia} cartillas={cartillas} descuento={n.tipo === "descuento"} cuentas={tipo ? cuentas : null} onAbrir={(fecha) => setPeriodo(periodoDe("dia", fecha))} />
      )}

      {completo && act.porHora.length > 0 && (
        <section style={panel}>
          <h2 style={h2}>Hora a hora</h2>
          {!unDia && <p style={{ fontSize: 13, color: C.suave, margin: "-6px 0 12px" }}>Sumando los {act.porDia.length} días.</p>}
          <div style={{ overflowX: "auto" }}>
            <table style={tabla}>
              <thead>
                <tr>
                  {["Hora", ...cartillas.map((k) => (dos ? k.nombre : "Puntos")), ...(tipo ? ["En la caja", ...(conCanjes ? ["Canjes"] : []), "Correcciones"] : ["Quitados", n.tipo === "descuento" ? "Cupones" : "Premios"])]
                    .map((x, i) => <th key={i} style={th}>{x}</th>)}
                </tr>
              </thead>
              <tbody>
                {act.porHora.map((h) => (
                  <tr key={h.hora}>
                    <td style={td}>{String(h.hora).padStart(2, "0")}:00 – {String(h.hora + 1).padStart(2, "0")}:00</td>
                    {cartillas.map((k, i) => <td key={k.clave} style={td}>{h.sellos[i] || 0}</td>)}
                    {tipo ? (
                      <>
                        <td style={td}>{h.programa?.operaciones ?? 0}</td>
                        {conCanjes && <td style={td}>{h.programa?.canjes ?? 0}</td>}
                        <td style={{ ...td, color: h.programa?.correcciones ? C.mal : C.tenue }}>{h.programa?.correcciones ?? 0}</td>
                      </>
                    ) : (
                      <>
                        <td style={{ ...td, color: h.quitados ? C.mal : C.tenue }}>{h.quitados}</td>
                        <td style={td}>{h.premios}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {completo && unDia && act.filas.length > 0 && (
        <section style={panel}>
          <h2 style={h2}>Movimientos · {act.filas.length}</h2>
          <div style={{ overflowX: "auto" }}>
            <table style={tabla}>
              <thead>
                <tr>{["Hora", "", "Cliente", "Qué", ...importes.map((c) => c.titulo), "Quién"].map((x, i) => <th key={i} style={th}>{x}</th>)}</tr>
              </thead>
              <tbody>
                {act.filas.map((f, i) => {
                  const c = porSerial.get(f.serial);
                  return (
                    <tr key={`${f.ts}-${i}`} onClick={c ? () => onVerFicha(f.serial) : undefined}
                      style={{ cursor: c ? "pointer" : "default", background: f.fueraDeHorario ? C.ojoFondo : undefined }}>
                      <td style={{ ...td, fontVariantNumeric: "tabular-nums" }}>{f.hora}</td>
                      <td style={td}><span style={chipCodigo(accent)}>{c?.codigo || "—"}</span></td>
                      <td style={td}>{c ? c.nombre || <span style={{ color: C.tenue }}>sin nombre</span> : <span style={{ color: C.tenue }}>ya no está</span>}</td>
                      <td style={{ ...td, color: f.deshecho ? C.tenue : f.clase === "correccion" ? C.mal : C.texto }}>
                        {/* El texto de la caja ya dice qué y de qué cartilla ("Punto Cafés 3/8"). */}
                        {f.clase === "alta" ? QUE.alta : f.clase === "libro" ? [f.que, f.mensaje].filter(Boolean).join(". ") : f.mensaje}
                        {f.fueraDeHorario && (
                          <span style={{ marginLeft: 8, color: C.ojoTexto, fontSize: 12, fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 4, verticalAlign: "-2px" }}>
                            <Icono nombre="reloj" tam={13} /> fuera de horario
                          </span>
                        )}
                      </td>
                      {importes.map((c) => (
                        <td key={c.titulo} style={{ ...td, fontVariantNumeric: "tabular-nums", color: f.deshecho ? C.tenue : C.texto, textDecoration: f.deshecho ? "line-through" : undefined }}>
                          {f[c.campo] ? c.escribir(f[c.campo]) : ""}
                        </td>
                      ))}
                      <td style={{ ...td, color: C.suave }}>{quienTexto(f, n.plantilla) || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

/**
 * Las cifras de un tipo nuevo: lo cobrado, el saldo dado y el gastado. Si no mueve dinero
 * ni usos (una racha, unos niveles), cuántas veces se usó la tarjeta y cuántos canjes.
 */
function CifrasDelTipo({ cuentas, act, antes, flecha, accent }) {
  const { dinero, totales: { programa = { operaciones: 0, canjes: 0, correcciones: 0 } } } = act;
  if (!cuentas.length) {
    const previo = (k) => antes?.totales.programa?.[k] ?? 0;
    return (
      <>
        <Cifra label="En la caja" valor={programa.operaciones} accent={accent} cambio={flecha(programa.operaciones, previo("operaciones"))}
          pie={programa.correcciones ? `y ${programa.correcciones} ${programa.correcciones === 1 ? "corrección" : "correcciones"}` : "veces que se ha usado"} />
        <Cifra label="Canjes" valor={programa.canjes} cambio={flecha(programa.canjes, previo("canjes"))} pie="entregados" />
      </>
    );
  }
  const PIE = {
    cobrado: "ha entrado en la caja",
    sumado: dinero.corregido ? `y ${conSigno(dinero.corregido)} al corregir` : "a las tarjetas",
    gastado: "con la tarjeta",
    usos: dinero.vendidos ? `y ${dinero.vendidos} vendidos` : "gastados",
  };
  return cuentas.map((c, i) => {
    const previo = antes?.dinero?.[c.clave] ?? 0;
    return (
      <Cifra key={c.clave} label={c.label} valor={<span style={enUnaLinea(escrita(c, dinero))}>{escrita(c, dinero)}</span>} accent={i ? undefined : accent} pie={PIE[c.clave]}
        cambio={c.dinero && previo < MIN_COMPARAR ? null : flecha(dinero[c.clave], previo)} />
    );
  });
}

/** Una fila por día del periodo, también los de cero: un martes sin nada también es un dato. */
function DiaADia({ porDia, cartillas, descuento, cuentas, onAbrir }) {
  const dos = cartillas.length > 1;
  // En un tipo nuevo (`cuentas`), el dinero de cada día; sin dinero, cuántas veces se usó.
  const titulos = !cuentas ? ["Quitados", descuento ? "Cupones" : "Premios"]
    : cuentas.length ? cuentas.map((c) => c.label) : ["En la caja", "Canjes"];
  return (
    <section style={panel}>
      <h2 style={h2}>Día a día</h2>
      <div style={{ overflowX: "auto" }}>
        <table style={tabla}>
          <thead>
            <tr>
              {["Día", ...cartillas.map((k) => (dos ? k.nombre : "Puntos")), ...titulos, "Clientes", ""]
                .map((x, i) => <th key={i} style={th}>{x}</th>)}
            </tr>
          </thead>
          <tbody>
            {porDia.map((dia) => {
              const premios = dia.porCartilla.reduce((a, k) => a + k.premios, 0);
              const quitados = dia.porCartilla.reduce((a, k) => a + k.quitados, 0);
              const vacio = !dia.atendidos && !dia.altas;
              const apagado = vacio ? C.tenue : C.texto;
              return (
                <tr key={dia.fecha} onClick={() => onAbrir(dia.fecha)} style={{ cursor: "pointer" }} title="Ver los movimientos de ese día">
                  <td style={{ ...td, color: apagado }}>
                    {diaCortoTexto(dia.fecha)}
                    {dia.cerrado && <span style={{ marginLeft: 8, fontSize: 12, color: C.tenue }}>cerrado</span>}
                  </td>
                  {cartillas.map((k, i) => <td key={k.clave} style={{ ...td, color: apagado }}>{dia.porCartilla[i].sellos}</td>)}
                  {!cuentas && <td style={{ ...td, color: quitados ? C.mal : C.tenue }}>{quitados}</td>}
                  {!cuentas && <td style={{ ...td, color: apagado }}>{premios}</td>}
                  {cuentas?.map((c) => (
                    <td key={c.clave} style={{ ...td, color: dia.dinero[c.clave] ? C.texto : C.tenue, fontVariantNumeric: "tabular-nums" }}>{escrita(c, dia.dinero)}</td>
                  ))}
                  {cuentas && !cuentas.length && ["operaciones", "canjes"].map((k) => (
                    <td key={k} style={{ ...td, color: apagado }}>{dia.programa?.[k] ?? 0}</td>
                  ))}
                  <td style={{ ...td, color: apagado }}>{dia.atendidos}</td>
                  <td style={{ ...td, color: C.tenue, textAlign: "right" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                      {dia.fueraDeHorario > 0 && <span style={{ color: C.ojoTexto, display: "inline-flex" }} title="Con movimientos fuera de horario"><Icono nombre="reloj" tam={13} /></span>}
                      ›
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const modoBtn = (activo, accent) => ({ ...solapa(activo, accent), padding: "0.4rem 0.75rem", fontSize: 13 });
const flechaBtn = { ...botonPequeno, minWidth: 40, fontSize: 18, lineHeight: 1 };
const fechaCampo = { ...campo, width: "auto" };
const etiquetaRango = { minWidth: 110, textAlign: "center", fontSize: 14, fontWeight: 600, color: C.texto };
const enlace = {
  border: 0, background: "none", padding: "6px 2px", color: C.suave, fontSize: 13, fontWeight: 600,
  cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3,
};
const parrafo = { margin: "0 0 8px", color: C.suave };
const tabla = { width: "100%", borderCollapse: "collapse", fontSize: 14 };
const th = {
  textAlign: "left", fontSize: 11, fontWeight: 600, color: C.tenue, textTransform: "uppercase",
  letterSpacing: 0.6, padding: "0 10px 8px 0", borderBottom: `1px solid ${C.borde}`, whiteSpace: "nowrap",
};
const td = { padding: "9px 10px 9px 0", borderBottom: `1px solid ${C.borde}`, verticalAlign: "middle", whiteSpace: "nowrap" };
const nota = { fontSize: 13, color: C.suave, background: C.panelSuave, border: `1px solid ${C.borde}`, borderRadius: 10, padding: "12px 14px", margin: 0 };
