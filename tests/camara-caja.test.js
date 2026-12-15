import { expect, test, vi } from "vitest";
import { crearCamaraCaja } from "@/lib/camaraCaja";

function simular() {
  const pistas = [];
  const pedir = vi.fn(async () => {
    const pista = { stop: vi.fn() };
    pistas.push(pista);
    return { getTracks: () => [pista], getVideoTracks: () => [pista] };
  });
  const preparar = vi.fn();
  const fallo = vi.fn();
  const camara = crearCamaraCaja({ pedir, preparar, fallo, limpiar: vi.fn() });
  return { camara, pistas, preparar, fallo, pedir };
}

test("el toque y la apertura automática comparten cámara", async () => {
  const { camara, pistas } = simular();
  await Promise.all([camara.abrir(), camara.abrir()]);
  camara.parar();
  camara.suspender();
  await camara.volver();
  expect(pistas).toHaveLength(1);
  expect(pistas[0].stop).toHaveBeenCalledOnce();
});

test("al volver solo sirve el lector nuevo aunque lleguen dos eventos", async () => {
  const { camara, pistas, preparar, fallo } = simular();
  await camara.abrir();
  camara.suspender();
  camara.suspender();
  await Promise.all([camara.volver(), camara.volver()]);
  pistas[0].onended();
  expect(pistas[0].stop).toHaveBeenCalledOnce();
  expect(preparar.mock.calls.map(([, vigente]) => vigente())).toEqual([false, true]);
  expect(fallo).not.toHaveBeenCalled();
});

test("una cámara que llega tarde se libera sin tocar la siguiente", async () => {
  const { camara, pistas, preparar } = simular();
  const anterior = camara.abrir();
  camara.parar();
  await Promise.all([anterior, camara.abrir()]);
  expect(pistas[0].stop).toHaveBeenCalledOnce();
  expect(pistas[1].stop).not.toHaveBeenCalled();
  expect(preparar).toHaveBeenCalledOnce();
});

test("tras perder la cámara se puede volver a abrir sin salir de caja", async () => {
  const { camara, pistas, fallo } = simular();
  await camara.abrir();
  pistas[0].onended();
  expect(fallo).toHaveBeenCalledOnce();
  await camara.abrir();
  expect(pistas).toHaveLength(2);
});
