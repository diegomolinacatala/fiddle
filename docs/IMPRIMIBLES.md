# Imprimibles del mostrador

Lo que una tienda pone en el mostrador para que la gente saque su tarjeta: el QR del tap
(`urlTap`), su tarjeta de Wallet en pequeño y, si quiere, un círculo para una pegatina NFC.
Sale en PDF, listo para imprimir.

- **Dónde**: Tienda → «QR y tag del mostrador» → **Imprimir para el mostrador**
  (`/<slug>/imprimir`). El admin entra igual desde `/admin/<slug>` → «Imprimir mostrador».
- **Código**: `src/lib/imprimibles/` — `hojas.js` (el dibujo, puro: lo usan la pantalla y el
  PDF), `tarjeta.js` (la tarjeta pequeña con `camposDelPase`/`stripDelPase`/`svgLogo`),
  `texto.js` y `letras.js` (Inter en trazos, de `scripts/gen-letras-imprimir.mjs`) y `pdf.js`
  (sharp a 300 ppp y un PDF de una imagen por página, sin librerías).

## Qué se elige

| Opción | Valores | De partida |
|---|---|---|
| `formato` | `horizontal` (apaisado), `vertical`, `triangulo` (un A4 que se dobla en prisma) | `horizontal` |
| `diseno` | `color` (el original: su color, QR en placa clara y su tarjeta al lado), `marco` (lo mismo con borde claro), `grande` (sin tarjeta, QR más grande y su nombre) | `color` |
| `tamano` | `a6`, `a5`, `a4` (el triángulo, siempre A4) | `a6` |
| `hoja` | `a4` (el A6, dos por A4 con marcas de corte) o `exacta` (una página de su tamaño) | `a4` |
| `nfc` | `1` para el círculo de la pegatina (no en el triángulo) | sin |
| `titulo`, `texto` | lo que pone (40 y 110 letras como mucho); vacío, el de siempre | |

Los diseños son variantes del de color a propósito (12-12-2026, lo pidió Víctor): los de
fondo blanco quedaban genéricos. Uno nuevo = una entrada en `DISENOS` y su caso en
`caraApaisada` / `caraVertical`.

En una tienda con uno de los tipos nuevos ([TIPOS-DE-TARJETA.md](TIPOS-DE-TARJETA.md)), la tarjeta pequeña es su
arte a pantalla completa, sin un segundo QR, y los textos no hablan de puntos.

## La API, sin navegador

```
GET /api/imprimir?b=<slug>&formato=triangulo&diseno=color      → el PDF
GET /api/imprimir?b=<slug>&...&salida=png                        → la primera página en PNG
GET /api/imprimir?opciones=1                                     → lo que se puede elegir
```

Con la sesión del dueño de esa tienda (o del admin), o con la llave:

```bash
curl -H "Authorization: Bearer $CLAVE_API_IMPRIMIR" \
  "https://fiddle-zeta.vercel.app/api/imprimir?b=delicanteria&formato=vertical&diseno=marco&tamano=a5" \
  -o delicanteria.pdf
```

- **La llave** es la variable `CLAVE_API_IMPRIMIR` de Vercel (24 caracteres o más). Sin ella,
  solo vale la sesión. La de dev y la de producción son distintas; la copia para pedirlo desde
  este ordenador está en `.env.local` (nunca en el repo). Cambiarla = otra en Vercel y redesplegar.
- La web de dev está tras la protección de Vercel: desde fuera hace falta además su
  `x-vercel-protection-bypass` o la sesión de Vercel.
- Lo que sale es público de por sí (nombre, colores, logo y el enlace del tap), pero dibujar
  cuesta CPU: 30 PDF cada 10 minutos por tienda.
