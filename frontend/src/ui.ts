import type { Usuario } from "./types/models";

/** Escapa HTML. TODO dado vindo do servidor/usuário passa por aqui antes de ir para innerHTML (evita XSS). */
export function esc(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

export interface Ctx { usuario: Usuario; navegar: (pagina: string) => void }

export function toast(msg: string, tipo: "ok" | "er" | "wa" = "ok"): void {
  const box = document.getElementById("toasts")!;
  const el = document.createElement("div");
  el.className = `toast ${tipo}`;
  el.textContent = msg;
  box.appendChild(el);
  requestAnimationFrame(() => el.classList.add("show"));
  setTimeout(() => { el.classList.remove("show"); setTimeout(() => el.remove(), 300); }, 3200);
}

export function msgErro(e: unknown): string {
  return e instanceof Error ? e.message : "Erro inesperado";
}

// ---------- formatação ----------
export function fmtData(iso: string | null): string {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}
export function fmtDataHora(iso: string | null): string {
  if (!iso) return "—";
  return `${fmtData(iso)} ${iso.slice(11, 16)}`;
}
export function fmtHora(h: string): string { return h.slice(0, 5); }
export function fmtMoeda(v: string | number): string {
  return Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
/** Data local como YYYY-MM-DD (toISOString usaria UTC e poderia errar o dia). */
export function isoLocal(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function idade(nasc: string | null): string {
  if (!nasc) return "—";
  const n = new Date(nasc + "T00:00:00"), h = new Date();
  let a = h.getFullYear() - n.getFullYear();
  if (h < new Date(h.getFullYear(), n.getMonth(), n.getDate())) a--;
  return `${a} anos`;
}
export function vazioParaNulo(v: string): string | null {
  const t = v.trim();
  return t === "" ? null : t;
}

// ---------- campos de formulário (HTML) ----------
export function campo(label: string, nome: string, valor: unknown = "", tipo = "text", extra = ""): string {
  return `<div class="field"><label>${esc(label)}</label><input type="${tipo}" name="${nome}" value="${esc(valor)}" ${extra}></div>`;
}
export function areaTexto(label: string, nome: string, valor: unknown = "", linhas = 4): string {
  return `<div class="field"><label>${esc(label)}</label><textarea name="${nome}" rows="${linhas}">${esc(valor)}</textarea></div>`;
}
export function seletor(label: string, nome: string, opcoes: [string, string][], selecionado: string | null = null): string {
  const o = opcoes.map(([v, l]) => `<option value="${esc(v)}"${v === selecionado ? " selected" : ""}>${esc(l)}</option>`).join("");
  return `<div class="field"><label>${esc(label)}</label><select name="${nome}">${o}</select></div>`;
}
/** Lê o valor de um campo do formulário pelo atributo name. */
export function ler(raiz: ParentNode, nome: string): string {
  const el = raiz.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(`[name="${nome}"]`);
  return el ? el.value : "";
}

// ---------- modal ----------
export interface Modal { el: HTMLElement; fechar: () => void }

export function abrirModal(titulo: string, corpoHtml: string): Modal {
  const fundo = document.createElement("div");
  fundo.className = "modal-bg";
  fundo.innerHTML = `<div class="modal" role="dialog" aria-modal="true">
    <div class="modal-h"><h3>${esc(titulo)}</h3><button class="modal-x" aria-label="Fechar">&times;</button></div>
    <div class="modal-b">${corpoHtml}</div></div>`;
  const fechar = () => fundo.remove();
  fundo.addEventListener("mousedown", (e) => { if (e.target === fundo) fechar(); });
  fundo.querySelector(".modal-x")!.addEventListener("click", fechar);
  document.body.appendChild(fundo);
  return { el: fundo, fechar };
}

export function confirmar(msg: string): boolean { return window.confirm(msg); }

/** Executa uma ação de API mostrando toast de erro; devolve true se deu certo. */
export async function tentar(acao: () => Promise<unknown>, sucesso?: string): Promise<boolean> {
  try {
    await acao();
    if (sucesso) toast(sucesso, "ok");
    return true;
  } catch (e) {
    toast(msgErro(e), "er");
    return false;
  }
}

export function carregando(raiz: HTMLElement): void {
  raiz.innerHTML = `<div class="loading">Carregando…</div>`;
}
