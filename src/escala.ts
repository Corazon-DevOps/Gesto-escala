// Domínio do EscalaPro: turnos, modelos rápidos, resumo e texto de WhatsApp.

export type Turno = 'M' | 'T' | 'N' | 'F';
export type Dias = Record<string, Turno>;

export interface Empresa {
  id: string;
  nome: string;
  donoId?: string;
  cnpj?: string;
  whatsappRh?: string;
  /** Cobertura mínima desejada por setor: { "Caixa": 2 } */
  coberturaMinima?: Record<string, number>;
  papel?: 'dono' | 'gerente';
}

export interface Funcionario {
  id: string;
  nome: string;
  cargo: string;
  ordem: number;
  setor?: string;
  whatsapp?: string;
  /** Carga semanal contratada (h) — base das horas extras estimadas. */
  cargaSemanal?: number;
  /** Saldo de banco de horas lançado pelo gestor (h, pode ser negativo). */
  bancoHoras?: number;
}

export interface RegistroHistorico {
  id: string;
  tipo: string;
  descricao: string;
  criadoEm: string;
}

export interface Convite {
  id: string;
  email: string;
  papel: string;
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

// ---------------------------------------------------------------------------
// Premium: feriados, regras automáticas, relatório e escala individual.
// Alertas são de planejamento (descanso/jornada) — não substituem orientação
// trabalhista nem garantem conformidade legal.
// ---------------------------------------------------------------------------

function domingoDePascoa(ano: number): Date {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(ano, mes - 1, dia);
}

function deslocar(data: Date, dias: number): Date {
  const d = new Date(data); d.setDate(d.getDate() + dias); return d;
}

/** Feriados nacionais do ano: chave "mes-dia" -> nome. */
export function feriadosNacionais(ano: number): Map<string, string> {
  const pascoa = domingoDePascoa(ano);
  const lista: [Date, string][] = [
    [new Date(ano, 0, 1), 'Confraternização Universal'],
    [deslocar(pascoa, -48), 'Carnaval (segunda)'],
    [deslocar(pascoa, -47), 'Carnaval (terça)'],
    [deslocar(pascoa, -2), 'Sexta-feira Santa'],
    [new Date(ano, 3, 21), 'Tiradentes'],
    [new Date(ano, 4, 1), 'Dia do Trabalhador'],
    [deslocar(pascoa, 60), 'Corpus Christi'],
    [new Date(ano, 8, 7), 'Independência'],
    [new Date(ano, 9, 12), 'Nossa Senhora Aparecida'],
    [new Date(ano, 10, 2), 'Finados'],
    [new Date(ano, 10, 15), 'Proclamação da República'],
    [new Date(ano, 10, 20), 'Consciência Negra'],
    [new Date(ano, 11, 25), 'Natal'],
  ];
  const mapa = new Map<string, string>();
  for (const [d, nome] of lista) mapa.set(`${d.getMonth() + 1}-${d.getDate()}`, nome);
  return mapa;
}

export function feriadoDoDia(ano: number, mes: number, dia: number): string | undefined {
  return feriadosNacionais(ano).get(`${mes}-${dia}`);
}

export interface AlertaRegra {
  nivel: 'critico' | 'atencao';
  titulo: string;
  detalhe: string;
}

// Horários de referência dos turnos para estimar o descanso entre jornadas:
// M 7h–15h, T 15h–23h, N 19h–7h. Descanso < 11h gera alerta.
const FIM_TURNO: Record<string, number> = { M: 15, T: 23, N: 31 }; // N termina 7h do dia seguinte
const INICIO_TURNO: Record<string, number> = { M: 7, T: 15, N: 19 };

export function alertasDeRegras(
  funcionarios: Funcionario[],
  escalas: Map<string, Dias>,
  ano: number,
  mes: number,
  coberturaMinima: Record<string, number> = {},
): AlertaRegra[] {
  const alertas: AlertaRegra[] = [];
  const total = diasNoMes(ano, mes);
  for (const f of funcionarios) {
    const dias = escalas.get(f.id) ?? {};
    let seguidos = 0;
    let maxSeguidos = 0;
    let domingos = 0;
    let domingosFolga = 0;
    for (let dia = 1; dia <= total; dia++) {
      const t = dias[String(dia)];
      const anterior = dias[String(dia - 1)];
      if (t && t !== 'F') {
        seguidos++; maxSeguidos = Math.max(maxSeguidos, seguidos);
        if (anterior && anterior !== 'F') {
          const descanso = 24 + INICIO_TURNO[t] - FIM_TURNO[anterior];
          if (descanso < 11) {
            alertas.push({
              nivel: 'critico',
              titulo: `${f.nome}: descanso curto`,
              detalhe: `Dia ${dia - 1} (${ROTULO_TURNO[anterior]}) → dia ${dia} (${ROTULO_TURNO[t]}): ~${descanso}h entre jornadas (referência mínima de 11h).`,
            });
          }
        }
      } else {
        seguidos = 0;
      }
      if (diaDaSemana(ano, mes, dia) === 0 && t) {
        domingos++;
        if (t === 'F') domingosFolga++;
      }
    }
    if (maxSeguidos > 6) {
      alertas.push({
        nivel: 'atencao',
        titulo: `${f.nome}: ${maxSeguidos} dias seguidos`,
        detalhe: 'Sequência acima de 6 dias sem folga no mês. Confira a folga semanal.',
      });
    }
    if (domingos >= 3 && domingosFolga === 0) {
      alertas.push({
        nivel: 'atencao',
        titulo: `${f.nome}: nenhum domingo de folga`,
        detalhe: `Trabalha todos os ${domingos} domingos definidos do mês.`,
      });
    }
  }
  // Cobertura mínima por setor
  const setores = [...new Set(funcionarios.map((f) => f.setor || 'Geral'))];
  for (const setor of setores) {
    const minima = coberturaMinima[setor] ?? 0;
    if (!minima) continue;
    const equipe = funcionarios.filter((f) => (f.setor || 'Geral') === setor);
    const diasAbaixo: number[] = [];
    for (let dia = 1; dia <= total; dia++) {
      const trabalhando = equipe.filter((f) => {
        const t = (escalas.get(f.id) ?? {})[String(dia)];
        return t && t !== 'F';
      }).length;
      if (trabalhando < minima) diasAbaixo.push(dia);
    }
    if (diasAbaixo.length) {
      alertas.push({
        nivel: 'critico',
        titulo: `Setor ${setor} abaixo do mínimo`,
        detalhe: `Mínimo de ${minima} por dia não atingido nos dias ${diasAbaixo.join(', ')}.`,
      });
    }
  }
  return alertas;
}

export interface LinhaRelatorio {
  funcionario: Funcionario;
  resumo: Resumo;
  domingosFolga: number;
  feriadosTrabalhados: number;
  horasExtrasEstimadas: number;
  saldoBancoHoras: number;
}

export function relatorioMensal(
  funcionarios: Funcionario[],
  escalas: Map<string, Dias>,
  ano: number,
  mes: number,
): LinhaRelatorio[] {
  const total = diasNoMes(ano, mes);
  const feriados = feriadosNacionais(ano);
  return funcionarios.map((f) => {
    const dias = escalas.get(f.id) ?? {};
    const resumo = resumir(dias, ano, mes);
    let domingosFolga = 0;
    let feriadosTrabalhados = 0;
    for (let dia = 1; dia <= total; dia++) {
      const t = dias[String(dia)];
      if (!t || t === 'F') {
        if (t === 'F' && diaDaSemana(ano, mes, dia) === 0) domingosFolga++;
        continue;
      }
      if (feriados.has(`${mes}-${dia}`)) feriadosTrabalhados++;
    }
    const carga = f.cargaSemanal ?? 44;
    const metaMes = Math.round((carga / 7) * total);
    const extras = Math.max(0, resumo.horas - metaMes);
    return {
      funcionario: f,
      resumo,
      domingosFolga,
      feriadosTrabalhados,
      horasExtrasEstimadas: extras,
      saldoBancoHoras: (f.bancoHoras ?? 0) + extras,
    };
  });
}

export function relatorioCsv(
  empresa: Empresa,
  funcionarios: Funcionario[],
  escalas: Map<string, Dias>,
  ano: number,
  mes: number,
): string {
  const cab = ['Empresa', 'Mes', 'Funcionario', 'Cargo', 'Setor', 'Dias trabalhados', 'Folgas',
    'Domingos trabalhados', 'Domingos de folga', 'Feriados trabalhados', 'Horas estimadas',
    'Horas extras estimadas', 'Saldo banco de horas (h)', 'Dias sem definir'];
  const linhas = relatorioMensal(funcionarios, escalas, ano, mes).map((l) => [
    empresa.nome, `${MESES[mes - 1]}/${ano}`, l.funcionario.nome, l.funcionario.cargo,
    l.funcionario.setor || 'Geral', l.resumo.trabalhados, l.resumo.folgas,
    l.resumo.domingosTrabalhados, l.domingosFolga, l.feriadosTrabalhados,
    l.resumo.horas, l.horasExtrasEstimadas, l.saldoBancoHoras, l.resumo.indefinidos,
  ]);
  const esc = (v: unknown) => `"${String(v ?? '').replaceAll('"', '""')}"`;
  return '\uFEFF' + [cab, ...linhas].map((l) => l.map(esc).join(';')).join('\r\n');
}

/** Escala individual de um funcionário, pronta para o WhatsApp dele. */
export function textoIndividual(
  empresa: Empresa,
  f: Funcionario,
  dias: Dias,
  ano: number,
  mes: number,
): string {
  const r = resumir(dias, ano, mes);
  const linhas = [
    `*Sua escala de ${MESES[mes - 1]}/${ano} — ${empresa.nome}*`,
    `Olá, ${f.nome.split(' ')[0]}! Segue sua escala:`,
    '',
  ];
  (['M', 'T', 'N'] as Turno[]).forEach((t) => {
    const lista = listaDias(dias, ano, mes, (x) => x === t);
    if (lista !== '—') linhas.push(`${ROTULO_TURNO[t]}: ${lista}`);
  });
  linhas.push(`Folgas: ${listaDias(dias, ano, mes, (x) => x === 'F')}`);
  linhas.push('', `Total: ${r.trabalhados} dias de trabalho · ${r.folgas} folgas · ${r.horas}h estimadas`);
  linhas.push('Qualquer troca, fale com a gerência antes. Obrigado!');
  return linhas.join('\n');
}
