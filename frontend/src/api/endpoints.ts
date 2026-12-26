import { requisitar } from "./client";
import type {
  Chamado, ChamadoEntrada, Notificacao, StatusChamado, CategoriaChamado, PrioridadeChamado,
  Consulta, ConsultaEntrada, LoginResposta, Paciente, PacienteEntrada, Pagamento, PagamentoEntrada,
  Relatorio, RelatorioEntrada, ArquivoRelatorio, ResumoFinanceiro, Usuario, UsuarioEntrada,
} from "../types/models";

function qs(params: Record<string, string | undefined>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : "";
}

export const api = {
  login: (email: string, senha: string) => requisitar<LoginResposta>("POST", "/auth/login", { email, senha }),

  usuarios: {
    listar: () => requisitar<Usuario[]>("GET", "/usuarios/"),
    criar: (d: UsuarioEntrada) => requisitar<Usuario>("POST", "/usuarios/", d),
    atualizar: (id: string, d: Partial<UsuarioEntrada>) => requisitar<Usuario>("PUT", `/usuarios/${id}`, d),
    remover: (id: string) => requisitar<void>("DELETE", `/usuarios/${id}`),
  },
  pacientes: {
    listar: () => requisitar<Paciente[]>("GET", "/pacientes/"),
    criar: (d: PacienteEntrada) => requisitar<Paciente>("POST", "/pacientes/", d),
    atualizar: (id: string, d: Partial<PacienteEntrada>) => requisitar<Paciente>("PUT", `/pacientes/${id}`, d),
    remover: (id: string) => requisitar<void>("DELETE", `/pacientes/${id}`),
  },
  consultas: {
    listar: (f: { data_inicio?: string; data_fim?: string; paciente_id?: string } = {}) =>
      requisitar<Consulta[]>("GET", `/consultas/${qs(f)}`),
    criar: (d: ConsultaEntrada) => requisitar<Consulta>("POST", "/consultas/", d),
    atualizar: (id: string, d: Partial<ConsultaEntrada>) => requisitar<Consulta>("PUT", `/consultas/${id}`, d),
    remover: (id: string) => requisitar<void>("DELETE", `/consultas/${id}`),
  },
  relatorios: {
    listar: (paciente_id?: string) => requisitar<Relatorio[]>("GET", `/relatorios/${qs({ paciente_id })}`),
    criar: (d: RelatorioEntrada) => requisitar<Relatorio>("POST", "/relatorios/", d),
    atualizar: (id: string, d: Partial<RelatorioEntrada>) => requisitar<Relatorio>("PUT", `/relatorios/${id}`, d),
    remover: (id: string) => requisitar<void>("DELETE", `/relatorios/${id}`),
    enviarArquivo: (id: string, arquivo: File) => {
      const fd = new FormData();
      fd.append("arquivo", arquivo);
      return requisitar<ArquivoRelatorio>("POST", `/relatorios/${id}/arquivos`, fd);
    },
  },
  pagamentos: {
    listar: (f: { data_inicio?: string; data_fim?: string } = {}) => requisitar<Pagamento[]>("GET", `/pagamentos/${qs(f)}`),
    resumo: (f: { data_inicio?: string; data_fim?: string } = {}) => requisitar<ResumoFinanceiro>("GET", `/pagamentos/resumo${qs(f)}`),
    criar: (d: PagamentoEntrada) => requisitar<Pagamento>("POST", "/pagamentos/", d),
    atualizar: (id: string, d: Partial<PagamentoEntrada>) => requisitar<Pagamento>("PUT", `/pagamentos/${id}`, d),
    remover: (id: string) => requisitar<void>("DELETE", `/pagamentos/${id}`),
  },
  chamados: {
    listar: () => requisitar<Chamado[]>("GET", "/chamados/"),
    criar: (d: ChamadoEntrada) => requisitar<Chamado>("POST", "/chamados/", d),
    atualizar: (id: string, d: Partial<{ titulo: string; descricao: string | null; categoria: CategoriaChamado; prioridade: PrioridadeChamado; status: StatusChamado }>) =>
      requisitar<Chamado>("PUT", `/chamados/${id}`, d),
    /** Passa o chamado para outro funcionário; o servidor cria o alerta para ele. */
    redirecionar: (id: string, usuario_id: string, motivo: string | null) =>
      requisitar<Chamado>("POST", `/chamados/${id}/redirecionar`, { usuario_id, motivo }),
  },
  notificacoes: {
    listar: (apenasNaoLidas = false) => requisitar<Notificacao[]>("GET", `/notificacoes/${qs({ apenas_nao_lidas: apenasNaoLidas ? "true" : undefined })}`),
    marcarLida: (id: string) => requisitar<void>("POST", `/notificacoes/${id}/lida`),
    marcarTodasLidas: () => requisitar<void>("POST", "/notificacoes/marcar-todas-lidas"),
  },
};
