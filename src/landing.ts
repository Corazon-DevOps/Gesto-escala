// Landing de venda do EscalaPro — tema claro editorial, fotos ilustrativas
// geradas por IA (nunca apresentadas como clientes reais), calendário animado
// do mês corrente, contadores e animações de entrada. Sem depoimento ou
// cliente inventado: só dor, funcionamento, recursos, preço e FAQ.

const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

// Calendário do mês corrente com os turnos "acendendo" em sequência (CSS).
function calendarioAnimado(): string {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = agora.getMonth();
  const hoje = agora.getDate();
  const totalDias = new Date(ano, mes + 1, 0).getDate();
  const primeiroDiaSemana = new Date(ano, mes, 1).getDay(); // 0 = domingo
  const turnos = ['m', 't', 'm', 'f', 't', 'm', 'n'];
  const cabecalho = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
    .map((d) => `<span class="cal-semana">${d}</span>`)
    .join('');
  const vazios = Array.from({ length: primeiroDiaSemana }, () => '<span class="cal-dia cal-vazio"></span>').join('');
  const dias = Array.from({ length: totalDias }, (_, i) => {
    const dia = i + 1;
    const turno = turnos[(dia + mes) % turnos.length];
    const classeHoje = dia === hoje ? ' cal-hoje' : '';
    return `<span class="cal-dia turno-${turno}${classeHoje}" style="--i:${i}">${dia}</span>`;
  }).join('');
  return `
  <figure class="calendario" aria-label="Calendário ilustrativo de ${MESES[mes]} com turnos coloridos">
    <figcaption>
      <span class="cal-mes">${MESES[mes]} <small>${ano}</small></span>
      <span class="cal-selo">escala pronta ✓</span>
    </figcaption>
    <div class="cal-grade">${cabecalho}${vazios}${dias}</div>
    <p class="cal-legenda">
      <span><i class="ponto ponto-m"></i>Manhã</span>
      <span><i class="ponto ponto-t"></i>Tarde</span>
      <span><i class="ponto ponto-n"></i>Noite</span>
      <span><i class="ponto ponto-f"></i>Folga</span>
    </p>
  </figure>`;
}

function miniGradeAnimada(): string {
  const nomes: [string, string][] = [
    ['Ana', 'Caixa'],
    ['Bruno', 'Atendente'],
    ['Carla', 'Estoque'],
    ['Diego', 'Entrega'],
  ];
  const cabecalho = Array.from({ length: 14 }, (_, i) => `<th>${i + 1}</th>`).join('');
  let ordem = 0;
  const linhas = nomes
    .map(([nome, cargo], i) => {
      const celulas = Array.from({ length: 14 }, (_, d) => {
        const dia = d + 1;
        const folga = (dia + i * 2) % 7 === 0;
        const turno = folga ? 'F' : i % 2 === 0 ? 'M' : 'T';
        ordem += 1;
        return `<td><span class="celula turno-${turno.toLowerCase()} celula-animada" style="--i:${ordem}">${turno}</span></td>`;
      }).join('');
      return `<tr><th class="mini-nome">${nome}<small>${cargo}</small></th>${celulas}</tr>`;
    })
    .join('');
  return `
  <div class="mini-scroll"><table><thead><tr><th></th>${cabecalho}</tr></thead><tbody>${linhas}</tbody></table></div>`;
}

// Grade "no papel": riscada, com trocas à caneta e um domingo descoberto.
function gradePapel(): string {
  const linhas = ['Ana', 'Bruno', 'Carla', 'Diego']
    .map((nome, i) => {
      const celulas = Array.from({ length: 7 }, (_, d) => {
        const domingoDescoberto = d === 6 && i < 3;
        const riscado = (d + i) % 3 === 0;
        const letra = domingoDescoberto ? 'F' : (d + i) % 2 === 0 ? 'M' : 'T';
        const classe = domingoDescoberto ? ' papel-alerta' : riscado ? ' papel-riscado' : '';
        return `<td><span class="celula papel-celula${classe}">${letra}</span></td>`;
      }).join('');
      return `<tr><th class="mini-nome">${nome}</th>${celulas}</tr>`;
    })
    .join('');
  const cabecalho = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']
    .map((d, i) => `<th class="${i === 6 ? 'papel-domingo' : ''}">${d}</th>`)
    .join('');
  return `
  <div class="mini-scroll"><table><thead><tr><th></th>${cabecalho}</tr></thead><tbody>${linhas}</tbody></table></div>
  <p class="papel-aviso">⚠ Domingo: 3 folgas no mesmo dia — descoberto no sábado à noite.</p>`;
}

export function htmlLanding(): string {
  return `
  <div class="landing">
    <header class="topo">
      <a class="marca" href="#/">
        <span class="marca-icone" aria-hidden="true"><svg viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0e3b33"/><g fill="#f4efe4"><rect x="12" y="14" width="11" height="11" rx="3"/><rect x="27" y="14" width="11" height="11" rx="3" opacity=".45"/><rect x="42" y="14" width="11" height="11" rx="3"/><rect x="12" y="29" width="11" height="11" rx="3" opacity=".45"/><rect x="27" y="29" width="11" height="11" rx="3"/><rect x="42" y="29" width="11" height="11" rx="3" opacity=".45"/><rect x="12" y="44" width="11" height="11" rx="3"/></g><rect x="27" y="44" width="26" height="11" rx="3" fill="#e86a2c"/></svg></span>
        Escala<strong>Pro</strong>
      </a>
      <nav class="topo-nav">
        <a href="#como-funciona">Como funciona</a>
        <a href="#recursos">Recursos</a>
        <a href="#preco">Preço</a>
        <a href="#faq">Dúvidas</a>
      </nav>
      <a class="botao botao-primario botao-pequeno" href="#/app">Começar grátis</a>
    </header>

    <main>
      <section class="hero">
        <div class="hero-texto" data-reveal>
          <p class="sobretitulo">Para lojas, restaurantes, farmácias e mercados</p>
          <h1>A escala da equipe pronta em minutos — sem papel, sem erro de folga.</h1>
          <p class="hero-sub">Você monta o mês inteiro tocando na grade, confere folgas e domingos de relance e manda o texto pronto para o grupo do WhatsApp. Chega de refazer a escala no Excel toda vez que alguém troca de turno.</p>
          <div class="hero-acoes">
            <a class="botao botao-primario" href="#/app">Começar grátis no piloto</a>
            <a class="botao botao-claro" href="#como-funciona">Ver como funciona</a>
          </div>
          <p class="hero-nota">Piloto gratuito para as primeiras lojas · depois, R$ 39,90/mês por loja, equipe ilimitada · sem fidelidade</p>
        </div>
        <div class="hero-visual" data-reveal style="--d:120ms">
          <figure class="hero-foto">
            <img src="/img/gerente-loja.webp" alt="Gerente de loja sorrindo ao conferir o celular, com a equipe trabalhando ao fundo" width="1000" height="750" fetchpriority="high" />
            <figcaption>Foto ilustrativa</figcaption>
          </figure>
          ${calendarioAnimado()}
          <div class="hero-toast" aria-hidden="true">
            <span class="toast-icone">✓</span>
            <span><strong>Escala enviada</strong><small>grupo da equipe no WhatsApp</small></span>
          </div>
        </div>
      </section>

      <section class="contadores" aria-label="O EscalaPro em números">
        <div class="contador" data-reveal>
          <strong><span data-contar="31">0</span></strong>
          <span>dias do mês montados de uma vez</span>
        </div>
        <div class="contador" data-reveal style="--d:80ms">
          <strong><span data-contar="4">0</span></strong>
          <span>modelos prontos: 6x1, 5x2, 12x36 e comercial</span>
        </div>
        <div class="contador" data-reveal style="--d:160ms">
          <strong>até <span data-contar="6">0</span>h</strong>
          <span>economizadas por mês na montagem*</span>
        </div>
        <div class="contador" data-reveal style="--d:240ms">
          <strong><span data-contar="1">0</span> toque</strong>
          <span>para enviar a escala no WhatsApp</span>
        </div>
        <p class="contadores-nota">*Estimativa para uma equipe de cerca de 10 pessoas, comparando montar e refazer a escala no papel/planilha com aplicar um modelo e ajustar tocando na grade.</p>
      </section>

      <section class="secao dor">
        <p class="sobretitulo" data-reveal>A dor de todo mês</p>
        <h2 data-reveal>Escala no papel cobra caro — e em silêncio.</h2>
        <div class="grade-cards">
          <article class="card" data-reveal>
            <h3>Domingo sem cobertura</h3>
            <p>Você descobre no sábado à noite que dois folgam no mesmo domingo e a loja abre desfalcada — ou fecha.</p>
          </article>
          <article class="card" data-reveal style="--d:90ms">
            <h3>Hora extra sem planejar</h3>
            <p>Sem enxergar o mês inteiro, a escala estoura a jornada de um e sobra folga para outro. A conta chega na folha.</p>
          </article>
          <article class="card" data-reveal style="--d:180ms">
            <h3>“Qual é minha folga?”</h3>
            <p>A foto da escala no grupo se perde, cada um entende uma versão e você vira o SAC da própria equipe.</p>
          </article>
        </div>
      </section>

      <section class="secao antes-depois">
        <p class="sobretitulo" data-reveal>Antes × depois</p>
        <h2 data-reveal>Do papel riscado à grade que se confere sozinha.</h2>
        <div class="comparacao">
          <article class="comparacao-card comparacao-papel" data-reveal>
            <h3><span class="comparacao-rotulo rotulo-papel">No papel</span></h3>
            ${gradePapel()}
          </article>
          <div class="comparacao-seta" aria-hidden="true">→</div>
          <article class="comparacao-card comparacao-pro" data-reveal style="--d:140ms">
            <h3><span class="comparacao-rotulo rotulo-pro">No EscalaPro</span></h3>
            ${miniGradeAnimada()}
            <p class="mini-nota">Grade ilustrativa com nomes de exemplo. Na sua loja, entram os nomes reais da equipe.</p>
          </article>
        </div>
        <figure class="foto-larga" data-reveal>
          <img src="/img/papel-x-celular.webp" alt="Mãos segurando um celular sobre o balcão, com a folha de escala amassada ao lado" width="1000" height="750" loading="lazy" />
          <figcaption>A folha amassada aposenta. A escala mora no celular — foto ilustrativa.</figcaption>
        </figure>
      </section>

      <section class="secao" id="como-funciona">
        <p class="sobretitulo" data-reveal>Como funciona</p>
        <h2 data-reveal>Três passos, uma vez por mês.</h2>
        <div class="passos-wrap">
          <ol class="passos passos-coluna">
            <li data-reveal>
              <span class="passo-numero">1</span>
              <div>
                <h3>Cadastre a equipe</h3>
                <p>Nome e cargo de cada funcionário. Leva menos de um minuto por pessoa — e fica salvo para os próximos meses.</p>
              </div>
            </li>
            <li data-reveal style="--d:110ms">
              <span class="passo-numero">2</span>
              <div>
                <h3>Aplique um modelo e ajuste tocando</h3>
                <p>6x1, 5x2, 12x36 ou comercial preenchem o mês inteiro com as folgas desencontradas. Depois é só tocar na célula para trocar manhã, tarde, noite ou folga.</p>
              </div>
            </li>
            <li data-reveal style="--d:220ms">
              <span class="passo-numero">3</span>
              <div>
                <h3>Confira e envie no WhatsApp</h3>
                <p>O resumo mostra dias trabalhados, folgas, domingos e horas estimadas por pessoa. Um toque gera o texto formatado para o grupo — ou imprima e cole no mural.</p>
              </div>
            </li>
          </ol>
          <figure class="passos-foto" data-reveal style="--d:160ms">
            <img src="/img/equipe-restaurante.webp" alt="Gerente mostrando a escala no tablet para dois funcionários de restaurante" width="1000" height="750" loading="lazy" />
            <figcaption>Todo mundo vendo a mesma escala, sem versão perdida no grupo — foto ilustrativa.</figcaption>
          </figure>
        </div>
      </section>

      <section class="secao" id="recursos">
        <p class="sobretitulo" data-reveal>Recursos</p>
        <h2 data-reveal>Feito para quem gerencia no balcão, não no escritório.</h2>
        <div class="grade-cards grade-recursos">
          <article class="card" data-reveal><h3>Grade mensal tocável</h3><p>Funcionário × dia, com manhã, tarde, noite e folga em cores. No celular, a coluna de nomes fica fixa enquanto você rola os dias.</p></article>
          <article class="card" data-reveal style="--d:70ms"><h3>Modelos rápidos</h3><p>6x1, 5x2, 12x36 e comercial aplicados na equipe toda ou em uma pessoa, já desencontrando as folgas.</p></article>
          <article class="card" data-reveal style="--d:140ms"><h3>Copiar a semana</h3><p>Montou a primeira semana do seu jeito? Repita o padrão para o resto do mês com um toque.</p></article>
          <article class="card" data-reveal><h3>Resumo por funcionário</h3><p>Dias trabalhados, folgas, domingos trabalhados e horas estimadas — para ninguém passar do ponto sem você ver.</p></article>
          <article class="card" data-reveal style="--d:70ms"><h3>Cobertura por dia</h3><p>A linha de cobertura mostra quantas pessoas trabalham em cada dia. Domingo com zero gente aparece antes de virar problema.</p></article>
          <article class="card" data-reveal style="--d:140ms"><h3>WhatsApp e impressão</h3><p>Texto formatado pronto para o grupo da equipe, cópia rápida ou PDF pela impressão — para o mural da loja.</p></article>
        </div>
      </section>

      <section class="secao preco" id="preco">
        <div class="preco-cartao" data-reveal>
          <p class="sobretitulo">Preço</p>
          <h2>Um preço por loja.<br />Equipe ilimitada.</h2>
          <p class="preco-valor"><span>R$</span> 39,90<small>/mês por loja</small></p>
          <ul class="preco-lista">
            <li>Funcionários ilimitados, sem custo por pessoa</li>
            <li>Modelos 6x1, 5x2, 12x36 e comercial</li>
            <li>Envio para WhatsApp e impressão/PDF</li>
            <li>Funciona no celular, sem instalar nada (dá para fixar na tela inicial)</li>
            <li>Sem fidelidade: cancele quando quiser</li>
          </ul>
          <a class="botao botao-primario botao-largo" href="#/app">Começar grátis no piloto</a>
          <p class="preco-nota">Estamos abrindo o piloto com as primeiras lojas: você usa grátis, monta a escala real da sua equipe e conta o que faltou. O preço de R$ 39,90/mês vale depois do piloto.</p>
        </div>
      </section>

      <section class="secao faq" id="faq">
        <p class="sobretitulo" data-reveal>Dúvidas frequentes</p>
        <h2 data-reveal>Antes de começar</h2>
        <details data-reveal>
          <summary>Preciso instalar alguma coisa?</summary>
          <p>Não. O EscalaPro roda no navegador do celular ou do computador. Se quiser, dá para adicionar à tela inicial e usar como aplicativo.</p>
        </details>
        <details data-reveal>
          <summary>Serve para escala 12x36 e 6x1?</summary>
          <p>Sim. Os modelos 6x1, 5x2, 12x36 e comercial já vêm prontos e desencontram as folgas da equipe. Qualquer dia pode ser ajustado tocando na célula.</p>
        </details>
        <details data-reveal>
          <summary>Como a equipe recebe a escala?</summary>
          <p>Um botão gera o texto formatado da escala do mês e abre o WhatsApp para você enviar ao grupo. Também dá para copiar o texto ou imprimir em PDF para o mural.</p>
        </details>
        <details data-reveal>
          <summary>O EscalaPro substitui o ponto ou o contador?</summary>
          <p>Não. Ele é uma ferramenta de planejamento da escala: ajuda a montar, conferir folgas e comunicar. Controle de ponto, folha e obrigações trabalhistas continuam com seu sistema e seu contador.</p>
        </details>
        <details data-reveal>
          <summary>E se minha equipe for grande?</summary>
          <p>O preço é por loja, com equipe ilimitada. A grade foi pensada para equipes de 5 a 50 pessoas, típicas de loja, restaurante, farmácia e mercado.</p>
        </details>
        <details data-reveal>
          <summary>Meus dados ficam onde?</summary>
          <p>Com login, sua escala fica salva na sua conta e só você acessa. Sem login, o modo de demonstração guarda tudo apenas no seu navegador.</p>
        </details>
      </section>

      <section class="secao cta-final">
        <h2 data-reveal>Monte a escala do próximo mês agora.</h2>
        <p data-reveal>Entre no piloto gratuito, cadastre a equipe e veja a grade pronta em minutos.</p>
        <a class="botao botao-primario" href="#/app" data-reveal>Começar grátis</a>
      </section>
    </main>

    <footer class="rodape">
      <span class="marca marca-rodape">Escala<strong>Pro</strong></span>
      <p>Um produto Cora DevOps · Ferramenta de planejamento de escala — não substitui controle de ponto nem orientação trabalhista. Fotos ilustrativas geradas por IA.</p>
    </footer>
  </div>`;
}

// Animações da landing: entrada suave ao rolar (IntersectionObserver),
// contadores animados e pausa do calendário fora da tela.
// Respeita prefers-reduced-motion e economia de dados.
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
    const duracao = 1300;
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
    raiz.querySelector('.calendario')?.classList.add('cal-pausado');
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
    { threshold: 0.18, rootMargin: '0px 0px -6% 0px' },
  );
  raiz.querySelectorAll('[data-reveal]').forEach((el) => observador.observe(el));

  // Calendário só anima enquanto está visível (poupa bateria/CPU no celular).
  const calendario = raiz.querySelector('.calendario');
  if (calendario) {
    const observadorCal = new IntersectionObserver(
      (entradas) => {
        for (const entrada of entradas) {
          calendario.classList.toggle('cal-pausado', !entrada.isIntersecting);
        }
      },
      { threshold: 0.05 },
    );
    observadorCal.observe(calendario);
  }
}
