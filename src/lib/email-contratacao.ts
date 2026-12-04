import { reais } from "@/lib/contratacao";
import { botao, casca, escaparHtml } from "@/lib/email-templates";

// E-mail do aceite: um para quem contratou, outro de aviso para a Soma.
export function templateContratacao({
  nome,
  numero,
  resumo,
  total,
  link,
  interno,
}: {
  nome: string;
  numero: number;
  resumo: string;
  total: number;
  link: string;
  interno: boolean;
}) {
  const titulo = interno ? `Nova contratação nº ${numero}: ${resumo}` : `Sua contratação na Soma Soluti (nº ${numero})`;
  const intro = interno
    ? `${escaparHtml(nome)} aceitou os termos pelo link.`
    : `Olá, ${escaparHtml(nome)}! Registramos o seu aceite dos Termos de Contratação da Soma Soluti.`;
  const corpoHtml = `
    <p style="margin:0 0 8px; font-size:14px; color:#333; line-height:1.6;">${intro}</p>
    <p style="margin:0 0 8px; font-size:14px; color:#333; line-height:1.6;"><strong>${escaparHtml(resumo)}</strong> · ${reais(total)}</p>
    ${interno ? "" : `<p style="margin:0 0 8px; font-size:14px; color:#333; line-height:1.6;">A equipe vai entrar em contato com as instruções de pagamento. O trabalho começa depois do pagamento confirmado e dos documentos recebidos.</p>`}
    ${botao("Ver comprovante e contrato", link)}
  `;
  return { subject: titulo, html: casca({ tituloInterno: titulo, corpoHtml }) };
}
