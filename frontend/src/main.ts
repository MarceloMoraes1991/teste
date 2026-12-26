import "./style.css";
import { sessao } from "./api/client";
import { PERFIL_LABEL, type Perfil } from "./types/models";
import { esc, msgErro, type Ctx } from "./ui";
import { renderLogin } from "./pages/login";
import { renderAgenda } from "./pages/agenda";
import { renderPacientes } from "./pages/pacientes";
import { renderRelatorios } from "./pages/relatorios";
import { renderFinanceiro } from "./pages/financeiro";
import { renderUsuarios } from "./pages/usuarios";
import { renderChamados } from "./pages/chamados";
import { abrirPainelAlertas, iniciarAlertas, pararAlertas } from "./alertas";

interface Pagina { id: string; rotulo: string; perfis: Perfil[]; render: (raiz: HTMLElement, ctx: Ctx) => Promise<void> }

// A UI só ESCONDE o que o perfil não pode usar; quem realmente bloqueia é o servidor.
const PAGINAS: Pagina[] = [
  { id: "agenda", rotulo: "Agenda", perfis: ["admin", "profissional", "recepcao"], render: renderAgenda },
  { id: "pacientes", rotulo: "Pacientes", perfis: ["admin", "profissional", "recepcao"], render: renderPacientes },
  { id: "chamados", rotulo: "Chamados", perfis: ["admin", "profissional", "recepcao"], render: renderChamados },
  { id: "prontuarios", rotulo: "Prontuários", perfis: ["admin", "profissional"], render: renderRelatorios },
  { id: "financeiro", rotulo: "Financeiro", perfis: ["admin", "profissional", "recepcao"], render: renderFinanceiro },
  { id: "usuarios", rotulo: "Usuários", perfis: ["admin"], render: renderUsuarios },
];

const app = document.getElementById("app")!;

function mostrarLogin(): void {
  renderLogin(app, iniciar);
}

function iniciar(): void {
  const s = sessao.ler();
  if (!s) { mostrarLogin(); return; }
  const ctx: Ctx = { usuario: s.usuario, navegar: (id) => { location.hash = id; } };
  const permitidas = PAGINAS.filter((p) => p.perfis.includes(s.usuario.perfil));

  app.innerHTML = `<div class="shell">
    <aside class="side"><h1>PsiClínica</h1><nav class="nav">${permitidas.map((p) => `<a href="#${p.id}" data-id="${p.id}">${esc(p.rotulo)}</a>`).join("")}</nav>
      <div class="me"><button class="alert-btn" id="alertas" title="Alertas"><span>🔔 Alertas</span><span class="count zero" id="cont">0</span></button><strong>${esc(s.usuario.nome)}</strong>${esc(PERFIL_LABEL[s.usuario.perfil])}<br><button class="btn btn-s btn-sm" id="sair">Sair</button></div></aside>
    <main class="main" id="conteudo"></main></div>`;

  const cont = app.querySelector<HTMLElement>("#cont")!;
  const atualizarAlertas = iniciarAlertas((n) => { cont.textContent = String(n); cont.classList.toggle("zero", n === 0); });
  app.querySelector("#alertas")!.addEventListener("click", () => void abrirPainelAlertas(atualizarAlertas));
  app.querySelector("#sair")!.addEventListener("click", () => { pararAlertas(); sessao.limpar(); location.hash = ""; mostrarLogin(); });

  const conteudo = app.querySelector<HTMLElement>("#conteudo")!;
  let token = 0; // evita que uma tela lenta sobrescreva outra mais nova

  const rotear = async () => {
    const id = location.hash.slice(1);
    const pagina = permitidas.find((p) => p.id === id) ?? permitidas[0];
    if (pagina.id !== id) { location.hash = pagina.id; return; }
    app.querySelectorAll<HTMLElement>(".nav a").forEach((a) => a.classList.toggle("on", a.dataset.id === pagina.id));
    const meu = ++token;
    const raiz = document.createElement("div"); // contêiner novo por navegação
    conteudo.replaceChildren(raiz);
    try { await pagina.render(raiz, ctx); }
    catch (e) { if (meu === token) raiz.innerHTML = `<div class="card"><div class="empty">${esc(msgErro(e))}</div></div>`; }
  };

  window.onhashchange = rotear;
  void rotear();
}

window.addEventListener("psi:logout", () => { pararAlertas(); location.hash = ""; mostrarLogin(); });
iniciar();
