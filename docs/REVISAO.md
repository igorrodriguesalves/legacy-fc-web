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

### 7. Poste, sombra do bairro e irrigação

Em `dev/cidade.html`, nível 3, fixei a câmera e alternei entre 8h, 12h, 17h e 20h. A luz dos postes já tinha sido tratada no PR 4. O mapa de sombras continuava idêntico o dia inteiro, com a projeção de prédios e copas presa a uma direção. Agora os dois mapas de sombra e a projeção de quem circula usam a direção do sol. A cidade guarda os contornos para atualizar a textura só quando o ângulo muda o bastante. A amostra de pixels do mapa teve quatro assinaturas distintas. No gramado, o irrigador continuava visível sob chuva. Agora desaparece com garoa, chuva forte e temporal e reaparece com o campo seco. Conferi o bairro e o campo em 416 × 537, 932 × 640 e 1280 × 800.

![Manhã e fim de tarde no bairro. Irrigação com sol e desligada no temporal](evidencias/6-sol.webp)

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

## Qualidade Ultra opcional

A pedido do Igor, esta revisão inclui materiais de cenário, estádio e bola. As pessoas mantêm o visual da versão que entrou na revisão. Não há mudanças nos lances, resultados ou formato do save.

Em Ajustes → Qualidade gráfica, Ultra mantém a geometria geral da Alta e habilita acabamentos específicos. A nitidez é independente. Recomendo começar em Automática no celular. A medição de quadros nunca escolhe Ultra sozinha. Para comparar sem gravar a preferência, use `?qualidade=ultra` ou `?qualidade=alta`. Em três larguras escolhi Alta, Ultra, Automática, Média, Baixa e Ultra, recarreguei e confirmei o valor salvo. Nenhum rótulo cortou.

![Controle de qualidade em 416, 932 e 1280](evidencias/6-ultra.webp)

### Campo do clube e da partida

O enquadramento alto mostrava faixas de cor chapada e o gramado só ganhava textura no chão. O Ultra usa o mesmo mapa de 256 × 256 nas duas distâncias. A variação de cor acompanha o corte, a compactação da terra perto do gol e a secagem irregular da grama. Com chuva há escurecimento e reflexo mais visível quando a câmera está baixa. À noite os refletores criam zonas de luz cruzada.

Na bancada comparei Alta e Ultra nos níveis 0, 1 e 5, de longe a seco e com chuva e de perto a seco, em 932 × 640. Nos 18 quadros a troca de material conservou triângulos e chamadas. No nível 5, o campo isolado ficou em 460 triângulos em uma chamada de longe e 23.234 em duas de perto. O Ultra usa a textura também à distância, com mais cálculos por pixel.

![Alta à esquerda e Ultra à direita. Terrão, várzea, campo grande e vista do chão](evidencias/6-relva.webp)

### Bola na qualidade Ultra

Em `dev/anim-jogo.html?manual&escala=real&qualidade=ultra`, a bancada usa a classe do jogo, duas luzes direcionais, luz do céu e a ajuda da câmera de TV. Foram comparados os mesmos ângulos em 416 × 537, 932 × 640 e 1280 × 800, mais o plano médio e iluminação noturna simulada em 416 × 537. Antes, linhas do fundo atravessavam o centro dos gomos. O Ultra fecha a malha, com as duas faces dividindo cada borda em três partes. Preserva os 12 pentágonos e 20 hexágonos. De perto aparecem couro granulado, relevo de luz nas costuras, pesponto, uma válvula e um filete de cobre nos gomos azul-escuros. A sombra acompanha a direção da luz mesmo com a bola apoiada. De longe somem os detalhes finos e a bola clareia. Na imagem de TV em 416 × 537, a média ponderada dos canais de cor nos 4 × 4 pixels centrais da bola passou de 155 para 235 na escala de 0 a 255, sem mudar o diâmetro ou o anel da TV.

Bola e duas sombras em Chromium com SwiftShader deram 3 chamadas WebGL e 1.624 triângulos em cada versão em todos os planos. Não há textura nova. Os dados da geometria da esfera caíram de 4.860 para 1.800 vértices e de 174.960 para 74.520 bytes, contando os índices, 57% a menos. Arestas sem par passaram de 540 para zero. O cálculo de luz por pixel é mais elaborado no Ultra. Estas medidas isolam a bola e não estimam o tempo de quadro no celular.

Em 15.750 atualizações nos três raios do jogo, trocando entre cinco níveis, os centros e realces da malha coincidiram com os da versão anterior. Giro e sombras normais também coincidiram antes de ligar o Ultra. Em 45 ensaios de rolamento, cada circunferência percorrida deu uma volta completa na qualidade Ultra, de 24 a 120 quadros por segundo. `node tools/integ/prova-bola.mjs .` terminou o intervalo e o apito final nas duas configurações. A bola ficou imóvel na mão em ambas. Ao recolocá-la na marca a versão anterior mantinha uma rotação residual em 57 quadros da prova. O Ultra desconta o último ajuste da mão e registra zero. O diretor, a física, o tempo e o comportamento dos atletas ficaram intactos.

![Bola de perto na versão anterior e no Ultra](evidencias/6-bola.webp)

### Estádio no Ultra

A escolha Ultra, inclusive por `?qualidade=ultra`, ativa o acabamento em tempo real. Os encostos ganham curvatura, pega e abas. O concreto tem juntas, furos de fôrma e marcas de chuva. Os corredores têm marcação e placa de saída. As muretas usam as cores da casa. Nos camarotes há caixilhos e reflexos, na cobertura há terças e treliças, e o estádio de lona ganhou tirantes. O acabamento preserva o material flat do piso e as cores e medidas dos setores. As traves têm esmalte e a rede apresenta fios trançados com nós. A animação continua a ler a mesma bola.

#### Conferência visual e custos

Usei a bancada dev/estadio-escala.html em Chromium com WebGL por software e imagens de base5 e onda, com o público principal oculto para conferir a estrutura. Nas pranchas abaixo a base aparece à esquerda e o Ultra à direita. A bancada usa manequins de referência. A troca do terreno 0, sem redes, para o estádio 1 foi verificada após corrigir a rotina de descarte.

* Na mesma cena de setor em 416 × 537, o modo Alta teve 24 chamadas e 53.951 triângulos, o Ultra 26 e 61.271 e a volta a Média 24 e 53.951. A estrutura do porte 5 soma duas chamadas e 7.320 triângulos, sem uma malha por cadeira. No porte 6 os dois lotes somam 2.216 triângulos. Os 254 setores e 34.316 lugares do porte 5 ficaram iguais.
* A imagem JPEG do setor em Alta e Média coincidiu byte por byte com a base. A imagem em Ultra coincidiu ao abrir o jogo e ao trocar de opção no mesmo estádio. A câmera do lado sul confirmou a reposição das malhas que a lente de perto copia sob demanda.
* Na prova da rede animada com KeyFx em 932 × 640, um chute de 23 m/s deu o mesmo deslocamento máximo de 0,58414 m em 112 ms nas duas versões. Depois de três segundos os dois retornaram a 0,03002 m, a folga do pano. A troca de qualidade também devolveu o material das traves e a textura da rede originais.

![Setores, camarotes, cobertura e gol, 932 × 640](evidencias/6-estadio.webp)

![Túnel e gol, 416 × 537](evidencias/6-estadio-movel.webp)

![Computador, 1280 × 800](evidencias/6-estadio-pc.webp)

![Rede durante o impacto, nos dois materiais](evidencias/6-rede.webp)

### Bairro e céu

Olhando do campo para a cidade, o céu terminava num horizonte muito regular. No Ultra, duas serras com mata irregular dão profundidade ao bairro. Nuvens baixas recebem luz nas bordas e há um véu mais alto, com cor de fim de tarde. Fachadas e asfalto mudam com a chuva. A iluminação noturna conserva a leitura das vitrines e das janelas. Os jatos do irrigador pareciam riscos sólidos. Agora separam-se em gotas ao longo de arcos.

Comparei a rua sob chuva à tarde e à noite, a vista do campo às 16h e às 18h e o gramado seco e molhado às 14h. O teste inclui a troca de qualidade no mesmo bairro.

![Rua em dois horários, arquibancada com céu nublado e pôr do sol, campo seco e molhado](evidencias/6-bairro.webp)

### Movimento dos jogadores

Em 101 gestos do repertório, a revisão trabalha o que acontece antes e depois do toque. Na pedalada o ombro finge a ida e o braço de fora amortece a saída. No passe de chapa a mão contrária serve de contrapeso. No lançamento sobe o queixo para seguir a bola. O peito abre para o domínio e os braços recolhem quando a bola desce. No cabeceio os cotovelos ajudam na impulsão e voltam na aterrissagem. O goleiro prepara os punhos, bate as luvas e aponta duas vezes para corrigir a barreira. Na chance perdida, o susto no rosto dá lugar à frustração. Depois do gol, os punhos puxam alternados em resposta à arquibancada.

As mudanças usam os ossos e o relógio existentes. O lado do toque determina o lado do gesto. A intensidade dos movimentos adicionais de corrida e dos braços acompanha a opção de movimento reduzido. Foram ajustados gestos já ligados ao jogo, mantendo o mesmo repertório de comandos do diretor.

Em `dev/anim-jogo.html?manual&escala=real` no Chromium com SwiftShader, 416 × 537, comparei quatro quadros de cada uma de 12 sequências. Nas 48 duplas de imagens, os pés e a bola coincidiram. A contagem WebGL ficou em 5 chamadas nas cenas sem bola e 8 com bola, antes e depois. O laboratório não mede a taxa de quadros do aparelho. A tira mostra pique, pedalada, cabeceio, barreira, chance perdida e comemoração.

Em Node, os 101 gestos foram conferidos para os dois lados e com as duas opções de movimento. As 404 execuções somaram 36.728 poses a 60 Hz e 18.516 referências de bola disponíveis. A diferença ficou abaixo de 1e-10 nas posições do corpo no campo, rotação e posição dos tornozelos, referências do pé e da bola, duração e instantes de contato. Também coincidiram a testa no cabeceio, o peito nas matadas e as posições e orientações das luvas na defesa. Na primeira versão a preparação dos punhos deixava até 0,81 mm de diferença no encaixe. A preparação agora termina antes da defesa e não passa pelo atraso normal do movimento dos braços.

Em outra prova, 10.104 poses comparadas com a versão anterior, incluindo cinco velocidades, cinco estilos de corrida e a freada, sem diferença nos tornozelos ou na fase da passada. No pique reto a 7,2 m/s, atleta de teste `p7`, o pulso esquerdo subiu de uma amplitude vertical de 30 cm para 42 cm ao longo de 240 quadros depois do primeiro segundo. A correlação entre o avanço alternado dos pulsos e o dos tornozelos opostos subiu de 0,63 para 0,92.

`ESCALA=real node tools/prova-jogo.mjs --n=1 --solto=30` produziu o mesmo relatório da base, 427 gestos em 393 segundos simulados. Nenhum erro de desfecho ou quadro de pé escorregando. Permanecem os avisos anteriores de abertura das pernas, um passe por fora distante, dois gestos interrompidos e uma sobreposição no carrinho, além das repetições de gesto.

![Movimento dos jogadores em seis sequências. Antes à esquerda e depois à direita](evidencias/6-jogadores.webp)

### Reações da arquibancada

Na primeira rodada a biblioteca passou de 153 a 172 gestos. Com os incidentes descritos adiante, chegou a 180. Dezenove movimentos novos cobrem a entrada, o passe sugerido para a ponta, a cobrança de revisão, a torcida que espreita o pênalti entre as mãos, o quase gol, a defesa, o gol, a comemoração e a despedida. Há reações sentadas, pedidos para a arquibancada levantar, a mão no peito e a batida no escudo. Dois vizinhos do mesmo grupo se viram e tocam as mãos. Se outro lance interrompe o gesto, os dois reagem juntos. Os blocos se respondem em dois tempos nas palmas e no canto. Os saltos começam pela flexão das pernas.

O trabalho compreende a escolha e animação das poses, as bandeiras, os retratos usados nos setores distantes e os tempos dos grupos. Nenhuma mudança em modelo, simulação, áudio ou lotação. Os gestos estão na textura compartilhada, preparada uma vez. Ela cresce 36,52 KiB e continua sendo uma só.

#### O que foi visto no jogo

Em dev/festa.html, o primeiro plano reagia a 26 m/s e o público do fundo a outra velocidade. A passagem dos primeiros 0,3 s interrompia a propagação no fundo. No empate do visitante, a organizada da casa podia continuar comemorando. Corrigimos o relógio e o retorno ao incentivo. Também havia torcedores escolhendo um gesto novo a cada quadro após um quase gol porque o tempo dos movimentos em laço era zero.

Na sequência do pênalti em 416 × 537, medimos o atraso de 1.106 mandantes nas primeiras fileiras do porte 3. As medianas em faixas de 30 m a partir do gol passaram de 0,62, 0,68, 0,68 e 0,66 s para 0,31, 0,53, 0,73 e 0,91 s. No empate do visitante, a casa lamenta, os visitantes comemoram e a organizada da casa volta a incentivar. Com portões fechados o público e as bandeiras zeraram.

Em 932 × 640, no porte 5 com 34.316 lugares em 254 setores, repetimos câmeras e instantes. A TV manteve 4 chamadas e 30.538 triângulos de torcida, a organizada 14 e 702.784, o pênalti 12 e 546.793. Noite em 1280 × 800 e chuva com qualidade baixa e movimento reduzido em 416 × 537 também foram exercitadas. O primeiro teste de chuva usou o porte 2 e mirou o muro de fundo. Repetimos no porte 3, com torcida nesse enquadramento.

#### Movimento e custo

Em Node, avaliamos 41 instantes de cada um dos 172 gestos e o conteúdo real da textura, sem NaN nem infinito. Todos os 19 novos gestos foram sorteados no teste com 1.602 pessoas. Verificamos vizinhos nos toques de mãos e os movimentos substituídos ao reduzir movimento. No ensaio de reação de oito humores, duas versões foram alternadas em lotes de 90 quadros, 30 por humor após aquecimento. No último teste, a mediana de CPU para decidir gestos passou de 0,0179 a 0,0183 ms por quadro. A reação ao quase gol passou de 0,0223 a 0,0187 ms. A diferença geral ficou abaixo da variação entre as três execuções. Os números isolam a decisão dos gestos. A bancada de renderização usa Chromium e WebGL por software e não mede a GPU de um Fold físico.

A inspeção em close levou a baixar o cachecol para a altura do peito e acertar a amplitude do toque das mãos. Em ângulos extremos, a articulação do modelo original, as mangas e os limites entre vizinhos continuam visíveis.

![Reações atrás do gol](evidencias/6-gol.webp)

![Público em três enquadramentos](evidencias/6-arquibancada.webp)

### Comissão técnica e banco

Antes o técnico podia repetir a mesma instrução e a reação do banco ao quase gol era muito parecida entre vizinhos. O técnico alterna os comandos, pede amplitude, vira o jogo, manda segurar e chama a defesa para fechar o espaço. Olha para o lance e aplaude o goleiro na defesa ou leva a mão ao peito na bola na trave. Não interrompe um gesto prioritário para isso. Os reservas levantam e voltam ao banco com quatro reações. O recurso de reduzir movimento limita os gestos adicionais.

No ensaio de animação, seis quadros de cada uma de nove sequências mantiveram cinco chamadas WebGL por quadro, com um personagem isolado. O manequim da bancada usa o uniforme do jogador para conferir as articulações.

![Sinais do técnico e reações dos reservas](evidencias/6-banco.webp)

## Som da transmissão

A câmera podia trocar de posição durante uma pausa da bateria sem atualizar a perspectiva do som. Em close, a defesa do goleiro e o resultado da cena também podiam pedir duas vezes o som da mesma luva. Agora os sinais de chute, trave e defesa compartilham a identificação de contato. Testei as duas ordens dos sinais e o caso em que só vem o resultado, incluindo um segundo contato válido.

Na geral há mais ambiência e separação estéreo. De perto chegam mais agudos e som direto. O piso molhado amortece quique e dividida. Impactos selecionados abrem espaço por 110 ms na torcida e na bateria. A resposta ao gol parte do lado do lance quando a posição chega com o evento. Durante a locução, os sons de campo, vozes e efeitos também cedem espaço. O modo leve dispensa o filtro adicional nos impactos.

Na bancada de áudio do jogo, antes e depois da mudança, renderizei oito trechos estéreo e repeti os três lances no modo leve, sem arquivos externos. Seguem as medições do Web Audio na nova versão.

| Trecho | Volume integrado em LUFS | Pico verdadeiro em dBTP |
| --- | ---: | ---: |
| Pênalti defendido | −20,2 | −4,3 |
| Falta na trave | −18,7 | −4,4 |
| Gol da casa | −14,1 | −3,7 |
| Campo, geral | −17,9 | −6,0 |
| Campo, perto | −20,2 | −4,6 |
| Portões fechados | −26,6 | −5,4 |
| Chuva na tenda | −19,1 | −7,6 |
| Radinho | −22,9 | −10,5 |

Os três lances leves chegaram a −4,3, −4,3 e −4,0 dBTP. O ensaio do radinho cobre o áudio do jogo. Faltam ouvir a voz do sistema Android e conferir o equilíbrio nos alto-falantes do aparelho, com fone e em mono. Três testes em `tests/som-campo.test.mjs` protegem os disparos, a câmera e o piso.

## Confusão em campo e na torcida

No apito final, um jogador oferece a mão e usa o cumprimento para pentear o cabelo. O outro olha a própria mão vazia. Há um pedido de revisão por gestos, o jogador que disfarça com as mãos nas costas, quem distrai o colega e espia o cartão, o goleiro que se encolhe e o juiz que descansa o braço. O gandula olha para trás enquanto se afasta. O banco pede calma e um expulso ainda protesta enquanto sai. As onze variações aproveitam os tempos da cena, com a versão completa a 1× e movimento normal. O contato entre camisas e a raspada das travas acompanham o empurrão. A risada acompanha a fuga do gandula.

A arquibancada ganhou oito gestos. Um vizinho se abaixa e espia, outro o protege, um terceiro salva o refresco e olha quanto sobrou. Na invasão, uns fazem binóculos e outros apontam para o lado errado. Nos cartões, imitam o árbitro, juram que foi na bola e perdem a conta. As reações dependem do incidente, da fileira e da distância, com proteção entre pares do mesmo setor. Respeitam a redução de movimento e os portões fechados. Corrigi também uma exceção ao levar gol sem informações de organização da torcida, reproduzida na bateria de lances em WebGL.

### Provas do apito

- Rodei `node tools/prova-confusao.mjs` nas duas escalas. Em cada uma, 1.584 cenas e nenhum erro, incluindo movimento reduzido, salto da cena e velocidades de reprodução.
- No cenário dirigido em 416 × 537, comparei o jogo aos 42 minutos e a confusão final com 12 expulsões. Permaneceram o placar, os cartões, 598 quadros e 13 planos no apito. Em 26 amostras pareadas das duas sequências, 23 mantiveram o número de chamadas e três tiveram uma a menos. Um reserva pode ser representado por um atleta livre em campo. Conferi as identidades das punições na simulação. O lance durante a partida devolveu o controle e a bola ao jogo. Conferi a cena final também em 932 × 640.
- Na bancada de 1.602 torcedores, 151 pares reagiram à chuva de objetos em 0,10 a 0,83 segundo. Conferi os 180 gestos em 41 instantes cada, inclusive a interrupção por gol, a textura compartilhada, a mão do copo e os cotovelos. Os oito gestos acrescentam 15,375 KiB à textura existente. Em 932 × 640, a bancada do estádio teve 1.623 pessoas articuladas, 73 bandeiras e 40 chamadas de desenho antes e durante a confusão. De perto, braços de vizinhos com estaturas diferentes ainda podem se sobrepor.
- O roteiro de 13 passos em WebGL passou em 416 × 537 para casa e visitante, incluindo pênaltis, trave, falta, cabeçada e finalização de primeira.

![Provocação depois do gol, defesa do companheiro e cartões](evidencias/6-provocacao.webp)

![Confusão depois do apito](evidencias/6-confusao.webp)

![Detalhes da bancada e reações na arquibancada](evidencias/6-vizinhos.webp)

## Qual versão está aberta

Em Ajustes, a versão e a hora de montagem em Brasília aparecem mesmo quando a instalação do jogo está indisponível. No pacote vale a hora que o empacotador grava em `versao.json`. A prévia local é identificada como teste. Conferi o mesmo código e a mesma data do pacote na tela em 416 × 537, 932 × 640 e 1280 × 800, além da prévia em 416 × 537.

![Versão e horário nas três larguras](evidencias/6-hora.webp)

## Do primeiro toque à terceira temporada

No Chromium, em 416 × 537, rodei `python3 tools/e2e.py preso --size 416x537 --temporadas 3 --passos --sem-repetir` na primeira onda. Passei pelas três temporadas até virar a terceira, incluindo decisões, escalações, coletiva, jogos e renovação. Os 46 passos terminaram em 1.223 s, com 134 avisos de campos opcionais nulos e sem travamento. Esse roteiro usa a interface sem a cena 3D.

O cenário da imprensa mostrou outro problema. Ao buscar uma pena de portões fechados, o teste escolhia entregar os responsáveis e recorrer. Esgotou 150 sementes e tentou usar a aba anterior já fechada. Reproduzi o problema na base. Em `tools/e2e.py`, a preparação agora usa a opção de cumprir a pena e exige mando de campo em seguida. A falta do estado ou do jogo em casa reprova o teste. Na semente `e2e-portoes-6`, a bilheteria da rodada 13 foi zero e a suspensão terminou. Os sete passos da imprensa passaram em 134 s, com 14 avisos de campos nulos. A regra do tribunal ficou intacta.

## Seis jogos completos com cena, áudio e qualidade Ultra

As provas passaram pelo Clube, escalação, apito inicial, intervalo, fim e relatório. Para alcançar os estádios maiores usei campanhas preparadas localmente com orçamento para as obras. A partida, a previsão e o resultado vêm da simulação. A velocidade escolhida foi 4×. Em WebGL por software, o ensaio avança o relógio do jogo e desenha uma amostra dos quadros. Registrei a ordem de todos os eventos, sinal de áudio, placar da simulação e do relatório, dimensões do desenho e erros de contexto. O tamanho de cada PNG coincide com o tamanho em pixels da janela.

| Estádio | Tela | Horário e céu | Placar | Lances |
| --- | --- | --- | --- | ---: |
| 1 | 416 × 537 | Domingo, 15h30, calorão | 0 × 1 | 21 |
| 2 | 932 × 640 | Sábado, 16h, nublado | 5 × 0 | 19 |
| 3 | 1280 × 800 | Domingo, 16h, chuva fina | 3 × 2 | 20 |
| 4 | 416 × 537 | Quarta, 19h30, noite limpa | 6 × 0 | 20 |
| 5 | 932 × 640 | Quarta, 19h, chuva forte | 2 × 2 | 20 |
| 6 | 1280 × 800 | Domingo, 18h30, entardecer | 4 × 0 | 16 |

Foram 116 lances, sem lacunas, divergência de placar, perda de contexto ou erro no navegador. As capturas tiveram avisos do renderizador por software. São seis provas distribuídas pelas ondas, com mudanças posteriores de ambiente, gestos e som conferidas também em bancadas específicas. As primeiras tentativas de iniciar os jogos com elenco cansado voltavam à escalação. Corrigi o roteiro externo para reconhecer o aviso e tocar em Jogar mesmo assim.

![Estádio 1, calor](evidencias/6-jogo1.webp)

![Estádio 2, nublado](evidencias/6-jogo2.webp)

![Estádio 3, garoa](evidencias/6-jogo3.webp)

![Estádio 4, noite](evidencias/6-jogo4.webp)

![Estádio 5, chuva](evidencias/6-jogo5.webp)

![Estádio 6, entardecer](evidencias/6-jogo6.webp)

## Conferência para o beta

A bateria rápida de 416 × 537 terminou com 32 de 32 cenários e 305 passos aprovados depois de repetir Imprensa com a preparação corrigida. Usei a junção de relatórios do próprio teste. Foram 653 avisos, 647 sobre valores nulos em campos opcionais e seis de toque em Finanças. Repeti os seis toques com o dedo emulado no Chromium, com um clube novo e a interface parada. Máster, costas, mangas e muro abriram as fichas corretas. Contraproposta abriu a negociação e Recusar retirou a oferta com a mensagem de confirmação. Fiz a recusa numa cópia de ensaio. O motivo dos avisos do explorador automático continua em aberto.

![Seis verificações manuais de toque em Finanças](evidencias/6-financas.webp)

Novo jogo e Ajustes passaram nos três tamanhos, seis execuções ao todo. No pacote local de 389 arquivos, servi o jogo em localhost com cópias locais das duas bibliotecas externas para o Chromium de teste. O serviço de cache ativou com 379 arquivos do jogo, um índice e as duas bibliotecas. Desliguei a conexão do navegador, recarreguei, toquei em Continuar e abri o mesmo clube. O endereço 127.0.0.1 desativa esse serviço de propósito.

### Para conferir no aparelho

- No teste da câmera foram 5.660 enquadramentos sem desvio na proporção clássica. Na real, 52 dos 5.625 ficaram fora do limite, 42 em 1c e 10 em 2f. É um compromisso conhecido entre tamanho dos jogadores e campo visível em telas estreitas. Mantive os limites e a câmera.
- Falta jogar no dobrável físico, testar a troca de tela durante a partida, o consumo, a temperatura, a taxa sustentada, a instalação e atualização no Android e ouvir o som no alto-falante e nos fones. A voz de rádio depende das vozes do aparelho.
- Recomendo a qualidade Automática no primeiro acesso e a Ultra como escolha manual. A mudança experimental do PR 1 continua separada por causa do custo de CPU em estádios grandes. A decisão de trocar a câmera ou os limites fica com o dono após o ensaio no aparelho.
