# Comissionamento e ensaio da motorização (F7.9)

**Rascunho.** Nada aqui foi testado em bancada e nenhum motor foi escolhido. Onde o número depende do motor, da ponte H ou do firmware, está escrito `A DEFINIR NA F7.2` (ou a tarefa que define). Não ligue a persiana motorizada antes de esses campos estarem preenchidos.

Este roteiro é para ser seguido na ordem. Cada passo diz o que fazer, com que instrumento, que número anotar, quando está aprovado e o que fazer se reprovar. **Passo reprovado não se pula:** corrige, repete, e só então segue.

Contexto: escopo e arquitetura na D63, contas na D64, o que falta medir na P31 (`docs/DECISOES.md`, `docs/PENDENCIAS.md`).

## Riscos, sem rodeio

- **Dedo no carretel.** O motor de recolher é lento e forte, e não sente o seu dedo. Cordão entrando no carretel esmaga e corta. Com a fonte ligada, mão longe do carretel, dos tambores e do acoplamento. Para mexer neles, fonte desligada da tomada, não só "parado".
- **Cortina caindo.** A cortina da janela padrão pesa cerca de 9 kg. Se o cordão soltar do carretel, romper ou desenrolar até o fim, ela cai de uma vez. Ninguém embaixo ou com a mão no peitoril durante os ensaios. Nunca ponha a mão entre as lâminas nem entre a lâmina de baixo e o peitoril.
- **Motor arranca a travessa.** Se o fim de curso de cima falhar, o motor continua puxando a pilha contra a travessa com tudo o que a ponte H deixar passar. A travessa é de plástico impresso parafusado na verga: ela quebra ou sai da parede. Por isso o fim de curso de cima é conferido à mão antes de a cortina chegar nele (passo 3.2).
- **Rasgos do forro.** Lâmina presa com motor puxando rasga o forro no rasgo do cordão. O limite de corrente existe para isso, e é ajustado de baixo para cima (passo 3.8).
- **Motor travado queima.** Motor de corrente contínua parado e energizado vira aquecedor. Ensaio de eixo travado dura 1 a 2 segundos, não mais (passo 2.5).
- **12 V também pega fogo.** Não dá choque, mas uma fonte de vários ampères em curto num fio fino esquenta até derreter a capa. Por isso o fusível e a bitola (parte 5).
- **Tensão de rede é com eletricista.** Você só trabalha do lado de 12 V. Tomada nova, extensão fixa, qualquer coisa em 127/220 V: eletricista.

## O que ter à mão

| Item | Para quê |
|---|---|
| Balança de mão digital de gancho (20 kg ou mais, com função de reter o pico se tiver) | Puxada de recolher, torque de inclinação, ensaio de obstáculo |
| Multímetro com escala de 10 A em corrente contínua | Corrente e tensão |
| Trena e régua | Nivelamento, braço de torque |
| Cronômetro (celular) | Tempos |
| Celular filmando | Ler pico da balança e do multímetro depois, sem ficar com o rosto perto |
| Alicate de pressão ou morsa | Travar o eixo no passo 2.5 (nunca com a mão) |
| Caneta marcadora | Marcas de referência no eixo e nos cordões |
| **Chave geral provisória** no fio positivo de 12 V, ao alcance da mão junto da janela | Parar tudo se o botão de parada não parar |

A chave geral provisória é obrigatória nas partes 2 e 3. O botão de parada passa pelo firmware; a chave corta a energia. Com a energia cortada, quem segura a cortina é a rosca sem fim (passo 3.9 confere isso).

---

## Parte 1 — Antes de comprar motor (persiana manual montada)

Objetivo: trocar as duas estimativas da página por medidas. São as duas primeiras pendências da P31.

### 1.1 Puxada de recolher

- **Fazer.** Lâminas abertas (horizontais). Se houver moitão 2:1 instalado, tire: a medida é da puxada direta. Junte todos os cordões de elevação num nó ou argola, depois da roldana de saída, e prenda o gancho da balança. Puxe para baixo, devagar e sem tranco, até a pilha fechar encostada na travessa. Repita 3 vezes.
- **Instrumento.** Balança de mão. Sem função de pico, filme o visor.
- **Anotar.** O maior valor das 3 subidas, em kgf, e em que altura ele apareceu (começo, meio ou fim da subida). Anote também se houve tranco ou ponto em que a cortina agarra.
- **Comparar.** Na página, grupo de resumo, item **"Peso da cortina e puxada"**: "para recolher, cerca de N kgf direto". Na janela padrão: 9,0 kg e cerca de 12 kgf (o valor sem arredondar é 11,6 kgf).
- **Aprovado.** Pico no fim da subida (pilha inteira) e valor medido até a estimativa da página.
- **Se reprovar.**
  - Medido acima da estimativa: o motor é escolhido pelo valor medido, não pelo da página (conta no 1.2). Se passar muito (provisório: mais de 30% acima), há atrito sobrando: procure roldana que não gira, cordão raspando em rasgo, pino apertado na guia. Corrija e meça de novo antes de comprar motor maior.
  - Pico no meio da subida: alguma lâmina está agarrando. A conta da D64 supõe que o pico é no fim. Ache o ponto e corrija.

### 1.2 Converter a puxada em torque no carretel

Conta da D64:

```
força (N)      = puxada (kgf) x 9,80665
torque (N·m)   = força (N) x raio final (mm) / 1000
```

O **raio final** é o raio do cordão na última camada do carretel cheio. A página não mostra esse número direto; tire do item **"Carretel de elevação"** do grupo "Motorização (opcional)": raio final = (diâmetro cheio − diâmetro do cordão) / 2.

Exemplo, janela padrão (carretel de 20 mm de núcleo, canaleta de 10 mm, cordão de 3 mm):

| Passo | Conta | Resultado |
|---|---|---|
| Força | 11,6 kgf x 9,80665 | 114 N |
| Raio final | (44 − 3) / 2 | 20,5 mm |
| Torque | 114 x 20,5 / 1000 | 2,33 N·m |
| Torque nominal a procurar (margem 1,5) | 2,33 x 1,5 | 3,5 N·m |

- **Anotar.** Torque calculado com a puxada **medida** e o torque nominal a procurar (x 1,5).
- **Aprovado.** Existe motor com torque nominal de folha de dados (não de anúncio) igual ou maior. `A DEFINIR NA F7.2`.
- **Se reprovar.** Carretel de núcleo menor ou canaleta mais larga (menos camadas, raio final menor), ou manter moitão. Refaça a conta com os campos "Núcleo do carretel" e "Canaleta do carretel" da página.

A página ainda não tem campo para digitar a puxada medida: a conta com o valor medido é feita à mão, como acima.

### 1.3 Descida manual (o cordão vai afrouxar com motor?)

Na descida o motor não empurra nada: só solta cordão. Quem desce a cortina é o peso dela. Se ela não desce sozinha, o motor solta cordão no vazio.

- **Fazer.** Cortina recolhida. Solte os cordões devagar, com a balança ainda presa, até embaixo. Repita 3 vezes.
- **Anotar.** Menor leitura da balança durante a descida e onde ocorreu. Qualquer ponto em que a cortina parou e precisou de empurrão.
- **Aprovado.** A cortina desce sozinha o curso inteiro, sem parar, e a balança nunca chega perto de zero.
- **Se reprovar.** Não motorize ainda. Ache o atrito (guia, rasgos, roldanas). Lastro maior na lâmina inferior ajuda a descida, mas aumenta a puxada: refaça 1.1.

### 1.4 Torque de inclinação no eixo de 8 mm

Método do braço: **torque = força x comprimento do braço**. Uma força pequena na ponta de um braço comprido faz o mesmo torque que uma força grande perto do eixo.

- **Fazer.**
  1. Cortina **baixada** (todas as lâminas penduradas nos cordões de espaçamento). Solte o cordão de comando, para ele não atrapalhar.
  2. Prenda no eixo de 8 mm um braço leve e rígido (ripa ou régua de alumínio presa com abraçadeira ou peça com parafuso de pressão), que não escorregue no eixo. Marque nele um ponto a uma distância conhecida do centro do eixo, por exemplo 200 mm.
  3. Deixe o braço apontando para baixo (assim o peso dele quase não entra na conta). Prenda o gancho da balança no ponto marcado e puxe **em ângulo reto com o braço**, devagar, até as lâminas começarem a girar e durante todo o giro, de aberta a fechada.
  4. Repita no outro sentido (de fechada a aberta), e depois para o outro lado de fechamento se a persiana fechar para os dois lados.
  5. Alternativa sem balança: braço na horizontal, pendure pesos conhecidos (garrafa com água: 1 mL = 1 g) até o eixo girar. Nesse caso meça antes quanto o braço sozinho faz girar e desconte.
- **Conta.**

```
torque (N·m) = leitura (kgf) x 9,80665 x braço (m)
```

  Exemplo: a estimativa da janela padrão é 0,41 N·m. Com braço de 200 mm (0,2 m), isso corresponde a 0,41 / (9,80665 x 0,2) = 0,21 kgf, ou 210 g na balança.

- **Anotar.** Pico em cada sentido, em N·m, e em que ponto do giro ocorreu. O que vale para o motor é o maior dos dois.
- **Comparar.** Grupo "Motorização (opcional)", item **"Motor de inclinar"**.
- **Aprovado.** Maior pico até a estimativa da página, e giro sem ponto que agarra.
- **Se reprovar.** A estimativa de inclinação é a conta mais fraca do projeto (D64): se a medida vier maior, vale a medida. Torque nominal a procurar = medido x 1,5. Sentidos muito diferentes entre si indicam lâminas desequilibradas (passador ou ponteira fora de posição) ou cordão raspando num olhal.

---

## Parte 2 — Bancada, sem a persiana

Motor solto sobre a mesa, **sem carretel e sem acoplamento**, preso para não rolar. Faça tudo para o motor de recolher e repita para o de inclinar. Chave geral provisória instalada.

### 2.1 Tensão da fonte

- **Fazer.** Fonte ligada, nada na saída além do multímetro. Depois, com tudo ligado e motor parado.
- **Instrumento.** Multímetro em tensão contínua.
- **Anotar.** Tensão em vazio.
- **Aprovado.** Dentro da faixa da fonte e da ponte H: `A DEFINIR NA F7.2`. Polaridade certa (positivo no positivo).
- **Se reprovar.** Não ligue a ponte H. Troque a fonte.

### 2.2 Ligar e desligar sem comando

- **Fazer.** Sem apertar nada, ligue e desligue a fonte 5 vezes. Depois reinicie só o ESP32 (botão de reset) 5 vezes.
- **Anotar.** Se o eixo se mexeu em alguma das vezes.
- **Aprovado.** Eixo parado em todas. Nenhum tranco.
- **Se reprovar.** Problema de firmware ou de ligação (pino que flutua enquanto o ESP32 inicia). Não siga: na persiana, esse tranco é a cortina andando sozinha a cada queda de luz. Corrigir na F7.7.

### 2.3 Sentido de giro

- **Fazer.** Marque o eixo com caneta. Comande "subir" 2 segundos, depois "descer" 2 segundos.
- **Anotar.** Para que lado o eixo gira em "subir".
- **Aprovado.** "Subir" gira no sentido que enrola o cordão no carretel como desenhado (`A DEFINIR NA F7.3`); "descer" é o contrário. No motor de inclinar: "fechar" e "abrir" conforme o came (`A DEFINIR NA F7.4`).
- **Se reprovar.** Inverta os dois fios do motor na saída da ponte H (fonte desligada). Não corrija no firmware e no fio ao mesmo tempo. **Depois de inverter, refaça o 2.6:** o fim de curso de cima tem de parar o sentido "subir".

### 2.4 Corrente sem carga

- **Fazer.** Multímetro em série no fio positivo que alimenta a ponte H, escala de 10 A. Motor girando livre nos dois sentidos, 10 segundos cada.
- **Anotar.** Corrente em cada sentido, em A.
- **Aprovado.** Próxima da corrente sem carga da folha de dados: `A DEFINIR NA F7.2`. Os dois sentidos parecidos.
- **Se reprovar.** Corrente muito acima: redutor preso ou motor com defeito. Não instale.

### 2.5 Limite de corrente da ponte H (eixo travado)

**Por que só 1 a 2 segundos.** Motor travado não gira, então toda a energia que entra vira calor no enrolamento e nas escovas, e o redutor recebe o torque máximo num dente só. Motor pequeno assim aguenta segundos, não minutos; a engrenagem da rosca sem fim pode perder dentes. O limite de corrente reduz o calor, mas não elimina.

- **Fazer.**
  1. Ajuste o limite de corrente da ponte H conforme a F7.2 (resistor ou ajuste do módulo): `A DEFINIR NA F7.2`.
  2. Fonte desligada. Trave o eixo de saída com alicate de pressão apoiado na mesa ou numa morsa, de modo que ele não possa girar para nenhum lado. **Nunca segure com a mão.**
  3. Multímetro em série, escala de 10 A, celular filmando o visor.
  4. Comande "subir" e solte em **1 a 2 segundos**. Espere 1 minuto. Repita no outro sentido.
- **Anotar.** Corrente com eixo travado, nos dois sentidos. Se a ponte H ou o motor esquentaram ao toque (fonte desligada antes de tocar).
- **Aprovado.** Corrente travada igual ao limite ajustado, dentro da tolerância: `A DEFINIR NA F7.2`. E **menor** que a corrente de travamento do motor sem limite, da folha de dados (`A DEFINIR NA F7.2`): se der igual à do motor, o limite não está atuando.
- **Se reprovar.** Limite não atua: confira o ajuste e a ligação; não siga sem limite funcionando. O multímetro mostra uma média e é lento; se a leitura ficar duvidosa, repita uma vez depois de 1 minuto, não segure mais tempo.

O limite da ponte H é o **teto de hardware**: vale mesmo se o firmware travar. A parada por obstáculo do firmware (passo 3.8) atua antes, com corrente menor.

### 2.6 Fins de curso normalmente fechados

Chave normalmente fechada: em repouso deixa passar; acionada, abre. Fio rompido parece chave acionada, e o motor para. É o que este passo confere.

- **Fazer.** Para cada chave (em cima da elevação; duas da inclinação):
  1. Motor girando no sentido que aquela chave limita. Aperte a chave com o dedo: o motor para.
  2. Com a chave apertada, comande o mesmo sentido: não anda. Comande o sentido contrário: anda.
  3. Solte a chave. Motor girando no mesmo sentido. **Solte um fio da chave no borne:** o motor para, igual ao item 1.
- **Anotar.** Para cada chave: parou ao apertar (sim/não), parou ao soltar o fio (sim/não), tempo aproximado até parar.
- **Aprovado.** Sim nos dois, para todas as chaves, parada imediata.
- **Se reprovar.** Parou ao apertar mas não ao soltar o fio: a chave está ligada como normalmente aberta. Troque para o contato NF (ou NC) da chave e ajuste o firmware. Chave que para o sentido errado: chaves trocadas entre si. **Não instale na persiana com este passo reprovado.**

Limite deste ensaio: ele prova que o firmware lê a chave. Se o firmware travar com o motor ligado, quem segura é só o limite de corrente e o tempo máximo. Ver "Dúvidas em aberto" no fim.

### 2.7 Botão de parada

- **Fazer.** Motor girando em cada sentido, aperte o botão de parada. Repita com o Wi-Fi do roteador desligado.
- **Anotar.** Parou (sim/não), nos dois sentidos, com e sem rede.
- **Aprovado.** Para sempre, na hora, sem depender de rede (D63).
- **Se reprovar.** Corrigir na F7.7. Até lá, só a chave geral provisória para.

### 2.8 Tempo máximo de acionamento

- **Fazer.** Sem nenhuma chave acionada, comande "subir" e não toque em nada. Cronometre até o motor parar sozinho. Repita em "descer" e nos dois sentidos da inclinação.
- **Anotar.** Tempo até parar, em segundos, para cada sentido.
- **Aprovado.** Para sozinho no tempo configurado: `A DEFINIR NA F7.7` (ordem de grandeza: pouco acima do tempo calculado do curso, item "Tempo para recolher" da página, 57 s na janela padrão com os padrões provisórios).
- **Se reprovar.** Não instale. Sem tempo máximo, um fim de curso que falha deixa o motor ligado até alguém ver.

### 2.9 Autotravamento da rosca sem fim

- **Fazer.** Fonte desligada da tomada. Tente girar o eixo de saída com a mão, com força, nos dois sentidos. Depois, com um braço de 200 mm preso ao eixo, pendure um peso que dê o torque de trabalho (recolher, janela padrão: 2,33 N·m em 0,2 m pede 1,2 kg) e deixe 10 minutos, com uma marca de caneta no eixo.
- **Anotar.** Girou à mão (sim/não). Marca andou em 10 minutos (sim/não, quanto).
- **Aprovado.** Não gira à mão e a marca não anda.
- **Se reprovar.** **Este motor não serve para recolher.** Sem autotravamento, a cortina desce sozinha quando falta energia. Nem toda redução por rosca sem fim trava: depende da relação. Trocar de motor (`A DEFINIR NA F7.2`).

### 2.10 Carretel com peso (opcional, se o carretel já estiver impresso)

- **Fazer.** Monte o carretel no motor, preso à bancada. Enrole um cordão numa canaleta e pendure um balde com água com a parte daquele cordão no peso: puxada **medida** no 1.1 dividida pelo número de cordões de elevação. O peso inteiro num cordão só, apenas se o carretel e a fixação do cordão forem desenhados para isso (`A DEFINIR NA F7.3`). Balde a um palmo do chão, sobre algo macio, pés longe.
- **Anotar.** Sobe (sim/não), corrente de pico, cordão assenta em camadas regulares (sim/não).
- **Aprovado.** Sobe sem parar, corrente abaixo do limite, e segura o balde no ar com a fonte desligada.
- **Se reprovar.** Cordão que monta torto na canaleta: guia do cordão na entrada ou canaleta mais larga (P31).

---

## Parte 3 — Na persiana, com carga

Antes de começar:

- Partes 1 e 2 aprovadas e registradas.
- Chave geral provisória ao alcance da mão, de um lugar de onde você vê a cortina inteira e o carretel.
- Ninguém do lado de fora embaixo da janela. Nada no peitoril.
- Sem vento.
- Cordões presos no carretel conforme a F7.3, com a cortina **embaixo** e pelo menos 2 voltas de reserva em cada canaleta (o cordão nunca pode desenrolar até o nó).
- Limite de corrente do firmware (parada por obstáculo) no valor **mais baixo** que ainda levanta a cortina: comece baixo e suba aos poucos (passo 3.8).

### 3.1 Primeira subida, aos poucos

- **Fazer.** Mão no botão de parada, a outra na chave geral. Lâminas abertas. Suba 10 cm e pare. Olhe os cordões no carretel e a lâmina de baixo. Suba mais 20 cm e pare. Siga em trechos até **meia altura** e pare ali. Não deixe chegar em cima ainda.
- **Anotar.** Qualquer estalo, tranco, cordão fora da canaleta, lâmina torta.
- **Aprovado.** Sobe em silêncio, cordões cada um na sua canaleta.
- **Se reprovar.** Pare, desça, fonte desligada da tomada, e só então mexa no carretel.

### 3.2 Fim de curso de cima, conferido à mão

**Antes de a cortina chegar nele sozinha.**

- **Fazer.** Cortina a meia altura. Comande "subir" e, com a cortina andando, acione a chave de cima com um cabo de vassoura ou régua (não com a mão perto da pilha). Depois, com a chave acionada, comande "subir" de novo.
- **Anotar.** Parou (sim/não). Recusou subir com a chave acionada (sim/não).
- **Aprovado.** Para na hora e não sobe com a chave acionada. "Descer" continua funcionando.
- **Se reprovar.** **Não suba até o fim.** Volte ao 2.6. Se o sentido foi invertido depois da bancada, a chave pode estar parando o sentido errado.

### 3.3 Chegada em cima

- **Fazer.** Só com o 3.2 aprovado. Suba até a chave parar o motor, com a mão na chave geral. Olhe a pilha contra a travessa.
- **Anotar.** Folga entre o topo da pilha e a travessa quando parou, em mm. Se a travessa se mexeu.
- **Aprovado.** Para antes de a pilha apertar a travessa; travessa imóvel. Folga mínima: `A DEFINIR NA F7.5`.
- **Se reprovar.** Reposicione a chave para acionar mais cedo. Se a pilha encostou e o motor forçou, desça um pouco e confira as orelhas da travessa e os parafusos da verga antes de continuar.

### 3.4 Subida nivelada (cordões enrolam iguais?)

- **Fazer.** Meça com a trena a altura das **duas pontas** da lâmina de baixo até o peitoril, em três posições: embaixo, meia altura e em cima. Olhe as canaletas: mesmo número de camadas em todas.
- **Anotar.** Altura esquerda, altura direita e a diferença, nas três posições.
- **Aprovado (provisório, confirmar no protótipo).** Diferença de até 5 mm em qualquer posição, e que não cresce de uma subida para outra.
- **Se reprovar.** Diferença igual nas três posições: um cordão foi preso mais curto; acerte no nó, com a cortina embaixo. Diferença que cresce na subida: uma canaleta empilha diferente da outra (risco conhecido, P31). Saídas: guia do cordão na entrada da canaleta, ou canaleta mais larga com uma camada só.

### 3.5 Corrente de pico na subida

- **Fazer.** Subida completa sem parar. Leia a corrente pela medição do próprio sistema (se a F7.7 mostrar) ou pelo multímetro em série, filmando.
- **Anotar.** Corrente a meia altura e corrente de pico, e onde o pico ocorre (esperado: no fim, com a pilha inteira e o carretel cheio).
- **Aprovado.** Pico no fim da subida e com folga abaixo do limite da ponte H. Folga mínima: `A DEFINIR NA F7.2` (provisório: pico até 70% do limite).
- **Se reprovar.** Pico perto do limite: o motor está justo; qualquer atrito a mais (poeira, frio, fonte baixa) faz parar no meio. Reveja atrito, carretel ou motor. Não suba o limite só para passar no ensaio sem conferir o que o limite maior faz no 3.8.

### 3.6 Tempo de subida

- **Fazer.** Cronometre de embaixo até a chave de cima parar.
- **Anotar.** Tempo, em segundos.
- **Comparar.** Item "Tempo para recolher" da página, com a rotação do motor escolhido (`A DEFINIR NA F7.2`).
- **Aprovado.** Próximo do calculado (motor com carga gira mais devagar; provisório: até 30% a mais) e **menor que o tempo máximo** do 2.8.
- **Se reprovar.** Muito mais lento: tensão caindo no cabo (meça a tensão nos bornes do motor durante a subida; ver 5.4) ou motor no limite. Mais lento que o tempo máximo: a cortina para antes de chegar em cima; acerte o tempo máximo só depois de entender a causa.

### 3.7 Descida

Na descida o risco é o **cordão frouxo**. Se a cortina agarra e o motor continua soltando, o cordão sai da canaleta, enrosca no eixo, e quando a cortina solta ela cai o tanto de cordão que sobrou.

- **Fazer.** Desça em trechos, olhando o carretel e os cordões entre a roldana de saída e o carretel. Depois uma descida completa. No fim, confira que sobraram as voltas de reserva e que o motor parou **antes** de desenrolar tudo.
- **O que observar.** Cordão sempre esticado. Nenhuma barriga. Cada cordão sai da sua canaleta. No fim de curso de baixo (contagem ou tempo, F7.5), a lâmina de baixo pousa sem sobrar cordão solto.
- **Anotar.** Cordão afrouxou (sim/não, onde). Voltas de reserva no fim. Tempo de descida.
- **Aprovado.** Esticado o curso inteiro; pelo menos 2 voltas de reserva; para sozinho embaixo.
- **Se reprovar.** Afrouxou: volte ao 1.3 (atrito na descida). Desenrolou até o fim: **perigoso** — o carretel passa a enrolar ao contrário e a cortina volta a subir com o comando "descer", sem fim de curso nesse sentido. Corrija o limite de baixo (`A DEFINIR NA F7.5`) antes de qualquer outro ensaio.

Faça também uma descida com um obstáculo no peitoril (caixa de papelão vazia): a corrente **não sobe** quando a cortina pousa em algo, então a parada por corrente não vê esse caso. Anote o que o sistema faz. Comportamento esperado: `A DEFINIR NA F7.5` (ver "Dúvidas em aberto").

### 3.8 Ensaio de obstáculo na subida

Objetivo: lâmina presa tem de fazer o motor parar por corrente **sem estalar os rasgos do forro**.

**Não segure a lâmina com os dedos entre as lâminas nem por baixo.** Faça assim:

1. Amarre uma cinta ou cordão no reforço (cantoneira) da lâmina de baixo, no meio do vão.
2. Prenda a outra ponta na balança de mão, e a balança num ponto firme embaixo (um peso de 20 kg no chão, ou segure a balança com a mão, braço esticado para baixo, corpo afastado). A cinta fica com folga para a cortina subir uns 20 cm antes de esticar.
3. Limite de obstáculo do firmware no valor mais baixo que ainda levanta a cortina naquele trecho.
4. Comande "subir". A cinta estica, a balança mostra a força a mais, e o motor tem de parar.
5. Fique com a mão na chave geral. Se a balança passar do valor combinado abaixo sem o motor parar, corte a energia.

- **Fazer em três alturas:** perto de baixo, meia altura e perto de cima. Embaixo a cortina está leve, então sobra mais força do motor para puxar contra o obstáculo: é o pior caso para os rasgos.
- **Anotar.** Força máxima na balança e tempo até parar, em cada altura. Estalo ou marca nos rasgos (sim/não). Olhe os rasgos da lâmina de baixo e das vizinhas depois de cada ensaio.
- **Aprovado.** Para sozinho nas três alturas, sem estalo, sem marca nos rasgos. Força máxima admitida no obstáculo: `A DEFINIR NA F7.2` (depende de quanto o rasgo do forro aguenta; ainda não medido).
- **Subir o limite.** Se a cortina para sozinha no meio de uma subida normal (falso obstáculo), suba o limite um degrau e **repita o ensaio inteiro**. O limite certo é o mais baixo que não dá falso obstáculo.
- **Se reprovar.** Não para, ou estala: limite alto demais para o forro. Se o limite que não estala é menor que o que levanta a pilha inteira, um limite único não serve: precisa de limite que varia com a altura, ou de menos atrito, ou de motor/carretel revistos. Registrar e voltar à F7.2/F7.7.

Faça por último o mesmo ensaio com o **teto de hardware** sozinho (parada do firmware desativada só para este ensaio, 1 a 2 segundos, mão na chave geral), em meia altura: é o que acontece se o firmware travar. Reative a parada do firmware em seguida e confira que voltou a atuar.

### 3.9 Queda de energia no meio do curso

- **Fazer.** Cortina subindo, a meia altura: corte na chave geral. Faça uma marca no cordão rente à roldana de saída e meça a altura da lâmina de baixo. Espere 10 minutos. Meça de novo. Repita com a cortina quase em cima (carga máxima) e deixe de um dia para o outro.
- **Anotar.** Quanto desceu em 10 minutos e em 24 horas, em mm.
- **Aprovado.** Não desce nada. Ao religar, o motor fica parado até receber comando (como no 2.2).
- **Se reprovar.** A rosca sem fim não segura esta carga: a cortina vai descer sozinha sem energia. **Motor reprovado para recolher.** Vento e vibração podem fazer rosca sem fim "andar" aos poucos mesmo quando segura parada: por isso o ensaio de 24 horas.

### 3.10 Posição depois da queda de energia

- **Fazer.** Depois de religar no 3.9, comande "descer" até o fim e "subir" até o fim.
- **Anotar.** Parou no lugar certo embaixo (sim/não). Voltas de reserva no carretel.
- **Aprovado.** Embaixo, para com as voltas de reserva, mesmo tendo perdido a contagem.
- **Se reprovar.** O limite de baixo por contagem ou tempo se perde quando falta luz no meio do curso. O sistema tem de se referenciar na chave de cima antes de confiar na contagem: `A DEFINIR NA F7.5/F7.7`.

### 3.11 Inclinação nos dois sentidos

- **Fazer.** Cortina baixada. Primeiro repita o 3.2 para as duas chaves do came: motor girando, acione cada chave à mão e veja parar. Só então deixe o motor ir até cada fim de curso sozinho. Abra e feche 5 vezes.
- **Anotar.** Corrente de pico em cada sentido. Tempo de aberta a fechada (comparar com "Tempo para fechar as lâminas" da página). Ângulo em que para em cada ponta. Se as lâminas fecham todas iguais de cima a baixo.
- **Aprovado.** Para nas duas chaves antes de os cordões de espaçamento esticarem no batente dos tambores; corrente abaixo do limite (`A DEFINIR NA F7.2`); sem cordão pulando de tambor.
- **Se reprovar.** Motor força no fim: came fora de posição; reposicione (`A DEFINIR NA F7.4`). Corrente bem diferente entre sentidos: ver 1.4.

### 3.12 Recolher com lâminas fechadas

O LEIA-ME manda levantar com as lâminas abertas.

- **Fazer.** Lâminas fechadas, comande "subir".
- **Anotar.** O que o sistema faz.
- **Aprovado.** O sistema abre as lâminas antes de subir, ou recusa subir: `A DEFINIR NA F7.7`.
- **Se reprovar.** Corrigir no firmware. Até lá, abrir sempre à mão antes de recolher.

### 3.13 Vinte ciclos

- **Fazer.** 20 subidas e descidas completas, com pausa de 2 minutos entre elas (o motor esquenta). Fonte desligada da tomada antes de tocar no motor para sentir a temperatura.
- **Anotar.** Corrente de pico da primeira e da última. Nivelamento (3.4) no fim. Temperatura do motor ao toque.
- **Aprovado.** Corrente e nivelamento iguais do começo ao fim; motor morno, não quente a ponto de não dar para manter a mão. Regime de trabalho do motor: `A DEFINIR NA F7.2`.
- **Se reprovar.** Corrente subindo: algo está se desgastando ou saindo do lugar. Pare e ache.

---

## Parte 4 — Vento

A regra de vento roda no ESP32 e não depende de rede (D63). Faça toda esta parte **com o Wi-Fi do roteador desligado**.

### 4.1 Rajada simulada

- **Fazer.** Cortina baixada. Gire o anemômetro com um soprador ou secador de cabelo (ou à mão, rápido e contínuo), aumentando até passar do limite.
- **Anotar.** Velocidade indicada em que o sistema reagiu. Tempo entre passar do limite e a cortina começar a subir.
- **Aprovado.** Recolhe sozinha, inteira, até a chave de cima. Limite de vento e tempo de reação: `A DEFINIR NA F7.8`.
- **Se reprovar.** Não deixe a persiana baixada sem ninguém em casa até corrigir. Lâmina baixada e fechada em temporal rasga os rasgos do forro (LEIA-ME).

### 4.2 Bloqueio de descida

- **Fazer.** Com o anemômetro ainda girando acima do limite e a cortina recolhida, comande "descer" pelo botão físico e, com a rede religada, pelo Home Assistant.
- **Anotar.** Desceu (sim/não) em cada caminho.
- **Aprovado.** Não desce por nenhum caminho.
- **Se reprovar.** Corrigir na F7.8.

### 4.3 Liberação

- **Fazer.** Pare o anemômetro. Cronometre até o comando "descer" voltar a funcionar.
- **Anotar.** Tempo de espera.
- **Aprovado.** Só libera depois do tempo de calmaria configurado (`A DEFINIR NA F7.8`), e **não desce sozinha**: fica recolhida até alguém mandar.
- **Se reprovar.** Liberação imediata faz a cortina subir e descer a cada rajada. Corrigir na F7.8.

### 4.4 Rajada no meio de um movimento

- **Fazer.** Comande "descer" e, com a cortina descendo, gire o anemômetro acima do limite.
- **Aprovado.** Para de descer e recolhe.

### 4.5 Anemômetro desligado

- **Fazer.** Cortina baixada. Solte o fio do anemômetro no borne. Espere. Depois tente descer e subir.
- **Anotar.** O que o sistema fez e depois de quanto tempo: nada, avisou, recolheu, bloqueou a descida.
- **Aprovado.** Comportamento definido na F7.8: `A DEFINIR NA F7.8`.
- **Limite conhecido (D63).** Anemômetro de pulsos parado por defeito é igual a calmaria para o sistema. Se neste ensaio o sistema **não fizer nada**, isso tem de ficar escrito aqui e na tabela de registro como limitação aceita, e o giro do anemômetro passa a ser item obrigatório da manutenção (parte 7). Nesse caso, a regra do LEIA-ME continua valendo à mão: vento forte previsto, recolha.

---

## Parte 5 — Segurança elétrica

### 5.1 O que fica dentro e o que vai para fora

| Dentro de casa, lugar seco | Para fora |
|---|---|
| Fonte de 12 V, ligada numa tomada que já existe | Só fios de 12 V: motores, fins de curso, anemômetro |
| Fusível na saída da fonte | |
| ESP32, pontes H, medição de corrente, em caixa fechada e ventilada | |

- A fonte tem de ser de saída isolada da rede (extrabaixa tensão de segurança), com proteção contra curto e de fabricante que declare isso. Modelo: `A DEFINIR NA F7.2`.
- **Conferir.** Com o multímetro, do lado de fora, entre quaisquer dois fios: nunca mais que a tensão da fonte (cerca de 12 V).

### 5.2 O que NÃO fazer

- Não levar 127/220 V para o lado de fora: nem fonte na parede externa, nem extensão pela janela, nem tomada externa improvisada.
- Não instalar tomada, não mexer no quadro, não puxar circuito novo. **Qualquer serviço em tensão de rede é com eletricista.**
- Não trocar o fusível por um maior porque "queimou": ache a causa.
- Não ligar sem fusível "só para testar".
- Não usar fonte sem identificação, fonte aberta com bornes de rede expostos ao alcance, nem carregador de bateria como fonte.
- Não usar motor de rede nesta persiana (descartado na D63).
- Não mexer no carretel, nos tambores ou nos fios com a fonte na tomada.

### 5.3 Fusível na saída da fonte

O fusível protege o **cabo** contra curto. Não protege o motor (quem protege é o limite da ponte H) nem os dedos.

- Onde: no fio positivo, o mais perto possível da saída da fonte, antes de qualquer derivação.
- Como dimensionar:
  1. Corrente máxima normal = soma dos limites de corrente das pontes H dos motores que podem andar ao mesmo tempo + consumo da eletrônica. `A DEFINIR NA F7.2`.
  2. Fusível = valor comercial logo acima de 1,25 x essa corrente (para não queimar num ensaio de obstáculo, quando o motor fica no limite).
  3. O fusível tem de ser **menor** que a corrente que o fio mais fino do circuito aguenta.
  4. A fonte tem de conseguir fornecer bem mais que o valor do fusível, senão ele nunca queima; nesse caso quem atua num curto é a proteção da própria fonte, e ela tem de existir (5.1).
- Exemplo **só para mostrar a conta** (números inventados, não são do motor): limite de 3 A num motor, 1 A no outro, 0,5 A de eletrônica = 4,5 A; x 1,25 = 5,6 A; fusível comercial de 7,5 A; fio de 1,5 mm² aguenta com folga.
- **Anotar.** Valor e tipo do fusível instalado. Valor real: `A DEFINIR NA F7.2`.

### 5.4 Bitola e queda de tensão no cabo

Em 12 V, fio comprido e fino rouba tensão: o motor chega fraco na ponta e a margem de torque some.

```
queda (V) = 2 x comprimento (m) x corrente (A) x 0,0175 / seção (mm²)
```

O 2 é porque a corrente vai e volta. 0,0175 é a resistividade do cobre. Comprimento é o do cabo, da fonte ao motor, pelo caminho real.

Exemplo **só para mostrar a conta**: 8 m de cabo, 3 A.

| Seção | Queda | Em 12 V |
|---|---|---|
| 0,75 mm² | 2 x 8 x 3 x 0,0175 / 0,75 = 1,12 V | 9,3% |
| 1,5 mm² | 0,56 V | 4,7% |
| 2,5 mm² | 0,34 V | 2,8% |

- **Critério.** Queda de até 5% (0,6 V em 12 V) com a corrente no limite da ponte H. Critério final e bitola: `A DEFINIR NA F7.2`. Se não fechar com bitola razoável, a D63 prevê 24 V como alternativa.
- **Medir.** Tensão nos bornes da fonte e nos bornes do motor, com o motor subindo a cortina perto do topo (pico de corrente). A diferença é a queda real.
- **Anotar.** As duas tensões e a diferença.
- **Se reprovar.** Cabo mais grosso ou mais curto. Emenda ruim também dá queda: confira antes de trocar o cabo.

Fios de fim de curso e anemômetro levam corrente mínima: a bitola deles é questão de resistência mecânica, não de queda.

### 5.5 Emendas e passagem para fora

- Melhor emenda externa é nenhuma: cabo inteiro da caixa interna até o motor.
- Se precisar emendar do lado de fora: solda e termocontrátil com adesivo, ou conector com gel, **dentro** de caixa de passagem vedada, com a entrada dos cabos por baixo e prensa-cabo.
- Antes de entrar na parede, o cabo faz uma barriga para baixo (pingadeira), para a água pingar ali e não escorrer para dentro.
- Furo na parede com leve caimento para fora, vedado.
- Cabo próprio para uso externo, resistente a sol. Capa comum racha em um ou dois verões.
- Motor e chaves com a entrada de fio virada para baixo. Grau de proteção do motor: `A DEFINIR NA F7.2`; se não for vedado, precisa de capa.
- Nenhum borne nu exposto do lado de fora: 12 V não dá choque, mas água em borne nu corrói e faz curto.

### 5.6 Conferência final, antes de fechar a caixa

1. Fusível instalado, do valor anotado.
2. Polaridade certa em toda derivação.
3. Nenhum fio de rede passa junto dos fios de 12 V que vão para fora.
4. Puxão leve em cada fio de cada borne: nenhum sai.
5. Chave geral provisória retirada ou trocada por chave definitiva (`A DEFINIR NA F7.6`).

---

## Parte 6 — Tabela de registro (imprimir)

Persiana / janela: ________________________  Motor de recolher: ______________  Motor de inclinar: ______________

Ponte H: ______________  Fonte: ______________  Fusível: ______  Cabo: ______ mm², ______ m

| Data | Passo | Medida | Valor esperado | Valor medido | Aprovado |
|---|---|---|---|---|---|
| | 1.1 | Puxada de recolher, pico (kgf) e onde | | | |
| | 1.2 | Torque no carretel com a puxada medida (N·m) | | | |
| | 1.3 | Desce sozinha o curso inteiro | sim | | |
| | 1.4 | Torque de inclinação, sentido fechar (N·m) | | | |
| | 1.4 | Torque de inclinação, sentido abrir (N·m) | | | |
| | 2.1 | Tensão da fonte em vazio (V) | | | |
| | 2.2 | Eixo parado ao ligar e reiniciar (10 vezes) | sim | | |
| | 2.3 | Sentido de giro certo | sim | | |
| | 2.4 | Corrente sem carga, recolher (A) | | | |
| | 2.4 | Corrente sem carga, inclinar (A) | | | |
| | 2.5 | Corrente com eixo travado, recolher (A) | | | |
| | 2.5 | Corrente com eixo travado, inclinar (A) | | | |
| | 2.6 | Chave de cima: para ao apertar / ao soltar o fio | sim / sim | | |
| | 2.6 | Chave de inclinação 1: apertar / soltar o fio | sim / sim | | |
| | 2.6 | Chave de inclinação 2: apertar / soltar o fio | sim / sim | | |
| | 2.7 | Botão de parada, com e sem rede | para | | |
| | 2.8 | Tempo máximo, subir / descer (s) | | | |
| | 2.9 | Eixo não gira à mão nem com peso em 10 min | sim | | |
| | 3.2 | Chave de cima acionada à mão a meia altura | para | | |
| | 3.3 | Folga da pilha à travessa na parada (mm) | | | |
| | 3.4 | Diferença de altura das pontas: baixo / meio / cima (mm) | até 5 | | |
| | 3.5 | Corrente de pico na subida (A) e onde | | | |
| | 3.6 | Tempo de subida (s) | | | |
| | 3.7 | Cordão esticado na descida; voltas de reserva | sim; 2 ou mais | | |
| | 3.7 | Descida com obstáculo no peitoril: o que fez | | | |
| | 3.8 | Obstáculo embaixo: força (kgf), estalo | | | |
| | 3.8 | Obstáculo a meia altura: força (kgf), estalo | | | |
| | 3.8 | Obstáculo em cima: força (kgf), estalo | | | |
| | 3.8 | Limite de obstáculo final do firmware (A) | | | |
| | 3.9 | Desceu sem energia em 10 min / 24 h (mm) | 0 / 0 | | |
| | 3.10 | Para embaixo depois de queda de energia | sim | | |
| | 3.11 | Inclinação: corrente de pico fechar / abrir (A) | | | |
| | 3.11 | Inclinação: para nas duas chaves | sim | | |
| | 3.12 | Recolher com lâminas fechadas: o que fez | | | |
| | 3.13 | 20 ciclos: corrente primeira / última (A) | | | |
| | 4.1 | Vento: velocidade em que recolheu; tempo de reação | | | |
| | 4.2 | Descida bloqueada com vento (botão / rede) | sim / sim | | |
| | 4.3 | Tempo até liberar a descida | | | |
| | 4.5 | Anemômetro desligado: o que fez | | | |
| | 5.3 | Fusível instalado (A) | | | |
| | 5.4 | Tensão na fonte / no motor, no pico (V) | queda até 0,6 | | |
| | | | | | |
| | | | | | |

Observações:

______________________________________________________________________

______________________________________________________________________

---

## Parte 7 — Manutenção periódica

A cada mudança de estação (4 vezes por ano) e depois de qualquer temporal. Fonte desligada da tomada antes de pôr a mão.

1. **Cordões de elevação.** Olhe o comprimento todo, principalmente onde passam nas roldanas, nos rasgos e onde entram no carretel. Fio puxado, trecho fino, brilhante ou duro de sol: troque todos juntos. Cordão que rompe derruba a cortina.
2. **Cordões de espaçamento.** Nós e pontos de cola nas fendas dos passadores. Lâminas ainda fecham todas iguais.
3. **Canaletas do carretel.** Cada cordão na sua, camadas regulares, voltas de reserva com a cortina embaixo. Trinca nas abas do carretel.
4. **Nivelamento.** Repita o 3.4 em uma posição. Se a diferença cresceu, um cordão esticou ou está empilhando diferente.
5. **Fim de curso de cima.** Repita o 3.2: acione à mão a meia altura e veja parar. É o ensaio mais importante da lista.
6. **Fins de curso da inclinação.** Acione cada um à mão com o motor girando.
7. **Anemômetro.** Gira livre com um sopro. Gire acima do limite e veja a cortina recolher (4.1). Teia, folha, ninho, rolamento preso: anemômetro parado é igual a calmaria para o sistema.
8. **Obstáculo.** Repita o 3.8 a meia altura, uma vez. Atrito muda com poeira e sol; o limite que servia pode não servir mais.
9. **Rasgos do forro.** Trinca ou alargamento nos rasgos dos cordões, principalmente na lâmina de baixo.
10. **Travessa.** Parafusos da verga firmes, orelhas e emendas sem trinca.
11. **Elétrica.** Caixa externa seca por dentro, capa dos cabos sem rachadura, bornes sem verde de corrosão, fusível do valor anotado.
12. **Cabos guia e ancoragens.** Tensão e chumbadores, como no uso manual (LEIA-ME).

Anote a data e o que achou na tabela da parte 6 ou numa cópia dela.

---

## Dúvidas em aberto levantadas ao escrever este roteiro

Para registro em `docs/PENDENCIAS.md` pela sessão principal.

1. **Fim de curso de cima só pelo firmware.** O ensaio 2.6 prova que o firmware lê a chave. Se o firmware travar com o motor subindo, sobra só o limite de corrente da ponte H entre o motor e a travessa. Avaliar na F7.5/F7.6 a chave de cima cortando também o motor por hardware (em série, com diodo para permitir descer).
2. **Obstáculo na descida não aparece na corrente.** A cortina desce por peso; se pousa em algo, a corrente cai em vez de subir e o motor continua soltando cordão. Não há detecção de cordão frouxo na D63.
3. **Limite de obstáculo único.** O limite tem de passar do pico do fim da subida; embaixo, com a cortina leve, sobra quase toda a força do motor contra o obstáculo. Pode ser preciso limite que varia com a altura.
4. **Força que o rasgo do forro aguenta.** Não medida. Sem ela, o "aprovado" do 3.8 é só "não estalou".
5. **Contagem perdida em queda de energia.** Limite de baixo por contagem ou tempo precisa de referência na chave de cima ao religar; desenrolar até o fim inverte o enrolamento.
6. **Autotravamento sob vibração.** Rosca sem fim pode ceder aos poucos com vento sacudindo a cortina. Só o ensaio de 24 horas e o uso dizem.
7. **Página sem campo para a puxada medida.** A P31 pede pôr o valor medido no lugar da estimativa; hoje a conta com o valor medido é feita à mão (1.2).
8. **Recolher com lâminas fechadas.** O LEIA-ME manda levantar com as lâminas abertas; o firmware precisa garantir a ordem.
9. **Critérios provisórios deste roteiro** (30% de puxada a mais, 5 mm de desnível, pico até 70% do limite, queda de 5%, 2 voltas de reserva, 20 ciclos): são proposta, não medida nem norma.
