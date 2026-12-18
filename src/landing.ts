// Landing de conversão do EscalaPro — pouco texto, muita ação.
// Hero com mockup fiel do painel do gestor em HTML/CSS (KPIs, calendário de
// cobertura, grade M/T/N/F e alerta de domingo), sem foto genérica.
// Sem depoimento, cliente ou métrica inventada: nomes e números do mockup
// são de exemplo e estão legendados como ilustrativos.

import { marcaHtml } from './logo';

const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

// Mini calendário de cobertura do mês corrente: cada dia mostra quantas
// pessoas trabalham; domingos ficam mais baixos e um deles acende o alerta.
function miniCalendarioCobertura(): string {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = agora.getMonth();
  const hoje = agora.getDate();
  const totalDias = new Date(ano, mes + 1, 0).getDate();
  const primeiroDiaSemana = new Date(ano, mes, 1).getDay(); // 0 = domingo
  const cabecalho = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
    .map((d) => `<span class="mock-cal-semana">${d}</span>`)
    .join('');
  const vazios = Array.from({ length: primeiroDiaSemana }, () => '<span class="mock-cal-dia mock-cal-vazio"></span>').join('');
  let domingoAlertado = false;
  const dias = Array.from({ length: totalDias }, (_, i) => {
    const dia = i + 1;
    const semana = new Date(ano, mes, dia).getDay();
    const domingo = semana === 0;
    let cobertura = domingo ? 5 : 7 + ((dia * 7) % 3); // 7–9 nos dias úteis
    let classe = 'mock-cob-boa';
    if (domingo && !domingoAlertado && dia > hoje) {
      cobertura = 3;
      classe = 'mock-cob-baixa';
      domingoAlertado = true;
    } else if (domingo) {
      classe = 'mock-cob-media';
    }
    const classeHoje = dia === hoje ? ' mock-cal-hoje' : '';
    return `<span class="mock-cal-dia ${classe}${classeHoje}"><strong>${dia}</strong><small>${cobertura}</small></span>`;
  }).join('');
  return `
    <div class="mock-cal">
      <p class="mock-bloco-titulo">Cobertura · ${MESES[mes]}</p>
      <div class="mock-cal-grade">${cabecalho}${vazios}${dias}</div>
      <p class="mock-cal-legenda"><span><i class="ponto-cob cobertura-boa"></i>ok</span><span><i class="ponto-cob cobertura-baixa"></i>abaixo do mínimo</span></p>
    </div>`;
}

// Grade da semana M/T/N/F com nomes de exemplo. No domingo, o Caixa fica
// com 1 de 2 — é esse o alerta exibido ao lado.
function gradeSemana(): string {
  const equipe: [string, string, string[]][] = [
    ['Ana', 'Caixa', ['M', 'M', 'F', 'M', 'M', 'T', 'F']],
    ['Bruno', 'Caixa', ['T', 'F', 'T', 'T', 'M', 'M', 'M']],
    ['Carla', 'Estoque', ['M', 'T', 'M', 'F', 'T', 'M', 'T']],
    ['Diego', 'Noite', ['N', 'N', 'F', 'N', 'N', 'F', 'N']],
  ];
  const cabecalho = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']
    .map((d, i) => `<span class="mock-grade-dia${i === 6 ? ' mock-grade-domingo' : ''}">${d}</span>`)
    .join('');
  let ordem = 0;
  const linhas = equipe
    .map(([nome, setor, turnos]) => {
      const celulas = turnos
        .map((turno, i) => {
          ordem += 1;
          const domingo = i === 6 ? ' mock-cel-domingo' : '';
          return `<span class="mock-cel turno-${turno.toLowerCase()}${domingo}" style="--i:${ordem}">${turno}</span>`;
        })
        .join('');
      return `<div class="mock-grade-linha"><span class="mock-nome">${nome}<small>${setor}</small></span>${celulas}</div>`;
    })
    .join('');
  return `
    <div class="mock-grade">
      <p class="mock-bloco-titulo">Escala da semana</p>
      <div class="mock-grade-linha mock-grade-cab"><span></span>${cabecalho}</div>
      ${linhas}
    </div>`;
}

// Mockup fiel do painel do gestor: KPIs, grade, cobertura e alerta.
function mockupPainel(): string {
  return `
  <figure class="mock" aria-label="Exemplo ilustrativo do painel do gestor do EscalaPro, com nomes fictícios">
    <figcaption class="mock-topo">
      <span class="mock-topo-titulo">Painel do gestor <small>· Loja Centro</small></span>
      <span class="mock-selo">escala pronta ✓</span>
    </figcaption>
    <div class="mock-kpis">
      <div class="mock-kpi"><strong data-contar="14">0</strong><span>na equipe</span></div>
      <div class="mock-kpi"><strong data-contar="9">0</strong><span>trabalhando hoje</span></div>
      <div class="mock-kpi"><strong data-contar="3">0</strong><span>setores cobertos</span></div>
      <div class="mock-kpi mock-kpi-alerta"><strong data-contar="1">0</strong><span>alerta no domingo</span></div>
    </div>
    ${gradeSemana()}
    <div class="mock-baixo">
      ${miniCalendarioCobertura()}
      <div class="mock-alertas">
        <p class="mock-bloco-titulo">Alertas</p>
        <p class="mock-alerta"><strong>⚠ Domingo</strong><span>Caixa abaixo do mínimo: 1 de 2. Ana folga e Bruno entra de manhã.</span></p>
        <p class="mock-alerta mock-alerta-ok"><strong>✓ Descanso</strong><span>Ninguém abaixo do descanso planejado nesta semana.</span></p>
      </div>
    </div>
    <p class="mock-nota">Painel ilustrativo, com nomes de exemplo. Na sua loja, entram sua equipe e seus setores.</p>
  </figure>`;
}

const RECURSOS: [string, string][] = [
  ['Múltiplas unidades', 'Todas as lojas num painel só, escala separada por unidade.'],
  ['Setores e cobertura mínima', 'Defina o mínimo por setor e veja o furo antes do dia chegar.'],
  ['Alertas de descanso e jornada', 'Descanso, jornada e domingos sinalizados no planejamento.'],
  ['Troca de turno registrada', 'Trocou, ficou no histórico — sem “eu avisei no grupo”.'],
  ['Banco de horas', 'Saldo por funcionário, sem planilha paralela.'],
  ['Relatório CSV e PDF', 'Exporte para o RH, o contador ou o mural da loja.'],
  ['Escala individual no WhatsApp', 'Cada pessoa recebe só a própria escala, direto no celular.'],
  ['Histórico e duplicar o mês', 'Consulte meses passados e copie o anterior em um toque.'],
  ['Feriados marcados', 'Feriados já vêm no calendário para você planejar a cobertura.'],
  ['Gerente convidado', 'Convide outro gerente para montar e conferir com você.'],
  ['Modelos 6x1, 5x2 e 12x36', 'Comercial também. Folgas desencontradas automaticamente.'],
  ['Cadastro da empresa', 'CNPJ opcional e WhatsApp do RH direto no cadastro.'],
];

const COMPARACAO: [string, string, string][] = [
  ['Montar o mês', 'Horas refazendo a folha', 'Modelo aplicado em minutos'],
  ['Domingo descoberto', 'Descobre no sábado à noite', 'Alerta de cobertura mínima'],
  ['Troca de turno', 'Risco e conversa perdida', 'Registrada, com histórico'],
  ['Avisar a equipe', 'Foto da folha no grupo', 'Escala individual no WhatsApp'],
  ['Conferir depois', 'Folha some, planilha diverge', 'Histórico e relatório CSV/PDF'],
];

export function htmlLanding(): string {
  const recursos = RECURSOS.map(
    ([titulo, linha], i) => `
          <article class="card card-curto" data-reveal${i % 3 ? ` style="--d:${(i % 3) * 70}ms"` : ''}>
            <h3>${titulo}</h3><p>${linha}</p>
          </article>`,
  ).join('');

  const comparacao = COMPARACAO.map(
    ([item, papel, pro]) => `
            <tr><th scope="row">${item}</th><td class="comp-papel">✕ ${papel}</td><td class="comp-pro">✓ ${pro}</td></tr>`,
  ).join('');

  return `
  <div class="landing">
    <header class="topo">
      <a class="marca" href="#/" aria-label="EscalaPro — página inicial">${marcaHtml()}</a>
      <div class="topo-acoes">
        <a class="topo-entrar" href="#/app">Entrar</a>
        <a class="botao botao-primario botao-pequeno" href="#/app">Começar grátis</a>
      </div>
    </header>

    <main>
      <section class="hero hero-conversao">
        <div class="hero-texto" data-reveal>
          <p class="sobretitulo">Lojas · restaurantes · farmácias · mercados</p>
          <h1>A escala do mês pronta em minutos. Sem domingo descoberto.</h1>
          <p class="hero-sub">Monte por setor e unidade, receba alertas de cobertura e descanso e envie a escala de cada pessoa no WhatsApp.</p>
          <div class="hero-acoes">
            <a class="botao botao-primario botao-grande" href="#/app">Começar grátis →</a>
            <a class="botao botao-claro botao-grande" href="#/app">Ver a demo</a>
          </div>
          <p class="hero-nota"><strong>Piloto fundador gratuito</strong> · depois R$ 39,90/mês por loja — <strong>R$ 1,33/dia</strong>, equipe ilimitada</p>
        </div>
        <div class="hero-visual hero-visual-mock" data-reveal style="--d:120ms">
          ${mockupPainel()}
        </div>
      </section>

      <ul class="chips" aria-label="Benefícios principais" data-reveal>
        <li>✓ Múltiplas unidades</li>
        <li>✓ Cobertura mínima por setor</li>
        <li>✓ Alertas de descanso</li>
        <li>✓ Banco de horas</li>
        <li>✓ WhatsApp individual</li>
        <li>✓ Relatório CSV/PDF</li>
      </ul>

      <section class="secao" id="recursos">
        <p class="sobretitulo" data-reveal>Recursos</p>
        <h2 data-reveal>Tudo que a escala da sua loja precisa. Nada além.</h2>
        <div class="grade-cards grade-recursos-premium">${recursos}
        </div>
        <div class="cta-faixa" data-reveal>
          <p>Veja funcionando com a sua equipe.</p>
          <a class="botao botao-primario" href="#/app">Começar grátis →</a>
        </div>
      </section>

      <section class="secao" id="comparacao">
        <p class="sobretitulo" data-reveal>Papel e planilha × EscalaPro</p>
        <h2 data-reveal>A diferença aparece no primeiro domingo.</h2>
        <div class="comp-scroll" data-reveal>
          <table class="comp-tabela">
            <thead><tr><th scope="col"></th><th scope="col">Papel / planilha</th><th scope="col" class="comp-pro-cab">EscalaPro</th></tr></thead>
            <tbody>${comparacao}
            </tbody>
          </table>
        </div>
      </section>

      <section class="secao" id="como-funciona">
        <p class="sobretitulo" data-reveal>Como funciona</p>
        <h2 data-reveal>Três passos. Uma vez por mês.</h2>
        <ol class="passos">
          <li data-reveal><span class="passo-numero">1</span><h3>Cadastre empresa e equipe</h3><p>Unidades, setores e funcionários — CNPJ é opcional.</p></li>
          <li data-reveal style="--d:110ms"><span class="passo-numero">2</span><h3>Aplique o modelo e ajuste</h3><p>6x1, 5x2, 12x36 ou comercial; confira os alertas tocando na grade.</p></li>
          <li data-reveal style="--d:220ms"><span class="passo-numero">3</span><h3>Envie no WhatsApp</h3><p>Cada funcionário recebe a própria escala. Pronto.</p></li>
        </ol>
        <div class="cta-faixa" data-reveal>
          <a class="botao botao-primario botao-grande" href="#/app">Montar minha escala →</a>
        </div>
      </section>

      <section class="secao preco" id="preco">
        <div class="preco-cartao" data-reveal>
          <p class="sobretitulo">Preço</p>
          <h2>R$ 1,33 por dia.<br />Equipe ilimitada.</h2>
          <p class="preco-valor"><span>R$</span> 39,90<small>/mês por loja</small></p>
          <ul class="preco-lista">
            <li>Todas as unidades e setores no mesmo plano</li>
            <li>Alertas, banco de horas, trocas e histórico</li>
            <li>WhatsApp individual e relatório CSV/PDF</li>
            <li>Gerente convidado, sem custo por pessoa</li>
          </ul>
          <a class="botao botao-primario botao-largo botao-grande" href="#/app">Começar grátis no piloto fundador</a>
          <p class="preco-nota">No piloto fundador você usa grátis e monta a escala real da sua equipe. O valor de R$ 39,90/mês por loja vale depois do piloto.</p>
        </div>
      </section>

      <section class="secao faq" id="faq">
        <p class="sobretitulo" data-reveal>Dúvidas frequentes</p>
        <h2 data-reveal>Antes de começar</h2>
        <details data-reveal>
          <summary>Preciso instalar alguma coisa?</summary>
          <p>Não. Roda no navegador do celular ou do computador — e dá para fixar na tela inicial como aplicativo.</p>
        </details>
        <details data-reveal>
          <summary>Serve para 6x1, 5x2 e 12x36?</summary>
          <p>Sim, os três modelos (e o comercial) já vêm prontos, com folgas desencontradas. Qualquer dia se ajusta tocando na grade.</p>
        </details>
        <details data-reveal>
          <summary>Como a equipe recebe a escala?</summary>
          <p>Cada funcionário recebe a própria escala no WhatsApp. Também dá para exportar CSV/PDF para o RH ou imprimir para o mural.</p>
        </details>
        <details data-reveal>
          <summary>Os alertas garantem conformidade trabalhista?</summary>
          <p>Não. Eles são um apoio ao planejamento — sinalizam descanso, jornada e domingos para você decidir. Ponto, folha e obrigações trabalhistas continuam com seu sistema e seu contador.</p>
        </details>
      </section>

      <section class="secao cta-final">
        <div class="cta-final-card" data-reveal>
          <h2>Monte a escala do próximo mês agora.</h2>
          <p>Piloto fundador gratuito. Sem papel, sem domingo descoberto.</p>
          <a class="botao botao-primario botao-grande" href="#/app">Começar grátis →</a>
        </div>
      </section>
    </main>

    <footer class="rodape">
      <span class="marca marca-rodape">${marcaHtml()}</span>
      <p>Um produto Cora DevOps · Ferramenta de planejamento de escala — não substitui controle de ponto nem orientação trabalhista. Painel do topo ilustrativo, com nomes de exemplo.</p>
    </footer>
  </div>`;
}

// Animações da landing: entrada suave ao rolar (IntersectionObserver) e
// contadores dos KPIs do mockup. Respeita prefers-reduced-motion e
// economia de dados: sem movimento, tudo aparece direto no estado final.
export function ativarLanding(): void {
  const raiz = document.querySelector('.landing');
  if (!raiz || raiz.getAttribute('data-ativada') === 'sim') return;
  raiz.setAttribute('data-ativada', 'sim');

  const reduzirMovimento =
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    Boolean((navigator as { connection?: { saveData?: boolean } }).connection?.saveData);

  const contadores = raiz.querySelectorAll<HTMLElement>('[data-contar]');
  const animarContador = (el: HTMLElement): void => {
    const alvo = Number(el.dataset.contar ?? '0');
    if (reduzirMovimento || alvo <= 0) {
      el.textContent = String(alvo);
      return;
    }
    const duracao = 1100;
    const inicio = performance.now();
    const passo = (agora: number): void => {
      const progresso = Math.min(1, (agora - inicio) / duracao);
      const suave = 1 - Math.pow(1 - progresso, 3);
      el.textContent = String(Math.round(alvo * suave));
      if (progresso < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  };

  if (reduzirMovimento || !('IntersectionObserver' in window)) {
    raiz.querySelectorAll('[data-reveal]').forEach((el) => el.classList.add('revelado'));
    contadores.forEach(animarContador);
    return;
  }

  const observador = new IntersectionObserver(
    (entradas) => {
      for (const entrada of entradas) {
        if (!entrada.isIntersecting) continue;
        entrada.target.classList.add('revelado');
        entrada.target.querySelectorAll<HTMLElement>('[data-contar]').forEach(animarContador);
        observador.unobserve(entrada.target);
      }
    },
    { threshold: 0.15, rootMargin: '0px 0px -6% 0px' },
  );
  raiz.querySelectorAll('[data-reveal]').forEach((el) => observador.observe(el));
}
