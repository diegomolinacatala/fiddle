const esDev = process.env.NODE_ENV !== "production";

// Cabeceras de seguridad para todas las rutas.
// - CSP: todo desde el propio dominio. 'unsafe-inline' en script-src lo exige Next
//   sin nonces (scripts de hidratación en línea); 'unsafe-eval' solo en desarrollo.
//   img-src data: para el QR generado en el navegador.
//   OpenStreetMap: las teselas y la búsqueda de direcciones del mapa del manager
//   (app/[negocio]/manager/MapaUbicacion.js).
//   Photon (photon.komoot.io) y OpenFreeMap (tiles.openfreemap.org): el buscador de
//   locales y el mapa de /alta (app/alta/BuscarLocal.js). MapLibre crea su worker
//   desde un blob, de ahí worker-src. Nada más sale del dominio.
// - camera/geolocation solo para el propio sitio (escáner de caja, ubicación del manager).
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${esDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://tile.openstreetmap.org",
  "connect-src 'self' https://nominatim.openstreetmap.org https://photon.komoot.io https://tiles.openfreemap.org",
  "worker-src 'self' blob:",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const cabeceras = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Firma de pases (node-forge), imágenes (sharp, binario nativo) y avisos web
  // (web-push, cifrado con crypto de Node): se cargan tal
  // cual desde node_modules en el servidor en vez de empaquetarse. node-forge
  // también: lib/apple/firmaNativa.js retoca el MISMO forge que usa passkit.
  serverExternalPackages: ["passkit-generator", "node-forge", "sharp", "web-push"],
  poweredByHeader: false,
  // El arte del laboratorio del póster (solo dev) se lee del disco: que viaje con su función.
  outputFileTracingIncludes: { "/prueba-poster-fiddle": ["./src/app/prueba-poster-fiddle/arte/*"] },
  async headers() {
    return [{ source: "/:path*", headers: cabeceras }];
  },
};

export default nextConfig;
