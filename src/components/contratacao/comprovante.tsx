import {
  dataHora,
  PAGAMENTO_LABEL,
  reais,
  type Contratacao,
} from "@/lib/contratacao";
import { formatarCpfCnpj } from "@/lib/documento-fiscal";

// Blocos preenchidos do contrato aceito: quem contratou e o que autorizou.

export function linhasContratante(c: Contratacao): [string, string][] {
  const linhas: [string, string | null][] = [
    ["Nome ou razão social", c.nm_contratante],
    ["CPF ou CNPJ", formatarCpfCnpj(c.ds_documento)],
    ["CRECI", c.ds_creci],
    ["Representante legal", c.nm_representante ? `${c.nm_representante} — CPF ${formatarCpfCnpj(c.ds_cpf_representante ?? "")}` : null],
    ["E-mail", c.ds_email],
    ["WhatsApp", c.ds_whatsapp],
    ["Endereço", c.ds_endereco],
  ];
  return linhas.filter((l): l is [string, string] => Boolean(l[1]));
}

export function linhasOpcao(c: Contratacao): string[] {
  return [
    `Opção: ${c.ds_opcao}`,
    ...c.js_itens.map((i) => `${i.quantidade} × ${i.descricao} — ${reais(i.valor * i.quantidade)}`),
    `Valor autorizado: ${reais(c.vl_total)} · Forma de pagamento: ${PAGAMENTO_LABEL[c.tp_pagamento]}`,
  ];
}

export function registroDoAceite(c: Contratacao, versao: number): string[] {
  return [
    `Aceite eletrônico nº ${c.nr_contratacao}, em ${dataHora(c.ts_aceite)} (horário de Salvador).`,
    `IP: ${c.ds_ip ?? "não identificado"} · Termos versão ${versao}.`,
    `Código de integridade (SHA-256 dos termos aceitos): ${c.ds_hash_termo}`,
  ];
}

export function BlocoContratante({ c }: { c: Contratacao }) {
  return (
    <dl className="mt-2 rounded-radius border border-border p-3">
      {linhasContratante(c).map(([r, v]) => (
        <div key={r} className="flex flex-wrap gap-x-2">
          <dt className="text-muted-foreground">{r}:</dt>
          <dd className="font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function BlocoOpcao({ c }: { c: Contratacao }) {
  return (
    <div className="mt-2 rounded-radius border border-border p-3">
      {linhasOpcao(c).map((l) => (
        <p key={l}>{l}</p>
      ))}
    </div>
  );
}
