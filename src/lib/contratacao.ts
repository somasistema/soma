// Contratação dos serviços da SOMA Soluti (contrato entre a SOMA e quem contrata). Não tem relação com
// processos nem com os modelos de contrato do negócio. Sem fetch nem segredo: pode ir para o navegador.
//
// O texto dos termos é guardado em texto puro com marcações simples:
//   "## Título"            título de seção
//   "- item"               marcador
//   "**negrito**"          dentro de qualquer linha
//   {{contratante}} {{tabela_avulso}} {{tabela_planos}} {{opcao}}   (sozinhos na linha)

export const CIDADES_ANEXO = ["Salvador", "Lauro de Freitas", "Camaçari"] as const;
export type CidadeAnexo = (typeof CIDADES_ANEXO)[number];

export type ItemAvulso = { id: string; rotulo: string; valor: number };
export type Plano = { id: string; nome: string; creditos: number; valor: number };
export type ItemAnexo = {
  id: string;
  secao: string;
  codigo: string;
  tipo: string;
  descricao: string;
  // Na ordem de CIDADES_ANEXO; null = indisponível no município.
  valores: (number | null)[];
};

export type ConfigTermos = {
  avulsos: ItemAvulso[];
  planos: Plano[];
  anexo: ItemAnexo[];
  emailAviso: string;
};

export type TermosContratacao = {
  cd_termo: string;
  nr_versao: number;
  ds_texto: string;
  js_config: ConfigTermos;
  sn_publicado: boolean;
  ts_criacao: string;
  ts_publicacao: string | null;
};

export type TipoOpcao = "avulso" | "plano" | "despachante";
export type FormaPagamento = "pix" | "boleto" | "cartao";

export const OPCAO_LABEL: Record<TipoOpcao, string> = {
  avulso: "Contrato avulso",
  plano: "Plano mensal",
  despachante: "Serviços de despachante",
};

export const PAGAMENTO_LABEL: Record<FormaPagamento, string> = { pix: "Pix", boleto: "Boleto", cartao: "Cartão" };

export type Escolha = {
  opcao: TipoOpcao;
  // avulso: id -> quantidade
  avulsos: Record<string, number>;
  planoId: string;
  cidade: CidadeAnexo;
  // despachante: ids do anexo
  itens: string[];
};

export type ItemContratado = { descricao: string; quantidade: number; valor: number };
export type Calculo = { ok: true; itens: ItemContratado[]; total: number; resumo: string } | { ok: false; erro: string };

export type DadosContratante = {
  nome: string;
  documento: string;
  creci: string;
  representante: string;
  cpfRepresentante: string;
  email: string;
  whatsapp: string;
  endereco: string;
};

export type Contratacao = {
  cd_contratacao: string;
  nr_contratacao: number;
  cd_token: string;
  cd_termo: string;
  nm_contratante: string;
  ds_documento: string;
  ds_creci: string | null;
  nm_representante: string | null;
  ds_cpf_representante: string | null;
  ds_email: string;
  ds_whatsapp: string;
  ds_endereco: string;
  tp_opcao: TipoOpcao;
  ds_opcao: string;
  js_itens: ItemContratado[];
  vl_total: number;
  tp_pagamento: FormaPagamento;
  ds_ip: string | null;
  ds_hash_termo: string;
  tp_status: "aceita" | "cancelada";
  ts_aceite: string;
};

export const reais = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Bahia", dateStyle: "short", timeStyle: "medium" });

// O valor é sempre calculado a partir da versão dos termos (o servidor refaz a conta; nada vem do navegador).
export function calcularContratacao(config: ConfigTermos, e: Escolha): Calculo {
  if (e.opcao === "plano") {
    const plano = config.planos.find((p) => p.id === e.planoId);
    if (!plano) return { ok: false, erro: "Escolha um plano." };
    const item = { descricao: `Plano ${plano.nome} (${plano.creditos} créditos por 30 dias)`, quantidade: 1, valor: plano.valor };
    return { ok: true, itens: [item], total: plano.valor, resumo: `Plano ${plano.nome}` };
  }

  if (e.opcao === "avulso") {
    const itens: ItemContratado[] = [];
    for (const a of config.avulsos) {
      const q = Math.floor(Number(e.avulsos[a.id] ?? 0));
      if (q > 0 && q <= 100) itens.push({ descricao: a.rotulo, quantidade: q, valor: a.valor });
    }
    if (itens.length === 0) return { ok: false, erro: "Informe a quantidade de pelo menos um contrato." };
    return { ok: true, itens, total: somar(itens), resumo: "Avulso" };
  }

  if (e.opcao === "despachante") {
    const indice = CIDADES_ANEXO.indexOf(e.cidade);
    if (indice < 0) return { ok: false, erro: "Escolha o município do serviço." };
    const itens: ItemContratado[] = [];
    for (const id of new Set(e.itens)) {
      const a = config.anexo.find((x) => x.id === id);
      const valor = a?.valores[indice];
      if (!a || valor == null) return { ok: false, erro: "Um dos serviços escolhidos não está disponível nesse município." };
      itens.push({ descricao: `${a.secao}: ${a.tipo} — ${a.descricao} (${e.cidade})`, quantidade: 1, valor });
    }
    if (itens.length === 0) return { ok: false, erro: "Escolha pelo menos um serviço." };
    return { ok: true, itens, total: somar(itens), resumo: `Despachante em ${e.cidade} (${itens.length} serviço(s))` };
  }

  return { ok: false, erro: "Escolha o tipo de contratação." };
}

const somar = (itens: ItemContratado[]) => Math.round(itens.reduce((t, i) => t + i.valor * i.quantidade, 0) * 100) / 100;

// ---------------------------------------------------------------- texto dos termos

export type Trecho = { texto: string; negrito: boolean };
export type Marcador = "contratante" | "tabela_avulso" | "tabela_planos" | "opcao";
export type Bloco =
  | { tipo: "titulo"; texto: string }
  | { tipo: "paragrafo"; trechos: Trecho[] }
  | { tipo: "item"; trechos: Trecho[] }
  | { tipo: "marcador"; nome: Marcador };

export function trechos(linha: string): Trecho[] {
  return linha
    .split("**")
    .map((texto, i) => ({ texto, negrito: i % 2 === 1 }))
    .filter((t) => t.texto);
}

export function blocosDosTermos(texto: string): Bloco[] {
  const blocos: Bloco[] = [];
  for (const bruta of texto.split(/\r?\n/)) {
    const linha = bruta.trim();
    if (!linha) continue;
    const marcador = /^\{\{(contratante|tabela_avulso|tabela_planos|opcao)\}\}$/.exec(linha);
    if (marcador) blocos.push({ tipo: "marcador", nome: marcador[1] as Marcador });
    else if (linha.startsWith("## ")) blocos.push({ tipo: "titulo", texto: linha.slice(3) });
    else if (linha.startsWith("- ")) blocos.push({ tipo: "item", trechos: trechos(linha.slice(2)) });
    else blocos.push({ tipo: "paragrafo", trechos: trechos(linha) });
  }
  return blocos;
}

export function secoesDoAnexo(anexo: ItemAnexo[]): { secao: string; itens: ItemAnexo[] }[] {
  const secoes: { secao: string; itens: ItemAnexo[] }[] = [];
  for (const item of anexo) {
    const ultima = secoes[secoes.length - 1];
    if (ultima && ultima.secao === item.secao) ultima.itens.push(item);
    else secoes.push({ secao: item.secao, itens: [item] });
  }
  return secoes;
}

// ---------------------------------------------------------------- edição das tabelas em linhas "a | b | c"

const numero = (t: string): number | null => {
  const limpo = t.replace(/R\$|\s/g, "").replace(/\./g, "").replace(",", ".");
  const n = Number(limpo);
  return limpo && Number.isFinite(n) && n >= 0 ? n : null;
};

const slug = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export function tabelasParaTexto(config: ConfigTermos): { avulsos: string; planos: string; anexo: string } {
  const anexo = secoesDoAnexo(config.anexo)
    .map((s) =>
      [`## ${s.secao}`, ...s.itens.map((i) => [i.codigo, i.tipo, i.descricao, ...i.valores.map((v) => v ?? "-")].join(" | "))].join("\n")
    )
    .join("\n");
  return {
    avulsos: config.avulsos.map((a) => `${a.rotulo} | ${a.valor}`).join("\n"),
    planos: config.planos.map((p) => `${p.nome} | ${p.creditos} | ${p.valor}`).join("\n"),
    anexo,
  };
}

export function textoParaTabelas(
  texto: { avulsos: string; planos: string; anexo: string },
  emailAviso: string
): { ok: true; config: ConfigTermos } | { ok: false; erro: string } {
  const linhas = (t: string) => t.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const colunas = (l: string) => l.split("|").map((c) => c.trim());
  const usados = new Set<string>();
  const idUnico = (base: string) => {
    let id = base || "item";
    for (let n = 2; usados.has(id); n++) id = `${base}-${n}`;
    usados.add(id);
    return id;
  };

  const avulsos: ItemAvulso[] = [];
  for (const l of linhas(texto.avulsos)) {
    const [rotulo, v] = colunas(l);
    const valor = numero(v ?? "");
    if (!rotulo || valor == null) return { ok: false, erro: `Avulso: não entendi a linha "${l}". Use: descrição | valor` };
    avulsos.push({ id: idUnico(`av-${slug(rotulo)}`), rotulo, valor });
  }

  const planos: Plano[] = [];
  for (const l of linhas(texto.planos)) {
    const [nome, c, v] = colunas(l);
    const creditos = numero(c ?? "");
    const valor = numero(v ?? "");
    if (!nome || creditos == null || valor == null) return { ok: false, erro: `Planos: não entendi a linha "${l}". Use: nome | créditos | valor` };
    planos.push({ id: idUnico(`pl-${slug(nome)}`), nome, creditos, valor });
  }

  const anexo: ItemAnexo[] = [];
  let secao = "";
  for (const l of linhas(texto.anexo)) {
    if (l.startsWith("## ")) {
      secao = l.slice(3).trim();
      continue;
    }
    const c = colunas(l);
    if (!secao || c.length !== 6 || !c[2]) {
      return { ok: false, erro: `Anexo: não entendi a linha "${l}". Use "## SEÇÃO" e depois: código | tipo | descrição | Salvador | Lauro | Camaçari` };
    }
    const valores = c.slice(3).map((v) => (v === "-" || v === "—" ? null : numero(v)));
    if (c.slice(3).some((v, i) => v !== "-" && v !== "—" && valores[i] == null)) return { ok: false, erro: `Anexo: valor inválido na linha "${l}".` };
    anexo.push({ id: idUnico(`an-${slug(`${c[0]}-${c[2]}`)}`), secao, codigo: c[0], tipo: c[1], descricao: c[2], valores });
  }

  if (avulsos.length === 0 || planos.length === 0 || anexo.length === 0) {
    return { ok: false, erro: "As três tabelas (avulso, planos e anexo) precisam ter pelo menos uma linha." };
  }
  return { ok: true, config: { avulsos, planos, anexo, emailAviso: emailAviso.trim() } };
}
