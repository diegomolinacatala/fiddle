---
paths:
  - "src/lib/imprimibles/**"
  - "src/app/api/imprimir/**"
  - "src/app/*/imprimir/**"
---

## Imprimibles del mostrador (12-12-2026)

Ver [docs/IMPRIMIBLES.md](docs/IMPRIMIBLES.md) y `src/lib/imprimibles/`. Tienda → «QR y tag del
mostrador» → **Imprimir para el mostrador** (`/<slug>/imprimir`): apaisado, vertical o el triángulo
que se dobla de un A4, en PDF. Lo pidió Víctor, desde las tarjetas de Efecto y Forn Almenar.

- **Un dibujo para la pantalla y el PDF** (`hojas.js`, puro): la vista previa lo pinta en SVG en el
  navegador y `/api/imprimir` lo pasa a PDF con sharp. La tarjeta pequeña sale de `camposDelPase`,
  `stripDelPase` y `svgLogo`, como el pase. Las letras van en trazos (`letras.js`, nada de `<text>`).
- **Los diseños son variantes del de color** (el original, con marco y QR grande): los de fondo
  blanco quedaban genéricos (lo dijo Víctor). Nada de diseños «creativos» aparte.
- **`/api/imprimir` se abre con la sesión del dueño o con `Authorization: Bearer
  <CLAVE_API_IMPRIMIR>`** (para pedirlo sin navegador); el middleware la deja pasar y la ruta mira
  las dos. La llave vive en Vercel y en `.env.local`, nunca en el repo.
