// Camada de dados premium: mesmo contrato para o modo demo (localStorage) e
// para o Supabase (login real). A tela não sabe qual dos dois está por trás.
//
// Premium = múltiplas empresas (unidades), gerente convidado por e-mail,
// funcionário com setor/WhatsApp/carga/banco de horas, empresa com
// CNPJ/WhatsApp do RH/cobertura mínima por setor e histórico de ações.
//
// Fallback: se a migração premium
// (supabase/migrations/20261218010000_escala_pro_premium.sql) ainda não rodou
// no Supabase, leituras/escritas caem para as colunas antigas e o app abre
// normalmente — histórico/convites vêm vazios e convidar gerente lança um
// erro claro pedindo a migração.

import { supabase } from './supabase';
import type { Convite, Dias, Empresa, Funcionario, RegistroHistorico } from './escala';

export interface Estado {
  empresas: Empresa[];
  empresa: Empresa;
  funcionarios: Funcionario[];
  escalas: Map<string, Dias>; // funcionario_id -> dias do mês carregado
  historico: RegistroHistorico[];
  convites: Convite[];
}

export interface DadosFuncionario {
  nome: string;
  cargo: string;
  setor: string;
  whatsapp: string;
  cargaSemanal: number;
  bancoHoras: number;
}

export interface DadosEmpresa {
  nome: string;
  cnpj: string;
  whatsappRh: string;
  coberturaMinima?: Record<string, number>;
}

export interface Repositorio {
  readonly demo: boolean;
  carregar(ano: number, mes: number, empresaId?: string): Promise<Estado>;
  carregarEscalas(empresaId: string, ano: number, mes: number): Promise<Map<string, Dias>>;
  criarEmpresa(dados: DadosEmpresa): Promise<Empresa>;
  salvarEmpresa(empresaId: string, dados: DadosEmpresa): Promise<void>;
  criarFuncionario(empresaId: string, dados: DadosFuncionario, ordem: number): Promise<Funcionario>;
  atualizarFuncionario(id: string, dados: DadosFuncionario): Promise<void>;
  apagarFuncionario(id: string): Promise<void>;
  salvarEscala(empresaId: string, funcionarioId: string, ano: number, mes: number, dias: Dias): Promise<void>;
  registrar(empresaId: string, tipo: string, descricao: string): Promise<void>;
  convidarGerente(empresaId: string, email: string): Promise<void>;
  removerConvite(id: string): Promise<void>;
}

function copiarEmpresa(empresa: Empresa): Empresa {
  return { ...empresa, coberturaMinima: { ...(empresa.coberturaMinima ?? {}) } };
}

function novoId(prefixo: string): string {
  return `${prefixo}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// ---------------------------------------------------------------------------
// Modo demo: tudo no navegador, com equipe de exemplo claramente fictícia.
// Suporta várias empresas; funcionário/histórico/convite guardam o empresaId
// internamente (o tipo público não expõe esse campo).
// ---------------------------------------------------------------------------

const CHAVE_DEMO = 'escala-pro-demo-v2';

interface FuncionarioDemo extends Funcionario {
  empresaId: string;
}

interface HistoricoDemo extends RegistroHistorico {
  empresaId: string;
}

interface ConviteDemo extends Convite {
  empresaId: string;
}

interface DemoSalvo {
  empresas: Empresa[];
  funcionarios: FuncionarioDemo[];
  escalas: Record<string, Dias>; // `${funcionarioId}|${ano}|${mes}`
  historico: HistoricoDemo[];
  convites: ConviteDemo[];
}

function demoInicial(): DemoSalvo {
  const hoje = new Date();
  const ano = hoje.getFullYear();
  const mes = hoje.getMonth() + 1;
  const empresaId = 'demo-empresa';
  const funcionarios: FuncionarioDemo[] = [
    { id: 'demo-1', empresaId, nome: 'Ana (exemplo)', cargo: 'Caixa', ordem: 0, setor: 'Caixa', whatsapp: '', cargaSemanal: 44, bancoHoras: 2 },
    { id: 'demo-2', empresaId, nome: 'Bruno (exemplo)', cargo: 'Atendente', ordem: 1, setor: 'Atendimento', whatsapp: '', cargaSemanal: 44, bancoHoras: 0 },
    { id: 'demo-3', empresaId, nome: 'Carla (exemplo)', cargo: 'Estoquista', ordem: 2, setor: 'Estoque', whatsapp: '', cargaSemanal: 40, bancoHoras: -1 },
    { id: 'demo-4', empresaId, nome: 'Diego (exemplo)', cargo: 'Entregador', ordem: 3, setor: 'Entrega', whatsapp: '', cargaSemanal: 44, bancoHoras: 4 },
  ];
  // Escala de exemplo do mês atual (6x1 desencontrado) só para a grade não
  // abrir vazia na demonstração.
  const escalas: Record<string, Dias> = {};
  const total = new Date(ano, mes, 0).getDate();
  funcionarios.forEach((f, i) => {
    const dias: Dias = {};
    for (let dia = 1; dia <= total; dia++) {
      dias[String(dia)] = (dia + i * 2) % 7 === 0 ? 'F' : i % 2 === 0 ? 'M' : 'T';
    }
    escalas[`${f.id}|${ano}|${mes}`] = dias;
  });
  return {
    empresas: [{
      id: empresaId,
      nome: 'Minha loja (demo)',
      cnpj: '',
      whatsappRh: '',
      coberturaMinima: { Caixa: 1 },
      papel: 'dono',
    }],
    funcionarios,
    escalas,
    historico: [{
      id: 'demo-historico-1',
      empresaId,
      tipo: 'demo',
      descricao: 'Empresa de demonstração criada com equipe de exemplo.',
      criadoEm: hoje.toISOString(),
    }],
    convites: [],
  };
}

function demoValido(valor: unknown): valor is DemoSalvo {
  if (!valor || typeof valor !== 'object') return false;
  const d = valor as Partial<DemoSalvo>;
  return Array.isArray(d.empresas) && d.empresas.length > 0
    && Array.isArray(d.funcionarios)
    && !!d.escalas && typeof d.escalas === 'object'
    && Array.isArray(d.historico)
    && Array.isArray(d.convites);
}

export class RepositorioDemo implements Repositorio {
  readonly demo = true;
  private dados: DemoSalvo;

  constructor() {
    try {
      const bruto = localStorage.getItem(CHAVE_DEMO);
      const parsed: unknown = bruto ? JSON.parse(bruto) : null;
      this.dados = demoValido(parsed) ? parsed : demoInicial();
    } catch {
      this.dados = demoInicial();
    }
    this.persistir();
  }

  private persistir(): void {
    try {
      localStorage.setItem(CHAVE_DEMO, JSON.stringify(this.dados));
    } catch {
      // navegador sem espaço/permissão: a demo segue só em memória
    }
  }

  private funcionariosDa(empresaId: string): FuncionarioDemo[] {
    return this.dados.funcionarios
      .filter((f) => f.empresaId === empresaId)
      .sort((a, b) => a.ordem - b.ordem);
  }

  async carregar(ano: number, mes: number, empresaId?: string): Promise<Estado> {
    const empresa = this.dados.empresas.find((e) => e.id === empresaId) ?? this.dados.empresas[0];
    const funcionarios = this.funcionariosDa(empresa.id);
    return {
      empresas: this.dados.empresas.map(copiarEmpresa),
      empresa: copiarEmpresa(empresa),
      funcionarios: funcionarios.map(({ empresaId: _ignorado, ...f }) => ({ ...f })),
      escalas: await this.carregarEscalas(empresa.id, ano, mes),
      historico: this.dados.historico
        .filter((h) => h.empresaId === empresa.id)
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
        .map(({ empresaId: _ignorado, ...h }) => ({ ...h })),
      convites: this.dados.convites
        .filter((c) => c.empresaId === empresa.id)
        .map(({ empresaId: _ignorado, ...c }) => ({ ...c })),
    };
  }

  async carregarEscalas(empresaId: string, ano: number, mes: number): Promise<Map<string, Dias>> {
    const escalas = new Map<string, Dias>();
    for (const f of this.funcionariosDa(empresaId)) {
      const dias = this.dados.escalas[`${f.id}|${ano}|${mes}`];
      if (dias) escalas.set(f.id, { ...dias });
    }
    return escalas;
  }

  async criarEmpresa(dados: DadosEmpresa): Promise<Empresa> {
    const empresa: Empresa = {
      id: novoId('demo-empresa'),
      nome: dados.nome,
      cnpj: dados.cnpj,
      whatsappRh: dados.whatsappRh,
      coberturaMinima: { ...(dados.coberturaMinima ?? {}) },
      papel: 'dono',
    };
    this.dados.empresas.push(empresa);
    this.persistir();
    return copiarEmpresa(empresa);
  }

  async salvarEmpresa(empresaId: string, dados: DadosEmpresa): Promise<void> {
    const empresa = this.dados.empresas.find((e) => e.id === empresaId);
    if (!empresa) return;
    empresa.nome = dados.nome;
    empresa.cnpj = dados.cnpj;
    empresa.whatsappRh = dados.whatsappRh;
    // coberturaMinima ausente = não mexer (salvar perfil não apaga a cobertura)
    if (dados.coberturaMinima !== undefined) {
      empresa.coberturaMinima = { ...dados.coberturaMinima };
    }
    this.persistir();
  }

  async criarFuncionario(empresaId: string, dados: DadosFuncionario, ordem: number): Promise<Funcionario> {
    const f: FuncionarioDemo = { id: novoId('demo'), empresaId, ordem, ...dados };
    this.dados.funcionarios.push(f);
    this.persistir();
    const { empresaId: _ignorado, ...publico } = f;
    return { ...publico };
  }

  async atualizarFuncionario(id: string, dados: DadosFuncionario): Promise<void> {
    const f = this.dados.funcionarios.find((x) => x.id === id);
    if (f) {
      Object.assign(f, dados);
      this.persistir();
    }
  }

  async apagarFuncionario(id: string): Promise<void> {
    this.dados.funcionarios = this.dados.funcionarios.filter((x) => x.id !== id);
    for (const chave of Object.keys(this.dados.escalas)) {
      if (chave.startsWith(`${id}|`)) delete this.dados.escalas[chave];
    }
    this.persistir();
  }

  async salvarEscala(_empresaId: string, funcionarioId: string, ano: number, mes: number, dias: Dias): Promise<void> {
    this.dados.escalas[`${funcionarioId}|${ano}|${mes}`] = { ...dias };
    this.persistir();
  }

  async registrar(empresaId: string, tipo: string, descricao: string): Promise<void> {
    this.dados.historico.push({
      id: novoId('demo-historico'),
      empresaId,
      tipo,
      descricao,
      criadoEm: new Date().toISOString(),
    });
    this.persistir();
  }

  async convidarGerente(empresaId: string, email: string): Promise<void> {
    const normalizado = email.trim().toLowerCase();
    const existente = this.dados.convites.find(
      (c) => c.empresaId === empresaId && c.email === normalizado,
    );
    if (!existente) {
      this.dados.convites.push({
        id: novoId('demo-convite'),
        empresaId,
        email: normalizado,
        papel: 'gerente',
      });
      this.persistir();
    }
  }

  async removerConvite(id: string): Promise<void> {
    this.dados.convites = this.dados.convites.filter((c) => c.id !== id);
    this.persistir();
  }
}

// ---------------------------------------------------------------------------
// Supabase: tabelas pro_empresas / pro_funcionarios / pro_escalas /
// pro_historico / pro_convites com RLS por acesso (dono OU gerente convidado
// por e-mail — ver supabase/migrations/20261218010000_escala_pro_premium.sql).
//
// A leitura de empresas NÃO filtra por dono_id: a RLS decide o que o usuário
// enxerga (as próprias + as em que foi convidado como gerente).
// dono_id nas linhas filhas é sempre o dono da empresa: gerente convidado
// escreve na unidade do dono, nunca na própria conta.
// ---------------------------------------------------------------------------

const ERRO_MIGRACAO_CONVITES =
  'Convites de gerente exigem a migração premium do EscalaPro. '
  + 'Rode supabase/migrations/20261218010000_escala_pro_premium.sql no SQL Editor do Supabase e tente de novo.';

interface ErroSupabase {
  code?: string;
  message?: string;
}

/** Erro de coluna/tabela inexistente = migração premium ainda não rodou. */
function ehFaltaMigracao(erro: ErroSupabase | null | undefined): boolean {
  if (!erro) return false;
  if (erro.code && ['42703', '42P01', 'PGRST204', 'PGRST205'].includes(erro.code)) return true;
  const mensagem = erro.message ?? '';
  return mensagem.includes('does not exist')
    || mensagem.includes('Could not find')
    || mensagem.includes('schema cache');
}

interface LinhaEmpresa {
  id: string;
  nome: string;
  dono_id: string;
  cnpj?: string | null;
  whatsapp_rh?: string | null;
  cobertura_minima?: unknown;
}

interface LinhaFuncionario {
  id: string;
  nome: string;
  cargo: string;
  ordem: number;
  setor?: string | null;
  whatsapp?: string | null;
  carga_semanal?: number | string | null;
  banco_horas?: number | string | null;
}

function sanitizarCobertura(valor: unknown): Record<string, number> {
  const cobertura: Record<string, number> = {};
  if (valor && typeof valor === 'object' && !Array.isArray(valor)) {
    for (const [setor, minimo] of Object.entries(valor as Record<string, unknown>)) {
      const numero = Number(minimo);
      if (Number.isFinite(numero)) cobertura[setor] = numero;
    }
  }
  return cobertura;
}

export class RepositorioSupabase implements Repositorio {
  readonly demo = false;

  // Empresas já vistas nesta sessão: resolve o dono de cada unidade para
  // gravar dono_id correto nas linhas filhas (gerente escreve na do dono).
  private empresasConhecidas = new Map<string, Empresa>();
  // Flags de fallback: desligam ao detectar que a migração premium não rodou
  // (recarregar a página depois de migrar volta a tentar o caminho premium).
  private premiumEmpresas = true;
  private premiumFuncionarios = true;
  private historicoDisponivel = true;
  private convitesDisponiveis = true;
  private perfilAplicado = false;

  /**
   * @param donoId id do usuário logado (auth.uid()).
   * @param perfilCadastro dados da empresa informados no cadastro; usados
   *   para criar a primeira empresa (ou preencher a que ainda é "Minha loja").
   */
  constructor(
    private donoId: string,
    private perfilCadastro: DadosEmpresa | null = null,
  ) {}

  private get db() {
    if (!supabase) throw new Error('Supabase não configurado');
    return supabase;
  }

  private mapearEmpresa(linha: LinhaEmpresa): Empresa {
    const empresa: Empresa = {
      id: linha.id,
      nome: linha.nome,
      donoId: linha.dono_id,
      cnpj: linha.cnpj ?? '',
      whatsappRh: linha.whatsapp_rh ?? '',
      coberturaMinima: sanitizarCobertura(linha.cobertura_minima),
      papel: linha.dono_id === this.donoId ? 'dono' : 'gerente',
    };
    this.empresasConhecidas.set(empresa.id, copiarEmpresa(empresa));
    return empresa;
  }

  private mapearFuncionario(linha: LinhaFuncionario): Funcionario {
    return {
      id: linha.id,
      nome: linha.nome,
      cargo: linha.cargo,
      ordem: linha.ordem,
      setor: linha.setor ?? 'Geral',
      whatsapp: linha.whatsapp ?? '',
      cargaSemanal: linha.carga_semanal == null ? 44 : Number(linha.carga_semanal),
      bancoHoras: linha.banco_horas == null ? 0 : Number(linha.banco_horas),
    };
  }

  /** Todas as empresas acessíveis — quem filtra é a RLS, não o cliente. */
  private async listarEmpresas(): Promise<Empresa[]> {
    if (this.premiumEmpresas) {
      const { data, error } = await this.db
        .from('pro_empresas')
        .select('id, nome, dono_id, cnpj, whatsapp_rh, cobertura_minima')
        .order('created_at', { ascending: true });
      if (!error) return ((data ?? []) as LinhaEmpresa[]).map((l) => this.mapearEmpresa(l));
      if (!ehFaltaMigracao(error)) throw new Error(error.message);
      this.premiumEmpresas = false;
    }
    const { data, error } = await this.db
      .from('pro_empresas')
      .select('id, nome, dono_id')
      .order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    return ((data ?? []) as LinhaEmpresa[]).map((l) => this.mapearEmpresa(l));
  }

  private async listarFuncionarios(empresaId: string): Promise<Funcionario[]> {
    if (this.premiumFuncionarios) {
      const { data, error } = await this.db
        .from('pro_funcionarios')
        .select('id, nome, cargo, ordem, setor, whatsapp, carga_semanal, banco_horas')
        .eq('empresa_id', empresaId)
        .order('ordem', { ascending: true })
        .order('created_at', { ascending: true });
      if (!error) return ((data ?? []) as LinhaFuncionario[]).map((l) => this.mapearFuncionario(l));
      if (!ehFaltaMigracao(error)) throw new Error(error.message);
      this.premiumFuncionarios = false;
    }
    const { data, error } = await this.db
      .from('pro_funcionarios')
      .select('id, nome, cargo, ordem')
      .eq('empresa_id', empresaId)
      .order('ordem', { ascending: true })
      .order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    return ((data ?? []) as LinhaFuncionario[]).map((l) => this.mapearFuncionario(l));
  }

  private async listarHistorico(empresaId: string): Promise<RegistroHistorico[]> {
    if (!this.historicoDisponivel) return [];
    const { data, error } = await this.db
      .from('pro_historico')
      .select('id, tipo, descricao, created_at')
      .eq('empresa_id', empresaId)
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) {
      if (ehFaltaMigracao(error)) {
        this.historicoDisponivel = false;
        return [];
      }
      throw new Error(error.message);
    }
    return ((data ?? []) as { id: string; tipo: string; descricao: string; created_at: string }[])
      .map((l) => ({ id: l.id, tipo: l.tipo, descricao: l.descricao, criadoEm: l.created_at }));
  }

  private async listarConvites(empresaId: string): Promise<Convite[]> {
    if (!this.convitesDisponiveis) return [];
    const { data, error } = await this.db
      .from('pro_convites')
      .select('id, email, papel')
      .eq('empresa_id', empresaId)
      .order('created_at', { ascending: true });
    if (error) {
      if (ehFaltaMigracao(error)) {
        this.convitesDisponiveis = false;
        return [];
      }
      throw new Error(error.message);
    }
    return ((data ?? []) as Convite[]).map((c) => ({ id: c.id, email: c.email, papel: c.papel }));
  }

  /** Dono da empresa (para dono_id das linhas filhas). */
  private async donoDaEmpresa(empresaId: string): Promise<string> {
    const conhecida = this.empresasConhecidas.get(empresaId);
    if (conhecida?.donoId) return conhecida.donoId;
    const { data, error } = await this.db
      .from('pro_empresas')
      .select('id, nome, dono_id')
      .eq('id', empresaId)
      .single();
    if (error) throw new Error(error.message);
    return this.mapearEmpresa(data as LinhaEmpresa).donoId as string;
  }

  async carregar(ano: number, mes: number, empresaId?: string): Promise<Estado> {
    let empresas = await this.listarEmpresas();

    if (empresas.length === 0) {
      // Primeira vez: cria a empresa com os dados do cadastro, se houver.
      const perfil = this.perfilCadastro;
      const criada = await this.criarEmpresa({
        nome: perfil?.nome?.trim() || 'Minha loja',
        cnpj: perfil?.cnpj ?? '',
        whatsappRh: perfil?.whatsappRh ?? '',
        coberturaMinima: perfil?.coberturaMinima,
      });
      empresas = [criada];
      this.perfilAplicado = true;
    } else if (this.perfilCadastro && !this.perfilAplicado) {
      // Conta criada antes de o perfil ser aplicado: se a empresa própria
      // ainda é a genérica "Minha loja", preenche com os dados do cadastro.
      // Só na primeira carga da sessão, para não sobrescrever edições depois.
      const alvo = empresas.find((e) => e.papel === 'dono' && e.nome === 'Minha loja');
      if (alvo) {
        const dados: DadosEmpresa = {
          nome: this.perfilCadastro.nome?.trim() || alvo.nome,
          cnpj: this.perfilCadastro.cnpj ?? '',
          whatsappRh: this.perfilCadastro.whatsappRh ?? '',
          coberturaMinima: this.perfilCadastro.coberturaMinima,
        };
        await this.salvarEmpresa(alvo.id, dados);
        alvo.nome = dados.nome;
        alvo.cnpj = dados.cnpj;
        alvo.whatsappRh = dados.whatsappRh;
        if (dados.coberturaMinima !== undefined) {
          alvo.coberturaMinima = { ...dados.coberturaMinima };
        }
        this.empresasConhecidas.set(alvo.id, copiarEmpresa(alvo));
      }
      this.perfilAplicado = true;
    }

    const empresa = empresas.find((e) => e.id === empresaId) ?? empresas[0];
    const [funcionarios, escalas, historico, convites] = await Promise.all([
      this.listarFuncionarios(empresa.id),
      this.carregarEscalas(empresa.id, ano, mes),
      this.listarHistorico(empresa.id),
      this.listarConvites(empresa.id),
    ]);

    return { empresas, empresa, funcionarios, escalas, historico, convites };
  }

  async carregarEscalas(empresaId: string, ano: number, mes: number): Promise<Map<string, Dias>> {
    const { data, error } = await this.db
      .from('pro_escalas')
      .select('funcionario_id, dias')
      .eq('empresa_id', empresaId)
      .eq('ano', ano)
      .eq('mes', mes);
    if (error) throw new Error(error.message);
    const escalas = new Map<string, Dias>();
    for (const linha of (data ?? []) as { funcionario_id: string; dias: Dias | null }[]) {
      escalas.set(linha.funcionario_id, linha.dias ?? {});
    }
    return escalas;
  }

  async criarEmpresa(dados: DadosEmpresa): Promise<Empresa> {
    if (this.premiumEmpresas) {
      const { data, error } = await this.db
        .from('pro_empresas')
        .insert({
          dono_id: this.donoId,
          nome: dados.nome,
          cnpj: dados.cnpj,
          whatsapp_rh: dados.whatsappRh,
          cobertura_minima: dados.coberturaMinima ?? {},
        })
        .select('id, nome, dono_id, cnpj, whatsapp_rh, cobertura_minima')
        .single();
      if (!error) return this.mapearEmpresa(data as LinhaEmpresa);
      if (!ehFaltaMigracao(error)) throw new Error(error.message);
      this.premiumEmpresas = false;
    }
    // Sem migração premium: cria só com as colunas antigas (o objeto
    // retornado mantém os dados digitados para a tela desta sessão).
    const { data, error } = await this.db
      .from('pro_empresas')
      .insert({ dono_id: this.donoId, nome: dados.nome })
      .select('id, nome, dono_id')
      .single();
    if (error) throw new Error(error.message);
    const empresa = this.mapearEmpresa(data as LinhaEmpresa);
    empresa.cnpj = dados.cnpj;
    empresa.whatsappRh = dados.whatsappRh;
    empresa.coberturaMinima = { ...(dados.coberturaMinima ?? {}) };
    this.empresasConhecidas.set(empresa.id, copiarEmpresa(empresa));
    return empresa;
  }

  async salvarEmpresa(empresaId: string, dados: DadosEmpresa): Promise<void> {
    if (this.premiumEmpresas) {
      const payload: Record<string, unknown> = {
        nome: dados.nome,
        cnpj: dados.cnpj,
        whatsapp_rh: dados.whatsappRh,
      };
      // coberturaMinima ausente = não mexer (salvar perfil não apaga a cobertura)
      if (dados.coberturaMinima !== undefined) {
        payload.cobertura_minima = dados.coberturaMinima;
      }
      const { error } = await this.db.from('pro_empresas').update(payload).eq('id', empresaId);
      if (!error) {
        const conhecida = this.empresasConhecidas.get(empresaId);
        if (conhecida) {
          conhecida.nome = dados.nome;
          conhecida.cnpj = dados.cnpj;
          conhecida.whatsappRh = dados.whatsappRh;
          if (dados.coberturaMinima !== undefined) {
            conhecida.coberturaMinima = { ...dados.coberturaMinima };
          }
        }
        return;
      }
      if (!ehFaltaMigracao(error)) throw new Error(error.message);
      this.premiumEmpresas = false;
    }
    const { error } = await this.db
      .from('pro_empresas')
      .update({ nome: dados.nome })
      .eq('id', empresaId);
    if (error) throw new Error(error.message);
  }

  async criarFuncionario(empresaId: string, dados: DadosFuncionario, ordem: number): Promise<Funcionario> {
    const donoId = await this.donoDaEmpresa(empresaId);
    if (this.premiumFuncionarios) {
      const { data, error } = await this.db
        .from('pro_funcionarios')
        .insert({
          empresa_id: empresaId,
          dono_id: donoId,
          nome: dados.nome,
          cargo: dados.cargo,
          ordem,
          setor: dados.setor,
          whatsapp: dados.whatsapp,
          carga_semanal: dados.cargaSemanal,
          banco_horas: dados.bancoHoras,
        })
        .select('id, nome, cargo, ordem, setor, whatsapp, carga_semanal, banco_horas')
        .single();
      if (!error) return this.mapearFuncionario(data as LinhaFuncionario);
      if (!ehFaltaMigracao(error)) throw new Error(error.message);
      this.premiumFuncionarios = false;
    }
    const { data, error } = await this.db
      .from('pro_funcionarios')
      .insert({ empresa_id: empresaId, dono_id: donoId, nome: dados.nome, cargo: dados.cargo, ordem })
      .select('id, nome, cargo, ordem')
      .single();
    if (error) throw new Error(error.message);
    // Mantém os campos premium digitados na tela desta sessão.
    return { ...this.mapearFuncionario(data as LinhaFuncionario), ...dados };
  }

  async atualizarFuncionario(id: string, dados: DadosFuncionario): Promise<void> {
    if (this.premiumFuncionarios) {
      const { error } = await this.db
        .from('pro_funcionarios')
        .update({
          nome: dados.nome,
          cargo: dados.cargo,
          setor: dados.setor,
          whatsapp: dados.whatsapp,
          carga_semanal: dados.cargaSemanal,
          banco_horas: dados.bancoHoras,
        })
        .eq('id', id);
      if (!error) return;
      if (!ehFaltaMigracao(error)) throw new Error(error.message);
      this.premiumFuncionarios = false;
    }
    const { error } = await this.db
      .from('pro_funcionarios')
      .update({ nome: dados.nome, cargo: dados.cargo })
      .eq('id', id);
    if (error) throw new Error(error.message);
  }

  async apagarFuncionario(id: string): Promise<void> {
    const { error } = await this.db.from('pro_funcionarios').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }

  async salvarEscala(empresaId: string, funcionarioId: string, ano: number, mes: number, dias: Dias): Promise<void> {
    const donoId = await this.donoDaEmpresa(empresaId);
    const { error } = await this.db.from('pro_escalas').upsert(
      {
        empresa_id: empresaId,
        funcionario_id: funcionarioId,
        dono_id: donoId,
        ano,
        mes,
        dias,
      },
      { onConflict: 'funcionario_id,ano,mes' },
    );
    if (error) throw new Error(error.message);
  }

  async registrar(empresaId: string, tipo: string, descricao: string): Promise<void> {
    if (!this.historicoDisponivel) return;
    const donoId = await this.donoDaEmpresa(empresaId);
    const { error } = await this.db.from('pro_historico').insert({
      empresa_id: empresaId,
      dono_id: donoId,
      tipo,
      descricao,
    });
    if (error) {
      // Sem a tabela (migração não rodou) o histórico é só apoio: não quebra
      // a ação principal que acabou de ser salva.
      if (ehFaltaMigracao(error)) {
        this.historicoDisponivel = false;
        return;
      }
      throw new Error(error.message);
    }
  }

  async convidarGerente(empresaId: string, email: string): Promise<void> {
    if (!this.convitesDisponiveis) throw new Error(ERRO_MIGRACAO_CONVITES);
    const donoId = await this.donoDaEmpresa(empresaId);
    const { error } = await this.db.from('pro_convites').upsert(
      {
        empresa_id: empresaId,
        dono_id: donoId,
        email: email.trim().toLowerCase(),
        papel: 'gerente',
      },
      { onConflict: 'empresa_id,email' },
    );
    if (error) {
      if (ehFaltaMigracao(error)) {
        this.convitesDisponiveis = false;
        throw new Error(ERRO_MIGRACAO_CONVITES);
      }
      throw new Error(error.message);
    }
  }

  async removerConvite(id: string): Promise<void> {
    if (!this.convitesDisponiveis) throw new Error(ERRO_MIGRACAO_CONVITES);
    const { error } = await this.db.from('pro_convites').delete().eq('id', id);
    if (error) {
      if (ehFaltaMigracao(error)) {
        this.convitesDisponiveis = false;
        throw new Error(ERRO_MIGRACAO_CONVITES);
      }
      throw new Error(error.message);
    }
  }
}
