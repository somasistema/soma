import Link from "next/link";
import { redirect } from "next/navigation";
import { TextoTermos } from "@/components/contratacao/texto-termos";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getUsuarioAtual } from "@/lib/auth";
import { tabelasParaTexto, type TermosContratacao } from "@/lib/contratacao";
import { createClient } from "@/lib/supabase/server";
import { EditorTermos } from "./editor";

export default async function TermosPage() {
  const usuario = await getUsuarioAtual();
  if (usuario.tp_role !== "master" && usuario.tp_role !== "juridico") redirect("/configuracoes");

  const supabase = await createClient();
  const { data, error } = await supabase.schema("soma").from("termos_contratacao").select("*").order("nr_versao", { ascending: false });
  const versoes = (data ?? []) as TermosContratacao[];
  const ultima = versoes[0];
  const publicada = versoes.find((v) => v.sn_publicado);

  if (error || !ultima) {
    return <p className="text-sm text-status-reprovado">Falta rodar a migration 083 no banco.</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      <Link href="/configuracoes/contratacoes" className="w-fit text-sm text-muted-foreground underline">
        ← Voltar para as contratações
      </Link>
      <Card>
        <CardHeader>
          <CardTitle>Termos e valores da contratação</CardTitle>
          <p className="text-sm text-muted-foreground">
            {publicada ? `No link: versão ${publicada.nr_versao}.` : "Nada publicado: o link /contratar mostra “ainda não disponível”."}
            {!ultima.sn_publicado && ` Editando o rascunho da versão ${ultima.nr_versao}.`}
          </p>
        </CardHeader>
        <CardContent>
          <EditorTermos
            key={`${ultima.cd_termo}-${ultima.sn_publicado}`}
            inicial={{ texto: ultima.ds_texto, ...tabelasParaTexto(ultima.js_config), emailAviso: ultima.js_config.emailAviso ?? "" }}
            rascunho={ultima.sn_publicado ? null : { cdTermo: ultima.cd_termo, versao: ultima.nr_versao }}
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Prévia da versão {ultima.nr_versao} (salva)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="max-h-[32rem] overflow-y-auto pr-2">
            <TextoTermos texto={ultima.ds_texto} config={ultima.js_config} />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
