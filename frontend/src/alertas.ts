import { api } from "./api/endpoints";
import { abrirChamadoDepois } from "./pages/chamados";
import { abrirModal, esc, fmtDataHora, msgErro, toast } from "./ui";

const INTERVALO_MS = 20_000;
let timer: number | undefined;
let vistos = new Set<string>();
let primeiraRodada = true;

export function pararAlertas(): void {
  if (timer !== undefined) window.clearInterval(timer);
  timer = undefined;
  vistos = new Set();
  primeiraRodada = true;
  document.title = "PsiClínica";
}

/** Consulta os alertas não lidos a cada 20 s, atualiza o contador e avisa na tela sobre os novos. */
export function iniciarAlertas(aoMudarContagem: (n: number) => void): () => Promise<void> {
  pararAlertas();
  const ciclo = async (): Promise<void> => {
    try {
      const naoLidas = await api.notificacoes.listar(true);
      aoMudarContagem(naoLidas.length);
      document.title = naoLidas.length ? `(${naoLidas.length}) PsiClínica` : "PsiClínica";

      const novas = naoLidas.filter((n) => !vistos.has(n.id));
      novas.forEach((n) => vistos.add(n.id));
      if (primeiraRodada) {
        primeiraRodada = false;
        if (naoLidas.length) toast(`Você tem ${naoLidas.length} alerta(s) não lido(s).`, "wa");
      } else if (novas.length > 3) {
        toast(`${novas.length} novos alertas.`, "wa");
      } else {
        novas.forEach((n) => toast(n.mensagem, "wa"));
      }
    } catch {
      /* falha de rede momentânea: o próximo ciclo tenta de novo */
    }
  };
  void ciclo();
  timer = window.setInterval(() => void ciclo(), INTERVALO_MS);
  return ciclo;
}

/** Painel com os últimos alertas. Clicar em um marca como lido e abre o chamado. */
export async function abrirPainelAlertas(atualizar: () => Promise<void>): Promise<void> {
  const m = abrirModal("Alertas", `<div class="loading">Carregando…</div>`);
  const corpo = m.el.querySelector<HTMLElement>(".modal-b")!;
  try {
    const lista = await api.notificacoes.listar();
    if (!lista.length) { corpo.innerHTML = `<div class="empty">Nenhum alerta por enquanto.</div>`; return; }
    corpo.innerHTML = `${lista.some((n) => !n.lida) ? `<div class="modal-f" style="margin:0 0 10px"><button class="btn btn-s btn-sm" id="todas">Marcar todas como lidas</button></div>` : ""}
      ${lista.map((n) => `<button class="notif${n.lida ? "" : " nova"}" data-id="${esc(n.id)}" data-ch="${esc(n.chamado_id ?? "")}">
        ${esc(n.mensagem)}<small>${esc(fmtDataHora(n.criado_em))}${n.lida ? "" : " · não lido"}</small></button>`).join("")}`;

    corpo.querySelector("#todas")?.addEventListener("click", async () => {
      try { await api.notificacoes.marcarTodasLidas(); await atualizar(); m.fechar(); }
      catch (e) { toast(msgErro(e), "er"); }
    });
    corpo.querySelectorAll<HTMLButtonElement>(".notif").forEach((b) => b.addEventListener("click", async () => {
      try {
        if (b.classList.contains("nova")) await api.notificacoes.marcarLida(b.dataset.id!);
        await atualizar();
      } catch (e) { toast(msgErro(e), "er"); return; }
      m.fechar();
      if (b.dataset.ch) {
        abrirChamadoDepois(b.dataset.ch);
        if (location.hash === "#chamados") window.dispatchEvent(new Event("hashchange"));
        else location.hash = "chamados";
      }
    }));
  } catch (e) {
    corpo.innerHTML = `<div class="empty">${esc(msgErro(e))}</div>`;
  }
}
