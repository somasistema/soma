"use server";

import { revalidatePath } from "next/cache";
import { getUsuarioAtual } from "@/lib/auth";
import { textoParaTabelas } from "@/lib/contratacao";
import { createServiceRoleClient } from "@/lib/supabase/server";

// Edição dos termos e status das contratações. Só Master e Jurídico. Versão publicada nunca é alterada:
// salvar cria (ou atualiza) um rascunho, e publicar passa a valer no link.

export type Resposta = { ok: true; mensagem: string } | { ok: false; erro: string };

async function exigirEquipe() {
  const usuario = await getUsuarioAtual();
  return usuario.tp_role === "master" || usuario.tp_role === "juridico" ? usuario : null;
}

const atualizarTelas = () => {
  revalidatePath("/configuracoes/contratacoes");
  revalidatePath("/configuracoes/contratacoes/termos");
  revalidatePath("/contratar");
};

export async function salvarRascunho(dados: {
  texto: string;
  avulsos: string;
  planos: string;
  anexo: string;
  emailAviso: string;
}): Promise<Resposta> {
  const usuario = await exigirEquipe();
  if (!usuario) return { ok: false, erro: "Só Master ou Jurídico edita os termos." };
  const texto = dados.texto.replace(/\r\n/g, "\n").trim();
  if (texto.length < 500) return { ok: false, erro: "O texto dos termos está curto demais." };
  const faltando = ["{{contratante}}", "{{tabela_avulso}}", "{{tabela_planos}}", "{{opcao}}"].filter((m) => !texto.includes(m));
  if (faltando.length > 0) return { ok: false, erro: `Falta no texto: ${faltando.join(", ")} (cada um sozinho na linha).` };
  const email = dados.emailAviso.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { ok: false, erro: "E-mail de aviso inválido." };
  const tabelas = textoParaTabelas(dados, email);
  if (!tabelas.ok) return tabelas;

  const tabela = () => createServiceRoleClient().schema("soma").from("termos_contratacao");
  const { data: ultima, error } = await tabela().select("cd_termo, nr_versao, sn_publicado").order("nr_versao", { ascending: false }).limit(1).maybeSingle();
  if (error) return { ok: false, erro: "Não consegui ler os termos. A migration 083 já foi rodada?" };

  const campos = { ds_texto: texto, js_config: tabelas.config, cd_usuario: usuario.cd_usuario };
  const rascunho = ultima && !ultima.sn_publicado ? ultima : null;
  const numero = rascunho ? rascunho.nr_versao : (ultima?.nr_versao ?? 0) + 1;
  const { error: erroGravar } = rascunho
    ? await tabela().update(campos).eq("cd_termo", rascunho.cd_termo).eq("sn_publicado", false)
    : await tabela().insert({ ...campos, nr_versao: numero });
  if (erroGravar) {
    console.error("[contratacao] rascunho não salvo:", erroGravar.message);
    return { ok: false, erro: "Não consegui salvar o rascunho." };
  }
  atualizarTelas();
  return { ok: true, mensagem: `Rascunho da versão ${numero} salvo. O link só muda depois de publicar.` };
}

export async function publicarTermos(cdTermo: string): Promise<Resposta> {
  if (!(await exigirEquipe())) return { ok: false, erro: "Só Master ou Jurídico publica os termos." };
  const { data, error } = await createServiceRoleClient()
    .schema("soma")
    .from("termos_contratacao")
    .update({ sn_publicado: true, ts_publicacao: new Date().toISOString() })
    .eq("cd_termo", cdTermo)
    .eq("sn_publicado", false)
    .select("nr_versao")
    .maybeSingle();
  if (error || !data) return { ok: false, erro: "Não consegui publicar. Recarregue a página." };
  atualizarTelas();
  return { ok: true, mensagem: `Versão ${data.nr_versao} publicada: já vale no link /contratar.` };
}

export async function alterarStatusContratacao(cdContratacao: string, status: "aceita" | "cancelada"): Promise<Resposta> {
  if (!(await exigirEquipe())) return { ok: false, erro: "Sem permissão." };
  if (status !== "aceita" && status !== "cancelada") return { ok: false, erro: "Status inválido." };
  const { error } = await createServiceRoleClient().schema("soma").from("contratacoes").update({ tp_status: status }).eq("cd_contratacao", cdContratacao);
  if (error) return { ok: false, erro: "Não consegui alterar." };
  atualizarTelas();
  return { ok: true, mensagem: status === "cancelada" ? "Contratação cancelada." : "Contratação reativada." };
}
