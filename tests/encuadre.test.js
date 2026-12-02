import { describe, it, expect } from "vitest";
import {
  PROPORCION_MAX, proporcionValida, marcoPara, conAncho, limitesDeZoom, limitar,
  encuadreInicial, zoomEn, recorte, dibujoEnSalida, tamDeSalida, cajaDeTinta,
} from "@/lib/encuadre";
import { mascaraDeSilueta, cajaDeMascara, problemaDeIcono } from "@/lib/silueta";

const escena = { ancho: 320, alto: 240 };
const cerca = (a, b) => expect(Math.abs(a - b)).toBeLessThan(1e-6);

describe("encuadre", () => {
  it("el logo va de cuadrado a 160×50, y casi cuadrado es cuadrado", () => {
    expect(PROPORCION_MAX).toBe(3.2);
    expect(proporcionValida(0.5)).toBe(1);
    expect(proporcionValida(1.04)).toBe(1);
    expect(proporcionValida(2.5)).toBe(2.5);
    expect(proporcionValida(9)).toBe(3.2);
  });

  it("el marco estirable deja sitio al más ancho y estirarlo no cambia su alto", () => {
    const m = marcoPara(escena, { estirable: true, margen: 10 });
    cerca(m.alto, 300 / 3.2);
    expect(m.ancho).toBe(m.alto);
    const ancho = conAncho(m, 1000);
    expect(ancho.alto).toBe(m.alto);
    cerca(ancho.ancho, m.alto * 3.2);
    expect(conAncho(m, m.alto * 1.03).ancho).toBe(m.alto);
  });

  it("la foto de la banda llena el marco: ni se aleja de más ni enseña los bordes", () => {
    const marco = marcoPara(escena, { proporcion: 375 / 123 });
    const img = { ancho: 1200, alto: 800 };
    const { min } = limitesDeZoom(img, marco, true);
    const e = limitar({ zoom: min / 3, cx: 5000, cy: -5000 }, img, marco, true);
    expect(e.zoom).toBe(min);
    const r = recorte(e, img, marco);
    expect(r.x).toBeGreaterThanOrEqual(-1e-6);
    expect(r.y).toBeGreaterThanOrEqual(-1e-6);
    expect(r.x + r.w).toBeLessThanOrEqual(img.ancho + 1e-6);
    expect(r.y + r.h).toBeLessThanOrEqual(img.alto + 1e-6);
  });

  it("un logo se puede alejar y dejar aire, pero su centro no sale del marco", () => {
    const marco = marcoPara(escena, { estirable: true });
    const img = { ancho: 500, alto: 500 };
    const e = limitar({ zoom: 0.01, cx: 900, cy: 0 }, img, marco, false);
    expect(e.zoom).toBeLessThan(marco.alto / 500);
    expect(Math.abs(e.cx)).toBeLessThanOrEqual(marco.ancho / 2);
  });

  it("empieza con el dibujo centrado y llenando el marco", () => {
    const marco = { ancho: 200, alto: 100 };
    const img = { ancho: 1000, alto: 1000 };
    const caja = { x: 100, y: 400, w: 400, h: 200 };
    const e = encuadreInicial(img, marco, { caja });
    const r = recorte(e, img, marco);
    cerca(r.x + r.w / 2, 300);
    cerca(r.y + r.h / 2, 500);
    expect(r.w).toBeGreaterThan(400);
    expect(r.w).toBeLessThan(450);
  });

  it("acercar con los dedos deja quieto lo que hay bajo ellos", () => {
    const marco = { ancho: 200, alto: 200 };
    const img = { ancho: 800, alto: 600 };
    const e = { zoom: 0.5, cx: 10, cy: -20 };
    const punto = { x: 40, y: 30 };
    const enImagen = (est) => {
      const r = recorte(est, img, marco);
      return { x: r.x + (punto.x + marco.ancho / 2) / est.zoom, y: r.y + (punto.y + marco.alto / 2) / est.zoom };
    };
    const antes = enImagen(e);
    const despues = enImagen(zoomEn(e, 2.5, punto));
    cerca(antes.x, despues.x);
    cerca(antes.y, despues.y);
  });

  it("lo que se sube es exactamente lo del marco, a la proporción del marco", () => {
    const marco = { ancho: 240, alto: 80 };
    const img = { ancho: 900, alto: 600 };
    const e = { zoom: 0.7, cx: -30, cy: 12 };
    const salida = tamDeSalida(marco, 1024);
    expect(salida).toEqual({ ancho: 1024, alto: 341 });
    const d = dibujoEnSalida(e, img, marco, salida);
    const r = recorte(e, img, marco);
    // La esquina del recorte cae en el (0, 0) de la salida.
    cerca(d.x + (r.x / img.ancho) * d.w, 0);
    cerca(d.y + (r.y / img.alto) * d.h, 0);
    cerca(d.w / img.ancho, salida.ancho / r.w);
  });

  it("encuentra el dibujo dentro del margen blanco, y una foto se queda entera", () => {
    const w = 100;
    const h = 60;
    const rgba = new Uint8ClampedArray(w * h * 4).fill(255);
    for (let y = 20; y < 40; y += 1) for (let x = 30; x < 70; x += 1) rgba.set([20, 20, 20, 255], (y * w + x) * 4);
    const c = cajaDeTinta(rgba, w, h);
    expect(c.x).toBeGreaterThan(27);
    expect(c.x).toBeLessThan(30);
    expect(c.w).toBeGreaterThan(40);
    expect(c.w).toBeLessThan(44);
    const lisa = new Uint8ClampedArray(w * h * 4);
    for (let p = 0; p < w * h; p += 1) lisa.set([(p * 37) % 256, (p * 91) % 256, (p * 13) % 256, 255], p * 4);
    expect(cajaDeTinta(lisa, w, h)).toBeNull();
  });

  it("la silueta: lo opaco de un PNG, o lo que se aparta del fondo", () => {
    const rgba = new Uint8ClampedArray(4 * 4 * 4);
    rgba.set([255, 0, 0, 255], (1 * 4 + 1) * 4);
    const { mascara, transparente } = mascaraDeSilueta(rgba, 4, 4);
    expect(transparente).toBe(true);
    expect(cajaDeMascara(mascara, 4, 4)).toEqual({ x: 1, y: 1, w: 1, h: 1 });
    expect(problemaDeIcono(new Uint8Array(100))).toMatch(/ningún dibujo/);
    expect(problemaDeIcono(new Uint8Array(100).fill(255))).toMatch(/cuadrado/);
  });
});
