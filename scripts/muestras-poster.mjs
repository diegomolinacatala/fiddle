// Vistas de muestra de cada tipo de tarjeta para mirar un diseño (scripts/ver-poster.mjs --muestra)
// sin depender del código del tipo. Son como las que devuelve `vista()` de lib/tipos/<tipo>.js.
const base = { unidad: null, detalle: "", progreso: null, meta: null, marcas: null, piezas: null, nivel: null, estado: "activa", ocasion: null };
const f = (cab, principales, pie) => ({ cabecera: { label: cab[0], value: cab[1] }, principales: principales.map(([label, value], i) => ({ key: `p${i}`, label, value })), pie: { label: "", value: pie } });
const semanas = (n, t) => Array.from({ length: t }, (_, i) => `S${i + 1}`);

export const MUESTRAS = {
  puntos: [
    ["A mitad de camino", { ...base, etiqueta: "TUS PUNTOS", titular: "340", unidad: "puntos", detalle: "10 puntos por cada euro", progreso: 0.68, meta: { nombre: "Café y bollería", falta: "Te faltan 160" }, marcas: [{ parte: 0.25, nombre: "Café", hecho: true }, { parte: 0.5, nombre: "Café y bollo", hecho: false }, { parte: 1, nombre: "Desayuno para dos", hecho: false }] }, f(["PUNTOS", "340"], [["SIGUIENTE", "Café y bollo"], ["FALTAN", "160"]], "Ya puedes pedir un café gratis")],
    ["Premio listo", { ...base, etiqueta: "TUS PUNTOS", titular: "1.240", unidad: "puntos", detalle: "Tienes premio para elegir", progreso: 1, meta: null, marcas: [{ parte: 0.25, nombre: "Café", hecho: true }, { parte: 0.5, nombre: "Café y bollo", hecho: true }, { parte: 1, nombre: "Desayuno para dos", hecho: true }], estado: "premio" }, f(["PUNTOS", "1.240"], [["TUS PREMIOS", "Elige el tuyo"]], "Pídelo en la caja")],
    ["Recién sacada", { ...base, etiqueta: "TUS PUNTOS", titular: "50", unidad: "puntos", detalle: "50 de regalo por empezar", progreso: 0.2, meta: { nombre: "Café", falta: "Te faltan 200" }, marcas: [{ parte: 0.25, nombre: "Café", hecho: false }, { parte: 0.5, nombre: "Café y bollo", hecho: false }, { parte: 1, nombre: "Desayuno para dos", hecho: false }], estado: "nueva" }, f(["PUNTOS", "50"], [["SIGUIENTE", "Café"], ["FALTAN", "200"]], "10 puntos por cada euro")],
  ],
  cashback: [
    ["Con saldo", { ...base, etiqueta: "TU SALDO", titular: "12,85", unidad: "€", detalle: "Vuelve el 5 % de cada compra", progreso: 1 }, f(["VUELVE", "5 %"], [["TU SALDO", "12,85 €"]], "Úsalo en tu próxima compra")],
    ["Recién sacada", { ...base, etiqueta: "TU SALDO", titular: "0,40", unidad: "€", detalle: "Vuelve el 5 % de cada compra", progreso: 0.4, meta: { nombre: "Usar tu saldo", falta: "Te faltan 0,60 €" }, estado: "nueva" }, f(["VUELVE", "5 %"], [["TU SALDO", "0,40 €"]], "Se usa desde 1 €")],
  ],
  saldo: [
    ["Con saldo", { ...base, etiqueta: "TU SALDO", titular: "38,60", unidad: "€", detalle: "3,50 € de regalo de la casa", progreso: 0.7 }, f(["SALDO", "38,60 €"], [["TU SALDO", "38,60 €"], ["ÚLTIMO PAGO", "3,40 €"]], "Paga con esta tarjeta en la caja")],
    ["Casi vacía", { ...base, etiqueta: "TU SALDO", titular: "2,10", unidad: "€", detalle: "Recarga 20 € y llévate 22 €", progreso: 0.05 }, f(["SALDO", "2,10 €"], [["TU SALDO", "2,10 €"], ["ÚLTIMO PAGO", "4,80 €"]], "Recarga 20 € y llévate 22 €")],
    ["Recién sacada", { ...base, etiqueta: "TU SALDO", titular: "0,00", unidad: "€", detalle: "Recarga 20 € y llévate 22 €", progreso: 0, estado: "nueva" }, f(["SALDO", "0,00 €"], [["TU SALDO", "0,00 €"]], "Recarga en la caja")],
  ],
  niveles: ["Cliente", "Plata", "Oro"].map((nombre, i) => [nombre, { ...base, etiqueta: "TU NIVEL", titular: nombre, detalle: ["Te faltan 5 visitas para Plata", "Te faltan 18 visitas para Oro", "Un café invitado al mes"][i], progreso: [0.58, 0.52, 1][i], meta: i < 2 ? { nombre: ["Plata", "Oro"][i], falta: ["Te faltan 5 visitas", "Te faltan 18 visitas"][i] } : null, nivel: { indice: i, total: 3, nombre, nombres: ["Cliente", "Plata", "Oro"] }, marcas: [{ parte: 0.24, nombre: "Plata", hecho: i > 0 }, { parte: 1, nombre: "Oro", hecho: i > 1 }], estado: i === 2 ? "premio" : "activa" }, f(["VISITAS", ["7", "32", "61"][i]], [["TU NIVEL", nombre], ["TUS VENTAJAS", ["Avisos VIP", "Extra gratis", "Café al mes"][i]]], ["Te faltan 5 visitas para Plata", "Te faltan 18 visitas para Oro", "Oro hasta el 14 dic 2027"][i])]).reverse(),
  regalo: [
    ["Cumpleaños", { ...base, etiqueta: "PARA TI", titular: "30", unidad: "€", detalle: "Feliz cumpleaños", progreso: 1, ocasion: "cumple" }, f(["SALDO", "30 €"], [["TE QUEDAN", "30,00 €"]], "Gástala cuando quieras, sin prisa")],
    ["Navidad, empezada", { ...base, etiqueta: "PARA TI", titular: "18,50", unidad: "€", detalle: "Feliz Navidad", progreso: 0.37, ocasion: "navidad" }, f(["SALDO", "18,50 €"], [["TE QUEDAN", "18,50 €"], ["ERA DE", "50 €"]], "Gástala cuando quieras, sin prisa")],
    ["Gracias", { ...base, etiqueta: "PARA TI", titular: "20", unidad: "€", detalle: "Gracias por todo", progreso: 1, ocasion: "gracias" }, f(["SALDO", "20 €"], [["TE QUEDAN", "20,00 €"]], "Gástala cuando quieras, sin prisa")],
    ["Sin activar", { ...base, etiqueta: "TARJETA REGALO", titular: "0", unidad: "€", detalle: "Elige el importe en la caja", progreso: 0, estado: "nueva", ocasion: "sorpresa" }, f(["SALDO", "0 €"], [["TARJETA REGALO", "Sin activar"]], "Elige el importe en la caja")],
    ["Gastada", { ...base, etiqueta: "PARA TI", titular: "0", unidad: "€", detalle: "Esperamos que te gustara", progreso: 0, estado: "gastada", ocasion: "cumple" }, f(["SALDO", "0 €"], [["TE QUEDAN", "0,00 €"]], "Ya está gastada")],
  ],
  bono: [
    ["Le quedan 7", { ...base, etiqueta: "TE QUEDAN", titular: "7", unidad: "cafés", detalle: "Bono de 10 cafés", progreso: 0.7, piezas: { llenas: 7, total: 10, dibujos: null, nombres: null } }, f(["QUEDAN", "7 de 10"], [["TU BONO", "7 cafés"]], "Enseña el código y disfruta")],
    ["Le quedan 2", { ...base, etiqueta: "TE QUEDAN", titular: "2", unidad: "cafés", detalle: "Renueva cuando quieras", progreso: 0.2, piezas: { llenas: 2, total: 10, dibujos: null, nombres: null } }, f(["QUEDAN", "2 de 10"], [["TU BONO", "2 cafés"]], "Renueva cuando quieras")],
    ["Sin bono", { ...base, etiqueta: "BONO", titular: "0", unidad: "cafés", detalle: "10 cafés por 15,30 €", progreso: 0, piezas: { llenas: 0, total: 10, dibujos: null, nombres: null }, estado: "nueva" }, f(["QUEDAN", "0"], [["TU BONO", "Sin activar"]], "10 cafés por 15,30 €")],
  ],
  socio: [
    ["Al corriente", { ...base, etiqueta: "SOCIO", titular: "Activo", detalle: "Tu café de hoy te espera", progreso: 0.63, meta: { nombre: "Renovar", falta: "Quedan 19 días" }, piezas: { llenas: 19, total: 24, dibujos: null, nombres: null } }, f(["SOCIO", "Activo"], [["HOY", "1 café"], ["HASTA EL", "9 ene"]], "Quedan 19 días")],
    ["Usado hoy", { ...base, etiqueta: "SOCIO", titular: "Activo", detalle: "Hasta mañana: el de hoy ya está", progreso: 0.4, meta: { nombre: "Renovar", falta: "Quedan 12 días" }, piezas: { llenas: 12, total: 24, dibujos: null, nombres: null } }, f(["SOCIO", "Activo"], [["HOY", "Ya usado"], ["HASTA EL", "2 ene"]], "Quedan 12 días")],
    ["Caducado", { ...base, etiqueta: "SOCIO", titular: "Pausa", detalle: "Renueva y sigue donde estabas", progreso: 0, estado: "caducada", piezas: { llenas: 0, total: 24, dibujos: null, nombres: null } }, f(["SOCIO", "Pausa"], [["TU CUOTA", "25 € al mes"]], "Renueva en la caja")],
  ],
  racha: [
    ["Tres de cuatro", { ...base, etiqueta: "TU RACHA", titular: "3", unidad: "semanas", detalle: "Una más y premio", progreso: 0.75, meta: { nombre: "Café y bollería", falta: "Te falta 1 semana" }, piezas: { llenas: 3, total: 4, dibujos: null, nombres: semanas(0, 4) } }, f(["RÉCORD", "6 sem."], [["TU RACHA", "3 de 4"], ["PREMIO", "Café y bollo"]], "Esta semana ya cuenta")],
    ["Premio", { ...base, etiqueta: "TU RACHA", titular: "4", unidad: "semanas", detalle: "Premio: café y bollería", progreso: 1, piezas: { llenas: 4, total: 4, dibujos: null, nombres: semanas(0, 4) }, estado: "premio" }, f(["RÉCORD", "6 sem."], [["TU PREMIO", "Café y bollería"]], "Pídelo en la caja")],
    ["Empezando", { ...base, etiqueta: "TU RACHA", titular: "0", unidad: "semanas", detalle: "Ven una vez por semana", progreso: 0, meta: { nombre: "Café y bollería", falta: "Te faltan 4 semanas" }, piezas: { llenas: 0, total: 4, dibujos: null, nombres: semanas(0, 4) }, estado: "nueva" }, f(["RÉCORD", "0 sem."], [["TU RACHA", "0 de 4"], ["PREMIO", "Café y bollo"]], "Ven una vez por semana")],
  ],
  coleccion: [
    ["Cinco de ocho", { ...base, etiqueta: "TU PASAPORTE", titular: "5", unidad: "de 8", detalle: "Prueba los 8 y te invitamos", progreso: 0.625, meta: { nombre: "Merienda para dos", falta: "Te faltan 3" }, piezas: { llenas: 5, total: 8, dibujos: ["taza", "croissant", "tarta", "bote", "galleta", "zumo", "pan", "helado"], nombres: ["Espresso", "Croissant", "Tarta", "Chai", "Cookie", "Zumo", "Hogaza", "Helado"], hechas: [0, 1, 3, 4, 6] } }, f(["LLEVAS", "5 de 8"], [["TU PASAPORTE", "5 de 8"], ["PREMIO", "Merienda x2"]], "Te falta probar: tarta, zumo, helado")],
    ["Completa", { ...base, etiqueta: "TU PASAPORTE", titular: "8", unidad: "de 8", detalle: "Lo has probado todo", progreso: 1, piezas: { llenas: 8, total: 8, dibujos: ["taza", "croissant", "tarta", "bote", "galleta", "zumo", "pan", "helado"], nombres: ["Espresso", "Croissant", "Tarta", "Chai", "Cookie", "Zumo", "Hogaza", "Helado"], hechas: [0, 1, 2, 3, 4, 5, 6, 7] }, estado: "premio" }, f(["LLEVAS", "8 de 8"], [["TU PREMIO", "Merienda para dos"]], "Pídelo en la caja")],
    ["Empezando", { ...base, etiqueta: "TU PASAPORTE", titular: "0", unidad: "de 8", detalle: "Prueba los 8 y te invitamos", progreso: 0, meta: { nombre: "Merienda para dos", falta: "Te faltan 8" }, piezas: { llenas: 0, total: 8, dibujos: ["taza", "croissant", "tarta", "bote", "galleta", "zumo", "pan", "helado"], nombres: ["Espresso", "Croissant", "Tarta", "Chai", "Cookie", "Zumo", "Hogaza", "Helado"], hechas: [] }, estado: "nueva" }, f(["LLEVAS", "0 de 8"], [["TU PASAPORTE", "0 de 8"], ["PREMIO", "Merienda x2"]], "Empieza por el que quieras")],
  ],
};
