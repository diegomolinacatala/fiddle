import { test, expect } from "@playwright/test";
import { CLAVE, OTRA, TIENDA, sesionDe } from "./ayudas";

// Entra una vez con cada cuenta y guarda su sesión. El recorrido de bienvenida, visto: se
// pondría delante de lo que se prueba.
for (const tienda of [TIENDA, OTRA]) {
  for (const rol of ["manager", "caja"]) {
    test(`sesión de ${tienda} (${rol})`, async ({ request }) => {
      const usuario = rol === "caja" ? `${tienda}-caja` : tienda;
      const r = await request.post("/api/login", { data: { usuario, clave: CLAVE } });
      expect(r.ok()).toBeTruthy();
      await request.post("/api/tutorial", { data: { recorrido: rol } });
      await request.storageState({ path: sesionDe(tienda, rol) });
    });
  }
}
