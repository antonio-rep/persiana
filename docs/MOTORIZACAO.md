# Motorização: motores, acionamento e alimentação

Estado: escolha de projeto da F7.2 (D67), em 2026-12-07. **Nada foi comprado nem ensaiado.** Os números de motor vêm de tabelas de distribuidor que se contradizem; os do acionamento vêm da folha de dados do fabricante. Antes de comprar, medir a puxada real (ver `COMISSIONAMENTO.md` e P31).

## O que os motores precisam entregar

Da página (grupo "Motorização" do resumo), janela 233 x 144:

| | Recolher | Inclinar |
|---|---|---|
| Carga | 114 N nos cordões (estimada) | desequilíbrio suposto das lâminas |
| Torque de pico no eixo | 1,25 N·m (12,7 kgf·cm) com cordão único de 4 mm em uma camada sobre núcleo de 18 mm (raio 11 mm; D68). Com o carretel antigo de 4 camadas eram 2,33 N·m | cerca de 0,41 N·m (4,1 kgf·cm) |
| Curso | 1122 mm de cordão | 170° no eixo dos tambores |
| Rotação desejada | 8 a 20 rpm | 5 a 10 rpm |

O torque de recolher é força x raio da última camada de cordão. Diminuir esse raio é o que mais ajuda: com raio final de 11 mm o mesmo motor que não serve passa a ter folga.

## Motores

Não achei folha de dados de fabricante para nenhum dos motores chineses. As páginas da NFP recusaram leitura automática; o que há são tabelas reproduzidas por distribuidores, e elas não batem entre si. Onde há dois números, o projeto usa o menor.

### Recolher: 5840-31ZY, redução 1/505 (12 V)

| Fonte | Torque nominal | Torque de travamento | Corrente de travamento | Rotação |
|---|---|---|---|---|
| E-S Motor (via RobotShop) | 20,6 kgf·cm (2,02 N·m) | 100 kgf·cm | 3,5 A (6,5 A nas outras reduções da mesma tabela) | 16 rpm sem carga, 14,4 nominal, 1,1 A |
| Anúncios variados | "70 kgf·cm" como nominal ou como máximo da caixa, conforme o vendedor | 70 a 110 | 6,5 A | 10 a 12 rpm |
| NFP (tabela vista só em resumo de busca) | 46 kgf·cm na redução 290 | 150 | - | - |

- Valor adotado: **2,02 N·m nominais, 14,4 rpm**. É o padrão da seção `motor` na aplicação.
- Com o cordão único em uma camada (D68: 1,25 N·m de pico) a margem é **1,6**; recolhe em cerca de 1 min 8 s. Com o carretel de 4 camadas da D63 (2,33 N·m) a margem era 0,87 e o motor não servia: para margem 1,5 o raio final do cordão tem de ficar em 11,9 mm ou menos.
- Limite da caixa: vários anúncios dizem 70 kgf·cm. O limite de corrente da ponte H tem de manter o travamento abaixo disso.
- Eixo de saída de 8 mm; existe com eixo simples, duplo e roscado, e com encoder Hall. Comprimento e forma do eixo, furação e massa: conferir na peça comprada.
- Sem grau de proteção publicado: tratar como sem proteção contra água. Fica dentro de caixa.
- Autotravamento: afirmado por todos os vendedores, sem ensaio publicado. Conferir na bancada.

Descartados para recolher:

- **5882-50ZY** (motor de 50 mm): sobra torque (nominal anunciado de 120 a 180 kgf·cm), mas pesa 1,1 kg, trava com cerca de 15 A (acima do que a ponte H escolhida limita) e tem força para arrancar a travessa se um fim de curso falhar. Fica como saída se a puxada medida for muito maior que a estimada.
- **Motor de vidro elétrico automotivo** (referência: Bosch, 4,5 N·m a 40 rpm, até 25 A): rápido demais e corrente fora do acionamento.
- **JGY-370** e **2430**: torque insuficiente.

### Inclinar: JGY-370, redução 1/600 (12 V)

| Fonte | Torque nominal | Torque de travamento | Corrente de travamento | Rotação |
|---|---|---|---|---|
| OzRobotics (JGY-370B) | 15,9 kgf·cm (1,56 N·m) | 30 kgf·cm | 1,7 A | 10 rpm sem carga, 7,5 nominal |
| E-S Motor | 17 kgf·cm | 35 kgf·cm | 1,3 A | - |

- Valor adotado: **1,56 N·m nominais, 7,5 rpm**. Margem de 3,8 sobre os 0,41 N·m estimados; fecha as lâminas em cerca de 4 s.
- Eixo de 6 mm com chanfro em D, 14 a 15 mm de comprimento; caixa de 46 x 32 x 21,5 mm; cerca de 165 g. Existe com encoder Hall (11 pulsos por volta do motor).
- A folga de torque é grande de propósito: a conta de inclinação é a mais fraca do projeto. Em troca, o limite de corrente precisa ser baixo para o motor não forçar os cordões de espaçamento contra um fim de curso que falhe.

## Acionamento: uma ponte H DRV8871 por motor

Da folha de dados da Texas Instruments (SLVSCY9B):

| Item | Valor |
|---|---|
| Alimentação | 6,5 a 45 V (máximo absoluto 50 V) |
| Corrente de pico | 3,6 A |
| Limite de corrente | I = 64 kV / RILIM (constante de 59 a 69); RILIM mínimo 15 kΩ |
| Ao atingir o limite | recorta a corrente (25 µs desligado) e segue tentando: **não desliga sozinho** |
| Entradas | IN1/IN2; 0/0 solto (dorme em 1 ms), 1/0 um sentido, 0/1 o outro, 1/1 freio |
| Nível lógico | alto a partir de 1,5 V: o ESP32 (3,3 V) liga direto |
| Entradas sem sinal | resistor interno de 100 kΩ para o terra: ESP32 reiniciando deixa o motor solto, e a rosca sem fim segura |
| Proteções | subtensão (6,4 V), sobrecorrente (4,5 A típico, nova tentativa em 3 ms), térmica (175 °C) |

Resistores de limite:

| Motor | Limite desejado | RILIM | Faixa real pela tolerância da constante |
|---|---|---|---|
| Recolher | cerca de 2 A | 33 kΩ, 1% | 1,79 a 2,09 A |
| Inclinar | cerca de 1 A | 68 kΩ, 1% | 0,87 a 1,01 A |

- O torque que cada motor faz nesses limites **não está em tabela nenhuma**: medir na bancada (roteiro de comissionamento) e baixar o limite se passar do que a peça aguenta.
- Como o DRV8871 só recorta e não desliga, quem para o motor travado é o firmware (corrente alta por mais de um tempo curto, e tempo máximo de manobra). A medição é por um INA219 por motor, com derivador de 0,1 Ω (mede até 3,2 A), no barramento I2C.
- Descartados: relés (sem limite de corrente); ponte BTS7960 de 43 A (sem limite ajustado, deixaria passar a corrente de travamento inteira).

## Alimentação e cabo

- Fonte de 12 V em corrente contínua, 5 A (60 W), de extrabaixa tensão de segurança, com certificação, **dentro de casa**. O ESP32 e as pontes H ficam junto dela. Para fora vão só os fios dos motores, das chaves e do anemômetro.
- Fusível de 5 A de ação rápida na saída da fonte, antes de tudo. Os dois motores não giram ao mesmo tempo (o firmware intertrava): pior caso 2,1 A + consumo da eletrônica.
- Cabo dos motores: cobre de 1,5 mm². Queda de tensão = 0,0175 x 2 x comprimento (m) x corrente (A) / seção (mm²). Com 10 m e 2 A: 0,47 V (3,9%). Acima de 15 m, 2,5 mm² ou passar para 24 V (os dois motores e a ponte existem em 24 V; a fonte e as tabelas mudam).
- Cabo próprio para uso externo, emendas em caixa vedada, entrada de cabo por baixo.
- Nada de tensão de rede do lado de fora. A ligação da fonte à rede segue a instalação da casa; em dúvida, eletricista.

## Lista de compra (provisória)

| Qtd | Item | Observação |
|---|---|---|
| 1 | Motorredutor 5840-31ZY 12 V, redução 1/505 (cerca de 16 rpm) | de preferência com encoder Hall |
| 1 | Motorredutor JGY-370 12 V, redução 1/600 (cerca de 10 rpm) | eixo de 6 mm em D |
| 2 | Placa com DRV8871 | trocar o resistor de limite pelos valores acima |
| 2 | Placa com INA219 (derivador de 0,1 Ω) | endereços I2C diferentes |
| 1 | ESP32 (placa de desenvolvimento) | |
| 1 | Fonte 12 V 5 A certificada | |
| 1 | Porta-fusível e fusíveis de 5 A rápidos | |
| 3 | Microchave com alavanca, contato normalmente fechado | 1 no topo da elevação, 2 na inclinação |
| 1 | Anemômetro de pulsos (contato seco) | F7.8 |
| - | Cabo de 1,5 mm² para os motores, cabo fino para chaves e anemômetro | comprimento conforme a casa |

## Como o cordão chega ao carretel (decidido: D68)

Escolha do usuário em 2026-12-07: **cordão único, motor na lateral do vão**.

- Os cordões de elevação se juntam numa argola logo depois da roldana de saída da travessa (como hoje, no cunho). Da argola desce um cordão só, de 4 mm, até o carretel.
- Carretel de núcleo 18 mm e canaleta de 70 mm: 16,2 voltas lado a lado em uma camada, raio de 11 mm, diâmetro cheio de 26 mm.
- A argola anda o curso inteiro (1,12 m na janela padrão): o motor fica numa caixa própria na lateral do vão, cerca de 1,2 m abaixo da travessa, com folga para a argola não chegar nem à roldana nem ao carretel.
- Os cordões sobem iguais por construção.
- Custos aceitos: motor exposto na lateral (caixa com tampa, cordão entrando por baixo ou protegido); o cordão único e a argola carregam a cortina inteira e viram ponto único de falha.

Descartado: uma canaleta por cordão na ponta da travessa (D63). Para uma camada só, cada canaleta precisaria de 47 mm (carretel de 250 mm para 5 cordões); com canaletas estreitas, 4 camadas dobram o raio e pedem o 5882-50ZY e outra ponte H.
