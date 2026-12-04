import { Document, Image, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";
import { linhasContratante, linhasOpcao, registroDoAceite } from "@/components/contratacao/comprovante";
import {
  blocosDosTermos,
  CIDADES_ANEXO,
  reais,
  secoesDoAnexo,
  type Bloco,
  type Contratacao,
  type TermosContratacao,
  type Trecho,
} from "@/lib/contratacao";
import { LOGO_SOMA_BASE64 } from "./logo-base64";

const s = StyleSheet.create({
  pagina: { paddingTop: 36, paddingBottom: 54, paddingHorizontal: 44, fontSize: 9, fontFamily: "Helvetica", color: "#1a1a1a", lineHeight: 1.35 },
  logo: { width: 110, height: 45, objectFit: "contain", alignSelf: "flex-end" },
  titulo: { fontSize: 14, fontFamily: "Helvetica-Bold", textAlign: "center", marginTop: 4 },
  subtitulo: { fontSize: 9, textAlign: "center", color: "#8a6a2c", marginBottom: 10 },
  secao: { fontSize: 10, fontFamily: "Helvetica-Bold", marginTop: 9, marginBottom: 2 },
  paragrafo: { marginTop: 3, textAlign: "justify" },
  item: { flexDirection: "row", marginTop: 2, paddingLeft: 10 },
  negrito: { fontFamily: "Helvetica-Bold" },
  caixa: { border: "0.7px solid #999", padding: 6, marginTop: 4 },
  tabela: { marginTop: 4, borderTop: "0.7px solid #999" },
  linha: { flexDirection: "row", borderLeft: "0.7px solid #999" },
  cabecalho: { flexDirection: "row", borderLeft: "0.7px solid #999", backgroundColor: "#2b2f36", color: "#fff", fontFamily: "Helvetica-Bold" },
  celula: { borderRight: "0.7px solid #999", borderBottom: "0.7px solid #999", paddingHorizontal: 3, paddingVertical: 2 },
  registro: { marginTop: 14, border: "1px solid #b8863c", padding: 8 },
  rodape: { position: "absolute", bottom: 22, left: 44, right: 44, fontSize: 7, color: "#999", textAlign: "center" },
});

function Trechos({ trechos }: { trechos: Trecho[] }) {
  return trechos.map((t, i) => (
    <Text key={i} style={t.negrito ? s.negrito : undefined}>
      {t.texto}
    </Text>
  ));
}

// O título (quando há), o cabeçalho e as primeiras linhas ficam sempre na mesma página.
function Tabela({ titulo, colunas, larguras, linhas }: { titulo?: string; colunas: string[]; larguras: number[]; linhas: string[][] }) {
  const celulas = (valores: string[]) =>
    valores.map((v, i) => (
      <Text key={i} style={[s.celula, { width: `${larguras[i]}%` }]}>
        {v}
      </Text>
    ));
  const juntas = linhas.length <= 8 ? linhas.length : 3;
  const linha = (l: string[], i: number) => (
    <View key={i} style={s.linha} wrap={false}>
      {celulas(l)}
    </View>
  );
  return (
    <View>
      <View wrap={false}>
        {titulo && <Text style={s.secao}>{titulo}</Text>}
        <View style={s.tabela}>
          <View style={s.cabecalho}>{celulas(colunas)}</View>
          {linhas.slice(0, juntas).map(linha)}
        </View>
      </View>
      {linhas.slice(juntas).map((l, i) => linha(l, i + juntas))}
    </View>
  );
}

// A Helvetica do PDF não tem a seta "→".
const semSimbolos = (t: string) => t.replace(/→/g, "->");

function Contrato({ c, termos }: { c: Contratacao; termos: TermosContratacao }) {
  const config = termos.js_config;

  function bloco(b: Bloco, i: number) {
    if (b.tipo === "titulo") {
      return (
        <Text key={i} style={s.secao} minPresenceAhead={40}>
          {b.texto}
        </Text>
      );
    }
    if (b.tipo === "paragrafo") {
      return (
        <Text key={i} style={s.paragrafo}>
          <Trechos trechos={b.trechos} />
        </Text>
      );
    }
    if (b.tipo === "item") {
      return (
        <View key={i} style={s.item}>
          <Text style={{ width: 10 }}>•</Text>
          <Text style={{ flex: 1 }}>
            <Trechos trechos={b.trechos} />
          </Text>
        </View>
      );
    }
    if (b.nome === "tabela_avulso") {
      return <Tabela key={i} colunas={["Serviço (pedido avulso)", "Valor por contrato"]} larguras={[75, 25]} linhas={config.avulsos.map((a) => [a.rotulo, reais(a.valor)])} />;
    }
    if (b.nome === "tabela_planos") {
      return (
        <Tabela
          key={i}
          colunas={["Plano", "Créditos/período", "Valor por crédito", "Valor do plano"]}
          larguras={[31, 23, 23, 23]}
          linhas={config.planos.map((p) => [p.nome, String(p.creditos), reais(p.valor / p.creditos), reais(p.valor)])}
        />
      );
    }
    return (
      <View key={i} style={s.caixa}>
        {b.nome === "contratante"
          ? linhasContratante(c).map(([r, v]) => (
              <Text key={r}>
                {r}: <Text style={s.negrito}>{v}</Text>
              </Text>
            ))
          : linhasOpcao(c).map((l) => <Text key={l}>{l}</Text>)}
      </View>
    );
  }

  const texto = semSimbolos(termos.ds_texto);

  return (
    <Document title={`Contratação Soma Soluti nº ${c.nr_contratacao}`}>
      <Page size="A4" style={s.pagina}>
        {/* eslint-disable-next-line jsx-a11y/alt-text */}
        <Image style={s.logo} src={`data:image/png;base64,${LOGO_SOMA_BASE64}`} />
        <Text style={s.titulo}>CONTRATO DE PRESTAÇÃO DE SERVIÇOS</Text>
        <Text style={s.subtitulo}>Elaboração de contratos imobiliários e serviços de despachante · Termos de Contratação</Text>
        {blocosDosTermos(texto).map(bloco)}

        <View style={s.registro} wrap={false}>
          <Text style={s.negrito}>Li e aceito os Termos de Contratação da Soma Soluti, inclusive o Anexo I.</Text>
          {registroDoAceite(c, termos.nr_versao).map((l) => (
            <Text key={l}>{l}</Text>
          ))}
        </View>

        <View break>
          <Text style={s.titulo}>ANEXO I</Text>
          <Text style={s.subtitulo}>Tabela de serviços de despachante e complementares</Text>
          <Text style={s.paragrafo}>
            Honorários da CONTRATADA por serviço e por município. Não incluem emolumentos, custas, taxas e impostos
            (cláusula 4.2). &quot;—&quot; = serviço indisponível no município. Para municípios não listados, orçamento prévio
            (cláusula 4.1).
          </Text>
        </View>
        {secoesDoAnexo(config.anexo).map((sec) => (
          <Tabela
            key={sec.secao}
            titulo={sec.secao}
            colunas={["Código", "Tipo", "Descrição", ...CIDADES_ANEXO]}
            larguras={[8, 13, 36, 13, 17, 13]}
            linhas={sec.itens.map((i) => [i.codigo, i.tipo, semSimbolos(i.descricao), ...i.valores.map((v) => (v == null ? "—" : reais(v)))])}
          />
        ))}

        <Text
          style={s.rodape}
          fixed
          render={({ pageNumber, totalPages }) => `Soma Soluti · Contratação nº ${c.nr_contratacao} · Pág. ${pageNumber} de ${totalPages}`}
        />
      </Page>
    </Document>
  );
}

export function pdfDaContratacao(c: Contratacao, termos: TermosContratacao) {
  return renderToBuffer(<Contrato c={c} termos={termos} />);
}
