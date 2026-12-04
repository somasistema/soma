import { createHash } from "node:crypto";
import type { Contratacao, TermosContratacao } from "@/lib/contratacao";
import { createServiceRoleClient } from "@/lib/supabase/server";

// Leitura dos termos e das contratações pelo servidor. As páginas públicas não têm sessão: usam o
// service_role e só devolvem o que a página precisa (os termos publicados, ou uma contratação pelo token).

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function hashDosTermos(t: Pick<TermosContratacao, "ds_texto" | "js_config">): string {
  return createHash("sha256").update(t.ds_texto).update(JSON.stringify(t.js_config)).digest("hex");
}

// null = ainda não há versão publicada (ou a migration 083 não rodou).
export async function termosPublicados(): Promise<TermosContratacao | null> {
  const { data, error } = await createServiceRoleClient()
    .schema("soma")
    .from("termos_contratacao")
    .select("*")
    .eq("sn_publicado", true)
    .order("nr_versao", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) console.error("[contratacao] termos indisponíveis:", error.message);
  return (data as TermosContratacao | null) ?? null;
}

export async function contratacaoPorToken(
  token: string
): Promise<{ contratacao: Contratacao; termos: TermosContratacao } | null> {
  if (!UUID.test(token)) return null;
  const service = createServiceRoleClient();
  const { data: c } = await service.schema("soma").from("contratacoes").select("*").eq("cd_token", token).maybeSingle();
  if (!c) return null;
  const { data: t } = await service.schema("soma").from("termos_contratacao").select("*").eq("cd_termo", c.cd_termo).maybeSingle();
  if (!t) return null;
  return { contratacao: { ...c, vl_total: Number(c.vl_total) } as Contratacao, termos: t as TermosContratacao };
}
