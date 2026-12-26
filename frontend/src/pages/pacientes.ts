import { api } from "../api/endpoints";
import type { Paciente, PacienteEntrada, PlanoSaude, StatusPaciente, Usuario } from "../types/models";
import { PLANOS, STATUS_PACIENTE_LABEL } from "../types/models";
import { abrirModal, areaTexto, campo, carregando, confirmar, Ctx, esc, idade, ler, seletor, tentar, vazioParaNulo } from "../ui";

const BADGE: Record<StatusPaciente, string> = { ativo: "b-ok", espera: "b-wa", inativo: "b-mu" };

export async function renderPacientes(raiz: HTMLElement, ctx: Ctx): Promise<void> {
  carregando(raiz);
  const [pacientes, usuarios] = await Promise.all([api.pacientes.listar(), api.usuarios.listar()]);
  const psicologos = usuarios.filter((u) => u.perfil === "profissional");
  const nomePsi = (id: string | null) => psicologos.find((p) => p.id === id)?.nome ?? "—";
  const profissional = ctx.usuario.perfil === "profissional";

  let busca = "";
  let filtro: "" | StatusPaciente = "";

  raiz.innerHTML = `
    <div class="page-h"><h2>Pacientes</h2>
      <div class="tools">
        <input id="busca" placeholder="Buscar por nome ou diagnóstico…">
        <select id="filtro"><option value="">Todos os status</option>
          ${(Object.keys(STATUS_PACIENTE_LABEL) as StatusPaciente[]).map((s) => `<option value="${s}">${STATUS_PACIENTE_LABEL[s]}</option>`).join("")}
        </select>
        <button class="btn btn-p" id="novo">+ Novo paciente</button>
      </div></div>
    <div class="card tscroll" id="lista"></div>`;

  const lista = raiz.querySelector<HTMLElement>("#lista")!;

  const desenhar = () => {
    const t = busca.toLowerCase();
    const itens = pacientes.filter((p) =>
      (!filtro || p.status === filtro) &&
      (!t || p.nome.toLowerCase().includes(t) || (p.diagnostico ?? "").toLowerCase().includes(t)));
    if (!itens.length) { lista.innerHTML = `<div class="empty">Nenhum paciente encontrado.</div>`; return; }
    lista.innerHTML = `<table><thead><tr><th>Nome</th><th>Idade</th><th>Plano</th><th>Psicólogo(a)</th><th>Status</th><th></th></tr></thead><tbody>
      ${itens.map((p) => `<tr>
        <td><strong>${esc(p.nome)}</strong><div class="muted">${esc(p.diagnostico ?? "")}</div></td>
        <td>${esc(idade(p.nascimento))}</td>
        <td style="text-transform:capitalize">${esc(p.plano)}</td>
        <td>${esc(nomePsi(p.psicologo_id))}</td>
        <td><span class="badge ${BADGE[p.status]}">${STATUS_PACIENTE_LABEL[p.status]}</span></td>
        <td><div class="acts"><button class="btn btn-s btn-sm" data-ed="${esc(p.id)}">Editar</button>
          <button class="btn btn-d btn-sm" data-del="${esc(p.id)}">Excluir</button></div></td></tr>`).join("")}
      </tbody></table>`;
  };
  desenhar();

  raiz.querySelector("#busca")!.addEventListener("input", (e) => { busca = (e.target as HTMLInputElement).value; desenhar(); });
  raiz.querySelector("#filtro")!.addEventListener("change", (e) => { filtro = (e.target as HTMLSelectElement).value as "" | StatusPaciente; desenhar(); });
  raiz.querySelector("#novo")!.addEventListener("click", () => formulario(null));

  lista.addEventListener("click", async (e) => {
    const alvo = (e.target as HTMLElement).closest<HTMLElement>("button");
    if (!alvo) return;
    if (alvo.dataset.ed) formulario(pacientes.find((p) => p.id === alvo.dataset.ed) ?? null);
    if (alvo.dataset.del) {
      const p = pacientes.find((x) => x.id === alvo.dataset.del);
      if (p && confirmar(`Excluir ${p.nome}? Consultas, relatórios e pagamentos deste paciente também serão apagados.`)) {
        if (await tentar(() => api.pacientes.remover(p.id), "Paciente excluído")) renderPacientes(raiz, ctx);
      }
    }
  });

  function formulario(p: Paciente | null): void {
    const opPsi: [string, string][] = [["", "— sem vínculo —"], ...psicologos.map((u: Usuario): [string, string] => [u.id, u.nome])];
    const m = abrirModal(p ? "Editar paciente" : "Novo paciente", `
      ${campo("Nome *", "nome", p?.nome)}
      <div class="grid2">${campo("Nascimento", "nascimento", p?.nascimento, "date")}${campo("Telefone", "telefone", p?.telefone)}</div>
      ${campo("Email", "email", p?.email, "email")}
      ${campo("Diagnóstico / queixa", "diagnostico", p?.diagnostico)}
      <div class="grid2">
        ${seletor("Status", "status", (Object.keys(STATUS_PACIENTE_LABEL) as StatusPaciente[]).map((s): [string, string] => [s, STATUS_PACIENTE_LABEL[s]]), p?.status ?? "ativo")}
        ${seletor("Plano", "plano", PLANOS.map((x): [string, string] => [x, x]), p?.plano ?? "particular")}
      </div>
      <div class="grid2">${campo("Nº da carteirinha", "numero_carteira", p?.numero_carteira)}
        ${profissional ? "" : seletor("Psicólogo(a)", "psicologo_id", opPsi, p?.psicologo_id ?? "")}</div>
      ${areaTexto("Observações", "observacoes", p?.observacoes, 3)}
      <div class="err"></div>
      <div class="modal-f"><button class="btn btn-s" data-x>Cancelar</button><button class="btn btn-p" data-ok>Salvar</button></div>`);

    m.el.querySelector("[data-x]")!.addEventListener("click", m.fechar);
    m.el.querySelector("[data-ok]")!.addEventListener("click", async () => {
      const nome = ler(m.el, "nome").trim();
      if (!nome) { m.el.querySelector<HTMLElement>(".err")!.textContent = "Informe o nome."; return; }
      const dados: PacienteEntrada = {
        nome,
        nascimento: vazioParaNulo(ler(m.el, "nascimento")),
        telefone: vazioParaNulo(ler(m.el, "telefone")),
        email: vazioParaNulo(ler(m.el, "email")),
        diagnostico: vazioParaNulo(ler(m.el, "diagnostico")),
        status: ler(m.el, "status") as StatusPaciente,
        plano: ler(m.el, "plano") as PlanoSaude,
        numero_carteira: vazioParaNulo(ler(m.el, "numero_carteira")),
        observacoes: vazioParaNulo(ler(m.el, "observacoes")),
        psicologo_id: profissional ? (p?.psicologo_id ?? null) : vazioParaNulo(ler(m.el, "psicologo_id")),
      };
      const ok = await tentar(() => (p ? api.pacientes.atualizar(p.id, dados) : api.pacientes.criar(dados)), "Paciente salvo");
      if (ok) { m.fechar(); renderPacientes(raiz, ctx); }
    });
  }
}
