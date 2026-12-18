# EscalaPro

Escala da equipe para lojas, restaurantes, farmácias e mercados: o gerente monta o
mês inteiro numa grade tocável (manhã / tarde / noite / folga), aplica modelos
rápidos (6x1, 5x2, 12x36, comercial), confere folgas, domingos e horas estimadas
por funcionário e envia o texto formatado para o grupo do WhatsApp — ou imprime
em PDF para o mural.

**Preço:** R$ 39,90/mês por loja, equipe ilimitada (piloto gratuito para as
primeiras lojas). Um produto **Cora DevOps**.

> Ferramenta de planejamento de escala. Não substitui controle de ponto, folha
> de pagamento nem orientação trabalhista.

## O que já funciona (premium)

- Landing de conversão com mockup fiel do painel em `#/`; rotas diretas
  `/entrar` e `/cadastro` caem na tela certa (fallback SPA na Vercel)
- Cadastro completo: nome da empresa, e-mail, senha, CNPJ opcional
  (máscara + validação) e WhatsApp do RH salvo no perfil para automações
- **Múltiplas unidades** com seletor, **setores com cobertura mínima** e
  alerta, **alertas automáticos** (descanso < 11h entre turnos, +6 dias
  seguidos, domingo sem folga), **feriados nacionais** marcados na grade
- **Troca de turno registrada**, **banco de horas** por funcionário (saldo
  lançado + extras estimadas pela carga semanal), **relatório mensal CSV +
  PDF**, **escala individual no WhatsApp** do funcionário, **duplicar mês
  anterior**, **histórico de alterações** e **gerente convidado por e-mail**
  (dono × gerente, sem compartilhar senha)
- App em `#/app` com login Supabase ou **modo demo local**
  quando o Supabase não está configurado — dados de exemplo, salvos só no
  navegador, com aviso na tela
- Funcionários: nome, cargo, setor, WhatsApp, carga semanal e banco de horas
- Grade mensal funcionário × dia; toque alterna M → T → N → Folga → vazio
- Modelos rápidos 6x1, 5x2, 12x36 e comercial (equipe toda ou uma pessoa;
  no 6x1 e no 12x36 as folgas saem desencontradas automaticamente)
- Copiar a 1ª semana para o resto do mês
- Resumo por funcionário: dias trabalhados, folgas, domingos trabalhados,
  horas estimadas (M/T = 8h, N = 12h) e dias sem definir
- Linha de cobertura: quantas pessoas trabalham em cada dia
- Compartilhar: WhatsApp (`wa.me`), copiar texto e imprimir/PDF (CSS de
  impressão em paisagem)
- PWA básico (manifest + service worker rede-primeiro) e grade responsiva no
  celular, com rolagem horizontal e coluna de nomes fixa

## Rodar local

```bash
npm install
npm run dev
```

Sem variáveis de ambiente, o app abre em **modo demo** — ótimo para testar e
demonstrar. Para login real, copie `.env.example` para `.env` e preencha:

```bash
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=sua-chave-anon-public
```

## Banco de dados (Supabase)

Pode usar o **mesmo projeto Supabase do Escala Fácil**: as tabelas têm prefixo
`pro_` e não mexem em nada existente.

1. Abra o projeto no [Supabase](https://supabase.com/dashboard)
2. Vá em **SQL Editor → New query**
3. Cole o conteúdo inteiro de
   [`supabase/migrations/20261218000000_escala_pro.sql`](supabase/migrations/20261218000000_escala_pro.sql)
   e clique em **Run** (é idempotente: pode rodar de novo sem quebrar)
4. Rode também
   [`supabase/migrations/20261218010000_escala_pro_premium.sql`](supabase/migrations/20261218010000_escala_pro_premium.sql)
   — colunas premium (CNPJ, WhatsApp RH, cobertura por setor, setor/WhatsApp/
   carga/banco de horas do funcionário), `pro_historico`, `pro_convites` e
   RLS com acesso de gerente convidado. Sem ela o app abre no modo básico.

Isso cria:

| Tabela | Para quê |
| --- | --- |
| `pro_empresas` | a loja de cada gerente (`dono_id` → `auth.users`) |
| `pro_funcionarios` | equipe da loja (nome, cargo, ordem) |
| `pro_escalas` | uma linha por funcionário/mês; `dias` é JSONB `{"1":"M","7":"F"}` |

RLS: dono acessa tudo da unidade; gerente convidado (e-mail em
`pro_convites`) lê/edita equipe e escala da unidade, sem gerenciar convites
nem apagar a unidade.

## Publicar na Vercel

1. Em [vercel.com](https://vercel.com), **Add New → Project** e importe o
   repositório `Corazon-DevOps/Gesto-escala` (framework Vite é detectado
   sozinho; build `npm run build`, saída `dist`)
2. Em **Settings → Environment Variables**, cadastre:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Faça o deploy e copie a URL final (ex.: `https://escala-pro.vercel.app`)

## Configurar o login (Auth URLs)

No Supabase, em **Authentication → URL Configuration**:

- **Site URL:** a URL da Vercel (ex.: `https://escala-pro.vercel.app`)
- **Redirect URLs:** adicione a URL da Vercel e, para testar local,
  `http://localhost:5173`

Em **Authentication → Providers → Email**, deixe o login por e-mail/senha
ativo. Se quiser cadastro sem confirmação por e-mail durante o piloto,
desative **Confirm email** — a pessoa já entra direto ao criar a conta.

## Estrutura

```
index.html                  meta/SEO + entrada
public/                     favicon.svg, manifest.webmanifest, sw.js
src/main.ts                 roteamento (#/ landing, #/app app), telas e eventos
src/landing.ts              landing de venda
src/logo.ts                 marca vetorial (símbolo + wordmark)
src/escala.ts               domínio: turnos, modelos, resumo, texto do WhatsApp
src/dados.ts                repositórios: demo (localStorage) e Supabase
src/supabase.ts             cliente Supabase (sem navigator.locks)
src/style.css               tema claro editorial + impressão
supabase/migrations/        SQL para rodar no Supabase
```

## Próximos passos sugeridos (pós-piloto)

- Cobrança da assinatura (Pix recorrente) e bloqueio suave de inadimplentes
- Link somente-leitura para cada funcionário ver a própria escala
- Exportar imagem da grade para o WhatsApp
- Avisos de conflito (folga de domingo, jornada acima do combinado)
- Múltiplas lojas por conta
