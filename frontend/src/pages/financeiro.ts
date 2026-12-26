import { api } from "../api/endpoints";
import type { Pagamento, PagamentoEntrada, PlanoSaude, StatusPagamento } from "../types/models";
import { PLANOS } from "../types/models";
import { abrirModal, campo, carregando, confirmar, Ctx, esc, fmtData, fmtMoeda, isoLocal, ler, seletor, tentar, vazioParaNulo } from "../ui";

let de = "", ate = "";

export async function renderFinanceiro(raiz: HTMLElement, ctx: Ctx): Promise<void> {
  carregando(raiz);
  const filtro = { data_inicio: de || undefined, data_fim: ate || undefined };
  const [pagamentos, resumo, pacientes] = await Promise.all([api.pagamentos.listar(filtro), api.pagamentos.resumo(filtro), api.pacientes.listar()]);
  const nomePac = (id: string) => pacientes.find((p) => p.id === id)?.nome ?? "(removido)";
  const maior = Math.max(1, ...Object.values(resumo.por_plano));

  raiz.innerHTML = `<div id="fn">
    <div class="page-h"><h2>Financeiro</h2><div class="tools">
      <input type="date" id="de" value="${esc(de)}" title="De"><input type="date" id="ate" value="${esc(ate)}" title="Até">
      <button class="btn btn-s" id="limpar">Limpar</button><button class="btn btn-p" id="novo">+ Novo pagamento</button></div></div>
    <div class="stats">
      <div class="stat"><div class="l">Recebido</div><div class="v" style="color:var(--green)">${esc(fmtMoeda(resumo.total_recebido))}</div></div>
      <div class="stat"><div class="l">Pendente</div><div class="v" style="color:var(--acc)">${esc(fmtMoeda(resumo.total_pendente))}</div></div>
      <div class="stat"><div class="l">Lançamentos</div><div class="v">${resumo.quantidade}</div></div></div>
    ${Object.keys(resumo.por_plano).length ? `<div class="card" style="padding:14px 18px;margin-bottom:16px"><strong>Por plano</strong>
      ${Object.entries(resumo.por_plano).map(([pl, v]) => `<div class="bar-row"><span class="n">${esc(pl)}</span><div class="bar" style="width:${Math.round((v / maior) * 60)}%"></div><span>${esc(fmtMoeda(v))}</span></div>`).join("")}</div>` : ""}
    <div class="card tscroll">${!pagamentos.length ? `<div class="empty">Nenhum pagamento no período.</div>` : `<table>
      <thead><tr><th>Data</th><th>Paciente</th><th>Plano</th><th>Forma</th><th>Valor</th><th>Status</th><th></th></tr></thead><tbody>
      ${pagamentos.map((p) => `<tr><td>${esc(fmtData(p.data))}</td>
        <td>${esc(nomePac(p.paciente_id))}<div class="muted">${esc(p.observacao ?? "")}</div></td>
        <td style="text-transform:capitalize">${esc(p.plano)}</td><td>${esc(p.forma_pagamento ?? "—")}</td>
        <td><strong>${esc(fmtMoeda(p.valor))}</strong></td>
        <td><button class="badge ${p.status === "recebido" ? "b-ok" : "b-wa"}" style="border:0;cursor:pointer" data-tog="${esc(p.id)}" title="Alternar status">${p.status === "recebido" ? "Recebido" : "Pendente"}</button></td>
        <td><div class="acts"><button class="btn btn-s btn-sm" data-ed="${esc(p.id)}">Editar</button><button class="btn btn-d btn-sm" data-del="${esc(p.id)}">Excluir</button></div></td></tr>`).join("")}
      </tbody></table>`}</div></div>`;

  const box = raiz.querySelector<HTMLElement>("#fn")!;
  box.querySelector("#de")!.addEventListener("change", (e) => { de = (e.target as HTMLInputElement).value; renderFinanceiro(raiz, ctx); });
  box.querySelector("#ate")!.addEventListener("change", (e) => { ate = (e.target as HTMLInputElement).value; renderFinanceiro(raiz, ctx); });
  box.querySelector("#limpar")!.addEventListener("click", () => { de = ""; ate = ""; renderFinanceiro(raiz, ctx); });
  box.querySelector("#novo")!.addEventListener("click", () => formulario(null));

  box.addEventListener("click", async (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("button");
    if (!b) return;
    if (b.dataset.tog) {
      const p = pagamentos.find((x) => x.id === b.dataset.tog)!;
      const novo: StatusPagamento = p.status === "recebido" ? "pendente" : "recebido";
      if (await tentar(() => api.pagamentos.atualizar(p.id, { status: novo }))) renderFinanceiro(raiz, ctx);
    }
    if (b.dataset.ed) formulario(pagamentos.find((x) => x.id === b.dataset.ed) ?? null);
    if (b.dataset.del && confirmar("Excluir este pagamento?")) {
      if (await tentar(() => api.pagamentos.remover(b.dataset.del!), "Pagamento excluído")) renderFinanceiro(raiz, ctx);
    }
  });

  function formulario(p: Pagamento | null): void {
    if (!pacientes.length) { abrirModal("Novo pagamento", `<p>Cadastre um paciente antes.</p>`); return; }
    const m = abrirModal(p ? "Editar pagamento" : "Novo pagamento", `
      ${p ? "" : seletor("Paciente", "paciente_id", pacientes.map((x): [string, string] => [x.id, x.nome]), null)}
      <div class="grid2">${p ? "" : campo("Data *", "data", isoLocal(new Date()), "date")}${campo("Valor (R$) *", "valor", p ? Number(p.valor) : 0, "number", 'step="0.01" min="0"')}</div>
      <div class="grid2">${p ? "" : seletor("Plano", "plano", PLANOS.map((x): [string, string] => [x, x]), "particular")}${campo("Forma de pagamento", "forma_pagamento", p?.forma_pagamento ?? "PIX")}</div>
      ${seletor("Status", "status", [["pendente", "Pendente"], ["recebido", "Recebido"]], p?.status ?? "pendente")}
      ${campo("Observação", "observacao", p?.observacao)}
      <div class="err"></div>
      <div class="modal-f"><button class="btn btn-s" data-x>Cancelar</button><button class="btn btn-p" data-ok>Salvar</button></div>`);
    m.el.querySelector("[data-x]")!.addEventListener("click", m.fechar);
    m.el.querySelector("[data-ok]")!.addEventListener("click", async () => {
      const valor = parseFloat(ler(m.el, "valor"));
      if (Number.isNaN(valor) || valor < 0) { m.el.querySelector<HTMLElement>(".err")!.textContent = "Valor inválido."; return; }
      const comum = { valor, forma_pagamento: vazioParaNulo(ler(m.el, "forma_pagamento")), observacao: vazioParaNulo(ler(m.el, "observacao")), status: ler(m.el, "status") as StatusPagamento };
      let acao: () => Promise<unknown>;
      if (p) acao = () => api.pagamentos.atualizar(p.id, comum);
      else {
        const data = ler(m.el, "data");
        if (!data) { m.el.querySelector<HTMLElement>(".err")!.textContent = "Informe a data."; return; }
        const novo: PagamentoEntrada = { ...comum, paciente_id: ler(m.el, "paciente_id"), data, plano: ler(m.el, "plano") as PlanoSaude };
        acao = () => api.pagamentos.criar(novo);
      }
      if (await tentar(acao, "Pagamento salvo")) { m.fechar(); renderFinanceiro(raiz, ctx); }
    });
  }
}
