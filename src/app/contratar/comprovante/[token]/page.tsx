import { CheckCircle2, Download } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlocoContratante, BlocoOpcao, registroDoAceite } from "@/components/contratacao/comprovante";
import { TextoTermos } from "@/components/contratacao/texto-termos";
import { Logo } from "@/components/logo";
import { buttonVariants } from "@/components/ui/button-variants";
import { contratacaoPorToken } from "@/lib/contratacao-servidor";

// Página pessoal: não aparece em buscas.
export const metadata: Metadata = { title: "Comprovante de contratação — Soma Soluti", robots: { index: false, follow: false } };

export default async function ComprovantePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ novo?: string }>;
}) {
  const { token } = await params;
  const { novo } = await searchParams;
  const achado = await contratacaoPorToken(token);
  if (!achado) notFound();
  const { contratacao: c, termos } = achado;

  return (
    <div className="flex min-h-screen justify-center bg-muted px-4 py-10">
      <div className="flex w-full max-w-3xl flex-col gap-6">
        <div>
          <Logo size="sm" className="mb-3 items-start" />
          <h1 className="flex items-center gap-2 font-serif-doc text-2xl font-semibold text-foreground">
            <CheckCircle2 className="h-6 w-6 text-status-aceito" />
            {novo ? "Contratação registrada" : `Contratação nº ${c.nr_contratacao}`}
          </h1>
          <p className="text-sm text-muted-foreground">
            A equipe vai entrar em contato com as instruções de pagamento. O trabalho começa depois do pagamento
            confirmado e dos documentos recebidos. Guarde este link.
          </p>
          {c.tp_status === "cancelada" && <p className="mt-1 text-sm text-status-reprovado">Esta contratação foi cancelada.</p>}
        </div>

        <a href={`/contratar/comprovante/${token}/pdf`} className={buttonVariants({ className: "w-fit" })}>
          <Download className="h-4 w-4" />
          Baixar contrato em PDF
        </a>

        <section className="rounded-radius border border-border bg-card p-4 text-sm text-foreground sm:p-6">
          {registroDoAceite(c, termos.nr_versao).map((l) => (
            <p key={l} className="break-all text-xs text-muted-foreground">
              {l}
            </p>
          ))}
          <div className="mt-4">
            <TextoTermos
              texto={termos.ds_texto}
              config={termos.js_config}
              contratante={<BlocoContratante c={c} />}
              opcao={<BlocoOpcao c={c} />}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
