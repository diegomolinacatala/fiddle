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
  // Las pruebas de navegador compilan en su carpeta (playwright.config.mjs): con la de siempre
  // romperían el `npm run dev` que hubiera abierto. En Vercel y en local no hay variable: .next.
  distDir: process.env.CARPETA_NEXT || ".next",
  // Lo de src/lib que va al navegador no hace nada al cargarse (ni oye eventos, ni retoca nada de
  // fuera): solo define. Dicho aquí, webpack se salta un módulo del que no se usa nada, y un
  // `export { x } from` que nadie pide no arrastra lo suyo: sin esto, la caja de una tienda de
  // puntos se baja el código de los nueve tipos de tarjeta (28 KB) por el camino de cartillas.js a
  // comoVa.js. Solo en el navegador: en el servidor, lib/dueno/firmar.js importa firmar.js por lo
  // que hace al cargarse. Un módulo de src/lib así para el navegador no puede ir sin nombres
  // (`import "@/lib/x"`): se quedaría fuera.
  webpack(config, { isServer }) {
    if (!isServer) config.module.rules.push({ test: /[\\/]src[\\/]lib[\\/].*\.js$/, sideEffects: false });
    return config;
  },
  // fiddle.es/precios es lo que teclea la gente y lo que prueban los asistentes, y daba 404
  // (30-12-2026: el modo IA de Google decía que no había página de precios).
  async redirects() {
    return [{ source: "/precios", destination: "/home/precios", permanent: true }];
  },
  async headers() {
    return [{ source: "/:path*", headers: cabeceras }];
  },
};

export default nextConfig;
