import {
  blocosDosTermos,
  CIDADES_ANEXO,
  reais,
  secoesDoAnexo,
  type Bloco,
  type ConfigTermos,
  type Trecho,
} from "@/lib/contratacao";

// Texto dos termos na tela (link público, comprovante e prévia interna).

function Trechos({ trechos }: { trechos: Trecho[] }) {
  return trechos.map((t, i) => (t.negrito ? <strong key={i}>{t.texto}</strong> : <span key={i}>{t.texto}</span>));
}

const celula = "border border-border px-2 py-1 align-top";

function Tabela({ cabecalho, linhas }: { cabecalho: string[]; linhas: string[][] }) {
  return (
    <div className="my-2 overflow-x-auto">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="bg-muted">
            {cabecalho.map((c) => (
              <th key={c} className={`${celula} text-left font-semibold`}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((l, i) => (
            <tr key={i}>
              {l.map((c, j) => (
                <td key={j} className={celula}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function TextoTermos({
  texto,
  config,
  contratante,
  opcao,
}: {
  texto: string;
  config: ConfigTermos;
  // Preenchidos no comprovante; no link, um aviso diz onde informar.
  contratante?: React.ReactNode;
  opcao?: React.ReactNode;
}) {
  function bloco(b: Bloco, i: number) {
    if (b.tipo === "titulo") {
      return (
        <h2 key={i} className="mt-4 text-sm font-bold text-foreground">
          {b.texto}
        </h2>
      );
    }
    if (b.tipo === "paragrafo") {
      return (
        <p key={i} className="mt-1.5 text-justify">
          <Trechos trechos={b.trechos} />
        </p>
      );
    }
    if (b.tipo === "item") {
      return (
        <p key={i} className="mt-1 flex gap-2 pl-3">
          <span aria-hidden>•</span>
          <span>
            <Trechos trechos={b.trechos} />
          </span>
        </p>
      );
    }
    if (b.nome === "tabela_avulso") {
      return <Tabela key={i} cabecalho={["Serviço (pedido avulso)", "Valor por contrato"]} linhas={config.avulsos.map((a) => [a.rotulo, reais(a.valor)])} />;
    }
    if (b.nome === "tabela_planos") {
      return (
        <Tabela
          key={i}
          cabecalho={["Plano", "Créditos/período", "Valor por crédito", "Valor do plano"]}
          linhas={config.planos.map((p) => [p.nome, String(p.creditos), reais(p.valor / p.creditos), reais(p.valor)])}
        />
      );
    }
    if (b.nome === "contratante") {
      return <div key={i}>{contratante ?? <p className="mt-1.5 italic text-muted-foreground">(os dados informados no formulário abaixo)</p>}</div>;
    }
    return <div key={i}>{opcao ?? <p className="mt-1.5 italic text-muted-foreground">(a opção, o valor e a forma de pagamento escolhidos no formulário abaixo)</p>}</div>;
  }

  return (
    <div className="text-sm leading-relaxed text-foreground">
      {blocosDosTermos(texto).map(bloco)}

      <h2 className="mt-6 text-sm font-bold">ANEXO I — TABELA DE SERVIÇOS DE DESPACHANTE E COMPLEMENTARES</h2>
      <p className="mt-1.5">
        Honorários da CONTRATADA por serviço e por município. Não incluem emolumentos, custas, taxas e impostos (cláusula
        4.2). “—” = serviço indisponível no município. Para municípios não listados, orçamento prévio (cláusula 4.1).
      </p>
      {secoesDoAnexo(config.anexo).map((s) => (
        <div key={s.secao}>
          <h3 className="mt-3 text-xs font-semibold">{s.secao}</h3>
          <Tabela
            cabecalho={["Código", "Tipo", "Descrição", ...CIDADES_ANEXO]}
            linhas={s.itens.map((i) => [i.codigo, i.tipo, i.descricao, ...i.valores.map((v) => (v == null ? "—" : reais(v)))])}
          />
        </div>
      ))}
    </div>
  );
}
