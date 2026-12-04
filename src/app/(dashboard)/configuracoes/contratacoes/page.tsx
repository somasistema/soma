import Link from "next/link";
import { redirect } from "next/navigation";
import { buttonVariants } from "@/components/ui/button-variants";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getUsuarioAtual } from "@/lib/auth";
import { dataHora, PAGAMENTO_LABEL, reais, type Contratacao } from "@/lib/contratacao";
import { formatarCpfCnpj } from "@/lib/documento-fiscal";
import { createClient } from "@/lib/supabase/server";
import { BotaoStatus, CopiarLink } from "./botoes";

export default async function ContratacoesPage() {
  const usuario = await getUsuarioAtual();
  if (usuario.tp_role !== "master" && usuario.tp_role !== "juridico") redirect("/configuracoes");

  const supabase = await createClient();
  const { data, error } = await supabase
    .schema("soma")
    .from("contratacoes")
    .select("*")
    .order("ts_aceite", { ascending: false })
    .limit(200);
  const lista = (data ?? []) as Contratacao[];

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <CardTitle>Contratações pelo link</CardTitle>
        <div className="flex flex-wrap gap-2">
          <CopiarLink />
          <Link href="/configuracoes/contratacoes/termos" className={buttonVariants({ size: "sm" })}>
            Termos e valores
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        {error ? (
          <p className="text-sm text-status-reprovado">Falta rodar a migration 083 no banco.</p>
        ) : lista.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma contratação registrada ainda.</p>
        ) : (
          <ul className="flex flex-col">
            {lista.map((c) => (
              <li key={c.cd_contratacao} className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-3 first:border-t-0">
                <div className="min-w-0 text-sm">
                  <p className="font-medium text-foreground">
                    nº {c.nr_contratacao} · {c.nm_contratante}
                    {c.tp_status === "cancelada" && <span className="ml-2 text-xs text-status-reprovado">cancelada</span>}
                  </p>
                  <p className="text-muted-foreground">
                    {c.ds_opcao} · {reais(Number(c.vl_total))} · {PAGAMENTO_LABEL[c.tp_pagamento]}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatarCpfCnpj(c.ds_documento)} · {c.ds_email} · {c.ds_whatsapp} · {dataHora(c.ts_aceite)}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <a href={`/contratar/comprovante/${c.cd_token}`} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", size: "sm" })}>
                    Abrir
                  </a>
                  <BotaoStatus cdContratacao={c.cd_contratacao} cancelada={c.tp_status === "cancelada"} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
