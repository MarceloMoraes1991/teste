import { api } from "../api/endpoints";
import type { Consulta, ConsultaEntrada, StatusConsulta } from "../types/models";
import { STATUS_CONSULTA_LABEL } from "../types/models";
import { abrirModal, campo, carregando, confirmar, Ctx, esc, fmtHora, isoLocal, ler, seletor, tentar, vazioParaNulo } from "../ui";

const BADGE: Record<StatusConsulta, string> = { confirmed: "b-in", pending: "b-wa", done: "b-ok", cancelled: "b-er" };
let mesAtual = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

export async function renderAgenda(raiz: HTMLElement, ctx: Ctx): Promise<void> {
  carregando(raiz);
  const ini = isoLocal(mesAtual);
  const fim = isoLocal(new Date(mesAtual.getFullYear(), mesAtual.getMonth() + 1, 0));
  const [consultas, pacientes] = await Promise.all([api.consultas.listar({ data_inicio: ini, data_fim: fim }), api.pacientes.listar()]);
  const nomePac = (id: string) => pacientes.find((p) => p.id === id)?.nome ?? "(paciente removido)";
  const titulo = mesAtual.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  const porDia = new Map<string, Consulta[]>();
  for (const c of consultas) porDia.set(c.data, [...(porDia.get(c.data) ?? []), c]);

  const dias = [...porDia.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([dia, lista]) => {
    const [y, m, d] = dia.split("-").map(Number);
    const rotulo = new Date(y, m - 1, d).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });
    return `<div class="day"><h3>${esc(rotulo)}</h3><div class="card tscroll"><table><tbody>
      ${lista.map((c) => `<tr>
        <td style="width:70px"><strong>${esc(fmtHora(c.hora))}</strong></td>
        <td>${esc(nomePac(c.paciente_id))}<div class="muted">${esc(c.tipo)}${c.observacao ? " · " + esc(c.observacao) : ""}</div></td>
        <td><span class="badge ${BADGE[c.status]}">${STATUS_CONSULTA_LABEL[c.status]}</span></td>
        <td><div class="acts"><button class="btn btn-s btn-sm" data-ed="${esc(c.id)}">Editar</button>
          <button class="btn btn-d btn-sm" data-del="${esc(c.id)}">Excluir</button></div></td></tr>`).join("")}
    </tbody></table></div></div>`;
  }).join("");

  raiz.innerHTML = `<div id="ag">
    <div class="page-h"><h2>Agenda</h2><div class="tools">
      <button class="btn btn-s" id="ant">‹</button><strong style="text-transform:capitalize;min-width:140px;text-align:center">${esc(titulo)}</strong><button class="btn btn-s" id="prox">›</button>
      <button class="btn btn-p" id="novo">+ Nova consulta</button></div></div>
    ${dias || `<div class="card"><div class="empty">Nenhuma consulta neste mês.</div></div>`}</div>`;
  const box = raiz.querySelector<HTMLElement>("#ag")!; // recriado a cada render: listeners não acumulam

  const mover = (n: number) => { mesAtual = new Date(mesAtual.getFullYear(), mesAtual.getMonth() + n, 1); renderAgenda(raiz, ctx); };
  box.querySelector("#ant")!.addEventListener("click", () => mover(-1));
  box.querySelector("#prox")!.addEventListener("click", () => mover(1));
  box.querySelector("#novo")!.addEventListener("click", () => formulario(null));

  box.addEventListener("click", async (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("button");
    if (!b) return;
    if (b.dataset.ed) formulario(consultas.find((c) => c.id === b.dataset.ed) ?? null);
    if (b.dataset.del && confirmar("Excluir esta consulta?")) {
      if (await tentar(() => api.consultas.remover(b.dataset.del!), "Consulta excluída")) renderAgenda(raiz, ctx);
    }
  });

  function formulario(c: Consulta | null): void {
    if (!pacientes.length) { abrirModal("Nova consulta", `<p>Cadastre um paciente antes de agendar.</p>`); return; }
    const m = abrirModal(c ? "Editar consulta" : "Nova consulta", `
      ${seletor("Paciente", "paciente_id", pacientes.map((p): [string, string] => [p.id, p.nome]), c?.paciente_id ?? null)}
      <div class="grid2">${campo("Data *", "data", c?.data ?? isoLocal(new Date()), "date")}${campo("Hora *", "hora", c ? fmtHora(c.hora) : "09:00", "time")}</div>
      <div class="grid2">${campo("Tipo", "tipo", c?.tipo ?? "Sessão individual")}
        ${seletor("Status", "status", (Object.keys(STATUS_CONSULTA_LABEL) as StatusConsulta[]).map((s): [string, string] => [s, STATUS_CONSULTA_LABEL[s]]), c?.status ?? "pending")}</div>
      ${campo("Observação", "observacao", c?.observacao)}
      <div class="err"></div>
      <div class="modal-f"><button class="btn btn-s" data-x>Cancelar</button><button class="btn btn-p" data-ok>Salvar</button></div>`);
    m.el.querySelector("[data-x]")!.addEventListener("click", m.fechar);
    m.el.querySelector("[data-ok]")!.addEventListener("click", async () => {
      const data = ler(m.el, "data"), hora = ler(m.el, "hora");
      if (!data || !hora) { m.el.querySelector<HTMLElement>(".err")!.textContent = "Informe data e hora."; return; }
      const dados: ConsultaEntrada = {
        paciente_id: ler(m.el, "paciente_id"), data, hora,
        tipo: ler(m.el, "tipo").trim() || "Sessão individual",
        status: ler(m.el, "status") as StatusConsulta,
        observacao: vazioParaNulo(ler(m.el, "observacao")),
      };
      const ok = await tentar(() => (c ? api.consultas.atualizar(c.id, dados) : api.consultas.criar(dados)), "Consulta salva");
      if (ok) { m.fechar(); renderAgenda(raiz, ctx); }
    });
  }
}
