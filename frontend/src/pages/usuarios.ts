import { api } from "../api/endpoints";
import type { Perfil, Usuario, UsuarioEntrada } from "../types/models";
import { PERFIL_LABEL } from "../types/models";
import { abrirModal, campo, carregando, confirmar, Ctx, esc, ler, seletor, tentar, vazioParaNulo } from "../ui";

export async function renderUsuarios(raiz: HTMLElement, ctx: Ctx): Promise<void> {
  carregando(raiz);
  const usuarios = await api.usuarios.listar();

  raiz.innerHTML = `<div id="us">
    <div class="page-h"><h2>Usuários</h2><button class="btn btn-p" id="novo">+ Novo usuário</button></div>
    <div class="card tscroll"><table><thead><tr><th>Nome</th><th>Email</th><th>Perfil</th><th>CRP</th><th></th></tr></thead><tbody>
      ${usuarios.map((u) => `<tr><td><strong>${esc(u.nome)}</strong><div class="muted">${esc(u.especialidade ?? "")}</div></td>
        <td>${esc(u.email)}</td><td><span class="badge b-in">${esc(PERFIL_LABEL[u.perfil])}</span></td><td>${esc(u.crp ?? "—")}</td>
        <td><div class="acts"><button class="btn btn-s btn-sm" data-ed="${esc(u.id)}">Editar</button>
          ${u.id === ctx.usuario.id ? "" : `<button class="btn btn-d btn-sm" data-del="${esc(u.id)}">Excluir</button>`}</div></td></tr>`).join("")}
    </tbody></table></div></div>`;

  const box = raiz.querySelector<HTMLElement>("#us")!;
  box.querySelector("#novo")!.addEventListener("click", () => formulario(null));
  box.addEventListener("click", async (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("button");
    if (!b) return;
    if (b.dataset.ed) formulario(usuarios.find((u) => u.id === b.dataset.ed) ?? null);
    if (b.dataset.del && confirmar("Excluir este usuário?")) {
      if (await tentar(() => api.usuarios.remover(b.dataset.del!), "Usuário excluído")) renderUsuarios(raiz, ctx);
    }
  });

  function formulario(u: Usuario | null): void {
    const m = abrirModal(u ? "Editar usuário" : "Novo usuário", `
      ${campo("Nome *", "nome", u?.nome)}${campo("Email *", "email", u?.email, "email")}
      ${campo(u ? "Nova senha (deixe vazio para manter)" : "Senha * (mín. 6 caracteres)", "senha", "", "password", 'autocomplete="new-password"')}
      <div class="grid2">${seletor("Perfil", "perfil", (Object.keys(PERFIL_LABEL) as Perfil[]).map((p): [string, string] => [p, PERFIL_LABEL[p]]), u?.perfil ?? "profissional")}
        ${campo("CRP", "crp", u?.crp)}</div>
      ${campo("Especialidade", "especialidade", u?.especialidade)}
      <div class="err"></div>
      <div class="modal-f"><button class="btn btn-s" data-x>Cancelar</button><button class="btn btn-p" data-ok>Salvar</button></div>`);
    m.el.querySelector("[data-x]")!.addEventListener("click", m.fechar);
    m.el.querySelector("[data-ok]")!.addEventListener("click", async () => {
      const err = m.el.querySelector<HTMLElement>(".err")!;
      const nome = ler(m.el, "nome").trim(), email = ler(m.el, "email").trim(), senha = ler(m.el, "senha");
      if (!nome || !email) { err.textContent = "Nome e email são obrigatórios."; return; }
      if (!u && senha.length < 6) { err.textContent = "A senha precisa ter ao menos 6 caracteres."; return; }
      if (u && senha && senha.length < 6) { err.textContent = "A nova senha precisa ter ao menos 6 caracteres."; return; }
      const dados: UsuarioEntrada = { nome, email, perfil: ler(m.el, "perfil") as Perfil, crp: vazioParaNulo(ler(m.el, "crp")), especialidade: vazioParaNulo(ler(m.el, "especialidade")) };
      if (senha) dados.senha = senha;
      const ok = await tentar(() => (u ? api.usuarios.atualizar(u.id, dados) : api.usuarios.criar({ ...dados, senha })), "Usuário salvo");
      if (ok) { m.fechar(); renderUsuarios(raiz, ctx); }
    });
  }
}
