import Tareas from "@/app/admin/Tareas";
import EstiloModerno from "@/app/EstiloModerno";

// El tablero de tareas, a pantalla completa y sin nada del admin alrededor (ver
// app/admin/Tareas.js), con el vidrio del resto de la app. Solo el admin: el
// middleware guarda todo /admin y la API vuelve a comprobarlo.
export const metadata = { title: "Tareas · fiddle" };

export default function PaginaDeTareas() {
  return (
    <>
      <EstiloModerno />
      <Tareas />
    </>
  );
}
