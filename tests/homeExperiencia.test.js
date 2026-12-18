import { describe, it, expect } from "vitest";
import {
  trasSumar, cartillaLlena, PUNTOS_DE_PARTIDA, PROMOS, promoTras, pasoPorId,
  PASOS, PASOS_DEL_PANEL, pasoDeHash, siguienteDe, anteriorDe, avanceDe, hashDe,
} from "@/app/home/experiencia/logica";
import { stripDelPase } from "@/lib/apple/dibujo";
import { INICIAL, META_WEB, SECCIONES, PLANTILLAS, PALETAS, MODOS_DOS, tarjetaDe, limpiar, conPlantilla, plantillaDe } from "@/app/home/tarjeta/opciones";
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
    expect(PASOS.map((p) => p.id)).toEqual(["plantilla", "icono", "detalles", "regalo", "nombre", "prueba", "guarda", "precios"]);
    expect(new Set(PASOS.map((p) => p.id)).size).toBe(PASOS.length);
  });

  it("el panel cuenta siete pasos: los precios son otra pantalla", () => {
    expect(PASOS_DEL_PANEL).toHaveLength(7);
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
    expect(pasoDeHash("#detalles")).toBe("detalles");
    expect(pasoDeHash("prueba")).toBe("prueba");
  });

  it("sin hash, o con uno desconocido o de antes, se empieza por la plantilla", () => {
    expect(pasoDeHash("")).toBe("plantilla");
    expect(pasoDeHash(undefined)).toBe("plantilla");
    expect(pasoDeHash("#nada")).toBe("plantilla");
    expect(pasoDeHash("#premios")).toBe("plantilla");
    expect(pasoDeHash("#color")).toBe("plantilla");
    expect(pasoDeHash("#hola")).toBe("plantilla");
  });

  it("a los precios no se llega por URL sin haber pasado por guardar", () => {
    expect(pasoDeHash("#precios")).toBe("guarda");
    expect(pasoDeHash("#precios", { puedePrecios: true })).toBe("precios");
  });

  it("el primero va sin hash y el resto con el suyo", () => {
    expect(hashDe("plantilla")).toBe("");
    expect(hashDe("icono")).toBe("#icono");
  });

  it("siguiente y anterior recorren la lista y se acaban en sus extremos", () => {
    expect(siguienteDe("plantilla")).toBe("icono");
    expect(siguienteDe("nombre")).toBe("prueba");
    expect(siguienteDe("guarda")).toBe("precios");
    expect(siguienteDe("precios")).toBeNull();
    expect(anteriorDe("icono")).toBe("plantilla");
    expect(anteriorDe("precios")).toBe("guarda");
    expect(anteriorDe("plantilla")).toBeNull();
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

describe("las plantillas de las que se parte", () => {
  it("cada una dice cuántos premios y cómo se cuentan, y nada más", () => {
    expect(new Set(PLANTILLAS.map((p) => p.id)).size).toBe(PLANTILLAS.length);
    expect(new Set(PLANTILLAS.map((p) => JSON.stringify(p.eleccion))).size).toBe(PLANTILLAS.length);
    for (const p of PLANTILLAS) {
      // Ni color ni icono: se pintan con los que se lleven puestos.
      expect(Object.keys(p.eleccion).sort(), p.id).toEqual(["cartillas", "modo"]);
      // limpiar() no le cambia nada: con dos premios, el modo cabe dos veces en la banda.
      expect(limpiar(p.eleccion), p.id).toMatchObject(p.eleccion);
      if (p.eleccion.cartillas === 2) expect(MODOS_DOS.some((m) => m.id === p.eleccion.modo), p.id).toBe(true);
      expect(p.nombre, p.id).toBeTruthy();
    }
  });

  it("son filas enteras de tres", () => {
    expect(PLANTILLAS.length % 3).toBe(0);
  });

  it("se empieza con la primera puesta", () => {
    expect(plantillaDe(INICIAL)).toBe(PLANTILLAS[0].id);
  });

  it("poner una deja el color, los iconos, el nombre y el regalo", () => {
    const antes = { ...INICIAL, paleta: "rosa", icono: "donut", icono2: "helado", nombre: "Café Ruzafa", regalo: 2 };
    for (const p of PLANTILLAS) {
      const tras = conPlantilla(antes, p.id);
      expect(tras).toMatchObject({ ...p.eleccion, paleta: "rosa", icono: "donut", icono2: "helado", nombre: "Café Ruzafa", regalo: 2 });
      expect(plantillaDe(tras), p.id).toBe(p.id);
    }
  });

  it("cada plantilla se pinta en cualquier color", () => {
    for (const paleta of PALETAS) {
      for (const p of PLANTILLAS) {
        const { negocio, cliente } = tarjetaDe(conPlantilla({ ...INICIAL, paleta: paleta.id }, p.id));
        expect(negocio.tema.cardBg, `${p.id} en ${paleta.id}`).toBe(paleta.cardBg);
        expect(stripDelPase(negocio, cliente).svg.length).toBeGreaterThan(100);
      }
    }
  });

  it("con dos premios lado a lado, la taza va a la derecha", () => {
    for (const p of PLANTILLAS.filter((x) => x.eleccion.cartillas === 2)) {
      const { negocio } = tarjetaDe(conPlantilla({ ...INICIAL, icono: "taza", icono2: "galleta" }, p.id));
      expect(negocio.cartillas).toHaveLength(2);
      if (negocio.tema.doble === "lados") expect(negocio.cartillas[0].marca, p.id).not.toBe("taza");
    }
  });
});

describe("la tarjeta del visitante: el regalo", () => {
  it("con regalo, la tarjeta nueva lo marca; tras el primer premio ya no", () => {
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
