"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmarDialogo } from "@/components/ui/confirmar-dialogo";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { publicarTermos, salvarRascunho, type Resposta } from "../actions";

type Campos = { texto: string; avulsos: string; planos: string; anexo: string; emailAviso: string };

const AREA = "w-full rounded-radius border border-border bg-card p-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand";

function Area({ id, rotulo, ajuda, valor, linhas, onChange }: { id: string; rotulo: string; ajuda: string; valor: string; linhas: number; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{rotulo}</Label>
      <p className="text-xs text-muted-foreground">{ajuda}</p>
      <textarea id={id} rows={linhas} value={valor} onChange={(e) => onChange(e.target.value)} className={AREA} />
    </div>
  );
}

export function EditorTermos({ inicial, rascunho }: { inicial: Campos; rascunho: { cdTermo: string; versao: number } | null }) {
  const [campos, setCampos] = useState(inicial);
  const [salvo, setSalvo] = useState(inicial);
  const [resposta, setResposta] = useState<Resposta | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [pendente, start] = useTransition();
  const mudou = JSON.stringify(campos) !== JSON.stringify(salvo);
  const campo = (k: keyof Campos) => (v: string) => setCampos((c) => ({ ...c, [k]: v }));

  function salvar() {
    setResposta(null);
    start(async () => {
      const r = await salvarRascunho(campos);
      setResposta(r);
      if (r.ok) setSalvo(campos);
    });
  }

  function publicar() {
    setConfirmando(false);
    if (!rascunho) return;
    setResposta(null);
    start(async () => setResposta(await publicarTermos(rascunho.cdTermo)));
  }

  return (
    <div className="flex flex-col gap-4">
      <Area
        id="texto"
        rotulo="Texto dos termos"
        ajuda='"## " inicia um título, "- " um marcador, **assim** fica em negrito. Mantenha {{contratante}}, {{tabela_avulso}}, {{tabela_planos}} e {{opcao}} sozinhos na linha.'
        valor={campos.texto}
        linhas={22}
        onChange={campo("texto")}
      />
      <Area id="avulsos" rotulo="Pedidos avulsos" ajuda="Uma linha por serviço: descrição | valor" valor={campos.avulsos} linhas={4} onChange={campo("avulsos")} />
      <Area id="planos" rotulo="Planos" ajuda="Uma linha por plano: nome | créditos | valor do plano" valor={campos.planos} linhas={6} onChange={campo("planos")} />
      <Area
        id="anexo"
        rotulo="Anexo I"
        ajuda='"## SEÇÃO" e depois: código | tipo | descrição | Salvador | Lauro de Freitas | Camaçari ("-" quando não houver).'
        valor={campos.anexo}
        linhas={16}
        onChange={campo("anexo")}
      />
      <div className="flex flex-col gap-1.5 sm:max-w-md">
        <Label htmlFor="email">E-mail que recebe o aviso de cada contratação</Label>
        <Input id="email" type="email" value={campos.emailAviso} onChange={(e) => campo("emailAviso")(e.target.value)} />
      </div>

      {resposta && (
        <p role="status" className={`text-sm ${resposta.ok ? "text-status-aceito" : "text-status-reprovado"}`}>
          {resposta.ok ? resposta.mensagem : resposta.erro}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={pendente || !mudou} onClick={salvar}>
          Salvar rascunho
        </Button>
        <Button type="button" disabled={pendente || mudou || !rascunho} onClick={() => setConfirmando(true)}>
          {rascunho ? `Publicar versão ${rascunho.versao}` : "Nada para publicar"}
        </Button>
      </div>
      {rascunho && mudou && <p className="text-xs text-muted-foreground">Salve o rascunho antes de publicar.</p>}

      <ConfirmarDialogo
        aberto={confirmando}
        titulo="Publicar os termos"
        confirmar="Publicar"
        onConfirmar={publicar}
        onCancelar={() => setConfirmando(false)}
      >
        <p>A versão {rascunho?.versao} passa a valer no link de contratação. Quem já aceitou continua ligado à versão que leu.</p>
      </ConfirmarDialogo>
    </div>
  );
}
