import { it, expect } from "vitest";
import { medicionDe } from "../src/lib/objetivos";
import { efectoCampana } from "../src/lib/crm";

const creado = "2026-03-27T13:00:00.000Z";
const ahora = Date.parse(creado);
const horario = { zona: "Europe/Madrid" };

it("compara solo plazos completos con las mismas tarjetas ya activas", () => {
  const seriales = Array.from({ length: 20 }, (_, i) => String(i));
  const c = { creado, seriales, ...medicionDe("finde", horario, ahora) };
  const eventos = seriales.map(serial => ({ serial, tipo: "sellar", ts: "2026-03-01T10:00:00Z" }));
  eventos.push({ serial: "0", tipo: "sellar", ts: "2026-03-21T11:00:00Z" });
  expect(efectoCampana(c, eventos, [], ahora).anteriores).toBeUndefined();
  expect(efectoCampana(c, eventos, [], Date.parse(c.hasta)).anteriores).toBe(1);
});

it("mide hasta el lunes local aunque cambie la hora el domingo", () => {
  expect(medicionDe("finde", horario, ahora).hasta).toBe("2026-03-29T22:00:00.000Z");
  expect(medicionDe("cierre", null, ahora).hasta).toBe("2026-03-27T23:00:00.000Z");
  expect(medicionDe("temporada", horario, ahora).hasta).toBe("2026-04-26T13:00:00.000Z");
  expect(medicionDe("__proto__", horario, ahora).objetivo).toBe("recuperar");
});

it("cada visita queda en el último envío a su tarjeta y solo dentro del plazo", () => {
  const c = { creado, seriales: ["a","b","c","d"], ...medicionDe("finde", horario, ahora) };
  const siguiente = { creado: "2026-03-28T13:00:00Z", seriales: ["a"] };
  const visita = (serial, ts = "2026-03-29T13:30:00Z") => ({ serial, ts, tipo: "sellar" });
  const eventos = [visita("a"), visita("b"), visita("b"), visita("c", c.hasta), visita("d", creado)];
  expect(efectoCampana(c, eventos, [c, siguiente])).toEqual({ volvieron: 1, tasa: 25 });
  expect(efectoCampana(siguiente, eventos, [c, siguiente])).toEqual({ volvieron: 1, tasa: 100 });
});
