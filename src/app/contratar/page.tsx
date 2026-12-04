import type { Metadata } from "next";
import { TextoTermos } from "@/components/contratacao/texto-termos";
import { Logo } from "@/components/logo";
import { termosPublicados } from "@/lib/contratacao-servidor";
import { ContratarForm } from "./contratar-form";

export const metadata: Metadata = { title: "Contratar a Soma Soluti" };

// Lê a versão publicada a cada acesso: publicar uma versão nova vale na hora.
export const dynamic = "force-dynamic";

export default async function ContratarPage() {
  const termos = await termosPublicados();

  return (
    <div className="flex min-h-screen justify-center bg-muted px-4 py-10">
      <div className="flex w-full max-w-3xl flex-col gap-6">
        <div>
          <Logo size="sm" className="mb-3 items-start" />
          <h1 className="font-serif-doc text-2xl font-semibold text-foreground">Contratação de serviços</h1>
          <p className="text-sm text-muted-foreground">
            Elaboração de contratos imobiliários e serviços de despachante.
          </p>
        </div>

        {!termos ? (
          <div className="rounded-radius border border-border bg-card p-5 text-sm text-foreground">
            A contratação pelo link ainda não está disponível. Fale com a Soma Soluti pelo WhatsApp (71) 99989-9007.
          </div>
        ) : (
          <>
            <section aria-label="Termos de contratação" className="rounded-radius border border-border bg-card p-4 sm:p-6">
              <p className="mb-2 text-xs text-muted-foreground">
                Termos de Contratação · versão {termos.nr_versao}. Role para ler tudo, inclusive o Anexo I.
              </p>
              <div tabIndex={0} className="max-h-[28rem] overflow-y-auto pr-2">
                <TextoTermos texto={termos.ds_texto} config={termos.js_config} />
              </div>
            </section>
            <ContratarForm cdTermo={termos.cd_termo} config={termos.js_config} />
          </>
        )}
      </div>
    </div>
  );
}
