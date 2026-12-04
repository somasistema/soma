import { contratacaoPorToken } from "@/lib/contratacao-servidor";
import { pdfDaContratacao } from "@/lib/pdf/contratacao-pdf";

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const achado = await contratacaoPorToken(token);
  if (!achado) return new Response("Contratação não encontrada.", { status: 404 });

  const pdf = await pdfDaContratacao(achado.contratacao, achado.termos);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="contratacao-soma-${achado.contratacao.nr_contratacao}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
