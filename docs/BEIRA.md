# A beira do campo

A pelúcia veste as cores de quem recebe o jogo. No CT aparece o mascote do seu clube. A semente e o nome do clube definem a espécie, o apelido e a mania. A ficha fica em **Clube → Memória → História**, abaixo da camisa do pai. Usa a consulta `mascotInfo` e as cores da fantasia. Nada novo precisa ser gravado no save.

## Entre os treinos

No caminho entre o estádio e o departamento médico, a pelúcia ensaia a dança, se aproxima da criança e posa para a câmera de quem a acompanha. Depois anda por uma das alas, dança e volta. Na próxima volta toma o caminho do outro lado. Com movimento reduzido, fica na pose. Quando faltam figurantes, o mascote passeia sozinho.

O roteiro opcional de `mascot-club.js` usa o relógio, os atores e os objetos de `life.js`. A animação fica suspensa junto do restante do CT durante a transmissão. Para inspecionar em `dev/scene.html`, consulte `scene.getLife()?.scenes.get('mascot')`. O grupo sai junto com a maquete. Se a importação falhar, o clube continua sem a visita.

## Na partida

A equipe da lateral usa as 14 últimas posições do elenco de cena. Os dois treinadores já são do diretor. A beira lê o placar e o relógio, sem comandar a simulação.

| Quem | O que observar |
| --- | --- |
| Mascote | Passeio e brincadeiras de fundo. O gol da casa pode render uma dança, o do visitante um desabafo. Uma pausa pode render o tropeço. A câmera acompanha a corrida e baixa na queda. |
| Dois técnicos | Caminham na área técnica, pedem calma ou pressão, contestam o juiz, vibram ou levam as mãos à cabeça. A reação depende de quem ataca, do placar e do tempo restante. |
| Dois auxiliares | Voltam o corpo para o interlocutor na conversa junto ao banco. |
| Quarto árbitro | Fica na região da troca, com passagem para o bandeirinha. |
| Dois gandulas | Um de cada lado. Devolvem a bola junto à linha e aceleram o passo quando a casa precisa do resultado. |
| Quatro reservas de cada time | Alternam banco, corrida curta e exercícios. As duplas se separam na faixa de aquecimento. |

Os planos do mascote e as aparições arranjadas ao fundo compartilham o limite de duas por partida e o intervalo de 12 minutos do relógio de jogo. Só entram a 1×. A produção reserva os lances decisivos, os incidentes e os últimos minutos de jogo apertado. A entrada dos times e a hidratação são rituais à parte. No calorão, a parada para água pode entrar uma vez por tempo, dos 23 aos 41 e dos 68 aos 85, até 2×. O treinador fala para a roda de jogadores.

## Conferência e controles

- Em **Cenas**, desligue os cortes. Para assistir à bola sem as entradas especiais do mascote, use 4×. Não se remove a gente que já está na lateral.
- Para comparar custos, use `?beira=0` na partida. Remova o parâmetro e recarregue para ligar novamente. A chave não altera a escala, a câmera, a lotação nem a simulação. Combinada com `?escala=antiga`, fica `?escala=antiga&beira=0`.
- `dev/beira.html` exibe as fantasias. Em `dev/dia-de-jogo.html?limpo&level=3`, chame `fire('mascot', {kind:'trip'})` sem esperar a promessa e avance com `step(2.5)`. Repita com `dance`, `down` e `fire('hydration')`. Para testar interrupção, chame `scene.skipCutscene()` e compare o posto de origem.
- A régua da sessão vem de `BEIRA` e dos limites do gramado. No enquadramento fechado, a proteção da lente esconde figurantes que tapariam a ação. Falha na beira é isolada por `sideDo` em `match.js`.
