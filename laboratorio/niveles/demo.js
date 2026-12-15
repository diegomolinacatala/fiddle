import QRCode from "qrcode";
import { estilos, medallon } from "./arte";
import { niveles, tarjetaDeNivel } from "./niveles";

const elemento = id => document.getElementById(id);
let puntos = 11;
let estilo = estilos[0];
let qr = "";
function pintar(anterior) {
  const t = tarjetaDeNivel(puntos);
  const tarjeta = elemento("tarjeta");
  tarjeta.style.cssText = `--f:${estilo.fondo};--l:${estilo.luz};--t:${t.tinta}`;
  tarjeta.innerHTML = `<div class="fila"><b>Casa Alba</b><small>Club ✦ 024</small></div>
    ${medallon(t, estilo)}
    <small>Nivel actual</small><h1>${t.nombre}</h1><p>${t.progreso}</p>
    <footer><span><label>Descuento fijo</label>${t.descuento} %</span>
    <span><label>Puntos</label>${puntos}</span><img src="${qr}" alt="QR de prueba"></footer>`;
  elemento("estilos").innerHTML = estilos.map(e =>
    `<button aria-pressed="${e === estilo}">${e.nombre}</button>`).join("");
  elemento("pasos").innerHTML = niveles.map(n =>
    `<button class="fila" aria-pressed="${t.nombre === n.nombre}"><div>${n.nombre}</div>
    <span>Desde ${n.desde} puntos</span>${n.descuento} %</button>`).join("");
  elemento("restar").disabled = !puntos;
  elemento("estado").textContent = anterior?.desde < t.desde
    ? `¡Has subido a ${t.nombre}! Ya tienes un ${t.descuento} % de descuento permanente.`
    : `Caja de prueba · ${t.descuento ? "Aplicar un " + t.descuento + " % de descuento" : "Sin descuento"} en la próxima compra.`;
}
function cambiar(valor) {
  const anterior = tarjetaDeNivel(puntos);
  puntos = Math.max(0, valor);
  pintar(anterior);
}
for (const id of ["estilos","pasos"]) {
  const grupo = elemento(id);
  grupo.onclick = evento => {
    const i = Array.from(grupo.children).indexOf(evento.target.closest("button"));
    if (i < 0) return;
    if (id === "pasos") return cambiar(niveles[i].desde);
    estilo = estilos[i];
    pintar();
    grupo.children[i].focus({preventScroll:true});
  };
}
elemento("sumar").onclick = () => cambiar(puntos + 1);
elemento("restar").onclick = () => cambiar(puntos - 1);
QRCode.toDataURL("DEMO-NIVELES-024", {width:240, margin:3}).then(url => {
  qr = url;
  pintar();
});
