"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { DocumentoFiscalInput } from "@/components/ui/documento-fiscal-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  calcularContratacao,
  CIDADES_ANEXO,
  OPCAO_LABEL,
  PAGAMENTO_LABEL,
  reais,
  secoesDoAnexo,
  type CidadeAnexo,
  type ConfigTermos,
  type DadosContratante,
  type Escolha,
  type FormaPagamento,
  type TipoOpcao,
} from "@/lib/contratacao";
import { tipoDocumentoFiscal } from "@/lib/documento-fiscal";
import { aceitarContratacao } from "./actions";

const caixa = "rounded-radius border border-border bg-card p-4 sm:p-6";

function Campo({
  id,
  rotulo,
  valor,
  onChange,
  tipo = "text",
  autoComplete,
  className,
}: {
  id: string;
  rotulo: string;
  valor: string;
  onChange: (v: string) => void;
  tipo?: string;
  autoComplete?: string;
  className?: string;
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${className ?? ""}`}>
      <Label htmlFor={id}>{rotulo}</Label>
      <Input id={id} type={tipo} autoComplete={autoComplete} value={valor} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function ContratarForm({ cdTermo, config }: { cdTermo: string; config: ConfigTermos }) {
  const router = useRouter();
  const [dados, setDados] = useState<DadosContratante>({
    nome: "",
    documento: "",
    creci: "",
    representante: "",
    cpfRepresentante: "",
    email: "",
    whatsapp: "",
    endereco: "",
  });
  const [escolha, setEscolha] = useState<Escolha>({ opcao: "avulso", avulsos: {}, planoId: "", cidade: "Salvador", itens: [] });
  const [pagamento, setPagamento] = useState<FormaPagamento>("pix");
  const [aceito, setAceito] = useState(false);
  const [site, setSite] = useState("");
  const [busca, setBusca] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, startEnvio] = useTransition();

  const campo = (k: keyof DadosContratante) => (v: string) => setDados((d) => ({ ...d, [k]: v }));
  const juridica = tipoDocumentoFiscal(dados.documento) === "cnpj";
  const calculo = calcularContratacao(config, escolha);
  const indiceCidade = CIDADES_ANEXO.indexOf(escolha.cidade);
  const termoBusca = busca.trim().toLowerCase();

  function trocarCidade(cidade: CidadeAnexo) {
    const i = CIDADES_ANEXO.indexOf(cidade);
    setEscolha((e) => ({ ...e, cidade, itens: e.itens.filter((id) => config.anexo.find((a) => a.id === id)?.valores[i] != null) }));
  }

  function enviar(ev: React.FormEvent) {
    ev.preventDefault();
    setErro(null);
    if (!calculo.ok) return setErro(calculo.erro);
    if (!aceito) return setErro("Marque que leu e aceita os termos.");
    startEnvio(async () => {
      const r = await aceitarContratacao({ cdTermo, contratante: dados, escolha, pagamento, aceito, site });
      if (!r.ok) setErro(r.erro);
      else router.push(`/contratar/comprovante/${r.token}?novo=1`);
    });
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-6" noValidate>
      <fieldset className={`${caixa} grid gap-4 sm:grid-cols-2`}>
        <legend className="sr-only">Seus dados</legend>
        <h2 className="text-base font-semibold text-foreground sm:col-span-2">1. Seus dados</h2>
        <Campo id="nome" rotulo="Nome completo ou razão social" valor={dados.nome} onChange={campo("nome")} autoComplete="name" className="sm:col-span-2" />
        <DocumentoFiscalInput id="documento" value={dados.documento} onChange={campo("documento")} />
        <Campo id="creci" rotulo="CRECI (se corretor ou imobiliária)" valor={dados.creci} onChange={campo("creci")} />
        {juridica && (
          <>
            <Campo id="representante" rotulo="Representante legal" valor={dados.representante} onChange={campo("representante")} />
            <DocumentoFiscalInput id="cpfRepresentante" label="CPF do representante" value={dados.cpfRepresentante} onChange={campo("cpfRepresentante")} />
          </>
        )}
        <Campo id="email" rotulo="E-mail" tipo="email" valor={dados.email} onChange={campo("email")} autoComplete="email" />
        <Campo id="whatsapp" rotulo="WhatsApp com DDD" tipo="tel" valor={dados.whatsapp} onChange={campo("whatsapp")} autoComplete="tel" />
        <Campo id="endereco" rotulo="Endereço completo" valor={dados.endereco} onChange={campo("endereco")} autoComplete="street-address" className="sm:col-span-2" />
        <input
          type="text"
          name="site"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden
          value={site}
          onChange={(e) => setSite(e.target.value)}
          className="absolute -left-[9999px] h-0 w-0"
        />
      </fieldset>

      <fieldset className={`${caixa} flex flex-col gap-4`}>
        <legend className="sr-only">O que contratar</legend>
        <h2 className="text-base font-semibold text-foreground">2. O que você quer contratar</h2>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(OPCAO_LABEL) as TipoOpcao[]).map((o) => (
            <label
              key={o}
              className={`cursor-pointer rounded-radius border px-3 py-2 text-sm ${escolha.opcao === o ? "border-brand bg-brand/5 font-medium text-brand" : "border-border text-foreground"}`}
            >
              <input type="radio" name="opcao" className="sr-only" checked={escolha.opcao === o} onChange={() => setEscolha((e) => ({ ...e, opcao: o }))} />
              {OPCAO_LABEL[o]}
            </label>
          ))}
        </div>

        {escolha.opcao === "avulso" &&
          config.avulsos.map((a) => (
            <div key={a.id} className="flex items-center justify-between gap-3 border-t border-border pt-3">
              <label htmlFor={a.id} className="text-sm text-foreground">
                {a.rotulo}
                <span className="block text-xs text-muted-foreground">{reais(a.valor)} cada</span>
              </label>
              <Input
                id={a.id}
                type="number"
                min={0}
                max={100}
                inputMode="numeric"
                className="w-20 shrink-0"
                value={escolha.avulsos[a.id] ?? ""}
                placeholder="0"
                onChange={(ev) => setEscolha((e) => ({ ...e, avulsos: { ...e.avulsos, [a.id]: Number(ev.target.value) } }))}
              />
            </div>
          ))}

        {escolha.opcao === "plano" &&
          config.planos.map((p) => (
            <label key={p.id} className="flex cursor-pointer items-center gap-3 border-t border-border pt-3 text-sm text-foreground">
              <input type="radio" name="plano" checked={escolha.planoId === p.id} onChange={() => setEscolha((e) => ({ ...e, planoId: p.id }))} />
              <span className="flex-1">
                {p.nome}
                <span className="block text-xs text-muted-foreground">
                  {p.creditos} créditos por 30 dias · {reais(p.valor / p.creditos)} por crédito
                </span>
              </span>
              <span className="font-medium">{reais(p.valor)}</span>
            </label>
          ))}

        {escolha.opcao === "despachante" && (
          <div className="flex flex-col gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cidade">Município do serviço</Label>
                <select
                  id="cidade"
                  value={escolha.cidade}
                  onChange={(e) => trocarCidade(e.target.value as CidadeAnexo)}
                  className="h-10 rounded-radius border border-border bg-card px-3 text-sm text-foreground"
                >
                  {CIDADES_ANEXO.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>
              <Campo id="busca" rotulo="Procurar serviço" valor={busca} onChange={setBusca} />
            </div>
            <div className="max-h-80 overflow-y-auto rounded-radius border border-border p-2">
              {secoesDoAnexo(config.anexo).map((s) => {
                const itens = s.itens.filter(
                  (i) =>
                    i.valores[indiceCidade] != null &&
                    (!termoBusca || `${s.secao} ${i.tipo} ${i.descricao}`.toLowerCase().includes(termoBusca))
                );
                if (itens.length === 0) return null;
                return (
                  <div key={s.secao} className="mb-2">
                    <p className="sticky -top-2 bg-card py-1 text-xs font-semibold text-muted-foreground">{s.secao}</p>
                    {itens.map((i) => (
                      <label key={i.id} className="flex cursor-pointer items-start gap-2 py-1 text-sm text-foreground">
                        <input
                          type="checkbox"
                          className="mt-1"
                          checked={escolha.itens.includes(i.id)}
                          onChange={(ev) =>
                            setEscolha((e) => ({ ...e, itens: ev.target.checked ? [...e.itens, i.id] : e.itens.filter((x) => x !== i.id) }))
                          }
                        />
                        <span className="flex-1">
                          {i.tipo} — {i.descricao}
                        </span>
                        <span className="shrink-0">{reais(i.valores[indiceCidade]!)}</span>
                      </label>
                    ))}
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground">
              Valores são honorários: não incluem emolumentos, custas, taxas e impostos.
            </p>
          </div>
        )}
      </fieldset>

      <fieldset className={`${caixa} flex flex-col gap-4`}>
        <legend className="sr-only">Pagamento e aceite</legend>
        <h2 className="text-base font-semibold text-foreground">3. Pagamento e aceite</h2>
        <div className="flex flex-wrap gap-4 text-sm text-foreground">
          {(Object.keys(PAGAMENTO_LABEL) as FormaPagamento[]).map((f) => (
            <label key={f} className="flex cursor-pointer items-center gap-2">
              <input type="radio" name="pagamento" checked={pagamento === f} onChange={() => setPagamento(f)} />
              {PAGAMENTO_LABEL[f]}
            </label>
          ))}
        </div>

        <div className="rounded-radius bg-muted p-3 text-sm text-foreground">
          {calculo.ok ? (
            <>
              {calculo.itens.map((i) => (
                <p key={i.descricao} className="flex justify-between gap-3">
                  <span>
                    {i.quantidade > 1 ? `${i.quantidade} × ` : ""}
                    {i.descricao}
                  </span>
                  <span className="shrink-0">{reais(i.valor * i.quantidade)}</span>
                </p>
              ))}
              <p className="mt-2 flex justify-between border-t border-border pt-2 font-semibold">
                <span>Valor autorizado</span>
                <span>{reais(calculo.total)}</span>
              </p>
            </>
          ) : (
            <p className="text-muted-foreground">{calculo.erro}</p>
          )}
        </div>

        <label className="flex cursor-pointer items-start gap-2 text-sm text-foreground">
          <input type="checkbox" className="mt-1" checked={aceito} onChange={(e) => setAceito(e.target.checked)} />
          <span>
            <strong>Li e aceito os Termos de Contratação da Soma Soluti, inclusive o Anexo I</strong>, e autorizo a
            contratação e a cobrança do valor acima. Data, hora e IP ficam registrados.
          </span>
        </label>

        {erro && (
          <p role="alert" className="text-sm text-status-reprovado">
            {erro}
          </p>
        )}
        <Button type="submit" size="lg" disabled={enviando}>
          {enviando ? "Registrando..." : "Aceitar e contratar"}
        </Button>
      </fieldset>
    </form>
  );
}
