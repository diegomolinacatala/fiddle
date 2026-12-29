import { describe, it, expect } from "vitest";
import { reglaDeRuta, destinoSeguro, negocioDeRuta, sitioDeSesion } from "@/lib/acceso";

const regla = (ruta, method = "GET") => {
  const url = new URL(ruta, "http://x");
  return reglaDeRuta(url.pathname, url.searchParams, method);
};

describe("reglaDeRuta", () => {
  it("rutas públicas", () => {
    for (const r of ["/", "/home", "/home/tarjeta", "/login", "/api/login", "/api/logout", "/api/tap?b=nube", "/p/abc", "/p/abc/listo", "/api/pase/abc",
      "/api/wallet/v1/log", "/api/wallet/v1/devices/d/registrations/pass.x/s", "/api/manifest?b=nube", "/api/negocios",
      "/api/salud", "/nube", "/9a5f191d544d3e7c8d69a66e420c1bc6.txt"]) {
      expect(regla(r), r).toEqual({ tipo: "publica" });
    }
  });

  it("la tarjeta del dueño: el web service es público, el pase, la vista previa y la prueba son del manager y lo demás no queda abierto", () => {
    expect(regla("/api/dueno/v1/log", "POST")).toEqual({ tipo: "publica" });
    expect(regla("/api/dueno/v1/passes/pass.x/dueno-nube-0123456789abcdef")).toEqual({ tipo: "publica" });
    expect(regla("/api/dueno/pase?b=nube")).toEqual({ tipo: "negocio", slug: "nube", rol: "manager" });
    expect(regla("/api/dueno/prueba?b=nube", "POST")).toEqual({ tipo: "negocio", slug: "nube", rol: "manager" });
    expect(regla("/api/dueno/vista?b=nube")).toEqual({ tipo: "negocio", slug: "nube", rol: "manager" });
    expect(regla("/api/dueno/recibir?b=nube", "PUT")).toEqual({ tipo: "negocio", slug: "nube", rol: "manager" });
    expect(regla("/api/dueno/enlace?b=nube", "POST")).toEqual({ tipo: "negocio", slug: "nube", rol: "manager" });
    // El QR de Tienda: sin sesión, la llave la comprueba la ruta. Con ?b= sigue siendo del manager.
    expect(regla("/api/dueno/pase?t=llave")).toEqual({ tipo: "publica" });
    expect(regla("/api/dueno/pase?b=nube&t=llave")).toEqual({ tipo: "negocio", slug: "nube", rol: "manager" });
    expect(regla("/api/dueno/otra")).toEqual({ tipo: "sesion" });
    expect(regla("/api/dueno")).toEqual({ tipo: "sesion" });
  });

  it("lo que usa la tarjeta de Android es público (el serial es la llave)", () => {
    for (const r of ["/api/tarjeta/abc", "/api/push/abc", "/api/google/guardar/abc", "/api/imagen/icono?b=nube", "/api/imagen/banda?b=nube&s=3"]) {
      expect(regla(r, r.startsWith("/api/push") ? "POST" : "GET"), r).toEqual({ tipo: "publica" });
    }
    // Solo el segmento exacto: nada colgando por debajo.
    expect(regla("/api/push/abc/otra")).toEqual({ tipo: "sesion" });
  });

  it("el logo propio se ve sin sesión, pero subirlo es del manager de esa tienda", () => {
    expect(regla("/api/logo?b=nube&v=abc&t=256")).toEqual({ tipo: "publica" });
    expect(regla("/api/logo?b=nube", "POST")).toEqual({ tipo: "negocio", slug: "nube", rol: "manager" });
  });

  it("páginas de caja y manager exigen su negocio y rol", () => {
    expect(regla("/nube/caja")).toEqual({ tipo: "negocio", slug: "nube", rol: "caja" });
    expect(regla("/fade/manager")).toEqual({ tipo: "negocio", slug: "fade", rol: "manager" });
    // Ajustes cambia la contraseña de la caja: del manager, nunca de la caja.
    expect(regla("/fade/ajustes")).toEqual({ tipo: "negocio", slug: "fade", rol: "manager" });
  });

  it("el CRM es del manager: pantalla y APIs", () => {
    expect(regla("/nube/crm")).toEqual({ tipo: "negocio", slug: "nube", rol: "manager" });
    expect(regla("/api/crm?b=nube")).toEqual({ tipo: "negocio", slug: "nube", rol: "manager" });
    // La exportación ya no es una ruta: el CSV sale en el navegador de la lista que se ve.
    expect(regla("/api/crm/export?b=fade")).toEqual({ tipo: "sesion" });
    // Estas dos no llevan ?b=: el negocio va en el cuerpo (campaña) o sale del
    // propio cliente (ficha), así que las comprueba su handler.
    expect(regla("/api/crm/campana", "POST")).toEqual({ tipo: "sesion" });
    expect(regla("/api/crm/cliente/abc")).toEqual({ tipo: "sesion" });
    // "crm" está reservado: nunca puede ser una tienda.
    expect(regla("/crm")).toEqual({ tipo: "sesion" });
  });

  it("la plantilla es del manager; quién atiende lo pide la caja", () => {
    expect(regla("/delicanteria/plantilla")).toEqual({ tipo: "negocio", slug: "delicanteria", rol: "manager" });
    expect(regla("/api/plantilla?b=delicanteria")).toEqual({ tipo: "negocio", slug: "delicanteria", rol: "manager" });
    expect(regla("/api/plantilla?b=delicanteria", "POST")).toEqual({ tipo: "negocio", slug: "delicanteria", rol: "manager" });
    expect(regla("/api/plantilla/quien?b=delicanteria")).toEqual({ tipo: "negocio", slug: "delicanteria", rol: "caja" });
    expect(regla("/api/plantilla/quien?b=delicanteria", "POST")).toEqual({ tipo: "negocio", slug: "delicanteria", rol: "caja" });
  });

  it("los avisos son del manager; el reloj no tiene sesión (lo protege su secreto)", () => {
    expect(regla("/delicanteria/avisos")).toEqual({ tipo: "negocio", slug: "delicanteria", rol: "manager" });
    expect(regla("/api/automatizaciones?b=delicanteria", "PUT")).toEqual({ tipo: "negocio", slug: "delicanteria", rol: "manager" });
    expect(regla("/api/cron/avisos")).toEqual({ tipo: "publica" });
    expect(regla("/api/cron/otra")).toEqual({ tipo: "sesion" });
  });

  it("APIs con ?b= exigen el negocio indicado", () => {
    expect(regla("/api/negocio?b=nube")).toEqual({ tipo: "negocio", slug: "nube", rol: "caja" });
    expect(regla("/api/negocio?b=nube", "PUT")).toEqual({ tipo: "negocio", slug: "nube", rol: "manager" });
    expect(regla("/api/clientes?b=fade")).toEqual({ tipo: "negocio", slug: "fade", rol: "caja" });
    expect(regla("/api/crear?b=forno", "POST")).toEqual({ tipo: "negocio", slug: "forno", rol: "manager" });
    expect(regla("/api/clientes")).toEqual({ tipo: "negocio", slug: null, rol: "caja" });
  });

  it("el conector de Claude: lo de OAuth y /api/mcp llevan su propia llave; el permiso y Ajustes, la sesión del dueño", () => {
    const de = (ruta, metodo = "POST", q = "") => reglaDeRuta(ruta, new URLSearchParams(q), metodo);
    for (const r of ["/conectar", "/api/mcp", "/api/oauth/token", "/api/oauth/registro", "/api/oauth/revocar", "/.well-known/oauth-protected-resource", "/.well-known/oauth-protected-resource/api/mcp", "/.well-known/oauth-authorization-server"]) {
      expect([r, de(r)]).toEqual([r, { tipo: "publica" }]);
    }
    expect(de("/api/oauth/permiso")).toEqual({ tipo: "sesion" });
    expect(de("/api/oauth/otra")).toEqual({ tipo: "sesion" });
    expect(de("/api/conector", "DELETE", "b=nube")).toEqual({ tipo: "negocio", slug: "nube", rol: "manager" });
  });

  it("el resto exige sesión (falla cerrado)", () => {
    for (const r of ["/w/abc", "/api/accion", "/api/cliente/abc", "/api/promo", "/api/loquesea", "/p/a/b"]) {
      expect(regla(r), r).toEqual({ tipo: "sesion" });
    }
  });

  it("el estado de las integraciones es del admin: es de toda la plataforma", () => {
    expect(regla("/api/estado")).toEqual({ tipo: "admin" });
  });

  it("no confunde rutas reservadas con negocios", () => {
    expect(regla("/api")).toEqual({ tipo: "sesion" });
    expect(regla("/w")).toEqual({ tipo: "sesion" });
  });
});

describe("destinoSeguro", () => {
  it("solo acepta rutas internas", () => {
    expect(destinoSeguro("/nube/caja")).toBe("/nube/caja");
    expect(destinoSeguro("//evil.com")).toBeNull();
    expect(destinoSeguro("/\\evil.com")).toBeNull();
    expect(destinoSeguro("https://evil.com")).toBeNull();
    expect(destinoSeguro(null)).toBeNull();
  });

  it("no cuela otro dominio con un tabulador o una barra invertida en medio", () => {
    // El navegador se salta el tabulador: "/\t/evil.com" llega como "//evil.com".
    expect(destinoSeguro("/\t/evil.com")).toBeNull();
    expect(destinoSeguro("/\n/evil.com")).toBeNull();
    expect(destinoSeguro("/a\\b")).toBeNull();
    expect(destinoSeguro("/w/abc?x=1#y")).toBe("/w/abc?x=1#y");
  });
});

describe("negocioDeRuta", () => {
  it("extrae el slug del primer segmento", () => {
    expect(negocioDeRuta("/nube/caja")).toBe("nube");
    expect(negocioDeRuta("/fade")).toBe("fade");
    expect(negocioDeRuta("/w/123")).toBeNull();
    expect(negocioDeRuta("/home")).toBeNull();   // la web de fiddle, no una tienda
    expect(negocioDeRuta(null)).toBeNull();
  });
});

describe("sitioDeSesion", () => {
  // Lo usan la raíz, /login y /api/login: los tres mandan a cada uno al mismo sitio.
  it("cada rol a lo suyo", () => {
    expect(sitioDeSesion({ rol: "admin", negocio: null })).toBe("/admin");
    expect(sitioDeSesion({ rol: "manager", negocio: "nube" })).toBe("/nube/manager");
    expect(sitioDeSesion({ rol: "caja", negocio: "nube" })).toBe("/nube/caja");
  });
});
