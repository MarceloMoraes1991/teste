import type { Usuario } from "../types/models";

const BASE_URL: string = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
const SESSION_KEY = "psiclinica.session";

/** Sessão guardada em sessionStorage: some ao fechar a aba (mais seguro que localStorage). */
export interface Sessao { token: string; usuario: Usuario }

export const sessao = {
  ler(): Sessao | null {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as Sessao) : null;
    } catch { return null; }
  },
  salvar(s: Sessao): void { sessionStorage.setItem(SESSION_KEY, JSON.stringify(s)); },
  limpar(): void { sessionStorage.removeItem(SESSION_KEY); },
};

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

function mensagemDeErro(corpo: unknown, status: number): string {
  const detail = (corpo as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    // erros de validação do Pydantic: [{loc, msg}, ...]
    return detail.map((d: { loc?: unknown[]; msg?: string }) => `${(d.loc ?? []).slice(1).join(".")}: ${d.msg}`).join("; ");
  }
  return `Erro ${status}`;
}

async function enviar(metodo: string, caminho: string, corpo?: unknown): Promise<Response> {
  const headers: Record<string, string> = {};
  const s = sessao.ler();
  if (s) headers["Authorization"] = `Bearer ${s.token}`;

  let body: BodyInit | undefined;
  if (corpo instanceof FormData) {
    body = corpo; // o navegador define o Content-Type com o boundary
  } else if (corpo !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(corpo);
  }

  let resp: Response;
  try {
    resp = await fetch(`${BASE_URL}${caminho}`, { method: metodo, headers, body });
  } catch {
    throw new ApiError(0, "Não foi possível falar com o servidor. A API está rodando?");
  }

  if (resp.status === 401 && s && caminho !== "/auth/login") {
    sessao.limpar();
    window.dispatchEvent(new Event("psi:logout")); // main.ts volta para o login
  }
  if (!resp.ok) {
    const json = await resp.json().catch(() => null);
    throw new ApiError(resp.status, mensagemDeErro(json, resp.status));
  }
  return resp;
}

export async function requisitar<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  const resp = await enviar(metodo, caminho, corpo);
  if (resp.status === 204) return undefined as T;
  return (await resp.json()) as T;
}

/** Download com autenticação (um <a href> simples não envia o token). */
export async function baixarArquivo(caminho: string, nome: string): Promise<void> {
  const resp = await enviar("GET", caminho);
  const blob = await resp.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  URL.revokeObjectURL(url);
}
