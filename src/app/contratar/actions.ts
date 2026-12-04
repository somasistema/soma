"use server";

import { headers } from "next/headers";
import {
  calcularContratacao,
  PAGAMENTO_LABEL,
  type DadosContratante,
  type Escolha,
  type FormaPagamento,
} from "@/lib/contratacao";
import { hashDosTermos, termosPublicados } from "@/lib/contratacao-servidor";
import { documentoFiscalValido, tipoDocumentoFiscal } from "@/lib/documento-fiscal";
import { templateContratacao } from "@/lib/email-contratacao";
import { getSiteUrl } from "@/lib/mercadopago";
import { enviarEmail } from "@/lib/resend";
import { createServiceRoleClient } from "@/lib/supabase/server";

// Aceite dos termos pelo link público. Sem login: tudo é conferido aqui no servidor, e o valor é
// recalculado a partir da versão publicada (o que vem do navegador é só a escolha).

const LIMITE_POR_IP_HORA = 8;

export type PedidoAceite = {
  cdTermo: string;
  contratante: DadosContratante;
  escolha: Escolha;
  pagamento: FormaPagamento;
  aceito: boolean;
  // Campo escondido: só robô preenche.
  site: string;
};

export type RespostaAceite = { ok: true; token: string } | { ok: false; erro: string };

const limpar = (t: unknown, max: number) => String(t ?? "").trim().replace(/\s+/g, " ").slice(0, max);
const digitos = (t: unknown) => String(t ?? "").replace(/\D/g, "");

export async function aceitarContratacao(p: PedidoAceite): Promise<RespostaAceite> {
  if (p.site) return { ok: false, erro: "Não foi possível registrar. Atualize a página e tente de novo." };
  if (p.aceito !== true) return { ok: false, erro: "Marque que leu e aceita os termos." };

  const termos = await termosPublicados();
  if (!termos) return { ok: false, erro: "A contratação pelo link não está disponível no momento." };
  if (termos.cd_termo !== p.cdTermo) {
    return { ok: false, erro: "Os termos foram atualizados. Recarregue a página, leia a nova versão e aceite de novo." };
  }

  const c = p.contratante ?? ({} as DadosContratante);
  const nome = limpar(c.nome, 255);
  const documento = digitos(c.documento);
  const email = limpar(c.email, 150).toLowerCase();
  const whatsapp = digitos(c.whatsapp);
  const endereco = limpar(c.endereco, 400);
  const representante = limpar(c.representante, 255);
  const cpfRepresentante = digitos(c.cpfRepresentante);

  if (nome.length < 5) return { ok: false, erro: "Informe o nome completo ou a razão social." };
  if (!documentoFiscalValido(documento)) return { ok: false, erro: "Informe um CPF ou CNPJ válido." };
  const juridica = tipoDocumentoFiscal(documento) === "cnpj";
  if (juridica && (representante.length < 5 || cpfRepresentante.length !== 11 || !documentoFiscalValido(cpfRepresentante))) {
    return { ok: false, erro: "Para empresa, informe o representante legal e um CPF válido dele." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { ok: false, erro: "Informe um e-mail válido." };
  if (whatsapp.length < 10 || whatsapp.length > 13) return { ok: false, erro: "Informe o WhatsApp com DDD." };
  if (endereco.length < 10) return { ok: false, erro: "Informe o endereço completo." };
  if (!(p.pagamento in PAGAMENTO_LABEL)) return { ok: false, erro: "Escolha a forma de pagamento." };

  const calculo = calcularContratacao(termos.js_config, p.escolha);
  if (!calculo.ok) return calculo;

  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim().slice(0, 64) || null;
  const service = createServiceRoleClient();

  // Freio contra abuso do formulário público (grava no banco e manda e-mail).
  if (ip) {
    const { count } = await service
      .schema("soma")
      .from("contratacoes")
      .select("cd_contratacao", { count: "exact", head: true })
      .eq("ds_ip", ip)
      .gte("ts_aceite", new Date(Date.now() - 3600_000).toISOString());
    if ((count ?? 0) >= LIMITE_POR_IP_HORA) return { ok: false, erro: "Muitas contratações seguidas deste endereço. Tente mais tarde ou fale com a Soma." };
  }
  const { data: repetida } = await service
    .schema("soma")
    .from("contratacoes")
    .select("cd_contratacao")
    .eq("ds_documento", documento)
    .eq("ds_opcao", calculo.resumo)
    .eq("vl_total", calculo.total)
    .gte("ts_aceite", new Date(Date.now() - 120_000).toISOString())
    .limit(1)
    .maybeSingle();
  if (repetida) return { ok: false, erro: "Esta contratação acabou de ser registrada. Confira o seu e-mail antes de enviar de novo." };

  const { data: linha, error } = await service
    .schema("soma")
    .from("contratacoes")
    .insert({
      cd_termo: termos.cd_termo,
      nm_contratante: nome,
      ds_documento: documento,
      ds_creci: limpar(c.creci, 40) || null,
      nm_representante: juridica ? representante : null,
      ds_cpf_representante: juridica ? cpfRepresentante : null,
      ds_email: email,
      ds_whatsapp: whatsapp,
      ds_endereco: endereco,
      tp_opcao: p.escolha.opcao,
      ds_opcao: calculo.resumo,
      js_itens: calculo.itens,
      vl_total: calculo.total,
      tp_pagamento: p.pagamento,
      ds_ip: ip,
      ds_user_agent: (h.get("user-agent") ?? "").slice(0, 400) || null,
      ds_hash_termo: hashDosTermos(termos),
    })
    .select("cd_token, nr_contratacao")
    .single();
  if (error || !linha) {
    console.error("[contratacao] aceite não gravado:", error?.message);
    return { ok: false, erro: "Não consegui registrar o aceite agora. Tente de novo em instantes." };
  }

  // E-mails: falha aqui não desfaz o aceite (o comprovante aparece na tela e na lista interna).
  const link = `${getSiteUrl() ?? "https://www.somasoluti.com.br"}/contratar/comprovante/${linha.cd_token}`;
  const dados = { nome, numero: linha.nr_contratacao, resumo: calculo.resumo, total: calculo.total, link };
  await enviarEmail({ to: email, ...templateContratacao({ ...dados, interno: false }) });
  if (termos.js_config.emailAviso) {
    await enviarEmail({ to: termos.js_config.emailAviso, ...templateContratacao({ ...dados, interno: true }) });
  }

  return { ok: true, token: linha.cd_token };
}
