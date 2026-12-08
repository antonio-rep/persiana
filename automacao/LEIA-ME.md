# Automação da persiana (ESP32 + ESPHome) — RASCUNHO

Firmware da tarefa F7.7 (e a regra de vento da F7.8, separada). Arquitetura na D63 de `docs/DECISOES.md`.

## Estado: leia antes de tudo

- **Nada disto foi testado em bancada. Nenhum hardware foi comprado.** Motores, ponte H e sensor de corrente são candidatos (D63); a escolha é da F7.2.
- **A configuração não foi validada por ferramenta.** O `esphome` não estava instalado quando ela foi escrita, e instalar depende de decisão registrada. Ela pode ter erro que o `esphome config` acusa na primeira linha. A sintaxe foi tirada da documentação do ESPHome 2026.11.2 (esphome.io, consultada em 2026-12-07).
- **A proteção de verdade é de hardware:** o limite de corrente ajustado no resistor da ponte H, o fusível na saída da fonte e os fins de curso. O firmware é a segunda linha: ele pode travar, reiniciar ou ter erro. Monte de modo que, com o ESP32 fora do soquete, nada se mova e nada queime.
- Os limites de corrente e os tempos em `persiana.yaml` são **provisórios** (marcados `A DEFINIR NA F7.2`). Não energize motor com eles sem conferir.

## Arquivos

| Arquivo | O que é |
|---|---|
| `persiana.yaml` | Configuração principal: motores, fins de curso, corrente, botões, as duas cortinas, rede. Todos os números ficam no bloco `substitutions`, no topo, com a origem de cada um |
| `vento.yaml` | Regra de vento (F7.8). Incluído pelo principal em `packages:`; não compila sozinho |
| `secrets.yaml.exemplo` | Nomes das chaves com valores fictícios. Copie para `secrets.yaml` (ignorado pelo git) |

## O que o firmware faz

Duas cortinas (`cover`) no Home Assistant, e cinco botões físicos que funcionam sem Wi-Fi e sem Home Assistant.

| Cortina | Aberta (100%) | Fechada (0%) | Como para |
|---|---|---|---|
| Elevação | recolhida em cima | baixada | em cima: chave; embaixo: tempo |
| Lâminas | horizontais | fechadas | uma chave em cada ponta |

| Botão | Toque | Segurar |
|---|---|---|
| Subir | abre as lâminas e recolhe | — |
| Descer | baixa | 5 s: libera a descida bloqueada por anemômetro suspeito |
| Parar | desliga os dois motores | 3 s: limpa as falhas travadas |
| Abrir lâminas | abre | — |
| Fechar lâminas | fecha | — |

Regras de segurança do firmware:

- **Nada se move ao ligar.** As quatro saídas partem desligadas (`restore_mode: ALWAYS_OFF`) e nenhuma automação de partida liga motor.
- **Subir abre as lâminas antes** (o `LEIA-ME.md` da raiz manda levantar com as lâminas horizontais). Se elas não chegarem à chave de "abertas", a cortina não sobe (`subir_exige_laminas_abertas`; decidir em bancada se isso vale também para o recolhimento por vento).
- **Descer só com posição conhecida.** Depois de cada partida do ESP32, a descida fica bloqueada até a cortina encostar na chave de cima uma vez. Motivo: a descida para por tempo; descer a partir de posição errada desenrola cordão a mais, e cordão frouxo pode enrolar ao contrário no carretel. Após falta de luz: aperte Subir e espere chegar em cima.
- **Fim de curso aberto bloqueia o sentido dele**, não importa o que a cortina "ache". Como as chaves são normalmente fechadas, fio rompido conta como chave acionada.
- **Chave de cima que não solta ao descer** (em `elev_tempo_soltar_fim`): fio rompido ou chave presa. Para e marca falha.
- **Chave de cima que abre com o motor descendo:** fio rompido ou cordão enrolado ao contrário. Para e marca falha.
- **Tempo máximo por manobra, em dois lugares:** `max_duration` de cada cortina e uma vigia separada em cada motor (`vigia_m1`, `vigia_m2`), que desliga as saídas e marca falha.
- **Sobrecorrente** acima do limite por mais de `corrente_tempo`: para e marca falha. Sem leitura de corrente por 1 s (INA219 mudo ou ausente): o motor fica bloqueado.
- **Inversão:** a cortina para, espera `tempo_morto_inversao` e só então inverte; as duas saídas de cada ponte são travadas entre si com `tempo_morto_ponte`.
- **Falha travada** bloqueia os dois sentidos daquele motor e sobrevive a desligar e ligar. Só o botão Parar segurado 3 s limpa; de propósito não há como limpar pelo Home Assistant.

### Vento (F7.8)

- Vento ≥ `vento_recolhe_kmh` por `vento_tempo_acima_s` seguidos: recolhe e bloqueia a descida. Vento ≤ `vento_libera_kmh` por `vento_tempo_libera_min` seguidos: libera (não desce sozinha).
- **Anemômetro sem pulso por muito tempo.** Anemômetro quebrado, travado ou com fio rompido é igual a calmaria: o contato dele é normalmente aberto e não dá para usar o truque do normalmente fechado. Escolha feita, a favor da segurança: depois de `anem_sem_pulso_h` horas (padrão 24) sem **nenhum** pulso, o firmware marca "Anemômetro suspeito", recolhe e bloqueia a descida. Sai disso sozinho no primeiro pulso. Quem está em casa e vê que é calmaria segura Descer por 5 s e ganha `anem_liberacao_h` horas (padrão 12). Custo: em lugar abrigado, um dia inteiro sem vento recolhe a persiana à toa. Limite: nas primeiras 24 h depois de quebrar, o defeito não é percebido.
- Os limiares são provisórios e sem conta por trás.
- Para gravar sem a regra de vento (bancada sem anemômetro), comente as duas linhas de `packages:` em `persiana.yaml`. Sem comentar e sem anemômetro, em 24 h a descida bloqueia.

## Ligações

ESP32 clássico, módulo WROOM-32 (placa "DevKit"). Com módulo WROVER, GPIO16 e GPIO17 pertencem à memória: troque os dois botões de lâmina de pino.

| Pino | Liga em | Observação |
|---|---|---|
| GPIO25 | DRV8871 nº 1, IN1 | motor 1 sobe (recolhe). Resistor de 10 kΩ do pino ao GND |
| GPIO26 | DRV8871 nº 1, IN2 | motor 1 desce. Resistor de 10 kΩ ao GND |
| GPIO32 | DRV8871 nº 2, IN1 | motor 2 abre as lâminas. Resistor de 10 kΩ ao GND |
| GPIO33 | DRV8871 nº 2, IN2 | motor 2 fecha as lâminas. Resistor de 10 kΩ ao GND |
| GPIO21 | SDA dos dois INA219 | I2C |
| GPIO22 | SCL dos dois INA219 | I2C |
| GPIO18 | fim de curso de cima (NF), outro terminal no GND | pull-up externo de 4,7 a 10 kΩ ao 3V3 |
| GPIO19 | fim de curso "lâminas abertas" (NF), outro terminal no GND | idem |
| GPIO23 | fim de curso "lâminas fechadas" (NF), outro terminal no GND | idem |
| GPIO13 | botão Subir (NA), outro terminal no GND | pull-up interno |
| GPIO14 | botão Descer (NA), outro terminal no GND | pull-up interno |
| GPIO27 | botão Parar (NA), outro terminal no GND | pull-up interno |
| GPIO16 | botão Abrir lâminas (NA), outro terminal no GND | pull-up interno |
| GPIO17 | botão Fechar lâminas (NA), outro terminal no GND | pull-up interno |
| GPIO4 | anemômetro (contato NA), outro terminal no GND | F7.8; pull-up externo de 10 kΩ ao 3V3 |
| 3V3, GND | INA219 (VCC, GND) | GND comum entre ESP32, pontes H, INA219 e fonte de 12 V |

Potência, por motor: `+12 V (depois do fusível) → INA219 VIN+`, `INA219 VIN− → VM da DRV8871`, `OUT1/OUT2 → motor`. INA219 do motor 1 no endereço 0x40; o do motor 2 em 0x41 (ponte de solda A0 na placa: conferir na placa comprada). O ESP32 é alimentado por um conversor de 12 V para 5 V, não pelo 3V3 de outra placa.

Por que estes pinos:

- **Fora:** GPIO0, 2, 5, 12 e 15 (pinos de *strapping*: decidem o modo de partida); GPIO6 a 11 (memória flash do módulo); GPIO1 e 3 (serial de gravação e log); GPIO34 a 39 (só entrada, sem pull-up interno). Fontes: guia de GPIO do ESP-IDF e página do ESP32 no ESPHome; a lista dos pinos de *strapping* está na folha de dados do ESP32, que não foi aberta nesta rodada (conferir).
- **Motores em 25, 26, 32 e 33:** não são de *strapping*, não são de JTAG e não têm função de partida. O estado deles durante o reset não foi conferido na folha de dados: por isso o resistor de 10 kΩ ao GND em cada entrada da ponte é obrigatório, não opcional. Ele também segura o motor parado no modo de segurança do ESPHome, em que os componentes (e as saídas) não são inicializados.
- **Fins de curso com pull-up externo:** o pull-up interno é fraco para cabo comprido do lado de fora.

Limites do "normalmente fechado": ele cobre fio **rompido**. Fio em **curto com o GND** (cabo esmagado) deixa a chave sempre "fechada" e o firmware não percebe; aí quem para é o tempo máximo e o limite de corrente.

## Segredos

Copie `secrets.yaml.exemplo` para `secrets.yaml` nesta pasta e troque os valores. O `secrets.yaml` está no `.gitignore`. Chave da API (32 bytes aleatórios em base64), no PowerShell:

```powershell
$b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b)
```

Rede: API com chave de criptografia; atualização pela rede cifrada com a mesma chave (a documentação atual desaconselha a senha de OTA em aparelho novo; a alternativa por senha está comentada no arquivo); sem servidor web; sem ponto de acesso de reserva; sem portal cativo. Wi-Fi errado no `secrets.yaml` se corrige regravando pelo cabo USB.

## Compilar e gravar

Exige o ESPHome 2026.11.0 ou mais novo. **Ele não está instalado nesta máquina, e a forma de instalar ainda não foi decidida** (registrar em `docs/DECISOES.md` antes). Com ele instalado:

```powershell
cd C:\Users\pcname\persiana-3d\automacao
esphome version
esphome config persiana.yaml      # valida; nao grava nada
esphome compile persiana.yaml     # compila; cria a pasta .esphome\ (ignorada pelo git)
esphome upload persiana.yaml --device COM5              # primeira gravacao, pelo cabo USB (troque COM5)
esphome logs persiana.yaml --device COM5                # log pela serial
esphome upload persiana.yaml --device persiana-janela.local   # depois, pela rede
```

O `esphome config` imprime a configuração com os segredos ocultos; não use `--show-secrets` em tela compartilhada.

## Antes de energizar os motores

Faça nesta ordem, com os motores **desligados das pontes** até o item 8.

1. `esphome config persiana.yaml` sem erro. Resolver cada linha `# CONFERIR`.
2. Trocar todos os `A DEFINIR NA F7.2` pelos números da folha de dados do motor escolhido.
3. Ajustar o resistor de limite da DRV8871 pela folha de dados dela e **medir** o limite com carga de bancada. O limite de firmware tem de ficar abaixo do de hardware.
4. Fusível na saída da fonte, dimensionado na F7.2.
5. Resistores de 10 kΩ ao GND nas quatro entradas das pontes. Com o ESP32 fora, medir 0 V nas quatro.
6. Ligar só o ESP32. Com o multímetro nas entradas das pontes: 0 V durante a partida, durante uma gravação e ao apertar o botão de reset.
7. No log e no Home Assistant, conferir cada entrada à mão: cada fim de curso mostra "ligado" ao ser acionado **e ao soltar um fio**; cada botão faz o que a tabela diz; os dois INA219 aparecem na varredura do I2C (0x40 e 0x41).
8. Ligar os motores **fora da persiana**, sem carga. Conferir o sentido: Subir tem de girar o carretel no sentido de enrolar; Abrir lâminas tem de ir para a chave de "abertas". Se estiver invertido, troque os dois fios do motor (não os pinos no arquivo).
9. Ainda sem carga: acionar cada fim de curso à mão com o motor girando e ver parar; segurar o eixo com a mão (com cuidado) e ver a falha de sobrecorrente; deixar correr sem chave e ver o tempo máximo parar.
10. Medir a corrente de partida e a de regime no Home Assistant e só então fechar `*_corrente_limite_a` e `corrente_tempo`.
11. Na persiana: primeira subida com a mão no botão Parar e alguém olhando a travessa. Cronometrar subida e descida e corrigir `elev_tempo_*`.

## O que não foi testado

Tudo. Em especial:

- compilação e validação da configuração (`esphome config` nunca rodou);
- o comportamento do componente `feedback` com sensor de obstáculo já ligado (recusa o comando) e com `obstacle_rollback: 0%` (para sem recuar): foi lido no código-fonte do componente, não está na página da documentação e não foi exercitado;
- a sequência "abre as lâminas, depois sobe" e a posição estimada da elevação durante ela (a cortina conta o tempo desde o comando; a chave de cima corrige ao chegar);
- a descida por tempo: erro acumulado, diferença entre subir carregado e descer, cordão frouxo no fim;
- os limites e o tempo de sobrecorrente, o pico de partida, o ruído do INA219 com motor escovado;
- repique das chaves e dos botões com os filtros escolhidos (20 ms e 100 ms);
- o estado dos pinos durante reset, gravação e modo de segurança;
- a regra de vento, o fator do anemômetro, os limiares e a regra do anemômetro sem pulso;
- funcionamento sem Wi-Fi por dias (`reboot_timeout: 0s` na API e no Wi-Fi);
- atualização pela rede cifrada (`ota` com `encryption`).
