import { textoLlms } from "@/app/home/seo";

// /llms.txt: lo que lee un asistente (ChatGPT, Claude, Perplexity…) para saber qué es
// fiddle. El texto vive en app/home/seo.js, con los precios de datos.js.
export const dynamic = "force-static";

export function GET() {
  return new Response(textoLlms(), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
