// Camada de dados: mesmo contrato para o modo demo (localStorage) e para o
// Supabase (login real). A tela não sabe qual dos dois está por trás.

import { supabase } from './supabase';
import type { Dias, Empresa, Funcionario } from './escala';

export interface Estado {
  empresa: Empresa;
  funcionarios: Funcionario[];
  escalas: Map<string, Dias>; // funcionario_id -> dias do mês carregado
}

export interface Repositorio {
  readonly demo: boolean;
  carregar(ano: number, mes: number): Promise<Estado>;
  salvarNomeEmpresa(empresaId: string, nome: string): Promise<void>;
  criarFuncionario(empresaId: string, nome: string, cargo: string, ordem: number): Promise<Funcionario>;
  atualizarFuncionario(id: string, nome: string, cargo: string): Promise<void>;
  apagarFuncionario(id: string): Promise<void>;
  salvarEscala(empresaId: string, funcionarioId: string, ano: number, mes: number, dias: Dias): Promise<void>;
}

// ---------------------------------------------------------------------------
// Modo demo: tudo no navegador, com equipe de exemplo claramente fictícia.
// ---------------------------------------------------------------------------

const CHAVE_DEMO = 'escala-pro-demo-v1';

interface DemoSalvo {
  empresa: Empresa;
  funcionarios: Funcionario[];
  escalas: Record<string, Dias>; // `${funcionarioId}|${ano}|${mes}`
}

function demoInicial(): DemoSalvo {
  const hoje = new Date();
  const ano = hoje.getFullYear();
  const mes = hoje.getMonth() + 1;
  const funcionarios: Funcionario[] = [
    { id: 'demo-1', nome: 'Ana (exemplo)', cargo: 'Caixa', ordem: 0 },
    { id: 'demo-2', nome: 'Bruno (exemplo)', cargo: 'Atendente', ordem: 1 },
    { id: 'demo-3', nome: 'Carla (exemplo)', cargo: 'Estoquista', ordem: 2 },
    { id: 'demo-4', nome: 'Diego (exemplo)', cargo: 'Entregador', ordem: 3 },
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
  return { empresa: { id: 'demo-empresa', nome: 'Minha loja (demo)' }, funcionarios, escalas };
}

export class RepositorioDemo implements Repositorio {
  readonly demo = true;
  private dados: DemoSalvo;

  constructor() {
    try {
      const bruto = localStorage.getItem(CHAVE_DEMO);
      this.dados = bruto ? (JSON.parse(bruto) as DemoSalvo) : demoInicial();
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

  async carregar(ano: number, mes: number): Promise<Estado> {
    const escalas = new Map<string, Dias>();
    for (const f of this.dados.funcionarios) {
      const dias = this.dados.escalas[`${f.id}|${ano}|${mes}`];
      if (dias) escalas.set(f.id, { ...dias });
    }
    return {
      empresa: { ...this.dados.empresa },
      funcionarios: this.dados.funcionarios.map((f) => ({ ...f })),
      escalas,
    };
  }

  async salvarNomeEmpresa(_empresaId: string, nome: string): Promise<void> {
    this.dados.empresa.nome = nome;
    this.persistir();
  }

  async criarFuncionario(_empresaId: string, nome: string, cargo: string, ordem: number): Promise<Funcionario> {
    const f: Funcionario = { id: `demo-${Date.now()}`, nome, cargo, ordem };
    this.dados.funcionarios.push(f);
    this.persistir();
    return { ...f };
  }

  async atualizarFuncionario(id: string, nome: string, cargo: string): Promise<void> {
    const f = this.dados.funcionarios.find((x) => x.id === id);
    if (f) {
      f.nome = nome;
      f.cargo = cargo;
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
}

// ---------------------------------------------------------------------------
// Supabase: tabelas pro_empresas / pro_funcionarios / pro_escalas com RLS
// por dono (ver supabase/migrations/20261218000000_escala_pro.sql).
// ---------------------------------------------------------------------------

export class RepositorioSupabase implements Repositorio {
  readonly demo = false;

  constructor(private donoId: string) {}

  private get db() {
    if (!supabase) throw new Error('Supabase não configurado');
    return supabase;
  }

  async carregar(ano: number, mes: number): Promise<Estado> {
    const { data: empresas, error: erroEmpresa } = await this.db
      .from('pro_empresas')
      .select('id, nome')
      .eq('dono_id', this.donoId)
      .order('created_at', { ascending: true })
      .limit(1);
    if (erroEmpresa) throw new Error(erroEmpresa.message);

    let empresa = empresas?.[0] as Empresa | undefined;
    if (!empresa) {
      const { data, error } = await this.db
        .from('pro_empresas')
        .insert({ dono_id: this.donoId, nome: 'Minha loja' })
        .select('id, nome')
        .single();
      if (error) throw new Error(error.message);
      empresa = data as Empresa;
    }

    const { data: funcionarios, error: erroFunc } = await this.db
      .from('pro_funcionarios')
      .select('id, nome, cargo, ordem')
      .eq('empresa_id', empresa.id)
      .order('ordem', { ascending: true })
      .order('created_at', { ascending: true });
    if (erroFunc) throw new Error(erroFunc.message);

    const { data: linhas, error: erroEscalas } = await this.db
      .from('pro_escalas')
      .select('funcionario_id, dias')
      .eq('empresa_id', empresa.id)
      .eq('ano', ano)
      .eq('mes', mes);
    if (erroEscalas) throw new Error(erroEscalas.message);

    const escalas = new Map<string, Dias>();
    for (const linha of linhas ?? []) {
      escalas.set(linha.funcionario_id as string, (linha.dias ?? {}) as Dias);
    }

    return {
      empresa,
      funcionarios: (funcionarios ?? []) as Funcionario[],
      escalas,
    };
  }

  async salvarNomeEmpresa(empresaId: string, nome: string): Promise<void> {
    const { error } = await this.db.from('pro_empresas').update({ nome }).eq('id', empresaId);
    if (error) throw new Error(error.message);
  }

  async criarFuncionario(empresaId: string, nome: string, cargo: string, ordem: number): Promise<Funcionario> {
    const { data, error } = await this.db
      .from('pro_funcionarios')
      .insert({ empresa_id: empresaId, dono_id: this.donoId, nome, cargo, ordem })
      .select('id, nome, cargo, ordem')
      .single();
    if (error) throw new Error(error.message);
    return data as Funcionario;
  }

  async atualizarFuncionario(id: string, nome: string, cargo: string): Promise<void> {
    const { error } = await this.db.from('pro_funcionarios').update({ nome, cargo }).eq('id', id);
    if (error) throw new Error(error.message);
  }

  async apagarFuncionario(id: string): Promise<void> {
    const { error } = await this.db.from('pro_funcionarios').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }

  async salvarEscala(empresaId: string, funcionarioId: string, ano: number, mes: number, dias: Dias): Promise<void> {
    const { error } = await this.db.from('pro_escalas').upsert(
      {
        empresa_id: empresaId,
        funcionario_id: funcionarioId,
        dono_id: this.donoId,
        ano,
        mes,
        dias,
      },
      { onConflict: 'funcionario_id,ano,mes' },
    );
    if (error) throw new Error(error.message);
  }
}
