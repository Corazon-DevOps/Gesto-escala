// Landing de venda do EscalaPro — tema claro editorial, sem depoimento ou
// cliente inventado: só dor, funcionamento, recursos, preço e FAQ.

function miniGrade(): string {
  const nomes: [string, string][] = [
    ['Ana', 'Caixa'],
    ['Bruno', 'Atendente'],
    ['Carla', 'Estoque'],
    ['Diego', 'Entrega'],
  ];
  const cabecalho = Array.from({ length: 14 }, (_, i) => `<th>${i + 1}</th>`).join('');
  const linhas = nomes
    .map(([nome, cargo], i) => {
      const celulas = Array.from({ length: 14 }, (_, d) => {
        const dia = d + 1;
        const folga = (dia + i * 2) % 7 === 0;
        const turno = folga ? 'F' : i % 2 === 0 ? 'M' : 'T';
        return `<td><span class="celula turno-${turno.toLowerCase()}">${turno}</span></td>`;
      }).join('');
      return `<tr><th class="mini-nome">${nome}<small>${cargo}</small></th>${celulas}</tr>`;
    })
    .join('');
  return `
  <figure class="mini-grade" aria-label="Exemplo ilustrativo da grade mensal de escala">
    <figcaption><span>Escala do mês</span><span class="mini-legenda"><i class="ponto ponto-m"></i>Manhã <i class="ponto ponto-t"></i>Tarde <i class="ponto ponto-f"></i>Folga</span></figcaption>
    <div class="mini-scroll"><table><thead><tr><th></th>${cabecalho}</tr></thead><tbody>${linhas}</tbody></table></div>
    <p class="mini-nota">Grade ilustrativa com nomes de exemplo. Na sua loja, entram os nomes reais da equipe.</p>
  </figure>`;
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
        <div class="hero-texto">
          <p class="sobretitulo">Para lojas, restaurantes, farmácias e mercados</p>
          <h1>A escala da equipe pronta em minutos — sem papel, sem erro de folga.</h1>
          <p class="hero-sub">Você monta o mês inteiro tocando na grade, confere folgas e domingos de relance e manda o texto pronto para o grupo do WhatsApp. Chega de refazer a escala no Excel toda vez que alguém troca de turno.</p>
          <div class="hero-acoes">
            <a class="botao botao-primario" href="#/app">Começar grátis no piloto</a>
            <a class="botao botao-claro" href="#como-funciona">Ver como funciona</a>
          </div>
          <p class="hero-nota">Piloto gratuito para as primeiras lojas · depois, R$ 39,90/mês por loja, equipe ilimitada · sem fidelidade</p>
        </div>
        ${miniGrade()}
      </section>

      <section class="secao dor">
        <p class="sobretitulo">A dor de todo mês</p>
        <h2>Escala no papel cobra caro — e em silêncio.</h2>
        <div class="grade-cards">
          <article class="card">
            <h3>Domingo sem cobertura</h3>
            <p>Você descobre no sábado à noite que dois folgam no mesmo domingo e a loja abre desfalcada — ou fecha.</p>
          </article>
          <article class="card">
            <h3>Hora extra sem planejar</h3>
            <p>Sem enxergar o mês inteiro, a escala estoura a jornada de um e sobra folga para outro. A conta chega na folha.</p>
          </article>
          <article class="card">
            <h3>“Qual é minha folga?”</h3>
            <p>A foto da escala no grupo se perde, cada um entende uma versão e você vira o SAC da própria equipe.</p>
          </article>
        </div>
      </section>

      <section class="secao" id="como-funciona">
        <p class="sobretitulo">Como funciona</p>
        <h2>Três passos, uma vez por mês.</h2>
        <ol class="passos">
          <li>
            <span class="passo-numero">1</span>
            <h3>Cadastre a equipe</h3>
            <p>Nome e cargo de cada funcionário. Leva menos de um minuto por pessoa — e fica salvo para os próximos meses.</p>
          </li>
          <li>
            <span class="passo-numero">2</span>
            <h3>Aplique um modelo e ajuste tocando</h3>
            <p>6x1, 5x2, 12x36 ou comercial preenchem o mês inteiro com as folgas desencontradas. Depois é só tocar na célula para trocar manhã, tarde, noite ou folga.</p>
          </li>
          <li>
            <span class="passo-numero">3</span>
            <h3>Confira e envie no WhatsApp</h3>
            <p>O resumo mostra dias trabalhados, folgas, domingos e horas estimadas por pessoa. Um toque gera o texto formatado para o grupo — ou imprima e cole no mural.</p>
          </li>
        </ol>
      </section>

      <section class="secao" id="recursos">
        <p class="sobretitulo">Recursos</p>
        <h2>Feito para quem gerencia no balcão, não no escritório.</h2>
        <div class="grade-cards grade-recursos">
          <article class="card"><h3>Grade mensal tocável</h3><p>Funcionário × dia, com manhã, tarde, noite e folga em cores. No celular, a coluna de nomes fica fixa enquanto você rola os dias.</p></article>
          <article class="card"><h3>Modelos rápidos</h3><p>6x1, 5x2, 12x36 e comercial aplicados na equipe toda ou em uma pessoa, já desencontrando as folgas.</p></article>
          <article class="card"><h3>Copiar a semana</h3><p>Montou a primeira semana do seu jeito? Repita o padrão para o resto do mês com um toque.</p></article>
          <article class="card"><h3>Resumo por funcionário</h3><p>Dias trabalhados, folgas, domingos trabalhados e horas estimadas — para ninguém passar do ponto sem você ver.</p></article>
          <article class="card"><h3>Cobertura por dia</h3><p>A linha de cobertura mostra quantas pessoas trabalham em cada dia. Domingo com zero gente aparece antes de virar problema.</p></article>
          <article class="card"><h3>WhatsApp e impressão</h3><p>Texto formatado pronto para o grupo da equipe, cópia rápida ou PDF pela impressão — para o mural da loja.</p></article>
        </div>
      </section>

      <section class="secao preco" id="preco">
        <div class="preco-cartao">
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
        <p class="sobretitulo">Dúvidas frequentes</p>
        <h2>Antes de começar</h2>
        <details>
          <summary>Preciso instalar alguma coisa?</summary>
          <p>Não. O EscalaPro roda no navegador do celular ou do computador. Se quiser, dá para adicionar à tela inicial e usar como aplicativo.</p>
        </details>
        <details>
          <summary>Serve para escala 12x36 e 6x1?</summary>
          <p>Sim. Os modelos 6x1, 5x2, 12x36 e comercial já vêm prontos e desencontram as folgas da equipe. Qualquer dia pode ser ajustado tocando na célula.</p>
        </details>
        <details>
          <summary>Como a equipe recebe a escala?</summary>
          <p>Um botão gera o texto formatado da escala do mês e abre o WhatsApp para você enviar ao grupo. Também dá para copiar o texto ou imprimir em PDF para o mural.</p>
        </details>
        <details>
          <summary>O EscalaPro substitui o ponto ou o contador?</summary>
          <p>Não. Ele é uma ferramenta de planejamento da escala: ajuda a montar, conferir folgas e comunicar. Controle de ponto, folha e obrigações trabalhistas continuam com seu sistema e seu contador.</p>
        </details>
        <details>
          <summary>E se minha equipe for grande?</summary>
          <p>O preço é por loja, com equipe ilimitada. A grade foi pensada para equipes de 5 a 50 pessoas, típicas de loja, restaurante, farmácia e mercado.</p>
        </details>
        <details>
          <summary>Meus dados ficam onde?</summary>
          <p>Com login, sua escala fica salva na sua conta e só você acessa. Sem login, o modo de demonstração guarda tudo apenas no seu navegador.</p>
        </details>
      </section>

      <section class="secao cta-final">
        <h2>Monte a escala do próximo mês agora.</h2>
        <p>Entre no piloto gratuito, cadastre a equipe e veja a grade pronta em minutos.</p>
        <a class="botao botao-primario" href="#/app">Começar grátis</a>
      </section>
    </main>

    <footer class="rodape">
      <span class="marca marca-rodape">Escala<strong>Pro</strong></span>
      <p>Um produto Cora DevOps · Ferramenta de planejamento de escala — não substitui controle de ponto nem orientação trabalhista.</p>
    </footer>
  </div>`;
}
