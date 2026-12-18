// Domínio do EscalaPro: turnos, modelos rápidos, resumo e texto de WhatsApp.

export type Turno = 'M' | 'T' | 'N' | 'F';
export type Dias = Record<string, Turno>;

export interface Empresa {
  id: string;
  nome: string;
}

export interface Funcionario {
  id: string;
  nome: string;
  cargo: string;
  ordem: number;
}

export const ROTULO_TURNO: Record<Turno, string> = {
  M: 'Manhã',
  T: 'Tarde',
  N: 'Noite',
  F: 'Folga',
};

/** Horas estimadas por turno (só para o resumo — não é controle de ponto). */
export const HORAS_TURNO: Record<Turno, number> = { M: 8, T: 8, N: 12, F: 0 };

export const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

export const SEMANA_CURTA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']; // dom..sáb
export const SEMANA_NOME = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

export function diasNoMes(ano: number, mes: number): number {
  return new Date(ano, mes, 0).getDate();
}

export function diaDaSemana(ano: number, mes: number, dia: number): number {
  return new Date(ano, mes - 1, dia).getDay();
}

/** Toque na célula alterna: vazio → M → T → N → Folga → vazio. */
export function proximoTurno(atual: Turno | undefined): Turno | undefined {
  if (!atual) return 'M';
  if (atual === 'M') return 'T';
  if (atual === 'T') return 'N';
  if (atual === 'N') return 'F';
  return undefined;
}

export type Modelo = '6x1' | '5x2' | '12x36' | 'comercial';

export const MODELOS: { id: Modelo; nome: string; descricao: string }[] = [
  { id: '6x1', nome: '6x1', descricao: '6 dias de trabalho, 1 de folga (folgas desencontradas na equipe)' },
  { id: '5x2', nome: '5x2', descricao: 'Segunda a sexta, folga sábado e domingo' },
  { id: '12x36', nome: '12x36', descricao: 'Trabalha um dia, folga o outro (turnos desencontrados)' },
  { id: 'comercial', nome: 'Comercial', descricao: 'Segunda a sexta + sábado de manhã, domingo de folga' },
];

/**
 * Gera o mês inteiro a partir de um modelo.
 * `deslocamento` desencontra as folgas entre funcionários (índice na equipe),
 * para a loja não ficar sem ninguém no mesmo dia.
 */
export function aplicarModelo(
  modelo: Modelo,
  turno: Exclude<Turno, 'F'>,
  ano: number,
  mes: number,
  deslocamento: number,
): Dias {
  const total = diasNoMes(ano, mes);
  const dias: Dias = {};
  for (let dia = 1; dia <= total; dia++) {
    const semana = diaDaSemana(ano, mes, dia);
    let valor: Turno = turno;
    if (modelo === '6x1') {
      valor = (dia + deslocamento) % 7 === 0 ? 'F' : turno;
    } else if (modelo === '5x2') {
      valor = semana === 0 || semana === 6 ? 'F' : turno;
    } else if (modelo === '12x36') {
      valor = (dia + deslocamento) % 2 === 0 ? 'F' : turno;
    } else {
      // comercial
      if (semana === 0) valor = 'F';
      else if (semana === 6) valor = 'M';
      else valor = turno;
    }
    dias[String(dia)] = valor;
  }
  return dias;
}

/** Repete o padrão dos dias 1–7 para o restante do mês. */
export function copiarSemana(dias: Dias, ano: number, mes: number): Dias {
  const total = diasNoMes(ano, mes);
  const novo: Dias = { ...dias };
  for (let dia = 8; dia <= total; dia++) {
    const origem = dias[String(((dia - 1) % 7) + 1)];
    if (origem) novo[String(dia)] = origem;
    else delete novo[String(dia)];
  }
  return novo;
}

export interface Resumo {
  trabalhados: number;
  folgas: number;
  domingosTrabalhados: number;
  horas: number;
  indefinidos: number;
}

export function resumir(dias: Dias, ano: number, mes: number): Resumo {
  const total = diasNoMes(ano, mes);
  const r: Resumo = { trabalhados: 0, folgas: 0, domingosTrabalhados: 0, horas: 0, indefinidos: 0 };
  for (let dia = 1; dia <= total; dia++) {
    const t = dias[String(dia)];
    if (!t) {
      r.indefinidos++;
    } else if (t === 'F') {
      r.folgas++;
    } else {
      r.trabalhados++;
      r.horas += HORAS_TURNO[t];
      if (diaDaSemana(ano, mes, dia) === 0) r.domingosTrabalhados++;
    }
  }
  return r;
}

/** Quantas pessoas trabalham em cada dia (cobertura da loja). */
export function cobertura(
  funcionarios: Funcionario[],
  escalas: Map<string, Dias>,
  ano: number,
  mes: number,
): number[] {
  const total = diasNoMes(ano, mes);
  const porDia = new Array<number>(total).fill(0);
  for (const f of funcionarios) {
    const dias = escalas.get(f.id) ?? {};
    for (let dia = 1; dia <= total; dia++) {
      const t = dias[String(dia)];
      if (t && t !== 'F') porDia[dia - 1]++;
    }
  }
  return porDia;
}

function listaDias(dias: Dias, ano: number, mes: number, filtro: (t: Turno) => boolean): string {
  const total = diasNoMes(ano, mes);
  const partes: string[] = [];
  for (let dia = 1; dia <= total; dia++) {
    const t = dias[String(dia)];
    if (t && filtro(t)) partes.push(String(dia).padStart(2, '0'));
  }
  return partes.length ? partes.join(', ') : '—';
}

/** Texto formatado para colar/enviar no grupo do WhatsApp da equipe. */
export function textoWhatsApp(
  empresa: Empresa,
  funcionarios: Funcionario[],
  escalas: Map<string, Dias>,
  ano: number,
  mes: number,
): string {
  const titulo = `*Escala de ${MESES[mes - 1]}/${ano} — ${empresa.nome}*`;
  const blocos = funcionarios.map((f) => {
    const dias = escalas.get(f.id) ?? {};
    const r = resumir(dias, ano, mes);
    const linhas = [`*${f.nome}*${f.cargo ? ` (${f.cargo})` : ''}`];
    (['M', 'T', 'N'] as Turno[]).forEach((t) => {
      const lista = listaDias(dias, ano, mes, (x) => x === t);
      if (lista !== '—') linhas.push(`${ROTULO_TURNO[t]}: ${lista}`);
    });
    linhas.push(`Folgas: ${listaDias(dias, ano, mes, (x) => x === 'F')}`);
    linhas.push(`Total: ${r.trabalhados} dias de trabalho · ${r.folgas} folgas`);
    return linhas.join('\n');
  });
  return [
    titulo,
    '',
    blocos.join('\n\n'),
    '',
    'Qualquer troca, falar com a gerência antes. Obrigado, equipe!',
    '_Feito com EscalaPro_',
  ].join('\n');
}

export function escaparHtml(texto: string): string {
  return texto
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
