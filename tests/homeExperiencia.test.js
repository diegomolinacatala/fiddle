import { describe, it, expect } from "vitest";
import {
  trasSumar, cartillaLlena, PUNTOS_DE_PARTIDA, PROMOS, promoTras, pasoPorId,
  PASOS, PASOS_DEL_PANEL, pasoDeHash, siguienteDe, anteriorDe, avanceDe, hashDe,
} from "@/app/home/experiencia/logica";
import { stripDelPase } from "@/lib/apple/dibujo";
import { INICIAL, META_WEB, SECCIONES, PALETAS, MODOS_DOS, tarjetaDe, limpiar, formasDe } from "@/app/home/tarjeta/opciones";
import { avisoDePromo } from "@/app/home/demo";
import { camposDelPase } from "@/lib/apple/pase";

describe("la prueba de la web: sumar puntos", () => {
  it("un toque suma un punto y no da premio", () => {
    expect(trasSumar(3)).toEqual({ puntos: 4, premio: false });
  });

  it("el toque que llena la cartilla sigue sin dar premio", () => {
    expect(trasSumar(META_WEB - 1)).toEqual({ puntos: META_WEB, premio: false });
  });

  it("con la cartilla llena, el toque siguiente da el premio y la vacía", () => {
    expect(trasSumar(META_WEB)).toEqual({ puntos: 0, premio: true });
  });

  it("la cartilla está llena al llegar a la meta y no antes", () => {
    expect(cartillaLlena(META_WEB - 1)).toBe(false);
    expect(cartillaLlena(META_WEB)).toBe(true);
  });

  it("empieza con algunos puntos pero sin la cartilla llena", () => {
    expect(PUNTOS_DE_PARTIDA).toBeGreaterThan(0);
    expect(cartillaLlena(PUNTOS_DE_PARTIDA)).toBe(false);
  });
});

describe("el recorrido: los pasos y la URL", () => {
  it("los pasos van en este orden y no repiten id", () => {
    expect(PASOS.map((p) => p.id)).toEqual(["icono", "color", "puntos", "nombre", "prueba", "guarda", "precios"]);
    expect(new Set(PASOS.map((p) => p.id)).size).toBe(PASOS.length);
  });

  it("el panel cuenta seis pasos: los precios son otra pantalla", () => {
    expect(PASOS_DEL_PANEL).toHaveLength(6);
    expect(PASOS_DEL_PANEL.some((p) => p.id === "precios")).toBe(false);
  });

  it("cada paso de diseño apunta a un paso de tarjeta/opciones y a su misma parte", () => {
    for (const p of PASOS.filter((x) => x.seccion)) {
      const s = SECCIONES.find((x) => x.id === p.seccion);
      expect(s, p.id).toBeTruthy();
      expect(p.parte).toBe(s.parte);
    }
  });

  it("un hash conocido lleva a su paso, con o sin la almohadilla", () => {
    expect(pasoDeHash("#puntos")).toBe("puntos");
    expect(pasoDeHash("prueba")).toBe("prueba");
  });

  it("sin hash, o con uno desconocido o de antes, se empieza por el premio", () => {
    expect(pasoDeHash("")).toBe("icono");
    expect(pasoDeHash(undefined)).toBe("icono");
    expect(pasoDeHash("#nada")).toBe("icono");
    expect(pasoDeHash("#premios")).toBe("icono");
    expect(pasoDeHash("#plantilla")).toBe("icono");
    expect(pasoDeHash("#regalo")).toBe("icono");
    expect(pasoDeHash("#hola")).toBe("icono");
  });

  it("a los precios no se llega por URL sin haber pasado por guardar", () => {
    expect(pasoDeHash("#precios")).toBe("guarda");
    expect(pasoDeHash("#precios", { puedePrecios: true })).toBe("precios");
  });

  it("el primero va sin hash y el resto con el suyo", () => {
    expect(hashDe("icono")).toBe("");
    expect(hashDe("color")).toBe("#color");
  });

  it("siguiente y anterior recorren la lista y se acaban en sus extremos", () => {
    expect(siguienteDe("icono")).toBe("color");
    expect(siguienteDe("nombre")).toBe("prueba");
    expect(siguienteDe("guarda")).toBe("precios");
    expect(siguienteDe("precios")).toBeNull();
    expect(anteriorDe("color")).toBe("icono");
    expect(anteriorDe("precios")).toBe("guarda");
    expect(anteriorDe("icono")).toBeNull();
  });

  it("el avance crece paso a paso, nunca sale de 0 a 1 y los precios lo llenan", () => {
    const avances = PASOS.map((p) => avanceDe(p.id));
    for (let i = 1; i < avances.length; i++) expect(avances[i]).toBeGreaterThanOrEqual(avances[i - 1]);
    expect(Math.min(...avances)).toBeGreaterThan(0);
    expect(Math.max(...avances)).toBe(1);
    expect(avanceDe("guarda")).toBe(1);
    expect(avanceDe("desconocido")).toBe(0);
  });
});

describe("cómo se llena: las formas que se ofrecen", () => {
  it("son cuatro, las mismas con uno o dos premios, y caben en la banda", () => {
    for (const n of [1, 2]) {
      const formas = formasDe(n);
      expect(formas.map((f) => f.id), String(n)).toEqual(["relleno", "casillas", "anillos", "barra"]);
      for (const f of formas) expect(limpiar({ ...INICIAL, cartillas: n, modo: f.id }).modo, `${n} ${f.id}`).toBe(f.id);
    }
    expect(formasDe(2).every((f) => MODOS_DOS.includes(f))).toBe(true);
  });

  it("la de partida es una de ellas", () => {
    expect(formasDe(INICIAL.cartillas).some((f) => f.id === INICIAL.modo)).toBe(true);
  });

  it("cada forma se pinta en cualquier color, con uno o dos premios", () => {
    for (const paleta of PALETAS) {
      for (const n of [1, 2]) {
        for (const f of formasDe(n)) {
          const { negocio, cliente } = tarjetaDe({ ...INICIAL, paleta: paleta.id, cartillas: n, modo: f.id });
          expect(negocio.tema.cardBg, `${f.id} en ${paleta.id}`).toBe(paleta.cardBg);
          expect(stripDelPase(negocio, cliente).svg.length).toBeGreaterThan(100);
        }
      }
    }
  });

  it("con dos premios lado a lado, la taza va a la derecha", () => {
    for (const f of formasDe(2)) {
      const { negocio } = tarjetaDe({ ...INICIAL, cartillas: 2, modo: f.id, icono: "taza", icono2: "galleta" });
      expect(negocio.cartillas).toHaveLength(2);
      if (negocio.tema.doble === "lados") expect(negocio.cartillas[0].marca, f.id).not.toBe("taza");
    }
  });
});

describe("la tarjeta de la demo empieza sin regalo", () => {
  it("de partida no hay puntos de regalo", () => {
    expect(limpiar(INICIAL).regalo).toBe(0);
  });

  it("lo guardado antes con regalo se sigue pintando: lo marca hasta el primer premio", () => {
    const nueva = tarjetaDe({ ...INICIAL, regalo: 2 }, { puntos: 2 });
    expect(nueva.cliente.sellos).toBe(2);
    const dado = tarjetaDe({ ...INICIAL, regalo: 2 }, { puntos: 2, premios: 1 });
    const sin = tarjetaDe(INICIAL, { puntos: 2 });
    const banda = (t) => stripDelPase(t.negocio, t.cliente).svg;
    expect(banda(nueva)).not.toBe(banda(sin));
    expect(banda(dado)).toBe(banda(sin));
  });
});

describe("la tarjeta del visitante lleva los puntos de la prueba", () => {
  it("refleja los puntos en los sellos del cliente", () => {
    expect(tarjetaDe(INICIAL, { puntos: 3 }).cliente.sellos).toBe(3);
  });

  it("acota los puntos entre 0 y la meta", () => {
    expect(tarjetaDe(INICIAL, { puntos: -4 }).cliente.sellos).toBe(0);
    expect(tarjetaDe(INICIAL, { puntos: 999 }).cliente.sellos).toBe(META_WEB);
  });
});

describe("la prueba: la promoción que se manda a todos", () => {
  it('hay varias, cortas y sin repetir', () => {
    expect(PROMOS.length).toBeGreaterThan(1);
    expect(new Set(PROMOS).size).toBe(PROMOS.length);
    for (const p of PROMOS) expect(p.length).toBeLessThanOrEqual(30);
  });

  it('cada envío da la siguiente y, al acabar, da la vuelta', () => {
    expect(promoTras(0)).toBe(PROMOS[0]);
    expect(promoTras(1)).toBe(PROMOS[1]);
    expect(promoTras(PROMOS.length)).toBe(PROMOS[0]);
    expect(promoTras(PROMOS.length + 1)).toBe(PROMOS[1]);
  });

  it('la promo entra en el pase como el campo PROMO que avisa al cambiar', () => {
    const { negocio, cliente } = tarjetaDe(INICIAL, { promo: PROMOS[0] });
    const campo = camposDelPase(cliente, negocio).secondaryFields.find((f) => f.label === 'PROMO');
    expect(campo).toMatchObject({ value: PROMOS[0], changeMessage: '%@' });
  });

  it('sin promo, el pase no lleva ese campo ni hay aviso de promoción', () => {
    const tarjeta = tarjetaDe(INICIAL);
    expect(camposDelPase(tarjeta.cliente, tarjeta.negocio).secondaryFields.some((f) => f.label === 'PROMO')).toBe(false);
    expect(avisoDePromo(tarjeta)).toBe('');
  });

  it('el aviso de promoción es el texto del campo', () => {
    expect(avisoDePromo(tarjetaDe(INICIAL, { promo: PROMOS[1] }))).toBe(PROMOS[1]);
  });

  it('la prueba enseña la tarjeta entera: la cámara no se acerca a la banda', () => {
    expect(pasoPorId('prueba').parte).toBe('todo');
  });
});
