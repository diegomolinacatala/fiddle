import { registrarCliente } from "@/lib/conector/clientes";
import { json, puerta, cuerpoDe } from "@/lib/conector/respuestas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/oauth/registro (RFC 7591): un programa que habla MCP se da de alta. No guarda nada
// (lib/conector/clientes.js) y solo admite volver a Claude o a este mismo ordenador.
export async function POST(request) {
  const fuera = puerta(request, "registro", 60);
  if (fuera) return fuera;
  let cuerpo = null;
  try {
    cuerpo = JSON.parse((await cuerpoDe(request)) ?? "");
  } catch { /* sin cuerpo que valga: lo dice registrarCliente */ }
  try {
    const r = await registrarCliente(cuerpo);
    return r.error ? json(r, 400) : json(r.ficha, 201);
  } catch (e) {
    console.error("[oauth registro]", e);
    return json({ error: "server_error" }, 503);
  }
}
