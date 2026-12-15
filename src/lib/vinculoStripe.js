import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

function base() {
  return createClient(process.env.SUPABASE_URL.trim(), process.env.SUPABASE_SERVICE_KEY.trim(), {
    auth: { persistSession: false },
  });
}

function datos({ error, data }) {
  if (error) throw new Error("No se pudo guardar o consultar la facturación");
  return data;
}

export async function leerVinculo(campo, valor) {
  const fila = datos(await base().from("cobros_stripe").select("tienda,cliente,suscripcion").eq(campo, valor).maybeSingle());
  return fila?.cliente ? fila : null;
}

export async function conTurno(slug, hacer) {
  if (process.env.VERCEL_ENV !== "production") return hacer(null);
  const db = base();
  const turno = randomUUID();
  const args = { p_tienda: slug, p_turno: turno };
  if (!datos(await db.rpc("reservar_cobro", args))) throw new Error("Cobro en curso");
  const fila = cambios => db.from("cobros_stripe").update(cambios).eq("tienda", slug).eq("turno", turno);
  try {
    return await hacer({
      async vincular(cliente) {
        datos(await fila({ cliente }).is("cliente", null).gt("hasta", new Date().toISOString()).select("tienda").single());
      },
      async aplicar(cliente, suscripcion, plan) {
        return datos(await db.rpc("aplicar_cobro", {
          ...args, p_cliente: cliente, p_suscripcion: suscripcion, p_plan: plan,
        }));
      },
    });
  } finally {
    datos(await fila({ turno: null, hasta: null }));
  }
}
