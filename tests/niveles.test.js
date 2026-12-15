import { expect, test } from "vitest";
import { tarjetaDeNivel } from "../laboratorio/niveles/niveles";
import { medallon, estilos } from "../laboratorio/niveles/arte";
import sharp from "sharp";

test("el descuento se conserva y solo se reinicia el aro", () => {
  for (const [puntos, descuento] of [[0,0],[4,0],[5,5],[11,5],[12,10],[24,10],[25,15],[100,15]]) {
    expect(tarjetaDeNivel(puntos)).toMatchObject({ puntos, descuento });
  }
  expect(tarjetaDeNivel(11).faltan).toBe(1);
  expect(tarjetaDeNivel(12).parte).toBe(0);
  expect(tarjetaDeNivel(12).relleno).toBeGreaterThan(tarjetaDeNivel(11).relleno);
  expect(tarjetaDeNivel(100)).toMatchObject({ parte:1, relleno:1, faltan:0 });
});

test("los tres dibujos se pueden rasterizar", async () => {
  for (const estilo of estilos) {
    const svg = medallon(tarjetaDeNivel(11), estilo);
    const { info } = await sharp(Buffer.from(svg)).png().toBuffer({ resolveWithObject:true });
    expect(info.width).toBe(400);
  }
});
