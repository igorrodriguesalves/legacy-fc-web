# Comercial do clube: pesquisa e desenho

Economia dentro do jogo (marcas fictícias). Especificação: `docs/CONTRATO.md`, seção 11. Código: `js/sim/commercial*.js`. Pesquisa feita em 25/12/2026.

## 1. O que a pesquisa mostrou e a regra que virou

| No futebol brasileiro | No jogo |
| --- | --- |
| O máster domina a camisa: cerca de 57% dos R$ 467,6 mi do uniforme do Flamengo em 2026. Mangas R$ 12 mi, barra R$ 14 mi. No Palmeiras: máster R$ 100 mi, material esportivo R$ 50 mi, costas R$ 20 mi, mangas R$ 11 mi, calção R$ 3 a 4 mi por lado. [Máquina do Esporte][1] | Máster vale quase 3 vezes as costas; calção é a menor peça. O material esportivo entra como contrato à parte. O máster do jogo pesa menos que o real, para as outras vagas importarem. |
| Bônus pesam: o máster do Vasco tinha R$ 47 mi fixos e até R$ 23 mi por metas. [Goal][2] | Proposta do tipo "bônus": 30% menos fixo, prêmio alto por vitória, acesso e título. |
| Queda derruba contrato: o máster do Fortaleza, de R$ 30 mi por ano, previa saída antecipada em caso de rebaixamento e foi encerrado. [Yogonet][3] | Cláusula de rebaixamento: corte de 55% se cair. Quem negociou sem ela mantém o valor. |
| Uma medida provisória proibiu o patrocínio de casas de apostas em 25/09/2026. Em dezembro, 15 dos 20 clubes da Série A estavam sem máster. [BNLData][4] Nas placas, as apostas eram perto de 80% da receita da agência Brax. [Máquina do Esporte][5] | Casa de apostas paga 45% a mais, desagrada a torcida e traz dois dilemas: o escândalo e a "lei nova" (cobrir a marca e esperar, ou trocar). |
| Nome de estádio: de R$ 1,2 mi por ano (Arena das Dunas, Botafogo-SP) a R$ 15 mi (Allianz Parque, Neo Química) e R$ 33 mi (Pacaembu). Lista de 2024. [BNLData][6] | Destrava no estádio nível 3; vale perto de um terço do máster e sempre custa humor da torcida. |
| Clube menor vende pedaço pequeno: o São Joseense, na Série D de 2027, oferece 384 espaços na camisa, de R$ 2 mil a R$ 15 mil. [Diário do Pará][7] A estatal Sanesul paga R$ 250 mil ao Operário-MS por um ano. [A Crítica][8] | Várzea e Estadual vivem de comércio do bairro e marca regional, com valores baixos e muitas vagas de muro. |
| No amador, apoio nem sempre é dinheiro: o aiqfome é máster de dois clubes amadores e entrega uniforme, fotos, vídeo e ajuda nas redes. [Bem Paraná][9] | Permuta: açougue paga churrasco (humor), padaria paga café da manhã (energia), rádio paga anúncio (torcida). A escolha dos ramos é invenção do jogo. |
| Sócios em dia: Palmeiras 167.909, Internacional 108.809, Vila Nova 5.581, Operário 3.271. [UmDois][10] Plano médio de R$ 26,50 a R$ 247,91 por mês. [NetVasco/ge][11] | Base cresce com torcida, humor, resultado e estádio; preço acima da referência espanta. |
| O Grêmio informa 864 consulados; cônsul precisa ser sócio. [Grêmio][12] | Fã-clubes surgem com a torcida, trazem sócios e caravana. |
| O Atlético-MG vendeu sua fatia final (49,9%) de um shopping por R$ 340 mi. [Máquina do Esporte][13] A Arena MRV previa museu, tour, loja, restaurante e 140 eventos em 2024. [Itatiaia][14] | Cinco negócios fora do lote; o shopping é o maior. |
| Dia de jogo, com bilheteria e sócios, foi 12% da receita da Série A em 2025; venda de jogador, 26%. [EY][15] | O jogo não copia: aqui a bilheteria é a maior fonte, porque é a que o jogador mais controla. |

Limites: não achei fonte aberta com o valor de placas por clube, nem com a renda anual do shopping ou do hotel. Esses números são do jogo.

[1]: https://maquinadoesporte.com.br/futebol/flamengo-corinthians-e-palmeiras-aumentam-distancia-em-camisas-mais-valorizadas-do-brasil/
[2]: https://www.goal.com/br/listas/vasco-receber-70-milhoes-reais-ano-patrocinio-atingir-metas-veja-valores/blt8c7eab91128e6227
[3]: https://www.yogonet.com/brasil/noticias/2026/01/05/7666-fortaleza-perde-patrocinio-master-apos-rebaixamento
[4]: https://bnldata.com.br/sem-bets-brasileirao-2027-comeca-com-15-camisas-sem-master-e-corinthians-preve-perder-r-69-milhoes/
[5]: https://maquinadoesporte.com.br/futebol/com-reducao-de-valores-apos-saida-de-bets-brax-fecha-acordo-com-ffu-para-2027/
[6]: https://bnldata.com.br/?p=143106
[7]: https://diariodopara.com.br/bola/time-do-parana-tera-384-espacos-na-camisa-para-empresas-veja-quanto-custa/
[8]: https://acritica.net/esportes/sanesul-patrocinio-operario-250-mil-estadual-2027/
[9]: https://www.bemparana.com.br/esportes/delivery-patrocinio-clubes-interior/
[10]: https://www.umdoisesportes.com.br/athletico/athletico-coritiba-top-20-ranking-socios-futebol-brasileiro/
[11]: https://www.netvasco.com.br/n/366656/vasco-tem-o-23-maior-valor-medio-dos-planos-de-socio-do-brasil
[12]: https://gremio.net/noticias/detalhes/22075/gremio-conta-com-mais-de-850-consulados-espalhados-pelo-mundo
[13]: https://maquinadoesporte.com.br/futebol/atletico-mg-acerta-venda-de-percentual-restante-de-shopping-center-diamondmall/
[14]: https://www.itatiaia.com.br/esportes/futebol/futebol-nacional/futebol-mineiro/atletico/bares-museu-e-mais-ceo-do-atletico-revela-o-que-sera-construido-na-arena-mrv/
[15]: https://www.ey.com/pt_br/newsroom/2026/07/receita-clubes-brasileiros-15-bilhoes-reais-2025.html

## 2. Patrocínio

**Vagas.** Valor semanal médio de uma proposta curta, com o clube no tamanho natural da divisão e bem gerido (R$):

| Vaga | Destrava | Várzea | Estadual | Série D | Série C | Série B | Série A |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Máster | início | 680 | 2.850 | 12.600 | 52.000 | 145.000 | 284.000 |
| Costas e barra | Estadual | | 1.080 | 4.750 | 20.000 | 55.000 | 108.000 |
| Mangas e ombros | Série D | | | 3.300 | 13.500 | 38.000 | 75.000 |
| Calção | Série C | | | | 7.600 | 21.000 | 41.000 |
| Material esportivo | início | 240 | 940 | 4.200 | 16.500 | 45.500 | 89.000 |
| Placar e telão | estádio 3 | | | 1.800 | 7.600 | 21.000 | 41.000 |
| Nome do estádio | Série D e estádio 3 | | | 4.550 | 18.500 | 51.000 | 100.000 |
| Centro de treinamento | Estadual e campo de treino 2 | | 410 | 1.800 | 7.400 | 20.500 | 41.000 |
| Cada placa | início | 100 | 350 | 1.100 | 4.000 | 10.000 | 20.000 |

Placas por nível de estádio: 2 e 3 (muro), 4 e 6 (placa fixa), 8 e 10 (LED com rodízio).

**Valor** = base da divisão × peso da vaga × exposição × faixa da marca × credibilidade (0,8 a 1,2) × sede (1 a 1,8) × confiança da diretoria (0,85 a 1,10) × setor × mercado (`state.world.rules.sponsorMarket`) × badalação (`state.press.hype`: 40 é neutro, de -12% a +18%). Mundo e imprensa ausentes valem 1.

**Gosto por faixa.** Local olha estádio cheio e torcida feliz; regional, tamanho da torcida; nacional, torcida e reputação; global, reputação e boa fase.

**Três formas de proposta.** Curta (1 temporada, paga 6% a menos), longa (2 ou 3, paga 10% a mais e amarra), bônus (30% a menos fixo, prêmio alto).

**Cláusulas** (cada uma aumenta o valor): desempenho +8%, rebaixamento +5%, exclusividade +10%, imagem +5%. Desempenho perdido: 35% de chance de saída, senão paga 25% a menos. Imagem: 3 semanas de humor abaixo de 30 e a marca sai.

**Acesso.** Contrato em vigor sobe 50%, mas o mercado da divisão nova sobe mais: contrato longo fica para trás, e trocar custa multa de 20% do que falta pagar (mínimo de 2 semanas).

**Segunda metade da temporada.** Contrato assinado ali só começa a contar na temporada seguinte e não recebe bônus de acesso ou título da atual. Fecha a brecha de assinar com o acesso já garantido.

**Negociação.** Uma contraproposta por oferta. Chance de 0,2 + credibilidade/170 + sede, ajustada pelo pedido. Se der errado, pedir dinheiro tem 50% de chance de perder a proposta; os outros pedidos, 30%.

**Credibilidade.** Sobe com contrato cumprido, meta batida, acesso e palavra mantida; cai com rescisão (−7), troca (−4), meta perdida, queda, dívida e briga grave de torcida. Na virada, ganha no máximo 8 e é puxada 20% de volta para 50. Patrocinador fiel volta com 5% a 20% a mais.

**Dilemas** (id começa com `com:`): escândalo das apostas, lei nova, proposta no meio do contrato, patrocinador ameaça sair, comércio apertado, cor do rival, cripto que derrete, voto do sócio, camisa do rival no shopping. Na campanha, de 1 a 3 por temporada, dentro da regra geral de três semanas entre um dilema e outro.

**Lei e confusão** (`commercial-world.js`). Setor proibido: propostas saem da mesa, a marca é coberta (`deal.covered`), o pagamento para e vem o dilema da lei nova; encerrar não tem multa. Lei revogada: quem esperou volta a aparecer e a pagar. Confusão de torcida soma desgaste (leve 1, média 2, grave 3; passa 0,25 por semana); em 3, a marca com cláusula de imagem sai ou paga 20% a menos.

**Catálogo.** 77 marcas. Bairro não parodia ninguém; as maiores brincam com o nome de uma conhecida; apostas e cripto têm nome sem analogia, porque têm dilema de calote. `tests/ligacao.test.mjs` compara com uma lista de marcas reais.

## 3. Sócio-torcedor e fã-clubes

- Mensalidade de referência: R$ 20, 25, 32, 42, 55, 70. O mês do jogo tem 4 semanas.
- Fatia da torcida que se associa, por nível do estádio: 8, 13, 17, 20, 22, 25%, antes de humor, resultado, fã-clubes, campanha e preço.
- A base sobe 10% da distância por semana e cai 25%: mexer no preço toda semana não compensa. Quem não aceita o preço de hoje para de pagar na hora (folga de 25%), então encher a base barato e cobrar caro também não rende (há teste).
- Duas campanhas por temporada: trazem até 30% do potencial e custam cerca de 1,6 semana de mensalidades.
- Fã-clubes: 1 na Várzea, cerca de 36 na Série A.

## 4. Negócios

| Negócio | Estádio por nível | Custo por nível (R$) | Torcida atendida |
| --- | --- | --- | --- |
| Sede social com bar | 1, 2, 3 | 4 mil, 30 mil, 250 mil | 1.200, 10 mil, 60 mil |
| Loja no centro | 2, 3, 4 | 45 mil, 320 mil, 2,2 mi | 6 mil, 30 mil, 120 mil |
| Museu e tour (+5% por título, até 40%) | 3, 4 | 350 mil, 1,8 mi | 30 mil, 150 mil |
| Shopping | 4, 5 | 4 mi, 9 mi | 45 mil, 150 mil |
| Hotel | 5, 5 | 3,5 mi, 5 mi | 80 mil, 150 mil |

## 5. Calibragem

**Campanha inteira** (`node tests/batch.mjs 24 12`, 25/12/2026). Gerente dedicado, média por semana em R$ mil:

| Divisão | Bilheteria | Loja | Prêmio | Patrocínio | Sócios | Negócios | Salários | Comercial na receita | Caixa mediano no fim da temporada |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Várzea | 1,5 | 0,4 | 0,4 | 1,4 | 0,3 | 0,1 | 1,7 | 46% | 5,7 |
| Estadual | 6,1 | 4,4 | 1,1 | 6,4 | 3,4 | 1,0 | 7,6 | 48% | 42 |
| Série D | 69 | 26 | 5 | 45 | 22 | 8 | 51 | 43% | 466 |
| Série C | 255 | 128 | 18 | 182 | 115 | 62 | 291 | 47% | 1.818 |
| Série B | 768 | 363 | 66 | 606 | 366 | 149 | 1.212 | 48% | 6.130 |
| Série A | 2.207 | 668 | 174 | 1.442 | 767 | 453 | 3.968 | 47% | 14.382 |

| Gerente | Divisão final (0 a 5) | Temporadas por acesso | Vitórias |
| --- | --- | --- | --- |
| Parado | 0,17 | 10,3 | 30% |
| Básico | 3,54 | 2,7 | 45% |
| Dedicado | 4,83 | 2,1 | 49% |
| Apelão | 1,08 | 4,7 | 35% |

**Módulo isolado** (`node tests/commercial-batch.mjs 40`), com estádio do tamanho certo e torcida cheia: comercial em 47, 37, 36, 33, 34 e 38% da receita, da Várzea à Série A.
