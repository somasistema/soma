"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmarDialogo } from "@/components/ui/confirmar-dialogo";
import { alterarStatusContratacao } from "./actions";

export function CopiarLink() {
  const [copiado, setCopiado] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={async () => {
        await navigator.clipboard.writeText(`${window.location.origin}/contratar`);
        setCopiado(true);
        setTimeout(() => setCopiado(false), 2000);
      }}
    >
      {copiado ? "Link copiado" : "Copiar link de contratação"}
    </Button>
  );
}

export function BotaoStatus({ cdContratacao, cancelada }: { cdContratacao: string; cancelada: boolean }) {
  const [confirmando, setConfirmando] = useState(false);
  const [pendente, start] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  function aplicar() {
    setConfirmando(false);
    setErro(null);
    start(async () => {
      const r = await alterarStatusContratacao(cdContratacao, cancelada ? "aceita" : "cancelada");
      if (!r.ok) setErro(r.erro);
    });
  }

  return (
    <>
      <Button type="button" variant="ghost" size="sm" disabled={pendente} onClick={() => setConfirmando(true)}>
        {cancelada ? "Reativar" : "Cancelar"}
      </Button>
      {erro && <span className="text-xs text-status-reprovado">{erro}</span>}
      <ConfirmarDialogo
        aberto={confirmando}
        titulo={cancelada ? "Reativar contratação" : "Cancelar contratação"}
        confirmar={cancelada ? "Reativar" : "Cancelar contratação"}
        cancelar="Voltar"
        onConfirmar={aplicar}
        onCancelar={() => setConfirmando(false)}
      >
        <p>O registro do aceite continua guardado; muda só a situação na lista.</p>
      </ConfirmarDialogo>
    </>
  );
}
