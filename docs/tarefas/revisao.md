# Tarefa: revisão geral, jogando

Jogar como o dono joga, do primeiro toque à terceira temporada, e consertar o que incomodar: texto duro, botão que não responde, informação que confunde, tela que trava, cena que repete. **Faça por último**, com as outras partes já na `main`.

## Leia antes
`docs/GLOSSARIO.md` (o vocabulário), `docs/UX.md` (as regras das telas), `docs/TESTES.md` (como o teste ponta a ponta funciona), `STATUS.md` (pendências).

## Já feito nesta passada
- Textos do auxiliar no imperativo certo, plural de "1 sócio", "1 semana", "1 rodada", frases da base e do vestiário.
- O relatório da rodada ganhou a leitura do jogo: por que deu no que deu, pelos números (`gameReading`, em `js/sim/report.js`).
- O adversário machucado sai de verdade: entra outro nome no lugar.

## Defeitos conhecidos
1. **Navegador que não salva** (aba anônima, por exemplo): a faixa "Não consegui salvar neste aparelho" não voltou depois de fechar a rodada; o ponto vermelho na engrenagem continua. Código em `js/ui/screens/saves.js`. Repetir: `python3 tools/e2e.py semsave --size 416x537 --fast`.
2. **Patrocínio com a temporada encerrada:** "Assinar" aparece liberado e o comando recusa. O botão deve vir travado, com o motivo.
3. **Imprensa em 416 × 537:** capa de jornal com manchete de três linhas passa 4 px da borda de baixo.
4. **Crônica depois da confusão:** o jornal pode sair com título genérico de empate ou derrota, como se nada tivesse acontecido.
5. **Trilha "A primeira manchete":** o auxiliar fica calado enquanto a folha da Imprensa está aberta.
6. **Dois avisos ao mesmo tempo:** o conserto está em `css/polimento.css`; falta ver em imagem que o "Desfazer" do mais velho aparece inteiro.
7. **Poste de rua sem luz à noite**, sombra da cidade parada e irrigador ligado na chuva.
8. Parte do que a simulação calcula não aparece em tela nenhuma: favorito e crise na liga, punição na tabela, efeito da conversa, embargo e empréstimo.

## Como fazer
- Jogue três temporadas pela interface em 416 × 537: `python3 tools/e2e.py preso --temporadas 3 --passos --sem-repetir` faz isso e acusa tela presa. É o teste que mais protege o dono, e não rodou na versão que está no ar. Some a ele a sua própria leitura das telas, e pelo menos seis partidas inteiras com a cena, cada uma num estádio e num clima.
- Em cada tela, pergunte: quem nunca jogou entende o que fazer agora?
- Anote tudo em `docs/REVISAO.md`, com tela, passos, o que esperava e o que veio. Conserte o pequeno; o grande vira proposta para o dono.

## Arquivos liberados
Textos e defeitos em qualquer arquivo de `js/ui/`, `js/sim/` e `css/`, com mudanças pequenas. Regra ou número de balanceamento só com medida (`node tests/batch.mjs`) e aprovação do dono.

## Pronto quando
- Os oito defeitos acima estão consertados ou explicados.
- `node --test tests/`, `node tools/check-saves.mjs` e `python3 tools/e2e.py --size 416x537 --fast` passam.
- `docs/REVISAO.md` diz o que foi jogado, o que foi consertado e o que ficou para o dono decidir.
