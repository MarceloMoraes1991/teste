import { api } from "../api/endpoints";
import { baixarArquivo } from "../api/client";
import type { Paciente, Relatorio } from "../types/models";
import { abrirModal, areaTexto, campo, carregando, confirmar, Ctx, esc, fmtData, isoLocal, ler, seletor, tentar, vazioParaNulo } from "../ui";

let pacienteSel = "";

export async function renderRelatorios(raiz: HTMLElement, ctx: Ctx): Promise<void> {
  carregando(raiz);
  const pacientes = await api.pacientes.listar();
  if (!pacientes.some((p) => p.id === pacienteSel)) pacienteSel = pacientes[0]?.id ?? "";
  const relatorios = pacienteSel ? await api.relatorios.listar(pacienteSel) : [];

  raiz.innerHTML = `<div id="rl">
    <div class="page-h"><h2>Prontuários</h2><div class="tools">
      <select id="pac">${pacientes.map((p) => `<option value="${esc(p.id)}"${p.id === pacienteSel ? " selected" : ""}>${esc(p.nome)}</option>`).join("")}</select>
      <button class="btn btn-p" id="novo"${pacienteSel ? "" : " disabled"}>+ Novo relatório</button></div></div>
    <div class="card">${!pacientes.length ? `<div class="empty">Nenhum paciente cadastrado.</div>`
      : !relatorios.length ? `<div class="empty">Este paciente ainda não tem relatórios.</div>`
      : relatorios.map((r) => `<div class="rel">
          <h4>${esc(r.titulo || "Sem título")} <span class="muted">· ${esc(fmtData(r.data))}${r.duracao_min ? " · " + r.duracao_min + " min" : ""}</span></h4>
          <p>${esc(r.corpo ?? "")}</p>
          <div class="files">${r.arquivos.map((a) => `<button class="btn btn-s btn-sm" data-dl="${esc(a.id)}" data-nome="${esc(a.nome_original)}">📎 ${esc(a.nome_original)}${a.tamanho_kb ? ` (${a.tamanho_kb} KB)` : ""}</button>`).join("")}</div>
          <div class="acts" style="justify-content:flex-start">
            <button class="btn btn-s btn-sm" data-ed="${esc(r.id)}">Editar</button>
            <label class="btn btn-s btn-sm" style="cursor:pointer">Anexar arquivo<input type="file" data-up="${esc(r.id)}" hidden accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.txt"></label>
            <button class="btn btn-d btn-sm" data-del="${esc(r.id)}">Excluir</button></div></div>`).join("")}
    </div></div>`;

  const box = raiz.querySelector<HTMLElement>("#rl")!;
  box.querySelector("#pac")?.addEventListener("change", (e) => { pacienteSel = (e.target as HTMLSelectElement).value; renderRelatorios(raiz, ctx); });
  box.querySelector("#novo")?.addEventListener("click", () => formulario(null, pacientes));

  box.addEventListener("click", async (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("button");
    if (!b) return;
    if (b.dataset.ed) formulario(relatorios.find((r) => r.id === b.dataset.ed) ?? null, pacientes);
    if (b.dataset.del && confirmar("Excluir este relatório e seus anexos?")) {
      if (await tentar(() => api.relatorios.remover(b.dataset.del!), "Relatório excluído")) renderRelatorios(raiz, ctx);
    }
    if (b.dataset.dl) await tentar(() => baixarArquivo(`/relatorios/arquivos/${b.dataset.dl}/download`, b.dataset.nome ?? "arquivo"));
  });
  box.addEventListener("change", async (e) => {
    const inp = e.target as HTMLInputElement;
    if (inp.type !== "file" || !inp.dataset.up || !inp.files?.[0]) return;
    if (await tentar(() => api.relatorios.enviarArquivo(inp.dataset.up!, inp.files![0]), "Arquivo anexado")) renderRelatorios(raiz, ctx);
  });

  function formulario(r: Relatorio | null, pacs: Paciente[]): void {
    const m = abrirModal(r ? "Editar relatório" : "Novo relatório", `
      ${r ? "" : seletor("Paciente", "paciente_id", pacs.map((p): [string, string] => [p.id, p.nome]), pacienteSel)}
      <div class="grid2">${campo("Data *", "data", r?.data ?? isoLocal(new Date()), "date")}${campo("Duração (min)", "duracao_min", r?.duracao_min ?? 50, "number", 'min="1"')}</div>
      ${campo("Título", "titulo", r?.titulo)}
      ${areaTexto("Evolução / anotações", "corpo", r?.corpo, 8)}
      <div class="err"></div>
      <div class="modal-f"><button class="btn btn-s" data-x>Cancelar</button><button class="btn btn-p" data-ok>Salvar</button></div>`);
    m.el.querySelector("[data-x]")!.addEventListener("click", m.fechar);
    m.el.querySelector("[data-ok]")!.addEventListener("click", async () => {
      const data = ler(m.el, "data");
      if (!data) { m.el.querySelector<HTMLElement>(".err")!.textContent = "Informe a data."; return; }
      const dur = parseInt(ler(m.el, "duracao_min"), 10);
      const base = { data, titulo: vazioParaNulo(ler(m.el, "titulo")), corpo: vazioParaNulo(ler(m.el, "corpo")), duracao_min: Number.isNaN(dur) ? null : dur };
      const ok = await tentar(() => (r ? api.relatorios.atualizar(r.id, base) : api.relatorios.criar({ ...base, paciente_id: ler(m.el, "paciente_id") })), "Relatório salvo");
      if (ok) { m.fechar(); renderRelatorios(raiz, ctx); }
    });
  }
}
