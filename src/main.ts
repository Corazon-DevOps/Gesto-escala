import './style.css';
import { configurado, supabase } from './supabase';
import { ativarLanding, htmlLanding } from './landing';
import { marcaHtml } from './logo';
import {
  MESES,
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
  type Modelo,
  type Turno,
} from './escala';
import { RepositorioDemo, RepositorioSupabase, type Repositorio } from './dados';

const raiz = document.querySelector<HTMLDivElement>('#app') as HTMLDivElement;

const hoje = new Date();
let repo: Repositorio | null = null;
let emailLogado = '';
let empresa: Empresa = { id: '', nome: 'Minha loja' };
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
    repo = new RepositorioSupabase(data.session.user.id);
    try {
      await carregarMes();
      renderApp();
    } catch (erro) {
      renderErro(erro);
    }
  } else {
    renderLogin();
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

function renderLogin(mensagem = '', modo: 'entrar' | 'cadastrar' = 'entrar'): void {
  raiz.innerHTML = `
  <main class="tela-simples">
    <div class="cartao-login">
      <a class="marca" href="#/">${marcaHtml()}</a>
      <h1>${modo === 'entrar' ? 'Entrar na sua loja' : 'Criar conta da sua loja'}</h1>
      <p class="login-sub">${modo === 'entrar' ? 'Acesse a escala da sua equipe de qualquer aparelho.' : 'Conta gratuita no piloto. Você monta a primeira escala em minutos.'}</p>
      ${mensagem ? `<p class="aviso" role="alert">${escaparHtml(mensagem)}</p>` : ''}
      <form id="form-login">
        <label>E-mail<input type="email" name="email" required autocomplete="email" placeholder="voce@sualoja.com.br" /></label>
        <label>Senha<input type="password" name="senha" required minlength="6" autocomplete="${modo === 'entrar' ? 'current-password' : 'new-password'}" placeholder="Mínimo de 6 caracteres" /></label>
        <button class="botao botao-primario botao-largo" type="submit">${modo === 'entrar' ? 'Entrar' : 'Criar conta e começar'}</button>
      </form>
      <p class="login-nota">
        ${modo === 'entrar'
          ? 'Ainda não tem conta? <button class="link-botao" id="trocar-modo">Criar conta grátis</button>'
          : 'Já tem conta? <button class="link-botao" id="trocar-modo">Entrar</button>'}
      </p>
      <div class="divisor"><span>ou</span></div>
      <button class="botao botao-claro botao-largo" id="entrar-demo">Experimentar sem conta (demo)</button>
      <p class="login-nota">Na demo, os dados ficam só neste navegador.</p>
    </div>
  </main>`;

  raiz.querySelector('#trocar-modo')?.addEventListener('click', () =>
    renderLogin('', modo === 'entrar' ? 'cadastrar' : 'entrar'),
  );
  raiz.querySelector('#entrar-demo')?.addEventListener('click', () => void abrirApp(true));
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
  const botao = form.querySelector('button[type=submit]') as HTMLButtonElement;
  botao.disabled = true;
  botao.textContent = 'Aguarde…';
  try {
    if (modo === 'cadastrar') {
      const { data, error } = await supabase.auth.signUp({ email, password: senha });
      if (error) throw error;
      if (!data.session) {
        renderLogin('Conta criada! Confirme o e-mail que enviamos e depois entre por aqui.', 'entrar');
        return;
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
      if (error) throw error;
    }
    repo = null;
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
  const estado = await repo.carregar(ano, mes);
  empresa = estado.empresa;
  funcionarios = estado.funcionarios;
  escalas = estado.escalas;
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
      const classes = ['dia-cab', semana === 0 ? 'domingo' : '', ehMesAtual && dia === hoje.getDate() ? 'hoje' : '']
        .filter(Boolean)
        .join(' ');
      return `<th class="${classes}"><span>${dia}</span><small>${SEMANA_CURTA[semana]}</small></th>`;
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

  const linhasResumo = funcionarios
    .map((f) => {
      const r = resumir(escalas.get(f.id) ?? {}, ano, mes);
      return `<tr>
        <td class="resumo-nome">${escaparHtml(f.nome)}${f.cargo ? `<small>${escaparHtml(f.cargo)}</small>` : ''}</td>
        <td>${r.trabalhados}</td><td>${r.folgas}</td><td>${r.domingosTrabalhados}</td>
        <td>${r.horas}h</td><td>${r.indefinidos || '—'}</td></tr>`;
    })
    .join('');

  if (selecaoAlvo !== 'todos' && !funcionarios.some((f) => f.id === selecaoAlvo)) selecaoAlvo = 'todos';

  raiz.innerHTML = `
  <div class="app">
    <header class="app-topo nao-imprimir">
      <a class="marca" href="#/">${marcaHtml()}</a>
      <div class="app-topo-acoes">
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
            <p class="legenda"><i class="ponto ponto-m"></i> M manhã <i class="ponto ponto-t"></i> T tarde <i class="ponto ponto-n"></i> N noite <i class="ponto ponto-f"></i> F folga · A linha “Trabalhando” mostra a cobertura de cada dia.</p>`}
      </section>

      <section class="painel nao-imprimir" id="secao-equipe" aria-label="Equipe">
        <h2>${editandoId ? 'Editar funcionário' : 'Adicionar à equipe'}</h2>
        <form id="form-funcionario" class="painel-linha">
          <label>Nome<input name="nome" required maxlength="60" placeholder="Ex.: Maria Silva" /></label>
          <label>Cargo<input name="cargo" maxlength="40" placeholder="Ex.: Caixa" /></label>
          <button class="botao botao-primario" type="submit">${editandoId ? 'Salvar alterações' : 'Adicionar'}</button>
          ${editandoId ? '<button class="botao botao-claro" type="button" id="cancelar-edicao">Cancelar</button>' : ''}
        </form>
      </section>

      ${funcionarios.length ? `
      <section class="resumo" aria-label="Resumo do mês por funcionário">
        <h2>Resumo de ${MESES[mes - 1]}</h2>
        <div class="grade-scroll"><table class="tabela-resumo">
          <thead><tr><th>Funcionário</th><th>Dias de trabalho</th><th>Folgas</th><th>Domingos trabalhados</th><th>Horas estimadas</th><th>Sem definir</th></tr></thead>
          <tbody>${linhasResumo}</tbody>
        </table></div>
        <p class="painel-dica">Horas estimadas: manhã/tarde = 8h, noite = 12h. É uma referência de planejamento, não controle de ponto.</p>
      </section>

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
    void repo?.salvarNomeEmpresa(empresa.id, nome).catch(() => undefined);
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
    renderApp();
  });

  $('#copiar-semana')?.addEventListener('click', () => {
    if (!funcionarios.length) return;
    if (!window.confirm(`Repetir o padrão dos dias 1 a 7 para o resto de ${MESES[mes - 1]}, para a equipe toda?`)) return;
    funcionarios.forEach((f) => {
      escalas.set(f.id, copiarSemana(escalas.get(f.id) ?? {}, ano, mes));
      salvarEscalaDebounced(f.id);
    });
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
    const nome = String(dados.get('nome') ?? '').trim();
    const cargo = String(dados.get('cargo') ?? '').trim();
    if (!nome) return;
    const acao = editandoId
      ? repo.atualizarFuncionario(editandoId, nome, cargo)
      : repo.criarFuncionario(empresa.id, nome, cargo, funcionarios.length).then(() => undefined);
    void acao
      .then(async () => {
        editandoId = null;
        await carregarMes();
        renderApp();
      })
      .catch((erro: unknown) => window.alert(`Não consegui salvar: ${erro instanceof Error ? erro.message : String(erro)}`));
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
