-- EscalaPro — schema do banco (B2B: gerente monta a escala da equipe)
-- Cole este arquivo inteiro no Supabase: SQL Editor > New query > Run.
-- Pode rodar no MESMO projeto do Escala Fácil: as tabelas têm prefixo pro_
-- e não mexem em nada existente. Idempotente: pode rodar mais de uma vez.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------

create table if not exists public.pro_empresas (
  id         uuid primary key default gen_random_uuid(),
  dono_id    uuid not null references auth.users (id) on delete cascade,
  nome       text not null default 'Minha loja',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.pro_funcionarios (
  id         uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.pro_empresas (id) on delete cascade,
  dono_id    uuid not null references auth.users (id) on delete cascade,
  nome       text not null,
  cargo      text not null default '',
  ativo      boolean not null default true,
  ordem      int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Uma linha por funcionário/mês. dias é um mapa dia -> turno:
--   {"1":"M","2":"M","7":"F"}   M=manhã  T=tarde  N=noite  F=folga
-- Dia ausente no mapa = ainda não definido.
create table if not exists public.pro_escalas (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null references public.pro_empresas (id) on delete cascade,
  funcionario_id uuid not null references public.pro_funcionarios (id) on delete cascade,
  dono_id        uuid not null references auth.users (id) on delete cascade,
  ano            int not null check (ano between 2020 and 2100),
  mes            int not null check (mes between 1 and 12),
  dias           jsonb not null default '{}'::jsonb,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (funcionario_id, ano, mes)
);

create index if not exists pro_empresas_dono_idx
  on public.pro_empresas (dono_id);
create index if not exists pro_funcionarios_empresa_idx
  on public.pro_funcionarios (empresa_id, ordem);
create index if not exists pro_escalas_empresa_mes_idx
  on public.pro_escalas (empresa_id, ano, mes);

-- ---------------------------------------------------------------------------
-- updated_at automático
-- ---------------------------------------------------------------------------

create or replace function public.pro_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists pro_empresas_updated_at on public.pro_empresas;
create trigger pro_empresas_updated_at
  before update on public.pro_empresas
  for each row execute function public.pro_set_updated_at();

drop trigger if exists pro_funcionarios_updated_at on public.pro_funcionarios;
create trigger pro_funcionarios_updated_at
  before update on public.pro_funcionarios
  for each row execute function public.pro_set_updated_at();

drop trigger if exists pro_escalas_updated_at on public.pro_escalas;
create trigger pro_escalas_updated_at
  before update on public.pro_escalas
  for each row execute function public.pro_set_updated_at();

-- ---------------------------------------------------------------------------
-- Segurança (RLS): cada gerente só enxerga e mexe nos próprios dados.
-- dono_id é gravado em toda linha para a política ser simples e rápida.
-- ---------------------------------------------------------------------------

alter table public.pro_empresas     enable row level security;
alter table public.pro_funcionarios enable row level security;
alter table public.pro_escalas      enable row level security;

drop policy if exists "pro_empresas: ler as próprias"       on public.pro_empresas;
drop policy if exists "pro_empresas: criar as próprias"     on public.pro_empresas;
drop policy if exists "pro_empresas: atualizar as próprias" on public.pro_empresas;
drop policy if exists "pro_empresas: apagar as próprias"    on public.pro_empresas;

create policy "pro_empresas: ler as próprias"
  on public.pro_empresas for select
  using (auth.uid() = dono_id);
create policy "pro_empresas: criar as próprias"
  on public.pro_empresas for insert
  with check (auth.uid() = dono_id);
create policy "pro_empresas: atualizar as próprias"
  on public.pro_empresas for update
  using (auth.uid() = dono_id)
  with check (auth.uid() = dono_id);
create policy "pro_empresas: apagar as próprias"
  on public.pro_empresas for delete
  using (auth.uid() = dono_id);

drop policy if exists "pro_funcionarios: ler os próprios"       on public.pro_funcionarios;
drop policy if exists "pro_funcionarios: criar os próprios"     on public.pro_funcionarios;
drop policy if exists "pro_funcionarios: atualizar os próprios" on public.pro_funcionarios;
drop policy if exists "pro_funcionarios: apagar os próprios"    on public.pro_funcionarios;

create policy "pro_funcionarios: ler os próprios"
  on public.pro_funcionarios for select
  using (auth.uid() = dono_id);
create policy "pro_funcionarios: criar os próprios"
  on public.pro_funcionarios for insert
  with check (auth.uid() = dono_id);
create policy "pro_funcionarios: atualizar os próprios"
  on public.pro_funcionarios for update
  using (auth.uid() = dono_id)
  with check (auth.uid() = dono_id);
create policy "pro_funcionarios: apagar os próprios"
  on public.pro_funcionarios for delete
  using (auth.uid() = dono_id);

drop policy if exists "pro_escalas: ler as próprias"       on public.pro_escalas;
drop policy if exists "pro_escalas: criar as próprias"     on public.pro_escalas;
drop policy if exists "pro_escalas: atualizar as próprias" on public.pro_escalas;
drop policy if exists "pro_escalas: apagar as próprias"    on public.pro_escalas;

create policy "pro_escalas: ler as próprias"
  on public.pro_escalas for select
  using (auth.uid() = dono_id);
create policy "pro_escalas: criar as próprias"
  on public.pro_escalas for insert
  with check (auth.uid() = dono_id);
create policy "pro_escalas: atualizar as próprias"
  on public.pro_escalas for update
  using (auth.uid() = dono_id)
  with check (auth.uid() = dono_id);
create policy "pro_escalas: apagar as próprias"
  on public.pro_escalas for delete
  using (auth.uid() = dono_id);
