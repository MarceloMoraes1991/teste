# PsiClínica

Sistema de gestão de clínica de psicologia: pacientes, agenda, prontuários (com anexos), financeiro, chamados com alertas e usuários.

- **Back-end:** Python + FastAPI + SQLAlchemy + Alembic, banco **MariaDB**
- **Front-end:** HTML + CSS + **TypeScript** (Vite, sem framework)
- **Segurança:** senhas com bcrypt, login por JWT, permissões validadas no servidor

## 1. Banco de dados (MariaDB)

Opção A — Docker: `docker compose up -d` (usa os dados do `docker-compose.yml`).

Opção B — MariaDB instalado:
```sql
CREATE DATABASE psiclinica CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'psiclinica_user'@'localhost' IDENTIFIED BY 'sua_senha';
GRANT ALL PRIVILEGES ON psiclinica.* TO 'psiclinica_user'@'localhost';
```

## 2. Back-end

```bash
cd backend
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env              # edite DB_PASSWORD e JWT_SECRET_KEY
# gerar chave: python -c "import secrets; print(secrets.token_urlsafe(48))"

alembic revision --autogenerate -m "criar tabelas"   # gera a migração a partir dos modelos
alembic upgrade head                                   # cria as tabelas no MariaDB
python -m app.seed                                     # dados de demonstração
uvicorn app.main:app --reload
```
API em http://localhost:8000 — documentação interativa em http://localhost:8000/docs
(botão **Authorize**: use email e senha de um usuário).

## 3. Front-end

```bash
cd frontend
npm install
npm run dev        # http://127.0.0.1:5173
```
Por padrão fala com `http://localhost:8000`. Para mudar: copie `.env.example` para `.env`.

## Usuários de demonstração (senha `123456`)
`admin@psiclinica.com` · `dra.ana@psiclinica.com` · `dr.carlos@psiclinica.com` · `recepcao@psiclinica.com`
Os botões de atalho no login só aparecem em `npm run dev`. **Troque estas senhas antes de usar dados reais.**

## Permissões
| Perfil | Pacientes | Agenda | Prontuários | Financeiro | Chamados | Usuários |
|---|---|---|---|---|---|---|
| admin | todos | todas | todos | tudo | todos (único que exclui) | gerencia |
| profissional | só os seus | só dos seus | só dos seus | só dos seus | os que abriu, estão com ele ou são de paciente dele | — |
| recepção | todos | todas | **sem acesso** | tudo | todos | — |

## Chamados e alertas
- Qualquer usuário abre um chamado (título, categoria, prioridade, paciente opcional) e pode já atribuí-lo a um funcionário.
- **Redirecionar:** na tela do chamado, escolha o funcionário (e um motivo opcional). O servidor troca o responsável, grava no histórico e **cria um alerta para quem recebeu** (e para o responsável anterior, se não for quem redirecionou). Alerta e redirecionamento são gravados juntos.
- Profissional só redireciona chamados que estão com ele; recepção e admin redirecionam qualquer um. Chamado resolvido/cancelado não é redirecionado.
- **Alertas na tela:** botão 🔔 no menu com contador, aviso (toast) quando chega alerta novo e contagem no título da aba. O front consulta a API a cada 20 s; clicar no alerta abre o chamado.
- Se você já tinha rodado as migrações antes desta versão, gere outra: `alembic revision --autogenerate -m "chamados e alertas"` e `alembic upgrade head`.
- Não escreva dados clínicos detalhados na descrição: a recepção enxerga todos os chamados.

## Testes
`cd backend && python tests/test_fluxo.py` — roda o fluxo completo (login, permissões, upload, financeiro) com um SQLite temporário.
`cd frontend && npm run build` — checagem de tipos + build.

## Estrutura
```
backend/app/  models/ schemas/ routers/ auth/ core/ main.py seed.py
backend/alembic/   migrações
frontend/src/ types/ api/ pages/ ui.ts main.ts style.css
```

## Antes de usar com dados reais de pacientes
São dados sensíveis (LGPD). Mínimo: HTTPS, `JWT_SECRET_KEY` forte, senhas demo trocadas, backup do banco e da pasta `uploads/`, e `CORS_ORIGINS` restrito ao seu domínio.
