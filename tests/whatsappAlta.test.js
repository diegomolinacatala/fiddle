import { describe, it, expect } from "vitest";
import { numeroWhatsApp, enlaceWhatsAppA, mensajeQueToca, textoDeMensaje, MENSAJES, TARJETAS_CON_CLIENTES } from "@/lib/whatsappAlta";
import { correoDeAlta } from "@/lib/avisoDeAlta";

describe("numeroWhatsApp", () => {
  it("quita el + y los espacios del prefijo que pone el alta", () => {
    expect(numeroWhatsApp("+34 612 345 678")).toBe("34612345678");
    expect(numeroWhatsApp("+52 55 1234 5678")).toBe("525512345678");
  });
  it("un móvil español de antes, sin prefijo, va con +34", () => {
    expect(numeroWhatsApp("612 345 678")).toBe("34612345678");
    expect(numeroWhatsApp("0034 612345678")).toBe("34612345678");
  });
  it("sin número no hay enlace", () => {
    expect(numeroWhatsApp("")).toBeNull();
    expect(numeroWhatsApp(null)).toBeNull();
    expect(numeroWhatsApp("123")).toBeNull();
    expect(enlaceWhatsAppA(undefined, "hola")).toBeNull();
  });
  it("el texto va en el enlace, escapado", () => {
    expect(enlaceWhatsAppA("+34 612345678", "¿Qué tal? & más")).toBe(`https://wa.me/34612345678?text=${encodeURIComponent("¿Qué tal? & más")}`);
  });
});

describe("mensajeQueToca", () => {
  it("sin contraseña elegida, terminar el alta va antes que nada", () => {
    expect(mensajeQueToca({ entra: false, qr: true, tarjetas: 10 })).toBe("sinEntrar");
  });
  it("dentro y sin QR, la bienvenida; con QR y sin clientes, cómo conseguirlos", () => {
    expect(mensajeQueToca({ entra: true, qr: false, tarjetas: 0 })).toBe("bienvenida");
    expect(mensajeQueToca({ entra: true, qr: true, tarjetas: 1 })).toBe("sinClientes");
  });
  it("su propia tarjeta de prueba no cuenta como clientes", () => {
    expect(mensajeQueToca({ entra: true, qr: true, tarjetas: TARJETAS_CON_CLIENTES - 1 })).toBe("sinClientes");
    expect(mensajeQueToca({ entra: true, qr: true, tarjetas: TARJETAS_CON_CLIENTES })).toBe("conClientes");
  });
});

describe("textoDeMensaje", () => {
  it("saluda por el nombre de pila, nombra la tienda y firma", () => {
    const t = textoDeMensaje("bienvenida", { alta: { nombre: "Ana María López" }, tienda: "Café Sol", firma: "Diego" });
    expect(t).toMatch(/^Hola Ana, soy Diego, de fiddle\./);
    expect(t).toContain("Café Sol");
  });
  it("sin nombre, «Hola» a secas", () => {
    expect(textoDeMensaje("sinQr", { alta: {}, tienda: "X", firma: "Víctor" })).toMatch(/^Hola, soy Víctor/);
  });
  it("en pantalla no se dice «sello»", () => {
    for (const m of MENSAJES) {
      const t = textoDeMensaje(m.id, { alta: { nombre: "Ana" }, tienda: "X", tarjetas: 5 });
      expect(t).not.toMatch(/sello/i);
      expect(t.length).toBeLessThan(400);
    }
  });
});

describe("el correo del alta", () => {
  const negocio = { slug: "cafe-sol", nombre: "Café Sol", plan: "gratis", alta: { fecha: "2026-12-21T10:00:00.000Z", nombre: "Ana", telefono: "+34 612 345 678" } };
  it("lleva el WhatsApp de cada uno con la bienvenida escrita", () => {
    const { html, texto } = correoDeAlta(negocio, "https://ejemplo.test");
    expect(html).toContain("https://wa.me/34612345678?text=");
    expect(html).toContain("WhatsApp de Víctor");
    expect(html).toContain("WhatsApp de Diego");
    expect(texto).toContain("Escribirle por WhatsApp (firma Diego)");
  });
  it("sin teléfono, sin botones", () => {
    const { html } = correoDeAlta({ ...negocio, alta: { ...negocio.alta, telefono: null } }, "https://ejemplo.test");
    expect(html).not.toContain("wa.me");
  });
});
