import { defineConfig, devices } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

// ============================================================================
// PRUEBAS DE NAVEGADOR (`npm run e2e`, docs/PRUEBAS.md)
// ----------------------------------------------------------------------------
// La app COMPILADA (la misma que se despliega, no `next dev`: sin compilar cada pantalla
// al abrirla, que es lo que hace fallar una prueba de vez en cuando) en su propio puerto y
// con sus propios ficheros de usar y tirar: sin base de datos, con las tiendas inventadas
// de lib/datosDePrueba.js y sin ninguna clave de fuera. Las contraseñas se inventan en
// cada pasada. El navegador es el Chrome ya instalado (`E2E_NAVEGADOR=msedge` para Edge).
// ============================================================================

const PUERTO = Number(process.env.E2E_PUERTO) || 3530;
const URL_BASE = `http://localhost:${PUERTO}`;

// Este fichero lo lee también cada proceso de pruebas: lo que se inventa aquí se inventa una
// vez y les llega por el entorno.
process.env.E2E_CLAVE ||= randomBytes(12).toString("hex");
process.env.E2E_DATOS ||= mkdtempSync(path.join(tmpdir(), "fiddle-e2e-"));

const conClave = (slug, roles) =>
  Object.fromEntries(roles.map((rol) => [`CLAVE_${slug.toUpperCase().replace(/-/g, "_")}_${rol}`, process.env.E2E_CLAVE]));

export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.spec.js",
  fullyParallel: true,
  workers: 4,
  retries: 0, // una prueba que falla a veces se arregla, no se repite
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  outputDir: path.join(process.env.E2E_DATOS, "resultados"),
  use: {
    baseURL: URL_BASE,
    channel: process.env.E2E_NAVEGADOR || "chrome",
    locale: "es-ES",
    timezoneId: "Europe/Madrid",
    serviceWorkers: "block",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "sesiones", testMatch: "sesiones.setup.js" },
    { name: "movil", dependencies: ["sesiones"], use: { ...devices["Pixel 7"], channel: process.env.E2E_NAVEGADOR || "chrome" } },
  ],
  webServer: {
    command: `npx next build && npx next start -p ${PUERTO}`,
    url: `${URL_BASE}/login`,
    timeout: 240_000,
    reuseExistingServer: false,
    stdout: "ignore",
    stderr: "pipe",
    env: {
      CARPETA_NEXT: ".next/e2e",
      NEXT_TELEMETRY_DISABLED: "1",
      APP_URL: URL_BASE,
      DATOS_DE_PRUEBA: "1",
      DATA_DIR: path.join(process.env.E2E_DATOS, "datos"),
      AUTH_SECRET: randomBytes(32).toString("hex"),
      CIFRADO_CLAVE: randomBytes(32).toString("base64"),
      ...conClave("pruebas-pase", ["MANAGER", "CAJA"]),
      ...conClave("delicanteria", ["MANAGER", "CAJA"]),
      // Nada de fuera, aunque haya un .env.local en la carpeta: lo vacío manda sobre él.
      ...Object.fromEntries([
        "SUPABASE_URL", "SUPABASE_SERVICE_KEY", "VERCEL_ENV", "CRON_SECRET", "RESEND_API_KEY", "CORREO_DESDE", "ALERTAS_URL",
        "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "STRIPE_CUENTA",
        "APPLE_PASS_TYPE_ID", "APPLE_PASS_CERT", "APPLE_PASS_KEY", "APPLE_WWDR_CERT", "APPLE_TEAM_ID",
        "GOOGLE_WALLET_ISSUER_ID", "GOOGLE_WALLET_SA_EMAIL", "GOOGLE_WALLET_SA_KEY", "GOOGLE_WALLET_SA_JSON",
      ].map((v) => [v, ""])),
    },
  },
});
