import './style.css';
import { configurado, supabase } from './supabase';
import { ativarLanding, htmlLanding } from './landing';
import { marcaHtml } from './logo';
import {
  MESES,
  alertasDeRegras,
  feriadoDoDia,
  relatorioCsv,
  relatorioMensal,
  textoIndividual,
  MODELOS,
  ROTULO_TURNO,
  SEMANA_CURTA,
  aplicarModelo,
  cobertura,
  copiarSemana,
  diaDaSemana,
  diasNoMes,
  escaparHtml,
  proximoTurno,
  resumir,
  textoWhatsApp,
  type Dias,
  type Empresa,
  type Funcionario,
  type Convite,
  type Modelo,
  type RegistroHistorico,
  type Turno,
} from './escala';
import { RepositorioDemo, RepositorioSupabase, type DadosEmpresa, type Repositorio } from './dados';

const raiz = document.querySelector<HTMLDivElement>('#app') as HTMLDivElement;

const hoje = new Date();
let repo: Repositorio | null = null;
let emailLogado = '';
let empresa: Empresa = { id: '', nome: 'Minha loja' };
let empresas: Empresa[] = [];
let historico: RegistroHistorico[] = [];
let convites: Convite[] = [];
let selecaoTrocaA = '';
let selecaoTrocaB = '';
let funcionarios: Funcionario[] = [];
let escalas = new Map<string, Dias>();
let ano = hoje.getFullYear();
let mes = hoje.getMonth() + 1;
let editandoId: string | null = null;
let menuFuncId: string | null = null;
// Seleção dos dropdowns customizados (persiste entre renderizações).
let selecaoModelo: Modelo = '6x1';
let selecaoTurno: Exclude<Turno, 'F'> = 'M';
let selecaoAlvo = 'todos';
let dropdownAberto: string | null = null;
let focoAposRender: string | null = null;
let painelAnimadoChave = '';
let statusSalvar = '';
const timersSalvar = new Map<string, ReturnType<typeof setTimeout>>();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}

// ---------------------------------------------------------------------------
// Roteamento por hash: #/ = landing, #/app = aplicativo.
// Âncoras da landing (#preco etc.) só rolam a página.
// ---------------------------------------------------------------------------

function rota(): void {
  const hash = window.location.hash;
  if (hash.startsWith('#/app')) {
    void abrirApp();
  } else if (hash === '' || hash === '#/' || hash === '#') {
    repo = null;
    raiz.innerHTML = htmlLanding();
    ativarLanding();
    window.scrollTo(0, 0);
  } else {
    if (!raiz.querySelector('.landing')) { raiz.innerHTML = htmlLanding(); ativarLanding(); }
    document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' });
  }
}

// Links diretos /entrar e /cadastro (favorito, compartilhamento): o fallback
// de SPA da Vercel entrega este HTML, e aqui caímos já na tela certa do app.
let modoLoginInicial: 'entrar' | 'cadastrar' = 'entrar';
const caminhoInicial = window.location.pathname.replace(/\/+$/, '');
if (caminhoInicial === '/entrar' || caminhoInicial === '/cadastro') {
  modoLoginInicial = caminhoInicial === '/cadastro' ? 'cadastrar' : 'entrar';
  window.history.replaceState(null, '', '/#/app');
}

window.addEventListener('hashchange', rota);
rota();

// ---------------------------------------------------------------------------
// Entrada no app: login Supabase quando configurado; demo local caso
// contrário (ou quando a pessoa escolhe experimentar sem conta).
// ---------------------------------------------------------------------------

async function abrirApp(forcarDemo = false): Promise<void> {
  if (repo && !forcarDemo) {
    await carregarMes();
    renderApp();
    return;
  }
  if (forcarDemo || !configurado || !supabase) {
    repo = new RepositorioDemo();
    emailLogado = '';
    await carregarMes();
    renderApp();
    return;
  }
  raiz.innerHTML = '<main class="tela-simples"><p class="carregando">Abrindo o EscalaPro…</p></main>';
  const { data } = await supabase.auth.getSession();
  if (data.session?.user) {
    emailLogado = data.session.user.email ?? '';
    const meta = data.session.user.user_metadata ?? {};
    let pendente: DadosEmpresa | null = null;
    try {
      const bruto = localStorage.getItem('escala-pro-cadastro-pendente');
      if (bruto) pendente = JSON.parse(bruto) as DadosEmpresa;
    } catch { pendente = null; }
    const perfil: DadosEmpresa | null = meta.empresa_nome
      ? { nome: String(meta.empresa_nome), cnpj: String(meta.cnpj ?? ''), whatsappRh: String(meta.whatsapp_rh ?? '') }
      : pendente;
    repo = new RepositorioSupabase(data.session.user.id, perfil);
    try {
      await carregarMes();
      renderApp();
    } catch (erro) {
      renderErro(erro);
    }
  } else {
    renderLogin('', modoLoginInicial);
  }
}

function renderErro(erro: unknown): void {
  const mensagem = erro instanceof Error ? erro.message : String(erro);
  raiz.innerHTML = `
    <main class="tela-simples">
      <div class="cartao-login">
        <h1>Não consegui abrir sua escala</h1>
        <p>Detalhe técnico: ${escaparHtml(mensagem)}</p>
        <p>Se você acabou de publicar, confira se a migração do banco foi executada no Supabase (passo a passo no README do projeto).</p>
        <button class="botao botao-primario botao-largo" id="tentar-demo">Experimentar em modo demo</button>
        <p class="login-nota"><a href="#/">Voltar para a página inicial</a></p>
      </div>
    </main>`;
  raiz.querySelector('#tentar-demo')?.addEventListener('click', () => void abrirApp(true));
}

// Máscaras e validação leve do cadastro (CNPJ opcional, WhatsApp do RH).
function mascaraCnpj(valor: string): string {
  const d = valor.replace(/\D/g, '').slice(0, 14);
  return d
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2');
}

function cnpjValido(valor: string): boolean {
  const d = valor.replace(/\D/g, '');
  if (!d) return true; // opcional
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const digito = (base: string, pesos: number[]): number => {
    const soma = base.split('').reduce((a, n, i) => a + Number(n) * pesos[i], 0);
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  const p1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const p2 = [6, ...p1];
  return digito(d.slice(0, 12), p1) === Number(d[12])
    && digito(d.slice(0, 13), p2) === Number(d[13]);
}

function mascaraWhatsapp(valor: string): string {
  const d = valor.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '').slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

function renderLogin(mensagem = '', modo: 'entrar' | 'cadastrar' = 'entrar'): void {
  const cadastro = modo === 'cadastrar';
  raiz.innerHTML = `
  <main class="tela-simples">
    <div class="cartao-login ${cadastro ? 'cartao-cadastro' : ''}">
      <a class="marca" href="#/">${marcaHtml()}</a>
      <p class="login-selo">${cadastro ? 'Piloto fundador · grátis para começar' : 'Área do gestor'}</p>
      <h1>${cadastro ? 'Crie a conta da sua empresa' : 'Entrar na sua loja'}</h1>
      <p class="login-sub">${cadastro
        ? 'Em menos de um minuto sua equipe ganha escala profissional: alertas, banco de horas e relatório do mês.'
        : 'Acesse a escala da sua equipe de qualquer aparelho.'}</p>
      ${mensagem ? `<p class="aviso" role="alert">${escaparHtml(mensagem)}</p>` : ''}
      <form id="form-login">
        ${cadastro ? `
        <label>Nome da empresa
          <input type="text" name="empresa" required maxlength="80" autocomplete="organization" placeholder="Ex.: Mercado Boa Praça" />
        </label>
        <div class="form-dupla">
          <label>CNPJ <small>(opcional)</small>
            <input type="text" name="cnpj" inputmode="numeric" autocomplete="off" placeholder="00.000.000/0001-00" />
          </label>
          <label>WhatsApp do RH
            <input type="tel" name="whatsapp" required inputmode="tel" autocomplete="tel" placeholder="(21) 99999-9999" />
          </label>
        </div>
        <p class="login-nota login-nota-esquerda">O WhatsApp do RH fica salvo no perfil da empresa para automações futuras (avisos de escala e troca de turno). Nada é enviado sem você pedir.</p>` : ''}
        <label>E-mail<input type="email" name="email" required autocomplete="email" placeholder="voce@sualoja.com.br" /></label>
        <label>Senha<input type="password" name="senha" required minlength="6" autocomplete="${cadastro ? 'new-password' : 'current-password'}" placeholder="Mínimo de 6 caracteres" /></label>
        <button class="botao botao-primario botao-largo" type="submit">${cadastro ? 'Criar conta e montar minha escala' : 'Entrar'}</button>
      </form>
      <p class="login-nota">
        ${cadastro
          ? 'Já tem conta? <button class="link-botao" id="trocar-modo">Entrar</button>'
          : 'Ainda não tem conta? <button class="link-botao" id="trocar-modo">Criar conta grátis</button>'}
      </p>
      <div class="divisor"><span>ou</span></div>
      <button class="botao botao-claro botao-largo" id="entrar-demo">Experimentar sem conta (demo)</button>
      <p class="login-nota">Na demo, os dados ficam só neste navegador.</p>
    </div>
  </main>`;

  raiz.querySelector('#trocar-modo')?.addEventListener('click', () =>
    renderLogin('', cadastro ? 'entrar' : 'cadastrar'),
  );
  raiz.querySelector('#entrar-demo')?.addEventListener('click', () => void abrirApp(true));
  const campoCnpj = raiz.querySelector<HTMLInputElement>('input[name=cnpj]');
  campoCnpj?.addEventListener('input', () => { campoCnpj.value = mascaraCnpj(campoCnpj.value); });
  const campoWhats = raiz.querySelector<HTMLInputElement>('input[name=whatsapp]');
  campoWhats?.addEventListener('input', () => { campoWhats.value = mascaraWhatsapp(campoWhats.value); });
  raiz.querySelector<HTMLFormElement>('#form-login')?.addEventListener('submit', (evento) => {
    evento.preventDefault();
    void enviarLogin(evento.currentTarget as HTMLFormElement, modo);
  });
}

async function enviarLogin(form: HTMLFormElement, modo: 'entrar' | 'cadastrar'): Promise<void> {
  if (!supabase) return;
  const dados = new FormData(form);
  const email = String(dados.get('email') ?? '').trim();
  const senha = String(dados.get('senha') ?? '');
  const perfil: DadosEmpresa = {
    nome: String(dados.get('empresa') ?? '').trim(),
    cnpj: mascaraCnpj(String(dados.get('cnpj') ?? '')),
    whatsappRh: mascaraWhatsapp(String(dados.get('whatsapp') ?? '')),
  };
  if (modo === 'cadastrar') {
    if (!perfil.nome) { renderLogin('Informe o nome da empresa para criar a conta.', modo); return; }
    if (!cnpjValido(perfil.cnpj)) { renderLogin('Esse CNPJ parece inválido. Confira os números ou deixe o campo vazio.', modo); return; }
    if (perfil.whatsappRh.replace(/\D/g, '').length < 10) {
      renderLogin('Informe o WhatsApp do RH com DDD, ex.: (21) 99999-9999.', modo);
      return;
    }
  }
  const botao = form.querySelector('button[type=submit]') as HTMLButtonElement;
  botao.disabled = true;
  botao.textContent = 'Aguarde…';
  try {
    if (modo === 'cadastrar') {
      try { localStorage.setItem('escala-pro-cadastro-pendente', JSON.stringify(perfil)); } catch { /* segue */ }
      const { data, error } = await supabase.auth.signUp({
        email,
        password: senha,
        options: {
          data: { empresa_nome: perfil.nome, cnpj: perfil.cnpj, whatsapp_rh: perfil.whatsappRh },
        },
      });
      if (error) throw error;
      if (!data.session) {
        renderLogin('Conta criada! Confirme o e-mail que enviamos e depois entre por aqui — os dados da empresa já ficaram guardados.', 'entrar');
        return;
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
      if (error) throw error;
    }
    repo = null;
    empresa = { id: '', nome: 'Minha loja' };
    await abrirApp();
  } catch (erro) {
    const bruto = erro instanceof Error ? erro.message : String(erro);
    const amigavel = bruto.includes('Invalid login credentials')
      ? 'E-mail ou senha incorretos. Confira e tente de novo.'
      : bruto.includes('already registered')
        ? 'Este e-mail já tem conta. Use a opção Entrar.'
        : bruto;
    renderLogin(amigavel, modo);
  }
}

async function carregarMes(): Promise<void> {
  if (!repo) return;
  const estado = await repo.carregar(ano, mes, empresa.id || undefined);
  empresas = estado.empresas;
  empresa = estado.empresa;
  funcionarios = estado.funcionarios;
  escalas = estado.escalas;
  historico = estado.historico;
  convites = estado.convites;
}

async function registrar(tipo: string, descricao: string): Promise<void> {
  if (!repo || !empresa.id) return;
  historico = [{
    id: `local-${Date.now()}`, tipo, descricao, criadoEm: new Date().toISOString(),
  }, ...historico].slice(0, 30);
  try { await repo.registrar(empresa.id, tipo, descricao); } catch { /* histórico é apoio */ }
}

// ---------------------------------------------------------------------------
// Tela do app
// ---------------------------------------------------------------------------

// Nome compacto para a coluna fixa no celular: primeiro nome + inicial do
// último sobrenome ("Ana (exemplo)" vira "Ana"; "Maria Silva" vira "Maria S.").
function nomeCurto(nome: string): string {
  const limpo = nome.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
  const partes = limpo.split(/\s+/).filter(Boolean);
  if (partes.length <= 1) return limpo || nome;
  return `${partes[0]} ${partes[partes.length - 1][0].toUpperCase()}.`;
}


// ---------------------------------------------------------------------------
// Dropdown customizado (substitui o <select> nativo, feio no Android):
// botão elegante + menu com descrição, check na opção e teclado completo.
// ---------------------------------------------------------------------------

interface OpcaoDropdown {
  valor: string;
  titulo: string;
  descricao: string;
  selo?: string;
}

function dropdownHtml(id: string, rotulo: string, valorAtual: string, opcoes: OpcaoDropdown[]): string {
  const atual = opcoes.find((o) => o.valor === valorAtual) ?? opcoes[0];
  const aberto = dropdownAberto === id;
  const itens = opcoes
    .map((o) => {
      const selecionada = o.valor === atual.valor;
      return `<button type="button" role="option" aria-selected="${selecionada}" tabindex="-1"
        class="dropdown-opcao ${selecionada ? 'selecionada' : ''}"
        data-dropdown="${id}" data-valor="${escaparHtml(o.valor)}">
        <span class="dropdown-opcao-textos">
          <strong>${escaparHtml(o.titulo)}${o.selo ? ` <em class="dropdown-selo">${escaparHtml(o.selo)}</em>` : ''}</strong>
          <small>${escaparHtml(o.descricao)}</small>
        </span>
        <span class="dropdown-check" aria-hidden="true">${selecionada ? '✓' : ''}</span>
      </button>`;
    })
    .join('');
  return `<div class="campo-dropdown">
    <span class="campo-rotulo" id="rotulo-${id}">${rotulo}</span>
    <div class="dropdown ${aberto ? 'aberto' : ''}">
      <button type="button" class="dropdown-botao" id="botao-${id}"
        aria-haspopup="listbox" aria-expanded="${aberto}" aria-labelledby="rotulo-${id} botao-${id}"
        data-abrir-dropdown="${id}">
        <span class="dropdown-atual">
          <strong>${escaparHtml(atual.titulo)}</strong>
          <small>${escaparHtml(atual.descricao)}</small>
        </span>
        <span class="dropdown-seta" aria-hidden="true">▾</span>
      </button>
      ${aberto ? `<div class="dropdown-fundo" data-fechar-dropdown></div>
      <div class="dropdown-menu" role="listbox" aria-labelledby="rotulo-${id}">${itens}</div>` : ''}
    </div>
  </div>`;
}

function opcoesModelo(): OpcaoDropdown[] {
  return MODELOS.map((m) => ({ valor: m.id, titulo: m.nome, descricao: m.descricao }));
}

function opcoesTurno(): OpcaoDropdown[] {
  return [
    { valor: 'M', titulo: 'Manhã', descricao: 'Turno da manhã · 8h estimadas', selo: 'M' },
    { valor: 'T', titulo: 'Tarde', descricao: 'Turno da tarde · 8h estimadas', selo: 'T' },
    { valor: 'N', titulo: 'Noite', descricao: 'Turno da noite · 12h estimadas', selo: 'N' },
  ];
}

function opcoesAlvo(): OpcaoDropdown[] {
  return [
    { valor: 'todos', titulo: 'Equipe toda', descricao: 'Aplica o modelo em todo mundo, folgas desencontradas quando o modelo permite' },
    ...funcionarios.map((f) => ({
      valor: f.id,
      titulo: f.nome,
      descricao: f.cargo ? `Só ${nomeCurto(f.nome)} · ${f.cargo}` : `Só ${nomeCurto(f.nome)}`,
    })),
  ];
}

// ---------------------------------------------------------------------------
// Painel do gestor: tudo calculado da escala real (ou demo), nada inventado.
// ---------------------------------------------------------------------------

function painelGestorHtml(cob: number[], ehMesAtual: boolean): string {
  const total = diasNoMes(ano, mes);
  const diaRef = ehMesAtual ? hoje.getDate() : 1;
  const rotuloRef = ehMesAtual ? 'hoje' : 'no dia 1';
  let trabalhandoRef = 0;
  let folgaRef = 0;
  let indefinidosMes = 0;
  let horasMes = 0;
  for (const f of funcionarios) {
    const dias = escalas.get(f.id) ?? {};
    const t = dias[String(diaRef)];
    if (t === 'F') folgaRef++;
    else if (t) trabalhandoRef++;
    const r = resumir(dias, ano, mes);
    indefinidosMes += r.indefinidos;
    horasMes += r.horas;
  }
  const diasSemCobertura = funcionarios.length ? cob.filter((c) => c === 0).length : 0;
  const coberturaMedia = funcionarios.length
    ? (cob.reduce((a, b) => a + b, 0) / total).toFixed(1).replace('.', ',')
    : '0';
  const hora = hoje.getHours();
  const saudacao = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
  const dataRef = ehMesAtual
    ? hoje.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
    : `${MESES[mes - 1]} de ${ano}`;

  const kpis: { valor: number; rotulo: string; detalhe: string; alerta?: boolean }[] = [
    { valor: funcionarios.length, rotulo: 'Funcionários', detalhe: funcionarios.length === 1 ? 'na equipe' : 'na equipe' },
    { valor: trabalhandoRef, rotulo: `Trabalhando ${rotuloRef}`, detalhe: `de ${funcionarios.length} na equipe` },
    { valor: folgaRef, rotulo: `De folga ${rotuloRef}`, detalhe: ehMesAtual ? 'descansando hoje' : 'no primeiro dia do mês' },
    {
      valor: diasSemCobertura,
      rotulo: 'Dias sem cobertura',
      detalhe: diasSemCobertura ? 'loja sem ninguém — atenção' : 'nenhum dia descoberto',
      alerta: diasSemCobertura > 0,
    },
    { valor: horasMes, rotulo: 'Horas estimadas', detalhe: `no mês · média ${coberturaMedia}/dia` },
  ];
  const kpisHtml = kpis
    .map(
      (k) => `<div class="kpi ${k.alerta ? 'kpi-alerta' : ''}">
        <strong data-contador="${k.valor}">0</strong>
        <span>${k.rotulo}</span>
        <small>${k.detalhe}</small>
      </div>`,
    )
    .join('');

  // Mini calendário com cobertura por dia.
  const primeiroSemana = diaDaSemana(ano, mes, 1);
  const vazios = Array.from({ length: primeiroSemana }, () => '<span class="mini-dia mini-dia-vazio"></span>').join('');
  const miniDias = cob
    .map((c, i) => {
      const dia = i + 1;
      const nivel = !funcionarios.length ? 'neutro' : c === 0 ? 'zero' : c === 1 ? 'baixa' : 'boa';
      const ehHoje = ehMesAtual && dia === hoje.getDate();
      return `<span class="mini-dia cobertura-${nivel} ${ehHoje ? 'mini-dia-hoje' : ''}"
        title="Dia ${dia}: ${c} trabalhando">
        <strong>${dia}</strong><small>${funcionarios.length ? c : '·'}</small>
      </span>`;
    })
    .join('');

  // Gráfico de barras da cobertura diária.
  const maxCob = Math.max(1, ...cob);
  const barras = cob
    .map((c, i) => {
      const altura = Math.max(6, Math.round((c / maxCob) * 100));
      const nivel = !funcionarios.length ? 'neutro' : c === 0 ? 'zero' : c === 1 ? 'baixa' : 'boa';
      return `<span class="barra-wrap" title="Dia ${i + 1}: ${c} trabalhando">
        <span class="barra barra-${nivel}" style="height:${altura}%"></span>
        <small>${(i + 1) % 5 === 1 || i === 0 ? i + 1 : ''}</small>
      </span>`;
    })
    .join('');

  // Alertas: próximos dias críticos a partir de hoje (ou do dia 1).
  const alertas: string[] = [];
  if (funcionarios.length) {
    for (let dia = diaRef; dia <= total && alertas.length < 5; dia++) {
      const c = cob[dia - 1];
      const indefinidosDia = funcionarios.filter((f) => !(escalas.get(f.id) ?? {})[String(dia)]).length;
      const quando = ehMesAtual && dia === hoje.getDate() ? 'Hoje' : `Dia ${dia}`;
      const semana = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][diaDaSemana(ano, mes, dia)];
      if (c === 0) {
        alertas.push(`<li class="alerta-critico"><strong>${quando} (${semana})</strong><span>Ninguém escalado — loja descoberta</span></li>`);
      } else if (c === 1 && funcionarios.length > 2) {
        alertas.push(`<li class="alerta-atencao"><strong>${quando} (${semana})</strong><span>Só 1 pessoa trabalhando</span></li>`);
      } else if (indefinidosDia > 0 && dia <= diaRef + 6) {
        alertas.push(`<li class="alerta-atencao"><strong>${quando} (${semana})</strong><span>${indefinidosDia} sem turno definido</span></li>`);
      }
    }
  }
  const alertasHtml = !funcionarios.length
    ? '<p class="painel-vazio">Cadastre a equipe para o painel mostrar cobertura e alertas do mês.</p>'
    : alertas.length
      ? `<ul class="alertas">${alertas.join('')}</ul>`
      : '<p class="painel-ok">✓ Nenhum dia crítico nos próximos dias. Cobertura saudável.</p>';

  return `
  <section class="painel-gestor nao-imprimir" aria-label="Painel do gestor">
    <div class="gestor-topo">
      <div class="gestor-saudacao">
        <p class="gestor-sobretitulo">${saudacao} · ${escaparHtml(dataRef)}</p>
        <h2>${escaparHtml(empresa.nome)} em números</h2>
        <p class="gestor-sub">${indefinidosMes
          ? `${indefinidosMes} ${indefinidosMes === 1 ? 'dia sem turno definido' : 'dias sem turno definido'} em ${MESES[mes - 1]}.`
          : `Escala de ${MESES[mes - 1]} toda definida.`}</p>
      </div>
      <div class="gestor-acoes">
        <button type="button" class="acao-rapida" data-acao="modelo">Aplicar modelo</button>
        <button type="button" class="acao-rapida" data-acao="funcionario">+ Funcionário</button>
        <button type="button" class="acao-rapida acao-whatsapp" data-acao="whatsapp">WhatsApp</button>
        <button type="button" class="acao-rapida" data-acao="imprimir">Imprimir</button>
      </div>
    </div>
    <div class="kpis">${kpisHtml}</div>
    <div class="gestor-grade">
      <div class="gestor-cartao">
        <h3>${MESES[mes - 1]} · cobertura por dia</h3>
        <div class="mini-calendario">
          ${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d) => `<span class="mini-semana">${d}</span>`).join('')}
          ${vazios}${miniDias}
        </div>
        <p class="gestor-legenda"><i class="ponto-cob cobertura-boa"></i> 2+ trabalhando
          <i class="ponto-cob cobertura-baixa"></i> só 1
          <i class="ponto-cob cobertura-zero"></i> ninguém</p>
      </div>
      <div class="gestor-coluna">
        <div class="gestor-cartao">
          <h3>Próximos dias que pedem atenção</h3>
          ${alertasHtml}
        </div>
        <div class="gestor-cartao">
          <h3>Cobertura do mês</h3>
          <div class="grafico-cobertura" role="img" aria-label="Gráfico de quantas pessoas trabalham em cada dia de ${MESES[mes - 1]}">${barras}</div>
        </div>
      </div>
    </div>
  </section>`;
}

function animarContadores(): void {
  const chave = `${ano}-${mes}-${funcionarios.length}`;
  const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  raiz.querySelectorAll<HTMLElement>('[data-contador]').forEach((el) => {
    const alvo = Number(el.dataset.contador ?? 0);
    if (reduzido || painelAnimadoChave === chave) {
      el.textContent = String(alvo);
      return;
    }
    const inicio = performance.now();
    const duracao = 750;
    const passo = (agora: number): void => {
      const t = Math.min(1, (agora - inicio) / duracao);
      el.textContent = String(Math.round(alvo * (1 - Math.pow(1 - t, 3))));
      if (t < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  });
  painelAnimadoChave = chave;
}


// ---------------------------------------------------------------------------
// Premium: unidades, alertas de regras, ferramentas e histórico.
// ---------------------------------------------------------------------------

function opcoesUnidade(): OpcaoDropdown[] {
  return empresas.map((e) => ({
    valor: e.id,
    titulo: e.nome,
    descricao: e.papel === 'gerente' ? 'Você é gerente convidado nesta unidade' : 'Unidade da sua empresa',
    selo: e.id === empresa.id ? 'atual' : undefined,
  }));
}

function opcoesFuncionario(descricao: string): OpcaoDropdown[] {
  return funcionarios.map((f) => ({
    valor: f.id,
    titulo: f.nome,
    descricao: `${descricao}${f.setor ? ` · ${f.setor}` : ''}${f.cargo ? ` · ${f.cargo}` : ''}`,
  }));
}

function alertasHtml(): string {
  if (!funcionarios.length) return '';
  const alertas = alertasDeRegras(funcionarios, escalas, ano, mes, empresa.coberturaMinima ?? {});
  const itens = alertas.slice(0, 12).map((a) => `
    <li class="regra-alerta regra-${a.nivel}">
      <strong>${a.nivel === 'critico' ? '🔴' : '🟠'} ${escaparHtml(a.titulo)}</strong>
      <span>${escaparHtml(a.detalhe)}</span>
    </li>`).join('');
  return `
  <section class="painel painel-regras nao-imprimir" aria-label="Alertas automáticos da escala">
    <div class="painel-cabecalho">
      <h2>Alertas automáticos</h2>
      <span class="selo selo-premium">Premium</span>
    </div>
    ${alertas.length
      ? `<ul class="regras-lista">${itens}</ul>${alertas.length > 12 ? `<p class="painel-dica">E mais ${alertas.length - 12} alerta(s) no mês.</p>` : ''}`
      : '<p class="painel-ok">✓ Nenhum alerta: descanso entre turnos, sequências, domingos e cobertura por setor dentro do esperado.</p>'}
    <p class="painel-dica">Conferência de planejamento (descanso de 11h entre jornadas, máximo de 6 dias seguidos, domingo de folga e cobertura mínima por setor). Não substitui orientação trabalhista.</p>
  </section>`;
}

function premiumHtml(): string {
  const setores = [...new Set(funcionarios.map((f) => f.setor || 'Geral'))].sort();
  const coberturaInputs = setores.map((setor) => `
    <label class="cobertura-campo">${escaparHtml(setor)}
      <input type="number" min="0" max="50" step="1" name="cob-${escaparHtml(setor)}"
        value="${empresa.coberturaMinima?.[setor] ?? 0}" aria-label="Cobertura mínima do setor ${escaparHtml(setor)}" />
    </label>`).join('');
  const convitesHtml = convites.length
    ? `<ul class="convites-lista">${convites.map((c) => `
        <li><span>${escaparHtml(c.email)} <small>· gerente</small></span>
        <button type="button" class="link-botao" data-remover-convite="${c.id}">remover</button></li>`).join('')}</ul>`
    : '<p class="painel-dica">Nenhum gerente convidado ainda. Convide pelo e-mail: a pessoa cria a conta com esse e-mail e passa a ver esta unidade.</p>';
  const historicoHtml = historico.length
    ? `<ul class="historico-lista">${historico.slice(0, 10).map((h) => `
        <li><span>${escaparHtml(h.descricao)}</span>
        <small>${new Date(h.criadoEm).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</small></li>`).join('')}</ul>`
    : '<p class="painel-dica">As alterações importantes (modelo aplicado, troca, duplicação) aparecem aqui.</p>';

  if (!selecaoTrocaA && funcionarios[0]) selecaoTrocaA = funcionarios[0].id;
  if (!selecaoTrocaB && funcionarios[1]) selecaoTrocaB = funcionarios[1].id;

  return `
  <section class="painel painel-premium nao-imprimir" aria-label="Ferramentas premium">
    <div class="painel-cabecalho">
      <h2>Ferramentas do gestor</h2>
      <span class="selo selo-premium">Premium</span>
    </div>

    <div class="premium-grade">
      <div class="premium-bloco">
        <h3>Relatório e mês seguinte</h3>
        <p>Relatório mensal com horas, folgas, domingos, feriados, extras estimadas e banco de horas.</p>
        <div class="premium-acoes">
          <button type="button" class="botao botao-primario botao-pequeno" id="baixar-csv">Baixar relatório CSV</button>
          <button type="button" class="botao botao-claro botao-pequeno" id="imprimir-relatorio">Imprimir / PDF</button>
          <button type="button" class="botao botao-claro botao-pequeno" id="duplicar-mes">Duplicar mês anterior</button>
        </div>
      </div>

      <div class="premium-bloco">
        <h3>Troca de turno registrada</h3>
        <p>Troca os turnos de duas pessoas num dia e deixa registrado no histórico.</p>
        ${funcionarios.length >= 2 ? `
        <div class="troca-grade">
          ${dropdownHtml('troca-a', 'Funcionário A', selecaoTrocaA, opcoesFuncionario('Sai do turno dele'))}
          ${dropdownHtml('troca-b', 'Funcionário B', selecaoTrocaB, opcoesFuncionario('Recebe o turno'))}
          <label class="campo-dia-troca">Dia do mês
            <input type="number" id="troca-dia" min="1" max="${diasNoMes(ano, mes)}" value="${ano === hoje.getFullYear() && mes === hoje.getMonth() + 1 ? hoje.getDate() : 1}" />
          </label>
        </div>
        <button type="button" class="botao botao-primario botao-pequeno" id="registrar-troca">Registrar troca</button>`
        : '<p class="painel-dica">Cadastre pelo menos 2 funcionários para registrar trocas.</p>'}
      </div>

      <div class="premium-bloco">
        <h3>Cobertura mínima por setor</h3>
        <p>Quantas pessoas cada setor precisa por dia. Abaixo disso, o alerta acende.</p>
        ${setores.length ? `<form id="form-cobertura" class="cobertura-grade">${coberturaInputs}
          <button type="submit" class="botao botao-primario botao-pequeno">Salvar mínimos</button></form>`
        : '<p class="painel-dica">Cadastre funcionários com setor para definir os mínimos.</p>'}
      </div>

      <div class="premium-bloco">
        <h3>Unidades e perfil da empresa</h3>
        <p>${empresas.length} unidade(s) · ${empresa.papel === 'gerente' ? 'você é gerente convidado aqui' : 'você é o dono'}.</p>
        <form id="form-perfil-empresa" class="perfil-grade">
          <label>Nome da unidade<input name="nome" required maxlength="80" value="${escaparHtml(empresa.nome)}" /></label>
          <label>CNPJ <small>(opcional)</small><input name="cnpj" inputmode="numeric" placeholder="00.000.000/0001-00" value="${escaparHtml(empresa.cnpj ?? '')}" /></label>
          <label>WhatsApp do RH<input name="whatsapp" inputmode="tel" placeholder="(21) 99999-9999" value="${escaparHtml(empresa.whatsappRh ?? '')}" /></label>
          <button type="submit" class="botao botao-claro botao-pequeno">Salvar perfil</button>
        </form>
        <form id="form-nova-unidade" class="nova-unidade">
          <label>Nova unidade<input name="nome" required maxlength="80" placeholder="Ex.: Filial Centro" /></label>
          <button type="submit" class="botao botao-primario botao-pequeno">+ Adicionar unidade</button>
        </form>
      </div>

      <div class="premium-bloco">
        <h3>Gerente convidado</h3>
        <p>Quem gerencia com você, sem compartilhar sua senha.</p>
        ${empresa.papel === 'gerente'
          ? '<p class="painel-dica">Só o dono da unidade gerencia convites.</p>'
          : `<form id="form-convite" class="convite-linha">
              <label>E-mail do gerente<input type="email" name="email" required placeholder="gerente@sualoja.com.br" /></label>
              <button type="submit" class="botao botao-primario botao-pequeno">Convidar</button>
            </form>${convitesHtml}`}
      </div>

      <div class="premium-bloco">
        <h3>Histórico de alterações</h3>
        ${historicoHtml}
      </div>
    </div>
  </section>`;
}

function renderApp(): void {
  // Preserva rolagem da página e da grade: tocar numa célula não pode
  // jogar o gerente de volta para o dia 1.
  const rolagemPagina = window.scrollY;
  const rolagemGrade = raiz.querySelector('.grade-scroll')?.scrollLeft ?? 0;
  const total = diasNoMes(ano, mes);
  const dias = Array.from({ length: total }, (_, i) => i + 1);
  const cob = cobertura(funcionarios, escalas, ano, mes);
  const ehMesAtual = ano === hoje.getFullYear() && mes === hoje.getMonth() + 1;

  const cabecalhoDias = dias
    .map((dia) => {
      const semana = diaDaSemana(ano, mes, dia);
      const feriado = feriadoDoDia(ano, mes, dia);
      const classes = ['dia-cab', semana === 0 ? 'domingo' : '', ehMesAtual && dia === hoje.getDate() ? 'hoje' : '', feriado ? 'feriado' : '']
        .filter(Boolean)
        .join(' ');
      return `<th class="${classes}" ${feriado ? `title="Feriado nacional: ${escaparHtml(feriado)}"` : ''}><span>${dia}${feriado ? '<i class="feriado-ponto" aria-hidden="true"></i>' : ''}</span><small>${SEMANA_CURTA[semana]}</small></th>`;
    })
    .join('');

  const linhas = funcionarios
    .map((f) => {
      const diasFunc = escalas.get(f.id) ?? {};
      const celulas = dias
        .map((dia) => {
          const turno = diasFunc[String(dia)];
          const semana = diaDaSemana(ano, mes, dia);
          return `<td class="${semana === 0 ? 'col-domingo' : ''}"><button type="button" class="celula-grade ${turno ? `turno-${turno.toLowerCase()}` : 'turno-vazio'}" data-func="${f.id}" data-dia="${dia}" aria-label="${escaparHtml(f.nome)}, dia ${dia}: ${turno ? ROTULO_TURNO[turno] : 'não definido'}. Toque para trocar.">${turno ?? '·'}</button></td>`;
        })
        .join('');
      return `<tr>
        <th class="col-nome" title="${escaparHtml(f.nome)}${f.cargo ? ` · ${escaparHtml(f.cargo)}` : ''}">
          <span class="nome-linha">
            <span class="nome-textos">
              <span class="nome-func">${escaparHtml(nomeCurto(f.nome))}</span>
              ${f.cargo ? `<small>${escaparHtml(f.cargo)}</small>` : ''}
            </span>
            <button type="button" class="botao-menu-func nao-imprimir" data-menu-func="${f.id}" aria-label="Opções de ${escaparHtml(f.nome)}" aria-haspopup="dialog">⋯</button>
          </span>
        </th>${celulas}</tr>`;
    })
    .join('');

  const linhaCobertura = dias
    .map((dia) => `<td class="${cob[dia - 1] === 0 ? 'cobertura-zero' : ''}">${cob[dia - 1]}</td>`)
    .join('');

  const linhasResumo = relatorioMensal(funcionarios, escalas, ano, mes)
    .map((l) => {
      const f = l.funcionario;
      const r = l.resumo;
      return `<tr>
        <td class="resumo-nome">${escaparHtml(f.nome)}<small>${escaparHtml([f.cargo, f.setor].filter(Boolean).join(' · '))}</small></td>
        <td>${r.trabalhados}</td><td>${r.folgas}</td><td>${r.domingosTrabalhados}</td>
        <td>${l.feriadosTrabalhados || '—'}</td>
        <td>${r.horas}h</td><td>${l.horasExtrasEstimadas ? `+${l.horasExtrasEstimadas}h` : '—'}</td>
        <td class="${l.saldoBancoHoras < 0 ? 'saldo-negativo' : ''}">${l.saldoBancoHoras > 0 ? '+' : ''}${l.saldoBancoHoras}h</td>
        <td>${r.indefinidos || '—'}</td></tr>`;
    })
    .join('');

  if (selecaoAlvo !== 'todos' && !funcionarios.some((f) => f.id === selecaoAlvo)) selecaoAlvo = 'todos';

  raiz.innerHTML = `
  <div class="app">
    <header class="app-topo nao-imprimir">
      <a class="marca" href="#/">${marcaHtml()}</a>
      <div class="app-topo-acoes">
        ${empresas.length > 1 ? `<div class="seletor-unidade">${dropdownHtml('unidade', 'Unidade', empresa.id, opcoesUnidade())}</div>` : ''}
        ${repo?.demo
          ? '<span class="selo selo-demo">Modo demo</span>'
          : `<span class="selo">${escaparHtml(emailLogado)}</span><button class="botao botao-claro botao-pequeno" id="sair">Sair</button>`}
      </div>
    </header>

    ${repo?.demo ? `<p class="faixa-demo nao-imprimir">Você está experimentando com dados de exemplo, salvos apenas neste navegador. ${configurado ? 'Crie uma conta para guardar a escala da sua loja e acessar de qualquer aparelho.' : 'Quando o login estiver configurado, sua escala fica salva na sua conta.'}</p>` : ''}

    <main class="app-conteudo">
      <div class="cabecalho-escala">
        <div>
          <label class="rotulo-campo nao-imprimir" for="nome-empresa">Nome da loja</label>
          <input id="nome-empresa" class="input-empresa" value="${escaparHtml(empresa.nome)}" maxlength="60" />
          <h1 class="titulo-impressao">Escala de ${MESES[mes - 1]}/${ano} — ${escaparHtml(empresa.nome)}</h1>
        </div>
        <div class="nav-mes nao-imprimir">
          <button class="botao botao-claro botao-pequeno" id="mes-anterior" aria-label="Mês anterior">‹</button>
          <strong>${MESES[mes - 1]} de ${ano}</strong>
          <button class="botao botao-claro botao-pequeno" id="mes-seguinte" aria-label="Mês seguinte">›</button>
          ${ehMesAtual ? '' : '<button class="botao botao-claro botao-pequeno" id="mes-hoje">Hoje</button>'}
        </div>
      </div>

      ${painelGestorHtml(cob, ehMesAtual)}
      ${alertasHtml()}

      <section class="painel nao-imprimir" id="painel-montar" aria-label="Montar a escala">
        <div class="painel-linha painel-dropdowns">
          ${dropdownHtml('modelo', 'Modelo rápido', selecaoModelo, opcoesModelo())}
          ${dropdownHtml('turno-base', 'Turno base', selecaoTurno, opcoesTurno())}
          ${dropdownHtml('alvo', 'Aplicar em', selecaoAlvo, opcoesAlvo())}
          <button class="botao botao-primario" id="aplicar-modelo">Aplicar modelo</button>
          <button class="botao botao-claro" id="copiar-semana">Copiar 1ª semana p/ o mês</button>
        </div>
        <p class="painel-dica" id="dica-modelo"></p>
        <p class="painel-dica">Toque numa célula para alternar: <strong>M</strong> manhã → <strong>T</strong> tarde → <strong>N</strong> noite → <strong>F</strong> folga → vazio.</p>
      </section>

      <section class="grade-wrap" aria-label="Grade mensal da escala">
        ${funcionarios.length === 0
          ? '<p class="vazio">Nenhum funcionário ainda. Cadastre a primeira pessoa da equipe logo abaixo e a grade aparece aqui.</p>'
          : `<div class="grade-scroll"><table class="grade">
              <thead><tr><th class="col-nome col-cab">Equipe</th>${cabecalhoDias}</tr></thead>
              <tbody>${linhas}</tbody>
              <tfoot><tr><th class="col-nome">Trabalhando</th>${linhaCobertura}</tr></tfoot>
            </table></div>
            <p class="legenda"><i class="ponto ponto-m"></i> M manhã <i class="ponto ponto-t"></i> T tarde <i class="ponto ponto-n"></i> N noite <i class="ponto ponto-f"></i> F folga · <i class="ponto ponto-feriado"></i> feriado nacional · A linha “Trabalhando” mostra a cobertura de cada dia.</p>`}
      </section>

      <section class="painel nao-imprimir" id="secao-equipe" aria-label="Equipe">
        <h2>${editandoId ? 'Editar funcionário' : 'Adicionar à equipe'}</h2>
        <form id="form-funcionario" class="form-funcionario">
          <label>Nome<input name="nome" required maxlength="60" placeholder="Ex.: Maria Silva" /></label>
          <label>Cargo<input name="cargo" maxlength="40" placeholder="Ex.: Caixa" /></label>
          <label>Setor<input name="setor" maxlength="40" placeholder="Ex.: Frente de loja" /></label>
          <label>WhatsApp do funcionário<input name="whatsapp" inputmode="tel" placeholder="(21) 99999-9999" /></label>
          <label>Carga semanal (h)<input name="carga" type="number" min="1" max="60" step="1" value="44" /></label>
          <label>Banco de horas (h)<input name="banco" type="number" min="-200" max="200" step="0.5" value="0" /></label>
          <div class="form-funcionario-acoes">
            <button class="botao botao-primario" type="submit">${editandoId ? 'Salvar alterações' : 'Adicionar'}</button>
            ${editandoId ? '<button class="botao botao-claro" type="button" id="cancelar-edicao">Cancelar</button>' : ''}
          </div>
        </form>
      </section>

      ${funcionarios.length ? `
      <section class="resumo" aria-label="Resumo do mês por funcionário">
        <h2>Resumo de ${MESES[mes - 1]}</h2>
        <div class="grade-scroll"><table class="tabela-resumo">
          <thead><tr><th>Funcionário</th><th>Dias</th><th>Folgas</th><th>Domingos</th><th>Feriados</th><th>Horas</th><th>Extras est.</th><th>Banco de horas</th><th>Sem definir</th></tr></thead>
          <tbody>${linhasResumo}</tbody>
        </table></div>
        <p class="painel-dica">Horas estimadas: manhã/tarde = 8h, noite = 12h. Extras estimadas = horas acima da carga semanal contratada no mês; banco de horas = saldo lançado + extras. Referência de planejamento, não controle de ponto.</p>
      </section>

      ${premiumHtml()}

      <section class="acoes-compartilhar nao-imprimir" aria-label="Compartilhar a escala">
        <button class="botao botao-whatsapp" id="enviar-whatsapp">Enviar no WhatsApp</button>
        <button class="botao botao-claro" id="copiar-texto">Copiar texto</button>
        <button class="botao botao-claro" id="imprimir">Imprimir / PDF</button>
        <span class="status-salvar" role="status">${escaparHtml(statusSalvar)}</span>
      </section>` : ''}
    </main>
  </div>`;

  const funcMenu = funcionarios.find((f) => f.id === menuFuncId);
  if (funcMenu) {
    raiz.insertAdjacentHTML('beforeend', `
    <div class="menu-fundo nao-imprimir" id="menu-fundo">
      <div class="menu-folha" role="dialog" aria-modal="true" aria-label="Opções de ${escaparHtml(funcMenu.nome)}">
        <p class="menu-titulo">${escaparHtml(funcMenu.nome)}${funcMenu.cargo ? `<small>${escaparHtml(funcMenu.cargo)}</small>` : ''}</p>
        <button type="button" class="botao botao-whatsapp botao-largo" data-individual="${funcMenu.id}">Enviar escala individual no WhatsApp</button>
        <button type="button" class="botao botao-claro botao-largo" data-editar="${funcMenu.id}">Editar funcionário</button>
        <button type="button" class="botao botao-perigo botao-largo" data-apagar="${funcMenu.id}">Apagar funcionário</button>
        <button type="button" class="botao botao-largo menu-cancelar" id="menu-cancelar">Cancelar</button>
      </div>
    </div>`);
  }

  ligarEventosApp();
  atualizarDicaModelo();
  animarContadores();
  if (dropdownAberto) {
    raiz.querySelector<HTMLElement>(`[data-dropdown="${dropdownAberto}"].selecionada`)?.focus();
  } else if (focoAposRender) {
    raiz.querySelector<HTMLElement>(focoAposRender)?.focus();
    focoAposRender = null;
  }
  const grade = raiz.querySelector('.grade-scroll');
  if (grade && rolagemGrade) grade.scrollLeft = rolagemGrade;
  if (rolagemPagina) window.scrollTo(0, rolagemPagina);
}

// ---------------------------------------------------------------------------
// Eventos e ações
// ---------------------------------------------------------------------------

function $(seletor: string): HTMLElement | null {
  return raiz.querySelector(seletor);
}

function atualizarDicaModelo(): void {
  const dica = $('#dica-modelo');
  if (!dica) return;
  const modelo = MODELOS.find((m) => m.id === selecaoModelo);
  dica.textContent = modelo ? `${modelo.nome}: ${modelo.descricao}. Aplicar substitui o mês inteiro do alvo escolhido.` : '';
}

function definirStatus(texto: string): void {
  statusSalvar = texto;
  const el = $('.status-salvar');
  if (el) el.textContent = texto;
}

function salvarEscalaDebounced(funcionarioId: string): void {
  if (!repo) return;
  definirStatus('Salvando…');
  const anterior = timersSalvar.get(funcionarioId);
  if (anterior) clearTimeout(anterior);
  timersSalvar.set(
    funcionarioId,
    setTimeout(() => {
      void repo
        ?.salvarEscala(empresa.id, funcionarioId, ano, mes, escalas.get(funcionarioId) ?? {})
        .then(() => definirStatus(repo?.demo ? 'Salvo neste navegador' : 'Salvo na sua conta'))
        .catch((erro: unknown) =>
          definirStatus(`Erro ao salvar: ${erro instanceof Error ? erro.message : String(erro)}`),
        );
    }, 350),
  );
}

async function trocarMes(delta: number): Promise<void> {
  mes += delta;
  if (mes < 1) { mes = 12; ano--; }
  if (mes > 12) { mes = 1; ano++; }
  editandoId = null;
  await carregarMes();
  renderApp();
}


function fecharDropdown(devolverFoco = true): void {
  if (!dropdownAberto) return;
  const id = dropdownAberto;
  dropdownAberto = null;
  if (devolverFoco) focoAposRender = `#botao-${id}`;
  renderApp();
}

function ligarDropdowns(): void {
  raiz.querySelectorAll<HTMLButtonElement>('[data-abrir-dropdown]').forEach((botao) => {
    botao.addEventListener('click', () => {
      const id = botao.dataset.abrirDropdown as string;
      dropdownAberto = dropdownAberto === id ? null : id;
      if (!dropdownAberto) focoAposRender = `#botao-${id}`;
      renderApp();
    });
    botao.addEventListener('keydown', (evento) => {
      if (evento.key === 'ArrowDown' || evento.key === 'ArrowUp') {
        evento.preventDefault();
        dropdownAberto = botao.dataset.abrirDropdown as string;
        renderApp();
      }
    });
  });
  raiz.querySelector('[data-fechar-dropdown]')?.addEventListener('click', () => fecharDropdown());
  const opcoes = [...raiz.querySelectorAll<HTMLButtonElement>('.dropdown-opcao')];
  opcoes.forEach((opcao, indice) => {
    opcao.addEventListener('click', () => {
      const id = opcao.dataset.dropdown as string;
      const valor = opcao.dataset.valor as string;
      if (id === 'modelo') selecaoModelo = valor as Modelo;
      else if (id === 'turno-base') selecaoTurno = valor as Exclude<Turno, 'F'>;
      else if (id === 'alvo') selecaoAlvo = valor;
      else if (id === 'troca-a') selecaoTrocaA = valor;
      else if (id === 'troca-b') selecaoTrocaB = valor;
      else if (id === 'unidade') {
        const destino = empresas.find((e) => e.id === valor);
        dropdownAberto = null;
        if (destino && destino.id !== empresa.id) {
          empresa = destino;
          editandoId = null;
          void carregarMes().then(renderApp);
          return;
        }
      }
      fecharDropdown();
    });
    opcao.addEventListener('keydown', (evento) => {
      if (evento.key === 'Escape') { evento.preventDefault(); fecharDropdown(); }
      else if (evento.key === 'ArrowDown') { evento.preventDefault(); opcoes[Math.min(opcoes.length - 1, indice + 1)]?.focus(); }
      else if (evento.key === 'ArrowUp') { evento.preventDefault(); opcoes[Math.max(0, indice - 1)]?.focus(); }
      else if (evento.key === 'Home') { evento.preventDefault(); opcoes[0]?.focus(); }
      else if (evento.key === 'End') { evento.preventDefault(); opcoes[opcoes.length - 1]?.focus(); }
      else if (evento.key === 'Tab') { fecharDropdown(false); }
    });
  });
}

function ligarAcoesRapidas(): void {
  raiz.querySelectorAll<HTMLButtonElement>('[data-acao]').forEach((botao) => {
    botao.addEventListener('click', () => {
      const acao = botao.dataset.acao;
      if (acao === 'modelo') {
        dropdownAberto = 'modelo';
        renderApp();
        $('#painel-montar')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (acao === 'funcionario') {
        $('#secao-equipe')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const campo = raiz.querySelector<HTMLInputElement>('#form-funcionario input[name=nome]');
        window.setTimeout(() => campo?.focus({ preventScroll: true }), 450);
      } else if (acao === 'whatsapp') {
        const texto = textoWhatsApp(empresa, funcionarios, escalas, ano, mes);
        window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
      } else if (acao === 'imprimir') {
        window.print();
      }
    });
  });
}

function ligarEventosApp(): void {
  $('#sair')?.addEventListener('click', () => {
    void supabase?.auth.signOut().then(() => {
      repo = null;
      emailLogado = '';
      renderLogin();
    });
  });

  const inputEmpresa = $('#nome-empresa') as HTMLInputElement | null;
  inputEmpresa?.addEventListener('change', () => {
    const nome = inputEmpresa.value.trim() || 'Minha loja';
    empresa.nome = nome;
    void repo?.salvarEmpresa(empresa.id, { nome, cnpj: empresa.cnpj ?? '', whatsappRh: empresa.whatsappRh ?? '' }).catch(() => undefined);
    renderApp();
  });

  $('#mes-anterior')?.addEventListener('click', () => void trocarMes(-1));
  $('#mes-seguinte')?.addEventListener('click', () => void trocarMes(1));
  $('#mes-hoje')?.addEventListener('click', () => {
    ano = hoje.getFullYear();
    mes = hoje.getMonth() + 1;
    void carregarMes().then(renderApp);
  });

  ligarDropdowns();
  ligarAcoesRapidas();

  $('#aplicar-modelo')?.addEventListener('click', () => {
    const modelo = selecaoModelo;
    const turno = selecaoTurno;
    const alvo = selecaoAlvo;
    const alvos = alvo === 'todos' ? funcionarios : funcionarios.filter((f) => f.id === alvo);
    if (!alvos.length) return;
    const nomeAlvo = alvo === 'todos' ? 'a equipe toda' : alvos[0].nome;
    if (!window.confirm(`Aplicar o modelo ${modelo} em ${nomeAlvo}? Isso substitui a escala de ${MESES[mes - 1]}.`)) return;
    alvos.forEach((f) => {
      const indice = funcionarios.findIndex((x) => x.id === f.id);
      escalas.set(f.id, aplicarModelo(modelo, turno, ano, mes, indice));
      salvarEscalaDebounced(f.id);
    });
    void registrar('modelo', `Modelo ${modelo} aplicado em ${nomeAlvo} (${MESES[mes - 1]}/${ano}).`);
    renderApp();
  });

  $('#copiar-semana')?.addEventListener('click', () => {
    if (!funcionarios.length) return;
    if (!window.confirm(`Repetir o padrão dos dias 1 a 7 para o resto de ${MESES[mes - 1]}, para a equipe toda?`)) return;
    funcionarios.forEach((f) => {
      escalas.set(f.id, copiarSemana(escalas.get(f.id) ?? {}, ano, mes));
      salvarEscalaDebounced(f.id);
    });
    void registrar('semana', `Primeira semana copiada para o mês de ${MESES[mes - 1]}/${ano}.`);
    renderApp();
  });

  // Toque na célula alterna o turno (delegação: grade pode ter 50 x 31 células).
  raiz.querySelector('.grade')?.addEventListener('click', (evento) => {
    const botao = (evento.target as HTMLElement).closest<HTMLButtonElement>('.celula-grade');
    if (!botao) return;
    const funcionarioId = botao.dataset.func as string;
    const dia = botao.dataset.dia as string;
    const dias = { ...(escalas.get(funcionarioId) ?? {}) };
    const proximo = proximoTurno(dias[dia]);
    if (proximo) dias[dia] = proximo;
    else delete dias[dia];
    escalas.set(funcionarioId, dias);
    salvarEscalaDebounced(funcionarioId);
    renderApp();
  });

  raiz.querySelectorAll<HTMLButtonElement>('[data-menu-func]').forEach((botao) => {
    botao.addEventListener('click', () => {
      menuFuncId = botao.dataset.menuFunc ?? null;
      renderApp();
    });
  });
  const fecharMenu = (): void => { menuFuncId = null; renderApp(); };
  $('#menu-cancelar')?.addEventListener('click', fecharMenu);
  $('#menu-fundo')?.addEventListener('click', (evento) => {
    if (evento.target === evento.currentTarget) fecharMenu();
  });

  raiz.querySelectorAll<HTMLButtonElement>('[data-editar]').forEach((botao) => {
    botao.addEventListener('click', () => {
      const f = funcionarios.find((x) => x.id === botao.dataset.editar);
      if (!f) return;
      menuFuncId = null;
      editandoId = f.id;
      renderApp();
      const form = $('#form-funcionario') as HTMLFormElement | null;
      if (form) {
        (form.elements.namedItem('nome') as HTMLInputElement).value = f.nome;
        (form.elements.namedItem('cargo') as HTMLInputElement).value = f.cargo;
        (form.elements.namedItem('setor') as HTMLInputElement).value = f.setor ?? '';
        (form.elements.namedItem('whatsapp') as HTMLInputElement).value = f.whatsapp ?? '';
        (form.elements.namedItem('carga') as HTMLInputElement).value = String(f.cargaSemanal ?? 44);
        (form.elements.namedItem('banco') as HTMLInputElement).value = String(f.bancoHoras ?? 0);
        form.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  });

  raiz.querySelectorAll<HTMLButtonElement>('[data-apagar]').forEach((botao) => {
    botao.addEventListener('click', () => {
      const f = funcionarios.find((x) => x.id === botao.dataset.apagar);
      if (!f || !repo) return;
      if (!window.confirm(`Apagar ${f.nome} e toda a escala dele(a)? Não dá para desfazer.`)) return;
      menuFuncId = null;
      void registrar('equipe', `Funcionário removido: ${f.nome}.`);
      void repo.apagarFuncionario(f.id).then(async () => {
        if (editandoId === f.id) editandoId = null;
        await carregarMes();
        renderApp();
      });
    });
  });

  $('#cancelar-edicao')?.addEventListener('click', () => {
    editandoId = null;
    renderApp();
  });

  $('#form-funcionario')?.addEventListener('submit', (evento) => {
    evento.preventDefault();
    if (!repo) return;
    const form = evento.currentTarget as HTMLFormElement;
    const dados = new FormData(form);
    const dadosFunc = {
      nome: String(dados.get('nome') ?? '').trim(),
      cargo: String(dados.get('cargo') ?? '').trim(),
      setor: String(dados.get('setor') ?? '').trim() || 'Geral',
      whatsapp: mascaraWhatsapp(String(dados.get('whatsapp') ?? '')),
      cargaSemanal: Math.min(60, Math.max(1, Number(dados.get('carga') ?? 44) || 44)),
      bancoHoras: Number(dados.get('banco') ?? 0) || 0,
    };
    if (!dadosFunc.nome) return;
    const eraEdicao = Boolean(editandoId);
    const acao = editandoId
      ? repo.atualizarFuncionario(editandoId, dadosFunc)
      : repo.criarFuncionario(empresa.id, dadosFunc, funcionarios.length).then(() => undefined);
    void acao
      .then(async () => {
        void registrar('equipe', eraEdicao
          ? `Funcionário atualizado: ${dadosFunc.nome}.`
          : `Funcionário adicionado: ${dadosFunc.nome} (${dadosFunc.setor}).`);
        editandoId = null;
        await carregarMes();
        renderApp();
      })
      .catch((erro: unknown) => window.alert(`Não consegui salvar: ${erro instanceof Error ? erro.message : String(erro)}`));
  });


  // --- Premium ---
  raiz.querySelectorAll<HTMLButtonElement>('[data-individual]').forEach((botao) => {
    botao.addEventListener('click', () => {
      const f = funcionarios.find((x) => x.id === botao.dataset.individual);
      if (!f) return;
      menuFuncId = null;
      const texto = textoIndividual(empresa, f, escalas.get(f.id) ?? {}, ano, mes);
      const numero = (f.whatsapp ?? '').replace(/\D/g, '');
      const destino = numero.length >= 10
        ? `https://wa.me/55${numero}?text=${encodeURIComponent(texto)}`
        : `https://wa.me/?text=${encodeURIComponent(texto)}`;
      window.open(destino, '_blank', 'noopener');
      renderApp();
    });
  });

  $('#baixar-csv')?.addEventListener('click', () => {
    const csv = relatorioCsv(empresa, funcionarios, escalas, ano, mes);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio-escala-${MESES[mes - 1]}-${ano}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    void registrar('relatorio', `Relatório CSV de ${MESES[mes - 1]}/${ano} exportado.`);
    definirStatus('Relatório CSV baixado');
  });
  $('#imprimir-relatorio')?.addEventListener('click', () => window.print());

  $('#duplicar-mes')?.addEventListener('click', () => {
    if (!repo || !funcionarios.length) return;
    const anoAnt = mes === 1 ? ano - 1 : ano;
    const mesAnt = mes === 1 ? 12 : mes - 1;
    if (!window.confirm(`Duplicar a escala de ${MESES[mesAnt - 1]}/${anoAnt} para ${MESES[mes - 1]}/${ano}? Isso substitui o mês atual da equipe toda.`)) return;
    void repo.carregarEscalas(empresa.id, anoAnt, mesAnt).then(async (anteriores) => {
      let copiados = 0;
      for (const f of funcionarios) {
        const dias = anteriores.get(f.id);
        if (!dias) continue;
        const total = diasNoMes(ano, mes);
        const ajustados: Dias = {};
        for (const [dia, turno] of Object.entries(dias)) {
          if (Number(dia) <= total) ajustados[dia] = turno;
        }
        escalas.set(f.id, ajustados);
        await repo?.salvarEscala(empresa.id, f.id, ano, mes, ajustados);
        copiados++;
      }
      await registrar('duplicar', `Escala de ${MESES[mesAnt - 1]}/${anoAnt} duplicada para ${MESES[mes - 1]}/${ano} (${copiados} funcionário(s)).`);
      definirStatus(copiados ? `Mês anterior duplicado para ${copiados} funcionário(s)` : 'Nada encontrado no mês anterior');
      renderApp();
    }).catch((erro: unknown) => window.alert(`Não consegui duplicar: ${erro instanceof Error ? erro.message : String(erro)}`));
  });

  $('#registrar-troca')?.addEventListener('click', () => {
    const a = funcionarios.find((f) => f.id === selecaoTrocaA);
    const b = funcionarios.find((f) => f.id === selecaoTrocaB);
    const dia = Number((raiz.querySelector<HTMLInputElement>('#troca-dia'))?.value ?? 0);
    if (!a || !b || a.id === b.id) { window.alert('Escolha duas pessoas diferentes para a troca.'); return; }
    if (!dia || dia < 1 || dia > diasNoMes(ano, mes)) { window.alert('Informe um dia válido do mês.'); return; }
    const diasA = { ...(escalas.get(a.id) ?? {}) };
    const diasB = { ...(escalas.get(b.id) ?? {}) };
    const turnoA = diasA[String(dia)];
    const turnoB = diasB[String(dia)];
    if (turnoB) diasA[String(dia)] = turnoB; else delete diasA[String(dia)];
    if (turnoA) diasB[String(dia)] = turnoA; else delete diasB[String(dia)];
    escalas.set(a.id, diasA);
    escalas.set(b.id, diasB);
    salvarEscalaDebounced(a.id);
    salvarEscalaDebounced(b.id);
    void registrar('troca',
      `Troca no dia ${dia}/${mes}: ${a.nome} (${turnoA ? ROTULO_TURNO[turnoA] : 'sem turno'}) ⇄ ${b.nome} (${turnoB ? ROTULO_TURNO[turnoB] : 'sem turno'}).`);
    definirStatus(`Troca registrada: ${a.nome} ⇄ ${b.nome} no dia ${dia}`);
    renderApp();
  });

  $('#form-cobertura')?.addEventListener('submit', (evento) => {
    evento.preventDefault();
    if (!repo) return;
    const form = evento.currentTarget as HTMLFormElement;
    const coberturaMinima: Record<string, number> = {};
    form.querySelectorAll<HTMLInputElement>('input[name^="cob-"]').forEach((input) => {
      const setor = input.name.slice(4);
      coberturaMinima[setor] = Math.max(0, Number(input.value) || 0);
    });
    empresa.coberturaMinima = coberturaMinima;
    void repo.salvarEmpresa(empresa.id, {
      nome: empresa.nome, cnpj: empresa.cnpj ?? '',
      whatsappRh: empresa.whatsappRh ?? '', coberturaMinima,
    }).then(() => {
      void registrar('cobertura', 'Cobertura mínima por setor atualizada.');
      definirStatus('Cobertura mínima salva');
      renderApp();
    }).catch((erro: unknown) => window.alert(`Não consegui salvar: ${erro instanceof Error ? erro.message : String(erro)}`));
  });

  const ligarMascara = (seletor: string, mascara: (v: string) => string): void => {
    const campo = raiz.querySelector<HTMLInputElement>(seletor);
    campo?.addEventListener('input', () => { campo.value = mascara(campo.value); });
  };
  ligarMascara('#form-perfil-empresa input[name=cnpj]', mascaraCnpj);
  ligarMascara('#form-perfil-empresa input[name=whatsapp]', mascaraWhatsapp);
  ligarMascara('#form-funcionario input[name=whatsapp]', mascaraWhatsapp);

  $('#form-perfil-empresa')?.addEventListener('submit', (evento) => {
    evento.preventDefault();
    if (!repo) return;
    const dados = new FormData(evento.currentTarget as HTMLFormElement);
    const perfil: DadosEmpresa = {
      nome: String(dados.get('nome') ?? '').trim() || empresa.nome,
      cnpj: mascaraCnpj(String(dados.get('cnpj') ?? '')),
      whatsappRh: mascaraWhatsapp(String(dados.get('whatsapp') ?? '')),
      coberturaMinima: empresa.coberturaMinima,
    };
    if (!cnpjValido(perfil.cnpj)) { window.alert('Esse CNPJ parece inválido. Confira ou deixe vazio.'); return; }
    void repo.salvarEmpresa(empresa.id, perfil).then(async () => {
      await registrar('perfil', 'Perfil da unidade atualizado (nome/CNPJ/WhatsApp RH).');
      await carregarMes();
      definirStatus('Perfil da unidade salvo');
      renderApp();
    }).catch((erro: unknown) => window.alert(`Não consegui salvar: ${erro instanceof Error ? erro.message : String(erro)}`));
  });

  $('#form-nova-unidade')?.addEventListener('submit', (evento) => {
    evento.preventDefault();
    if (!repo) return;
    const dados = new FormData(evento.currentTarget as HTMLFormElement);
    const nome = String(dados.get('nome') ?? '').trim();
    if (!nome) return;
    void repo.criarEmpresa({ nome, cnpj: empresa.cnpj ?? '', whatsappRh: empresa.whatsappRh ?? '' })
      .then(async (nova) => {
        empresa = nova;
        await registrar('unidade', `Nova unidade criada: ${nome}.`);
        await carregarMes();
        definirStatus(`Unidade ${nome} criada`);
        renderApp();
      })
      .catch((erro: unknown) => window.alert(`Não consegui criar a unidade: ${erro instanceof Error ? erro.message : String(erro)}`));
  });

  $('#form-convite')?.addEventListener('submit', (evento) => {
    evento.preventDefault();
    if (!repo) return;
    const dados = new FormData(evento.currentTarget as HTMLFormElement);
    const email = String(dados.get('email') ?? '').trim().toLowerCase();
    if (!email) return;
    void repo.convidarGerente(empresa.id, email).then(async () => {
      await registrar('convite', `Gerente convidado: ${email}.`);
      await carregarMes();
      definirStatus(`Convite registrado para ${email}`);
      renderApp();
    }).catch((erro: unknown) => window.alert(erro instanceof Error ? erro.message : String(erro)));
  });

  raiz.querySelectorAll<HTMLButtonElement>('[data-remover-convite]').forEach((botao) => {
    botao.addEventListener('click', () => {
      if (!repo) return;
      void repo.removerConvite(botao.dataset.removerConvite as string).then(async () => {
        await carregarMes();
        renderApp();
      }).catch((erro: unknown) => window.alert(erro instanceof Error ? erro.message : String(erro)));
    });
  });

  $('#enviar-whatsapp')?.addEventListener('click', () => {
    const texto = textoWhatsApp(empresa, funcionarios, escalas, ano, mes);
    window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
  });

  $('#copiar-texto')?.addEventListener('click', () => {
    const texto = textoWhatsApp(empresa, funcionarios, escalas, ano, mes);
    void navigator.clipboard
      .writeText(texto)
      .then(() => definirStatus('Texto copiado — cole no grupo da equipe'))
      .catch(() => window.prompt('Copie o texto da escala:', texto));
  });

  $('#imprimir')?.addEventListener('click', () => window.print());
}
