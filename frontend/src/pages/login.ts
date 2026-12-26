import { api } from "../api/endpoints";
import { sessao } from "../api/client";
import { esc, msgErro } from "../ui";

const DEMOS: [string, string][] = [
  ["Administrador", "admin@psiclinica.com"],
  ["Dra. Ana (profissional)", "dra.ana@psiclinica.com"],
  ["Dr. Carlos (profissional)", "dr.carlos@psiclinica.com"],
  ["Recepção", "recepcao@psiclinica.com"],
];

export function renderLogin(app: HTMLElement, aoEntrar: () => void): void {
  // Atalhos de demonstração: só aparecem no modo de desenvolvimento (npm run dev), nunca no build.
  const demo = import.meta.env.DEV
    ? `<div class="demo">${DEMOS.map(([n, e]) => `<button type="button" data-email="${esc(e)}">${esc(n)}</button>`).join("")}</div>`
    : "";

  app.innerHTML = `<div class="login-wrap"><div class="login-card">
    <div class="login-l"><h1>PsiClínica</h1><p>Agenda, pacientes, prontuários e financeiro da sua clínica num só lugar.</p>${demo}</div>
    <form class="login-r" novalidate>
      <h2>Entrar</h2><p>Use o email e a senha da sua conta.</p>
      <div class="field"><label>Email</label><input name="email" type="email" autocomplete="username" required></div>
      <div class="field"><label>Senha</label><input name="senha" type="password" autocomplete="current-password" required></div>
      <div class="err" role="alert"></div>
      <button class="btn btn-p btn-full" type="submit">Entrar</button>
    </form></div></div>`;

  const form = app.querySelector("form")!;
  const err = app.querySelector<HTMLElement>(".err")!;
  const btn = form.querySelector<HTMLButtonElement>("button[type=submit]")!;
  const email = form.querySelector<HTMLInputElement>("[name=email]")!;
  const senha = form.querySelector<HTMLInputElement>("[name=senha]")!;

  app.querySelectorAll<HTMLButtonElement>(".demo button").forEach((b) =>
    b.addEventListener("click", () => { email.value = b.dataset.email ?? ""; senha.value = "123456"; senha.focus(); }));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    err.textContent = "";
    if (!email.value.trim() || !senha.value) { err.textContent = "Preencha email e senha."; return; }
    btn.disabled = true;
    try {
      const r = await api.login(email.value.trim(), senha.value);
      sessao.salvar({ token: r.access_token, usuario: r.usuario });
      aoEntrar();
    } catch (ex) {
      err.textContent = msgErro(ex);
      btn.disabled = false;
    }
  });
}
