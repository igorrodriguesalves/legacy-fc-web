# Legacy FC • revisão jogada

Base da primeira onda em 26/12/2026 com as mudanças de som, beira, rua e computador dos PRs 2 a 5. O PR de desempenho fica separado até haver nova medição. Os testes de tela usam Chromium com janelas do tamanho indicado, sem acesso ao Fold físico. As partidas em 3D usam WebGL por software.

## Conferência das pendências

### 1. Aviso sem armazenamento

Em 416 × 537, bloqueei o armazenamento local sem usar a nuvem, fundei um clube, dispensei o tutorial e simulei duas rodadas por Jogo. A faixa com Exportar agora deveria reaparecer ao voltar de cada rodada. Nas duas tentativas com a versão original, a abertura do Caderno do pai a interrompeu em menos de um segundo. Ao fechar o caderno, restava só o ponto vermelho em Ajustes.

Em `js/ui/screens/saves.js`, a faixa passa a contar apenas os segundos em que está visível. Depois de outra folha ou de faltar espaço, ela volta pelo tempo que restava dos oito segundos. Fechar no X ou escolher Exportar agora encerra o aviso até a rodada seguinte. Verifiquei o X, a permanência do ponto vermelho, a volta da faixa e a folha Exportar progresso com o código de cópia.

A execução de `python3 tools/e2e.py semsave --size 416x537 --fast` passou depois da mudança, com cinco passos e 18 avisos do verificador em 22 segundos. A cena 3D ficou desligada nessa prova. Os 13 testes de `tests/save.test.mjs` passaram.

### 2. Patrocínio depois da última rodada

Fundei o União da Serra com a semente `fimpatro-0`, simulei 14 rodadas com escalação automática e abri Finanças → Patrocínios antes de virar a temporada. Duas propostas mostravam Assinar e Contraproposta ativos, apesar de os dois comandos recusarem a operação. Agora o motivo da recusa já vem na consulta. Os botões ficam desabilitados, o prazo enganoso desaparece e Recusar continua disponível. Confirmei as duas propostas em 416 × 537, 932 × 640 e 1280 × 800.

### 3. Capa da Imprensa no celular

No União da Serra, semente `imp6-1`, simule duas rodadas com escalação automática e abra Clube → Imprensa → Jornais. A chamada “União da Serra honra a camisa no clássico: 1 a 1” ocupa três linhas. A área da matéria principal, da marca do jornal até a linha fina, avançava 9 px além da folha em 416 × 537. A foto agora cede altura quando a janela é baixa, sem reduzir a letra. A chamada termina 15 px antes do limite no celular, 47 px antes em 932 × 640 e 192 px antes em 1280 × 800. As chamadas secundárias continuam acessíveis por rolagem.

### 4. A crônica depois da confusão

Na semente `imp6-7`, simule a primeira rodada com escalação automática, responda às decisões e abra a crônica da Gazeta da Esquina. O empate de 1 a 1 teve nove expulsos depois do apito. O jornal destacava a fundação do clube, e a crônica “Gol para lá, gol para cá, e fim” ignorava a confusão. Agora a capa destaca “O apito final e os nove expulsos”. A crônica inclui o resultado e o ocorrido, sem recontar a confusão duas vezes. Conferidas também as sementes `imp6-16` (rodada 5, três expulsos), `imp6-25` (rodada 2, cinco) e `imp6-35` (rodada 12, dez). Nos quatro pares de partidas, só mudaram as matérias e a memória de frases da imprensa. O placar, o sorteio do jogo, a pressão, as punições e as finanças ficaram iguais.

### 5. A primeira manchete

Depois de uma rodada, abra o rosto do auxiliar → Aprender jogando → A primeira manchete → Imprensa. O segundo passo buscava os termômetros na aba Jornais. Sem alvo, o auxiliar sumia e voltava com uma dica genérica por cima do cabeçalho. Agora aponta Veículos primeiro e destaca os dois indicadores dentro dessa aba. A trilha chegou ao fim com os quatro passos e ficou marcada como concluída nos três tamanhos. Em Chromium sem cena 3D, as 21 verificações de tela da imprensa (sete em cada tamanho) não detectaram erro de texto, toque, rolagem ou console.

### 6. Dois avisos com Desfazer

Em Elenco, troquei o goleiro e, logo depois, um defensor. Esperava dois avisos inteiros e a possibilidade de desfazer a primeira troca. Em 416 × 537, 932 × 640 e 1280 × 800, os dois avisos couberam na tela. Em cada botão de 108 × 44 px, conferi o centro e quatro pontos ao redor. Todos estavam livres. Toquei no primeiro Desfazer nos tamanhos de celular e cliquei nele no computador. Nos três casos voltaram os onze titulares que estavam em campo antes das duas trocas. Mantive o CSS existente.

### 7. Clima e cidade

A iluminação dos postes chegou com o PR 4. Faltam conferir a sombra da cidade e a irrigação com chuva.

### 8. Liga, Relação, Contrato e Finanças

- Em Liga → Tabela, toque no nome de um favorito, de um clube em crise e do clube punido. A tabela já tinha os ícones, a legenda e o desconto por dívida. A ficha agora explica também a situação de cada clube. Na prova com o União da Serra, a tabela e a ficha mostraram os mesmos três pontos perdidos por dívida.
- Em Elenco → Elenco → jogador → Relação, confira o efeito enquanto a próxima conversa está bloqueada. A frase aparecia na conversa, que fica indisponível até a próxima rodada. Agora a ficha mostra a força e a duração informadas pela simulação. Conferi o ganho de um ponto nos dois jogos seguintes e a saída do aviso ao fim do efeito.
- Aceite um empréstimo de emergência e abra Contrato. Antes apareciam pedido de salário e opção de venda, embora o clube não possa vender nem renovar o empréstimo. Agora a lista identifica o emprestado e a ficha explica a origem e o prazo. O jogador fica fora do filtro Contrato no fim, como no relatório de renovações.
- Toque no caixa com dívida de nove semanas de folha. O motivo do bloqueio já existia no contrato. Finanças agora explica a restrição de renovar com aumento. Verifiquei que o alerta desaparece com uma dívida pequena e que a mesma renovação volta a ficar disponível com saldo positivo.

Para reproduzir os casos raros, usei uma cópia local do save de início, com os estados acima preparados em memória. Conferi as consultas reais e os botões no Chromium, sem a cena 3D, em 416 × 537, 932 × 640, 1280 × 800 e 1920 × 1080. Foram nove imagens por tamanho. O teste isolado não mede a frequência desses eventos na temporada.

## Capturas de interface

![Patrocínio antes e depois, armazenamento, avisos, imprensa e elenco](evidencias/6-celular.webp)

![Jornal, crônica e orientação do auxiliar](evidencias/6-imprensa.webp)

![Favorito, crise, punição, empréstimo, embargo e efeito de conversa](evidencias/6-liga.webp)

![Avisos e patrocínio com a tela aberta e no computador](evidencias/6-desfazer.webp)

## Em andamento

A campanha de três temporadas e a bateria de interface começaram em 416 × 537. Ainda faltam a conferência visual e as seis partidas com o conjunto das mudanças.
