/** Interfaces que espelham os schemas Pydantic do back-end. */

export type Perfil = "admin" | "profissional" | "recepcao";
export type StatusPaciente = "ativo" | "espera" | "inativo";
export type PlanoSaude = "particular" | "unimed" | "amil" | "bradesco" | "marinha" | "sulamerica" | "outro";
export type StatusConsulta = "confirmed" | "pending" | "done" | "cancelled";
export type StatusPagamento = "recebido" | "pendente";

export interface Usuario {
  id: string;
  nome: string;
  email: string;
  perfil: Perfil;
  especialidade: string | null;
  crp: string | null;
}
export interface UsuarioEntrada {
  nome: string;
  email: string;
  perfil: Perfil;
  especialidade: string | null;
  crp: string | null;
  senha?: string;
}

export interface Paciente {
  id: string;
  nome: string;
  nascimento: string | null; // "YYYY-MM-DD"
  telefone: string | null;
  email: string | null;
  diagnostico: string | null;
  status: StatusPaciente;
  plano: PlanoSaude;
  numero_carteira: string | null;
  observacoes: string | null;
  psicologo_id: string | null;
}
export type PacienteEntrada = Omit<Paciente, "id">;

export interface Consulta {
  id: string;
  paciente_id: string;
  data: string; // "YYYY-MM-DD"
  hora: string; // "HH:MM:SS"
  tipo: string;
  status: StatusConsulta;
  observacao: string | null;
}
export type ConsultaEntrada = Omit<Consulta, "id">;

export interface ArquivoRelatorio {
  id: string;
  nome_original: string;
  tipo: string | null;
  tamanho_kb: number | null;
}
export interface Relatorio {
  id: string;
  paciente_id: string;
  autor_id: string;
  data: string;
  titulo: string | null;
  corpo: string | null;
  duracao_min: number | null;
  arquivos: ArquivoRelatorio[];
}
export interface RelatorioEntrada {
  paciente_id: string;
  data: string;
  titulo: string | null;
  corpo: string | null;
  duracao_min: number | null;
}

export interface Pagamento {
  id: string;
  paciente_id: string;
  data: string;
  valor: string | number; // Decimal vem como string/number conforme o Pydantic
  plano: PlanoSaude;
  forma_pagamento: string | null;
  observacao: string | null;
  status: StatusPagamento;
}
export type PagamentoEntrada = Omit<Pagamento, "id">;

export interface ResumoFinanceiro {
  total_recebido: number;
  total_pendente: number;
  quantidade: number;
  por_plano: Record<string, number>;
}

export interface LoginResposta {
  access_token: string;
  token_type: string;
  usuario: Usuario;
}

export const PLANOS: PlanoSaude[] = ["particular", "unimed", "amil", "bradesco", "marinha", "sulamerica", "outro"];
export const PERFIL_LABEL: Record<Perfil, string> = { admin: "Administrador", profissional: "Profissional", recepcao: "Recepção" };
export const STATUS_PACIENTE_LABEL: Record<StatusPaciente, string> = { ativo: "Ativo", espera: "Em espera", inativo: "Inativo" };
export const STATUS_CONSULTA_LABEL: Record<StatusConsulta, string> = { confirmed: "Confirmada", pending: "Pendente", done: "Realizada", cancelled: "Cancelada" };

// ---------- chamados e alertas ----------
export type CategoriaChamado = "agendamento" | "financeiro" | "documentos" | "clinico" | "outro";
export type PrioridadeChamado = "baixa" | "media" | "alta";
export type StatusChamado = "aberto" | "em_andamento" | "resolvido" | "cancelado";

export interface HistoricoChamado {
  id: string;
  tipo: "criado" | "redirecionado" | "status";
  por_nome: string | null;
  para_nome: string | null;
  motivo: string | null;
  criado_em: string | null;
}
export interface Chamado {
  id: string;
  titulo: string;
  descricao: string | null;
  categoria: CategoriaChamado;
  prioridade: PrioridadeChamado;
  status: StatusChamado;
  paciente_id: string | null;
  paciente_nome: string | null;
  criado_por_id: string;
  criado_por_nome: string | null;
  responsavel_id: string | null;
  responsavel_nome: string | null;
  criado_em: string | null;
  historico: HistoricoChamado[];
}
export interface ChamadoEntrada {
  titulo: string;
  descricao: string | null;
  categoria: CategoriaChamado;
  prioridade: PrioridadeChamado;
  paciente_id: string | null;
  responsavel_id: string | null;
}
export interface Notificacao {
  id: string;
  tipo: string;
  mensagem: string;
  lida: boolean;
  chamado_id: string | null;
  criado_em: string | null;
}

export const CATEGORIA_LABEL: Record<CategoriaChamado, string> = { agendamento: "Agendamento", financeiro: "Financeiro", documentos: "Documentos", clinico: "Clínico", outro: "Outro" };
export const PRIORIDADE_LABEL: Record<PrioridadeChamado, string> = { baixa: "Baixa", media: "Média", alta: "Alta" };
export const STATUS_CHAMADO_LABEL: Record<StatusChamado, string> = { aberto: "Aberto", em_andamento: "Em andamento", resolvido: "Resolvido", cancelado: "Cancelado" };
