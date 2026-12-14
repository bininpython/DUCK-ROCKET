# Duck Rocket 76: foguete de 1 estágio, Ø76 × 1200 mm, com base de lançamento

![foguete na base](imagens/base_com_foguete.png)

O foguete tem um estágio, 76 mm de diâmetro e 1,20 m de altura. Tem estes recursos:

- **Coifa Von Kármán**: o melhor formato de baixo arrasto nessa faixa de velocidade.
- **4 aletas finas** de 2,5 mm. Elas atravessam a parede e vão até o porta-motor.
- **Baia de paraquedas** de 180 mm livres.
- **Baia eletrônica** para o computador de voo, que abre o paraquedas no apogeu.
- **Porta-motor de 38 mm** com até 250 mm de motor.

Todas as peças cabem na **Bambu Lab A1 mini (180 × 180 × 180)** e imprimem **sem suporte**.

## Conteúdo do pacote

| Arquivo | O que é |
|---|---|
| `Foguete_1_Estagio_76mm.ork` | Projeto do OpenRocket 23.09. As massas foram calibradas pelas peças impressas. Tem 4 configurações de motor e 6 simulações salvas. |
| `INSTALAR_MOTORES_OpenRocket.bat` / `.sh` | Copia a curva do motor KNSU para o OpenRocket. Rode **antes** de abrir o `.ork`. |
| `motores/KNSU_38x250_H200.eng` | Curva de empuxo **estimada** do motor KNSU de 38 mm. |
| `stl/foguete/F01…F15.stl` | Peças do foguete, prontas para fatiar. |
| `stl/foguete/F14_motor_*.stl` | Espaçadores para motores comerciais mais curtos (191, 185 e 152 mm). |
| `stl/base/B01…B04.stl` | Peças impressas da base de lançamento. |
| `scad/foguete_76mm.scad` | Modelo paramétrico do foguete (OpenSCAD). |
| `scad/base_lancamento.scad` | Modelo paramétrico da base. A vista `MONTAGEM` mostra a base com o foguete. |
| `imagens/` | Desenhos técnicos, vistas 3D, peças e gráfico do voo. |
| `ferramentas/` | Geradores do `.ork` (Java) e dos desenhos (Python). Veja `COMO_USAR.txt`. |

## Como abrir no OpenRocket

1. Instale o OpenRocket 23.09 ou mais novo.
2. Instale o motor KNSU:
   - no Windows, dê dois cliques em `INSTALAR_MOTORES_OpenRocket.bat`;
   - no Linux ou macOS, rode `./INSTALAR_MOTORES_OpenRocket.sh`.
3. Abra o `Foguete_1_Estagio_76mm.ork`. Em **Simulações**, as 6 simulações já estão calculadas. Clique em **Executar tudo** para refazê-las.
4. Os motores comerciais (AeroTech H178DM, Cesaroni H153 e AeroTech H242T) já vêm no banco do OpenRocket. Troque de motor em **Configurações de motor**.

Se você pular o passo 2, o OpenRocket abre normalmente, mas avisa que não achou o motor `KNSU-H200`.

## Ficha técnica (OpenRocket 23.09)

![desenho do foguete](imagens/desenho_foguete.png)

| Item | Valor |
|---|---|
| Comprimento | **1200 mm** (coifa 280 + baia do paraquedas 300 + banda 20 + seção do motor 600) |
| Diâmetro | **76 mm** com parede de 2,0 mm. A relação L/D é 15,8. |
| Coifa | Von Kármán (Haack C = 0), 280 mm (3,7 calibres), em 2 peças, com ombro de 50 mm |
| Aletas | 4 trapezoidais: raiz 140, ponta 55, envergadura 70, enflechamento 75 mm. **Espessura de 2,5 mm**, com bordo de ataque arredondado e bordo de fuga afinado na lixa. |
| Massa na decolagem | **2,14 kg** com o motor KNSU (1,90 kg vazio) |
| Estabilidade | **1,80 cal** na decolagem e **2,29 cal** após a queima. A faixa ideal é de 1,5 a 2,5. |
| CG / CP | CG a 782 mm e CP a 919 mm da ponta |
| Paraquedas | Ø110 cm, aberto 1 s após o apogeu pelo computador de voo |
| Descida | cerca de **6,3 m/s** |
| Flutter das aletas | velocidade crítica estimada em cerca de 220 m/s (NACA TN-4197, PLA). A máxima do voo é 127 m/s. |

### Simulações (trilho de 1,5 m, inclinado 5°)

| Motor | Vento | Apogeu | Vel. máx. | Saída do trilho | Estab. decolagem |
|---|---|---|---|---|---|
| KNSU H200 (estimado) | 0 | **512 m** | 108 m/s (Mach 0,32) | 18,0 m/s | 1,80 cal |
| KNSU H200 | 3 m/s | 503 m | 108 m/s | 18,0 m/s | 1,80 cal |
| KNSU H200 | 5 m/s | 496 m | 108 m/s | 18,0 m/s | 1,80 cal |
| AeroTech H178DM | 3 m/s | **645 m** | 127 m/s (Mach 0,38) | 15,3 m/s | 2,02 cal |
| Cesaroni H153 | 3 m/s | 562 m | 114 m/s | 15,2 m/s | 2,06 cal |
| AeroTech H242T | 3 m/s | 528 m | 110 m/s | 17,3 m/s | 2,11 cal |

A velocidade de saída do trilho fica acima de 15 m/s em todos os casos, que é o mínimo seguro.

![voo simulado](imagens/voo_simulado.png)

> **A curva do KNSU é uma estimativa.** Ela foi feita para 4 grãos BATES de 32 × 12 × 50 mm, cerca de 242 g de propelente, 250 N·s e 1,2 s de queima. Faça teste estático, meça a curva real e substitua o `.eng` antes de confiar no apogeu.

## Peças para imprimir

![peças do foguete](imagens/pecas_foguete.png)

| Peça | Qtd | O que é | Posição na mesa |
|---|---|---|---|
| F01 | 1 | Ponta da coifa (maciça nos últimos 18 mm) | em pé, ponta para cima |
| F02 | 1 | Base da coifa com ombro de 50 mm e espiga que entra na F01 | ombro na mesa |
| F03 | 1 | Tampa da coifa, com furo para olhal M6 (cola no ombro) | deitada |
| F04 | 1 | Tubo liso de 150 mm, topo da baia do paraquedas | em pé |
| F05 | **2** | Tubo de 150 mm com espiga de 25 mm: um na baia do paraquedas e um na seção do motor | em pé, espiga para cima |
| F06 | 1 | Baia eletrônica: acoplador de 160 mm com banda, 4 furos de pressão e furo da chave | em pé |
| F07 | **2** | Tampas da baia (olhal M6, 2 barras M4, passa-fios) | deitada |
| F08 | 1 | Trenó dos eletrônicos (grade de furos de 3 mm e rasgos para abraçadeira) | deitado |
| F09 | 1 | Topo do porta-motor, anel dianteiro e anel batente | em pé, espiga para cima |
| F10 | 1 | Fin can: porta-motor, rasgos das aletas, anel traseiro e guia de trilho | em pé, traseira na mesa |
| F11 | **4** | Aletas de 2,5 mm com lingueta | deitada, 100% de preenchimento |
| F12 | 1 | Retentor do motor (3 parafusos M3 escareados) | deitado |
| F13 | 1 | Tubo de 150 mm com a guia de trilho dianteira | em pé |
| F14 | 1 | Espaçador entre o motor e o anel batente (use a versão `F14_motor_*` para motores mais curtos) | em pé |
| F15 | 1 | Gabarito para colar as aletas a 90° (ferramenta, não voa) | fundo na mesa |

**Total: 20 impressões no foguete + 6 na base.**

**Configuração sugerida (Bambu Studio)**
- Camada de 0,2 mm, **5 paredes** (que dão os 2,0 mm da parede inteira) e 15% de preenchimento.
- Nas aletas: 100% de preenchimento e padrão concêntrico ou alinhado.
- **PLA** serve para quase tudo.
- Use **PETG** (ou ASA) na **F09, F10, F12 e F14**, que ficam perto do motor quente.

**Ordem de impressão**
1. Teste de encaixe: F05 + F04 (espiga) e F07 dentro da F06. Se ficar apertado, aumente a folga em `CPL_OD` no `.scad`.
2. F10, F11 ×4, F15 e F09 (a seção do motor).
3. F13, F05 e F12.
4. F06, F07 ×2, F08 e F14.
5. F04, F05, F01, F02 e F03.

## Montagem (de trás para frente)

1. **Porta-motor**: cole a F09 sobre a espiga da F10 com epóxi. Os dois tubos do porta-motor encostam e ficam alinhados. Forre o porta-motor com fita de alumínio.
2. **Aletas**: lixe o bordo de ataque arredondado e afine o bordo de fuga para cerca de 1 mm.
   - Coloque o foguete em pé no gabarito F15.
   - Passe epóxi na lingueta e enfie cada aleta pelo rasgo até encostar no porta-motor.
   - Depois de curar, faça filetes de epóxi por fora, dos dois lados de cada aleta.
3. **Tubos**: cole F05 → F13. A guia de trilho da F13 tem de ficar **alinhada** com a guia da F10; use uma régua ou o próprio trilho.
4. **Baia eletrônica**:
   - Passe 2 barras roscadas M4 × 160 pelas tampas F07 e pelo trenó F08.
   - Coloque o olhal M6 na tampa de cima (a que fica do lado do paraquedas).
   - A F06 entra 70 mm na F13 (embaixo) e 70 mm na F05 (em cima), presa com 3 + 3 parafusos M3 × 8. **Não cole**, para poder abrir.
5. **Baia do paraquedas**: cole F05 → F04 (espiga).
   - Amarre o cordão de choque de 4 m entre o olhal da baia e o olhal da coifa (F03).
   - Prenda o paraquedas a cerca de 1/3 do cordão, a partir da coifa.
   - Coloque o protetor de nomex entre a carga de ejeção e o paraquedas.
6. **Coifa**: cole F01 sobre a espiga da F02. Cole a F03 no ombro.
   - A coifa entra na F04 e é presa com **2 pinos de nylon M2** (pinos de cisalhamento) que a carga de ejeção quebra.
7. **Motor**: coloque a F14 primeiro, depois o motor, e feche com a F12 (3 × M3 × 10 escareados).

### Computador de voo (baia eletrônica)

O trenó tem 140 × 50 mm úteis dos dois lados. Uma configuração típica:

- **altímetro comercial** de dupla ejeção (por exemplo, Eggtimer Quantum ou Altus Metrum EasyMini);
- **ou um computador próprio**: ESP32 ou Arduino Nano, barômetro BMP390, IMU MPU6050, MOSFET para o ignitor de ejeção, buzzer e cartão SD. O circuito pode ser montado na aba **Eletrônica** do Duck Rocket.

Também vão na baia:

- Bateria LiPo 2S de 450 mAh.
- Chave de arme, acessível pelo furo de 6,5 mm da banda.
- Fios do ignitor de ejeção, que passam pelos furos de 3,5 mm da tampa de cima.
- Os 4 furos de 2,5 mm da banda deixam o barômetro medir a pressão de fora. **Não tape.**

> Faça **teste de ejeção no chão** antes do primeiro voo, seguindo o manual do altímetro. A carga precisa separar a coifa e quebrar os pinos, sem rasgar o paraquedas.

## Base de lançamento

![desenho da base](imagens/desenho_base.png)

![detalhe da base](imagens/base_detalhe.png)

**Como funciona**
- **Tripé**: 3 pernas de alumínio de Ø25,4 × 800 mm encaixadas no cubo B01. Os pés ficam num círculo de Ø1,08 m, com estacas de 8 mm nos pés B03. O cubo fica a 58 cm do chão.
- **Trilho**: perfil **V-slot 20 × 20 de 1,5 m**. As guias impressas no foguete (F10 e F13) deslizam no canal do perfil. As aletas ficam a 45° do trilho e passam ao lado dele sem encostar.
- **Inclinação**: o suporte B02 gira num pino M8. Um parafuso M6 com borboleta trava o ângulo de **0° a 20°** no rasgo em arco, com escala gravada de 5 em 5°.
- **Para carregar**: tire a trava M6, deite o trilho, deslize o foguete de cima para baixo até apoiar no **batente** (parafuso M5 + porca-martelo no canal) e levante de novo.
- **Defletor**: chapa de aço de 3 mm (120 × 140) inclinada a 30°. Ela desvia a chama para longe do trilho e do cubo. **Não troque por peça impressa.**
- A traseira do foguete fica a 887 mm do chão; o topo do trilho, a 2,22 m.

![peças da base](imagens/pecas_base.png)

| Peça | Qtd | Material |
|---|---|---|
| B01 cubo do tripé | 1 | PETG, 40% de preenchimento, 5 paredes |
| B02 suporte do trilho | 1 | PETG, 40% de preenchimento, 5 paredes (imprime deitado) |
| B03 pé com furo para estaca | 3 | PETG |
| B04 tampa do topo do trilho | 1 | PETG |
| Perfil V-slot 20×20 de 1500 mm | 1 | alumínio |
| Tubo de alumínio Ø25,4 × 1,5 mm de 800 mm | 3 | pernas |
| Parafuso M8 × 60 + porca autotravante | 1 | pino de articulação |
| Parafuso M6 × 60 + porca borboleta | 1 | trava do ângulo |
| Parafuso M5 × 10 + porca-martelo para perfil 20×20 | 3 | 2 prendem o trilho, 1 é o batente |
| Parafuso M5 × 40 + porca | 3 | travam as pernas no cubo |
| Chapa de aço 3 mm 120×140 + 2 barras chatas | 1 | defletor |
| Estaca de aço Ø8 × 250 | 3 | ancoragem |

## Lista de compras do foguete

| Item | Qtd |
|---|---|
| Olhal M6 com porca e arruela | 2 (coifa e baia) |
| Barra roscada M4 × 160 + 4 porcas + 4 arruelas | 2 |
| Parafuso M3 × 8 (prende os tubos na baia) | 6 |
| Parafuso M3 × 10 escareado (retentor) | 3 |
| Parafuso de nylon M2 (pino de cisalhamento) | 2 + reservas |
| Paraquedas de ripstop Ø110 cm, 8 cordas | 1 |
| Cordão de choque kevlar ou nylon tubular, 4 m | 1 |
| Protetor de nomex de 30 × 30 cm | 1 |
| Elos rápidos (*quick links*) 4 mm + destorcedor | 2 + 1 |
| Altímetro ou computador de voo + LiPo 2S 450 mAh + chave | 1 |
| Epóxi de 30 min, primer e tinta | – |

## Segurança

- Lance só em campo aberto, longe de pessoas, casas, fios e mata seca. Respeite as regras do espaço aéreo e, se possível, lance com um clube de foguetemodelismo.
- Motores KNSU são **experimentais**:
  - prepare o propelente e faça testes estáticos atrás de proteção e a distância;
  - um motor de 38 mm com 250 N·s exige carcaça adequada (alumínio ou motor comercial), **não papelão**.
- Ignição **elétrica**, com controle remoto de pelo menos **15 m de fio** e chave de segurança.
- Arme o computador de voo só com o foguete já no trilho.
- Não fique perto ou embaixo do foguete. Em caso de falha de ignição, espere 60 s antes de se aproximar.
- O PLA amolece perto de 55–60 °C. Não deixe o foguete no sol forte do carro e retire o motor logo após o voo.
