import Crm from "@/app/admin/Crm";
import EstiloModerno from "@/app/EstiloModerno";

// El CRM de Víctor y Diego, a pantalla completa (app/admin/Crm.js). Solo el admin:
// el middleware guarda todo /admin y la API vuelve a comprobarlo.
export const metadata = { title: "CRM · fiddle" };

export default function PaginaDelCrm() {
  return (
    <>
      <EstiloModerno />
      <Crm />
    </>
  );
}
