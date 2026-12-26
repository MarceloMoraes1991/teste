import { api } from "../api/endpoints";
import type { Chamado, CategoriaChamado, HistoricoChamado, PrioridadeChamado, StatusChamado, Usuario } from "../types/models";
import { CATEGORIA_LABEL, PERFIL_LABEL, PRIORIDADE_LABEL, STATUS_CHAMADO_LABEL } from "../types/models";
import { abrirModal, areaTexto, campo, carregando, Ctx, esc, fmtDataHora, ler, seletor, tentar, vazioParaNulo } from "../ui";

const B_PRIO: Record<PrioridadeChamado, string> = { alta: "b-er", media: "b-wa", baixa: "b-mu" };
const B_STATUS: Record<StatusChamado, string> = { aberto: "b-in", em_andamento: "b-wa", resolvido: "b-ok", cancelado: "b-mu" };
const ORDEM_PRIO: Record<PrioridadeChamado, number> = { alta: 0, media: 1, baixa: 2 };

let abrirDepois: string | null = null;
/** Usado pelo painel de alertas: ao chegar na tela, abre este chamado. */
export function abrirChamadoDepois(id: string | null): void { abrirDepois = id; }

let filtro: "ativos" | "todos" | StatusChamado = "ativos";
let soMeus = false;

function textoHistorico(h: HistoricoChamado): string {
  const por = h.por_nome ?? "Alguém";
  if (h.tipo === "criado") return `${por} abriu o chamado${h.para_nome ? ` e atribuiu a ${h.para_nome}` : ""}`;
  if (h.tipo === "redirecionado") return `${por} redirecionou para ${h.para_nome ?? "—"}${h.motivo ? ` — “${h.motivo}”` : ""}`;
  const mudanca = (h.motivo ?? "").split("→").map((s) => STATUS_CHAMADO_LABEL[s as StatusChamado] ?? s).join(" → ");
  return `${por} alterou o status: ${mudanca}`;
}

export async function renderChamados(raiz: HTMLElement, ctx: Ctx): Promise<void> {
  carregando(raiz);
  const [chamados, usuarios, pacientes] = await Promise.all([api.chamados.listar(), api.usuarios.listar(), api.pacientes.listar()]);

  const visiveis = chamados
    .filter((c) => (filtro === "todos" ? true : filtro === "ativos" ? c.status === "aberto" || c.status === "em_andamento" : c.status === filtro))
    .filter((c) => !soMeus || c.responsavel_id === ctx.usuario.id)
    .sort((a, b) => ORDEM_PRIO[a.prioridade] - ORDEM_PRIO[b.prioridade] || (b.criado_em ?? "").localeCompare(a.criado_em ?? ""));

  raiz.innerHTML = `<div id="ch">
    <div class="page-h"><h2>Chamados</h2><div class="tools">
      <label class="chk"><input type="checkbox" id="meus"${soMeus ? " checked" : ""}> Só os meus</label>
      <select id="filtro">
        <option value="ativos">Abertos e em andamento</option><option value="todos">Todos</option>
        ${(Object.keys(STATUS_CHAMADO_LABEL) as StatusChamado[]).map((s) => `<option value="${s}">${STATUS_CHAMADO_LABEL[s]}</option>`).join("")}
      </select>
      <button class="btn btn-p" id="novo">+ Novo chamado</button></div></div>
    <div class="card tscroll">${!visiveis.length ? `<div class="empty">Nenhum chamado neste filtro.</div>` : `<table>
      <thead><tr><th>Prioridade</th><th>Chamado</th><th>Responsável</th><th>Status</th><th>Aberto em</th></tr></thead><tbody>
      ${visiveis.map((c) => `<tr class="row-click" data-id="${esc(c.id)}">
        <td><span class="badge ${B_PRIO[c.prioridade]}">${PRIORIDADE_LABEL[c.prioridade]}</span></td>
        <td><strong>${esc(c.titulo)}</strong><div class="muted">${esc(CATEGORIA_LABEL[c.categoria])}${c.paciente_nome ? " · " + esc(c.paciente_nome) : ""}</div></td>
        <td>${c.responsavel_nome ? esc(c.responsavel_nome) : `<span class="muted">sem responsável</span>`}</td>
        <td><span class="badge ${B_STATUS[c.status]}">${STATUS_CHAMADO_LABEL[c.status]}</span></td>
        <td>${esc(fmtDataHora(c.criado_em))}</td></tr>`).join("")}
      </tbody></table>`}</div></div>`;

  const box = raiz.querySelector<HTMLElement>("#ch")!;
  box.querySelector<HTMLSelectElement>("#filtro")!.value = filtro;
  box.querySelector("#filtro")!.addEventListener("change", (e) => { filtro = (e.target as HTMLSelectElement).value as typeof filtro; renderChamados(raiz, ctx); });
  box.querySelector("#meus")!.addEventListener("change", (e) => { soMeus = (e.target as HTMLInputElement).checked; renderChamados(raiz, ctx); });
  box.querySelector("#novo")!.addEventListener("click", () => formularioNovo());
  box.querySelectorAll<HTMLElement>("tr[data-id]").forEach((tr) =>
    tr.addEventListener("click", () => { const c = chamados.find((x) => x.id === tr.dataset.id); if (c) detalhe(c); }));

  if (abrirDepois) {
    const alvo = chamados.find((c) => c.id === abrirDepois);
    abrirDepois = null;
    if (alvo) detalhe(alvo);
  }

  const nomeUsuario = (u: Usuario) => `${u.nome} (${PERFIL_LABEL[u.perfil]})`;

  function formularioNovo(): void {
    const m = abrirModal("Novo chamado", `
      ${campo("Título *", "titulo")}
      ${areaTexto("Descrição", "descricao", "", 4)}
      <div class="grid2">
        ${seletor("Categoria", "categoria", (Object.keys(CATEGORIA_LABEL) as CategoriaChamado[]).map((k): [string, string] => [k, CATEGORIA_LABEL[k]]), "outro")}
        ${seletor("Prioridade", "prioridade", (Object.keys(PRIORIDADE_LABEL) as PrioridadeChamado[]).map((k): [string, string] => [k, PRIORIDADE_LABEL[k]]), "media")}
      </div>
      ${seletor("Paciente (opcional)", "paciente_id", [["", "— nenhum —"], ...pacientes.map((p): [string, string] => [p.id, p.nome])], "")}
      ${seletor("Atribuir a (o funcionário será alertado)", "responsavel_id", [["", "— sem responsável —"], ...usuarios.map((u): [string, string] => [u.id, nomeUsuario(u)])], "")}
      <div class="err"></div>
      <div class="modal-f"><button class="btn btn-s" data-x>Cancelar</button><button class="btn btn-p" data-ok>Abrir chamado</button></div>`);
    m.el.querySelector("[data-x]")!.addEventListener("click", m.fechar);
    m.el.querySelector("[data-ok]")!.addEventListener("click", async () => {
      const titulo = ler(m.el, "titulo").trim();
      if (!titulo) { m.el.querySelector<HTMLElement>(".err")!.textContent = "Informe o título."; return; }
      const ok = await tentar(() => api.chamados.criar({
        titulo, descricao: vazioParaNulo(ler(m.el, "descricao")),
        categoria: ler(m.el, "categoria") as CategoriaChamado, prioridade: ler(m.el, "prioridade") as PrioridadeChamado,
        paciente_id: vazioParaNulo(ler(m.el, "paciente_id")), responsavel_id: vazioParaNulo(ler(m.el, "responsavel_id")),
      }), "Chamado aberto");
      if (ok) { m.fechar(); renderChamados(raiz, ctx); }
    });
  }

  function detalhe(c: Chamado): void {
    const encerrado = c.status === "resolvido" || c.status === "cancelado";
    // A UI só esconde o botão; quem realmente impede é o servidor.
    const podeRedirecionar = !encerrado && (ctx.usuario.perfil !== "profissional" || c.responsavel_id === ctx.usuario.id);
    const destinos = usuarios.filter((u) => u.id !== c.responsavel_id);

    const m = abrirModal(c.titulo, `
      <p><span class="badge ${B_PRIO[c.prioridade]}">${PRIORIDADE_LABEL[c.prioridade]}</span>
         <span class="badge ${B_STATUS[c.status]}">${STATUS_CHAMADO_LABEL[c.status]}</span>
         <span class="badge b-mu">${esc(CATEGORIA_LABEL[c.categoria])}</span></p>
      <p class="muted" style="margin-top:8px">Aberto por ${esc(c.criado_por_nome ?? "—")} em ${esc(fmtDataHora(c.criado_em))}
        ${c.paciente_nome ? " · Paciente: " + esc(c.paciente_nome) : ""}</p>
      <p style="margin-top:8px"><strong>Responsável:</strong> ${c.responsavel_nome ? esc(c.responsavel_nome) : "ninguém"}</p>
      ${c.descricao ? `<div class="desc">${esc(c.descricao)}</div>` : ""}
      <div class="sec"><h4>Histórico</h4><ul class="tl">
        ${c.historico.map((h) => `<li>${esc(textoHistorico(h))}<small>${esc(fmtDataHora(h.criado_em))}</small></li>`).join("")}</ul></div>
      <div class="sec"><h4>Status</h4><div class="grid2" style="align-items:end">
        ${seletor("Alterar para", "status", (Object.keys(STATUS_CHAMADO_LABEL) as StatusChamado[]).map((s): [string, string] => [s, STATUS_CHAMADO_LABEL[s]]), c.status)}
        <div class="field"><button class="btn btn-s btn-full" data-st>Salvar status</button></div></div></div>
      ${podeRedirecionar ? `<div class="sec"><h4>Redirecionar para outro funcionário</h4>
        ${seletor("Funcionário", "destino", destinos.map((u): [string, string] => [u.id, nomeUsuario(u)]), null)}
        ${campo("Motivo (opcional)", "motivo")}
        <button class="btn btn-p btn-full" data-rd>Redirecionar e alertar</button></div>` : ""}
      <div class="err"></div>`);

    m.el.querySelector("[data-st]")!.addEventListener("click", async () => {
      const novo = ler(m.el, "status") as StatusChamado;
      if (novo === c.status) return;
      if (await tentar(() => api.chamados.atualizar(c.id, { status: novo }), "Status atualizado")) { m.fechar(); renderChamados(raiz, ctx); }
    });
    m.el.querySelector("[data-rd]")?.addEventListener("click", async () => {
      const destino = ler(m.el, "destino");
      const alvo = usuarios.find((u) => u.id === destino);
      if (!alvo) return;
      const ok = await tentar(() => api.chamados.redirecionar(c.id, destino, vazioParaNulo(ler(m.el, "motivo"))),
        alvo.id === ctx.usuario.id ? "Chamado atribuído a você" : `Chamado redirecionado — ${alvo.nome} foi alertado`);
      if (ok) { m.fechar(); renderChamados(raiz, ctx); }
    });
  }
}
