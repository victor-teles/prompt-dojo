# Prompt Dojo

Jogo multiplayer em que desenvolvedores competem escrevendo prompts para tarefas de coding com IA; cada submissão é avaliada e ranqueada dentro de uma partida fechada.

## Language

**Partida**:
Sessão de jogo fechada com exatamente três **Rodadas**; nasce na criação com **Pacote de tarefas**, termina após a terceira **Rodada** ou ao encerrar, e é efêmera — dados descartados pouco depois (sem histórico público).
_Avoid_: sala (como lobby persistente), sessão, game room

**Rodada**:
Um ciclo dentro da partida: tarefa exibida, tempo para escrever o prompt, avaliação e revelação de resultados.
_Avoid_: round (em UI pode aparecer traduzido), turno, fase

**Tempo de escrita**:
Duração de `escrevendo` em uma **Rodada**; definido na criação da **Partida** (2, 3 ou 5 minutos, padrão 3) e extensível pelo **Facilitador**.
_Avoid_: timer, countdown, deadline (genérico)

**Pausa**:
Interrupção do **Facilitador** durante `escrevendo` que congela o timer, a edição nos **Editores da rodada** e a **Presença ao vivo** até retomar.
_Avoid_: break, freeze, suspend (genérico)

**Jogador**:
Participante de uma partida com nome de exibição único nessa partida.
_Avoid_: usuário, player, conta

**Assento**:
Vínculo persistente entre um jogador e uma partida; permite reconectar após recarregar sem perder identidade nem pontuação. No máximo 30 **Assentos** por **Partida** no MVP.
_Avoid_: sessão de login, token de usuário, player slot (em UI)

**Prompt**:
Texto que o jogador envia na rodada como instrução que daria a uma IA de coding para executar a tarefa.
_Avoid_: resposta, código, submission (em UI)

**Editor da rodada**:
Superfície de escrita do **Assento** para compor o **Prompt** da **Rodada** ativa.
_Avoid_: textarea, input, documento

**Presença ao vivo**:
Avatares na **Rodada** (robô, gato, foguete, fantasma, mini dev) movidos com teclas direcionais, com nome e sinais de atividade (digitando, caracteres), sem exibir o texto do **Prompt** alheio.
_Avoid_: multiplayer, live cursors, colaboração

**Avatar**:
Figura escolhida pelo **Jogador** ao entrar na **Partida**; representa o **Assento** no dojo ao vivo.
_Avoid_: skin, emoji, icon

**Tarefa**:
Enunciado técnico da rodada que o prompt deve endereçar.
_Avoid_: challenge, task (em UI pode aparecer traduzido), exercício

**Pacote de tarefas**:
Conjunto de três **Tarefas** escolhidas e ordenadas na criação da **Partida**; a ordem define a sequência das **Rodadas**.
_Avoid_: playlist, deck, trilha (genérico)

**Avaliação**:
Resultado estruturado da análise de um **Prompt** em relação à **Tarefa** da **Rodada**, com notas por critério e feedback curto.
_Avoid_: score, correção, review da IA

**Fase de avaliação**:
Intervalo após `escrevendo` em que o sistema processa em paralelo as **Avaliações** (e **Prompt refinado**) em silêncio; nenhuma pontuação é revelada até o fim das três **Rodadas**. O **Facilitador** avança para a próxima rodada (ou encerra a partida) quando as avaliações concluírem.
_Avoid_: scoring, processing, loading

**Rubrica**:
Conjunto fixo de seis **Critérios** e pesos máximos usados em toda **Avaliação** (Contexto 20, Objetivo 20, Restrições 20, Exemplos 15, Critérios de aceitação 20, Clareza 5).
_Avoid_: COREC (na interface), framework, scorecard

**Critério**:
Uma dimensão da **Rubrica** com pontuação parcial e comentário.
_Avoid_: categoria, rubric item, dimensão (genérico)

**Prompt refinado**:
Versão sugerida do **Prompt** do jogador, produzida após a **Avaliação** para ensinar o que faltou.
_Avoid_: prompt melhorado, prompt otimizado, golden prompt

**Modo demonstração**:
Quando a **Avaliação** exibida vem de resultado pré-validado para a **Tarefa**, em vez de inferência ao vivo — usado para garantir estabilidade na apresentação.
_Avoid_: mock, fake, offline scoring

**Destaque da rodada**:
Único **Prompt** exibido no telão com **Avaliação** e **Prompt refinado**; reservado para uso futuro — no MVP a revelação é só ao final da **Partida**.
_Avoid_: spotlight, prompt da vez, vencedor da rodada (no telão)

**Painel do jogador**:
Visão privada do **Assento** com **Avaliação** completa e **Prompt refinado** de cada **Rodada**, revelada somente ao encerrar a **Partida** (junto com o **Ranking da partida**).
_Avoid_: minha tela, dashboard, resultados

**Telão**:
Visão pública projetada em URL dedicada (ex.: `/p/:slug/telao?k=…`): timer, tarefa durante escrita e **Ranking da partida** ao encerrar, sem controles de condução.
_Avoid_: tela principal, projector view, stage

**Link do telão**:
URL só leitura para o projetor; aberta a partir da **Condução** por atalho do **Facilitador**; compartilha o **Token do facilitador** (ou token derivado só leitura).
_Avoid_: segunda tela, cast URL, display mode

**Ranking da rodada**:
Ordenação dos **Assentos** pela pontuação total obtida na **Rodada** atual.
_Avoid_: leaderboard, placar

**Ranking da partida**:
Ordenação dos **Assentos** pela soma das pontuações das três **Rodadas** da **Partida**.
_Avoid_: ranking geral, classificação final, overall

**Distintivo**:
Reconhecimento curado ao encerrar a **Partida** para o **Assento** destaque em uma dimensão; não altera a pontuação, só a narrativa competitiva.
_Avoid_: badge, achievement, troféu

**Melhor Contexto**:
**Distintivo** da **Rodada** para maior nota no critério Contexto.
_Avoid_: context king, melhor C

**Mais Claro**:
**Distintivo** da **Rodada** para maior nota no critério Clareza.
_Avoid_: clarity award

**Prompt mais Completo**:
**Distintivo** da **Rodada** para maior pontuação total na **Rodada**.
_Avoid_: vencedor, campeão da rodada

**Prompt perigoso**:
**Distintivo** da **Rodada** para o **Prompt** não vazio que tem a menor soma em Restrições + Critérios de aceitação entre os concorrentes, ou pontuação total abaixo de 40; no **Telão** é exibido sem nome do **Assento**, com indicação do motivo (dimensões ou limiar).
_Avoid_: piores práticas, red flag

**Facilitador**:
Quem criou a partida; conduz ao vivo (iniciar cada **Rodada**, pausar, estender, avançar após avaliação) e não compete no ranking; após `escrevendo`, vê todos os **Prompts** da **Rodada** na condução, mas não as pontuações até o fim.
_Avoid_: host, admin, mestre de cerimônia, jogador-host

**Condução**:
Visão do **Facilitador** no **Link do facilitador**: estado da **Partida**, controles de **Rodada**, atalho para abrir o **Link do telão** e, após o fim de `escrevendo`, leitura de todos os **Prompts** submetidos sem revelar notas intermediárias.
_Avoid_: backoffice, admin dashboard, host panel

**Lobby**:
Estado da **Partida** antes da primeira **Rodada**, enquanto **Jogadores** entram via **Link da partida** e o **Facilitador** ainda não iniciou a rodada 1.
_Avoid_: sala de espera, waiting room, queue

**Slug da partida**:
Identificador curto na URL compartilhável pela qual **Jogadores** entram na **Partida** (ex.: link `/p/x7k2` e QR apontando para ele).
_Avoid_: código da sala, room id, pin

**Link da partida**:
URL pública que contém o **Slug da partida** e inicia o fluxo de entrada do **Jogador**.
_Avoid_: invite link, deep link (genérico)

**Link do facilitador**:
URL separada do **Link da partida**, com token secreto na query (ex.: `/p/:slug/conduzir?k=…`), usada só pelo **Facilitador** para conduzir a **Partida**; não vai no QR nem para **Jogadores**.
_Avoid_: admin panel, host URL, backoffice

**Token do facilitador**:
Segredo gerado na criação da **Partida** e exigido no **Link do facilitador**; quem não possui o token não conduz a partida.
_Avoid_: senha, API key, host secret (genérico)

**Pacote palestra**:
**Preset** curado de três a cinco **Tarefas** com **Modo demonstração** pré-validado; na criação da **Partida**, o **Facilitador** marca três delas para compor o **Pacote de tarefas**.
_Avoid_: playlist default, seed data, template (genérico)

## Relationships

- Uma **Partida** é criada com um **Pacote de tarefas**; cada **Tarefa** do pacote gera uma **Rodada** na ordem definida
- A **Partida** permanece em **Lobby** até o **Facilitador** iniciar a rodada 1; após isso, novos **Jogadores** não podem entrar
- Uma **Rodada** apresenta exatamente uma **Tarefa**
- Cada **Jogador** ocupa exatamente um **Assento** por **Partida**
- Cada **Assento** envia no máximo um **Prompt** por **Rodada**
- Cada **Prompt** submetido gera no máximo uma **Avaliação** por **Rodada**
- Uma **Avaliação** contém vários **Critérios** e pode produzir um **Prompt refinado**
- Cada **Jogador** escolhe um **Avatar** ao obter **Assento**
- Durante `escrevendo`, cada **Assento** usa seu **Editor da rodada** privado; **Presença ao vivo** mostra **Avatares** flutuantes e sinais de atividade
- Ao encerrar a **Partida**, o **Telão** exibe **Distintivos** curados e o **Ranking da partida**
- Pontuações, **Distintivos** e rankings permanecem ocultos durante as três **Rodadas**; a revelação ocorre só ao encerrar a **Partida**
- **Distintivos** não acumulam pontos no **Ranking da partida**; são calculados com base na última rodada avaliada no encerramento
- O **Telão** mostra **Ranking da partida** somente ao encerrar
- **Presença ao vivo** encerra ao sair de `escrevendo`
- O **Prompt** avaliado é o texto vigente no **Editor da rodada** ao encerrar `escrevendo`; envio antecipado não trava edição
- **Prompt** vazio ao encerrar `escrevendo` recebe **Avaliação** com pontuação zero em todos os **Critérios** e conta como 0 no **Ranking da rodada** e no **Ranking da partida**
- O **Ranking da partida** é a soma das pontuações do **Assento** nas três **Rodadas**
- Exatamente um **Facilitador** por **Partida**, fixo desde a criação; o papel não se transfere no MVP
- O **Facilitador** não ocupa **Assento** nem envia **Prompt**
- O **Facilitador** não entra no ranking da **Partida**

## Example dialogue

> **Dev:** "Se o **Jogador** recarregar a página, perde o ranking?"
> **Domain expert:** "Não — o **Assento** restaura o mesmo **Jogador** na **Partida**; o nome exibido continua o mesmo desde que não haja outro assento com esse nome."

> **Dev:** "Dois jogadores podem usar o mesmo nome na **Partida**?"
> **Domain expert:** "Não — o nome de exibição é único por partida; o segundo precisa escolher outro."

> **Dev:** "O palestrante pode jogar uma **Rodada** e aparecer no ranking?"
> **Domain expert:** "Não no MVP — quem cria a **Partida** é só **Facilitador**; competidores entram por outro fluxo, com **Assento**."

> **Dev:** "Todo mundo vê o **Prompt refinado** de todos no telão?"
> **Domain expert:** "Não — no MVP as pontuações só aparecem no **Ranking da partida** ao encerrar; não há revelação por rodada."

> **Dev:** "Jogador precisa digitar um código na home?"
> **Domain expert:** "Não no MVP — o **Facilitador** compartilha o **Link da partida**; o **Slug da partida** está na URL."

> **Dev:** "Facilitador e jogador abrem a mesma URL?"
> **Domain expert:** "Não — o **Facilitador** abre o **Link do facilitador** com **Token do facilitador**; jogadores só o **Link da partida** sem segredo."

> **Dev:** "Qualquer um com o slug pode pausar a partida?"
> **Domain expert:** "Não — condução exige o token secreto do **Link do facilitador**."

> **Dev:** "Quem chega depois da rodada 1 ainda joga?"
> **Domain expert:** "Não no MVP — entrada só no **Lobby**, antes da rodada 1 começar."

> **Dev:** "Jogador pode ver o pódio uma semana depois?"
> **Domain expert:** "Não — **Partida** efêmera; após encerrar, o **Link da partida** expira e não há histórico."

> **Dev:** "Palestrante pode ler os prompts enquanto a turma escreve?"
> **Domain expert:** "Não — na **Condução**, os **Prompts** só aparecem depois que `escrevendo` termina."

> **Dev:** "O projetor usa a mesma tela de condução?"
> **Domain expert:** "Não — o **Telão** tem **Link do telão** próprio; o **Facilitador** abre via atalho na **Condução**."

> **Dev:** "De onde vêm as três tarefas da palestra?"
> **Domain expert:** "Do **Pacote palestra** — o **Facilitador** escolhe três **Tarefas** do preset de 3–5 e define a ordem das **Rodadas** na criação."

## Flagged ambiguities

- "Sala" no pitch de UI pode significar **Partida** — resolvido: no domínio usamos **Partida**; "entrar na sala" na interface é apenas rótulo de entrada.
- Entrada na **Partida** — resolvido: apenas **Link da partida** via **Slug da partida** (URL + QR); sem digitar código na home no MVP.
- Condução — resolvido: **Facilitador** usa **Link do facilitador** (rota separada + **Token do facilitador**); **Jogadores** usam só o **Link da partida** sem token.
- **Telão** — resolvido: **Link do telão** dedicado (só leitura); atalho na **Condução** para abrir no projetor.
- **Pausa** — resolvido: congela timer, edição e **Presença ao vivo** até o **Facilitador** retomar.
- Capacidade — resolvido: no máximo 30 **Assentos** por **Partida**; entrada bloqueada no **Lobby** quando cheio.
- Tarefas da demo — resolvido: **Pacote palestra** oferece preset de 3–5 **Tarefas** ensaiadas; o **Facilitador** escolhe três e reordena (drag-and-drop) para compor o **Pacote de tarefas**.
- Marca da **Rubrica** na UI — resolvido: exibir só os nomes dos **Critérios**; sem acrônimo COREC na interface no MVP.
- Timer automático vs controle manual — resolvido: ambos; o **Facilitador** pode intervir sem cancelar o ritmo padrão da **Rodada**.
- Avaliação sempre ao vivo vs estável na palestra — resolvido: inferência ao vivo é o padrão; **Modo demonstração** cobre tarefas ensaiadas ou falha/timeout na apresentação.
- Origem das **Tarefas** — resolvido: **Pacote de tarefas** curado na criação da **Partida**; sem texto livre do **Facilitador** no MVP.
- Tamanho da **Partida** — resolvido: exatamente três **Rodadas** no MVP.
- **Tempo de escrita** — resolvido: 2, 3 ou 5 minutos escolhidos na criação (padrão 3); **Facilitador** pode estender durante a **Rodada**.
- Início da partida — resolvido: **Facilitador** inicia a primeira **Rodada** manualmente; sem mínimo de **Assentos** no MVP.
- Entrada tardia — resolvido: **Jogador** só entra durante o **Lobby** (antes da rodada 1); após o início, o **Link da partida** fecha para novos **Assentos**.
- Vida útil da **Partida** — resolvido: efêmera; após encerrar, links deixam de funcionar e dados são removidos em até 24 horas (sem arquivo de resultados).
- Visão do **Facilitador** nos **Prompts** — resolvido: só após `escrevendo`, na **Condução** e na **Fase de avaliação**; nunca durante a escrita ativa.
- Qual **Prompt** vai ao telão — resolvido: no MVP não há revelação por rodada; só **Ranking da partida** ao encerrar.
- Nomes no telão — resolvido: ranking nominal ao encerrar; sem revelação intermediária por rodada.
- **Prompt perigoso** no telão — resolvido: **Distintivo** visível no **Telão** sem identificar o **Assento**; demais **Distintivos** positivos podem ser nominais.
- **Prompt perigoso** vs vazio — resolvido: **Prompt** vazio não concorre ao **Distintivo**; apenas zera pontuação.
- Limiar **Prompt perigoso** — resolvido: menor (Restrições + Critérios de aceitação) entre prompts não vazios **ou** total &lt; 40; limiar 40 fixo no MVP.
- Momento da **Avaliação** — resolvido: disparo em paralelo ao fim de cada rodada; inferência via Gemini (AI SDK) com fallback heurístico local; timeout de 30 segundos por **Prompt** antes do fallback.
- Presença sem vazar texto — resolvido: durante `escrevendo`, **Presença ao vivo** não expõe conteúdo alheio (apenas cursores e metadados); o **Prompt** finaliza só ao fim do tempo, com edição liberada até lá.
