# Foguete de 2 estágios KNSU, impresso em PLA (Bambu Lab A1 mini)

![montagem](imagens/montagem.png)

## Conteúdo do pacote

| Arquivo | O que é |
|---|---|
| `Foguete_2_Estagios_KNSU.ork` | Projeto do OpenRocket (formato 23.09) com 2 estágios, massas calibradas pelas peças impressas e 3 simulações salvas |
| `motores/*.eng` | Curvas de empuxo **estimadas** dos motores KNSU (booster E28 e sustentador E21) |
| `stl/P01…P07.stl` | Peças prontas para fatiar no Bambu Studio. Todas cabem em 180×180×180 e imprimem **sem suporte** |
| `stl/MONTAGEM_vista_completa.stl` | Só para visualizar o foguete montado (não imprimir) |
| `scad/foguete_2_estagios.scad` | Modelo paramétrico (OpenSCAD). Ajuste o diâmetro do seu tubo de papelão e gere tudo de novo |
| `ferramentas/GerarOrk.java` | Script que gerou o `.ork` usando a API do OpenRocket (opcional) |
| `imagens/` | Vista montada e cortes |

## Ficha técnica (simulada no OpenRocket 23.09)

| Item | Valor |
|---|---|
| Comprimento total | 625 mm (sustentador sozinho: 485 mm) |
| Diâmetro | 50 mm, parede de 1,6 mm |
| Massa na decolagem | cerca de 684 g (com motores) |
| Estabilidade, foguete completo | 1,37 cal na decolagem, 1,62 cal após a queima |
| Estabilidade, sustentador sozinho | 1,14 cal na ignição, 1,28 cal após a queima |
| Apogeu (sem vento / 3 m/s / 5 m/s) | cerca de 368 m / 334 m / 314 m |
| Velocidade máxima | cerca de 84 m/s (Mach 0,25) |
| Saída da vareta de 2 m | 14,1 m/s |
| Descida com paraquedas de 50 cm | cerca de 6,5 m/s |
| Booster | recuperação por tombamento (*tumble*), sobe cerca de 96 m |

> Os números dependem das curvas `.eng`, que são **estimativas**. Faça teste estático dos seus motores, meça a curva real e substitua os `.eng` antes de confiar no apogeu.

## Medidas dos motores (tubo de papelão)

| | Booster (estágio 1) | Sustentador (estágio 2) |
|---|---|---|
| Diâmetro externo do tubo | **25,0 mm** | **25,0 mm** |
| Comprimento do tubo | **160 mm** | **110 mm** |
| Saída do bocal | **menor que 20 mm** (passa pelo retentor P07) | **menor que 20 mm** |
| Topo do motor | **aberto/vazado** para o fogo passar ao estágio 2 (ver "Ignição do 2º estágio") | fechado (cabeça do motor) |

Porta-motor impresso: ID 25,8 mm = tubo de 25,0 + 0,2 de alumínio + 0,6 de folga.
**Se o seu tubo tiver outro diâmetro**, edite `MOTOR_OD` no `.scad` (linha ~22) e gere os STL de novo (comando no topo do arquivo). No `.ork`, ajuste o diâmetro dos "Porta-motor".

### Revestimento de papel alumínio
1. Enrole de 3 a 5 voltas de papel alumínio **por fora do tubo de papelão** do motor, cobrindo todo o comprimento e dobrando 5 mm sobre a borda traseira.
2. Forre também o **interior do porta-motor impresso** com uma volta de fita de alumínio (fita de calha/HVAC), principalmente o anel batente e os últimos 30 mm traseiros.
3. O motor deve entrar justo, sem forçar. Se apertar, tire uma volta de alumínio; se ficar folgado, ponha mais uma.
4. O PLA amolece a partir de cerca de 55–60 °C. O alumínio só ganha alguns segundos. **Não deixe o motor queimar dentro do foguete parado no chão**, e retire o motor logo após o voo.

## Peças e configuração de impressão (Bambu Lab A1 mini)

| Peça | Qtde | Altura | Orientação na mesa | Observação |
|---|---|---|---|---|
| P01 Coifa ogival | 1 | 160 mm | ombro para baixo | ponta maciça de 14 mm |
| P01B Tampa da coifa com olhal | 1 | 13 mm | aba para baixo | colar após pôr o lastro |
| P02 Tubo superior (baia do paraquedas) | 1 | 170 mm | em pé | |
| P03 Baia eletrônica (acoplador + anel) | 1 | 60 mm | em pé | 3 furos de pressão estática + furo da chave |
| P04 Tampas da baia | **2** | 4 mm | aba para baixo | olhal M4, 2 barras M3, passa-fio |
| P05 Fin can do sustentador | 1 | 175 mm | **traseira para baixo** | porta-motor, anéis e aletas integrados |
| P06 Booster + interestágio | 1 | 170 mm | **traseira para baixo** | porta-motor, aletas e ombro integrados |
| P07 Retentor do motor | **2** | 3 mm | plano | parafusos M3 de cabeça chata |

**Configuração no Bambu Studio** (perfil "0.20mm Standard @BBL A1M" com Bambu PLA Basic ou similar):
- Bico 0,4 mm, camada de 0,20 mm (use 0,12 mm só na coifa se quiser acabamento melhor)
- **Paredes: 4** (as paredes de 1,6 mm ficam 100% perímetro e muito mais fortes)
- Topo/fundo: 5 camadas. Preenchimento: 25% giroide (só afeta tampas e retentores)
- **Suportes: desligados** (os anéis internos têm cone de 45° de propósito)
- **Brim: 5 mm em P05, P06 e P01** (peças altas com base pequena). A A1 mini é uma *bed slinger*: reduza a aceleração de Y se a peça balançar no fim
- Costura (*seam*): "Aligned", posicionada atrás de uma aleta
- Ventilador 100% depois da camada 3. Mesa a 60–65 °C, sem PETG
- Tempo aproximado: 14 a 18 h no total, cerca de 400–440 g de PLA

**Teste de encaixe antes de imprimir tudo:** imprima P04 e P07 (rápidos) e confira as folgas. O padrão é 0,4 mm nos encaixes de corpo e 0,8 mm no interestágio, que precisa soltar livre. Se a sua impressora "engorda" as peças, aumente a folga no `.scad`.

## Montagem

**Cola recomendada:** epóxi de 5 ou 30 minutos (Araldite). Cianoacrilato só para pontos.

### Sustentador (de cima para baixo)
1. **Coifa:** coloque cerca de **20 g de lastro** (porcas M8 ou chumbo de pesca com epóxi) no fundo da ponta, pelo ombro aberto. Depois cole a **P01B**. O lastro já está no `.ork` e é necessário para a estabilidade do sustentador.
2. **Paraquedas** de 50 cm com 6 linhas, protetor de chamas (manta Nomex ou algodão), cordão de 1,5 m entre o olhal da coifa e o olhal da baia.
3. **Baia eletrônica P03:** monte as 2 P04 com 2 barras roscadas M3 e um olhal M4 na tampa de cima. A eletrônica vai dentro (altímetro com saída de *deploy* ou timer, bateria, chave de arme). A metade de cima entra no P02 e a metade de baixo no P05 (25 mm cada). Prenda com 2 parafusos M2 ou fita, para poder abrir.
4. **P05:** forre o porta-motor com alumínio. Insira o motor de 110 mm pela traseira até encostar no anel batente e feche com o **P07** e 2 parafusos M3 escareados nos furos do anel traseiro (broca 2,5 mm já impressa). As cabeças precisam ficar rentes, porque o ombro do booster encosta ali.

### Booster
5. **P06:** forre o porta-motor, insira o motor de 160 mm até o batente do topo e feche com o **P07**.
6. **Encaixe:** o ombro do P06 entra 24 mm na cavidade traseira do P05 (que tem 35 mm), até os tubos encostarem. Alinhe as aletas e as guias de lançamento, que ficam a 60° das aletas, na traseira de cada estágio. O encaixe tem que **soltar com o próprio peso do booster**. Se estiver justo, lixe o ombro. Nunca use fita nesse encaixe.
7. **CG:** com tudo montado e os motores carregados, equilibre o foguete num dedo. O CG deve ficar a cerca de **393 mm da ponta da coifa**. O CP calculado fica a 461 mm. Se o CG ficar mais para trás, aumente o lastro.

## Ignição do 2º estágio (escolha UMA opção)

**A) Ignição eletrônica (recomendada, mais confiável)**
- Use um timer ou altímetro com saída de estágio na baia P03. Ele detecta o fim da queima do booster (acelerômetro) ou dispara por tempo, entre a queima de 1,4 s e mais 0,2–0,5 s.
- O fio da ignição desce da tampa P04 pelos furos passa-fio dos anéis do P05 (furo de 3 mm a 240°) e pela ranhura do ombro do P06 até o bocal do sustentador.
- O `.ork` está configurado como "ignição no fim da queima do estágio de baixo, atraso 0 s".

**B) Ignição por gás quente (*gap staging*)**
- O booster precisa ter o topo **vazado**, para a chama sair para cima no fim da queima. O anel batente do P06 tem furo de 18 mm, e o bocal do sustentador fica a cerca de 10 mm acima.
- Coloque uma pequena carga de ignição no bocal do sustentador.
- É menos confiável. Teste no chão, com o foguete na horizontal preso numa bancada, antes de voar.

## Recuperação
- **Sustentador:** os motores KNSU caseiros **não têm carga de ejeção**. O `.ork` simula a abertura no **apogeu**, ou seja, você precisa de um altímetro ou timer que abra a coifa: pequena carga de ejeção, mola com servo, etc. Sem isso, o sustentador cai balístico. **Não voe assim.**
- **Booster:** é leve e, sem coifa, fica instável e cai tombando (simulado). Para mais segurança, amarre uma fita *streamer* de 1 m no olhal da tampa do motor ou no anel do ombro.

## Usando o arquivo no OpenRocket
1. Instale o OpenRocket **23.09 ou mais novo** (openrocket.info).
2. Copie os 2 arquivos de `motores/` para a pasta de motores do usuário. Em **Editar › Preferências › Opções gerais › "Arquivos de curvas de empuxo do usuário"** está o caminho. Normalmente é:
   - Windows: `%APPDATA%\OpenRocket\ThrustCurves\`
   - Linux/macOS: `~/.openrocket/ThrustCurves/`
3. Reinicie o OpenRocket e abra `Foguete_2_Estagios_KNSU.ork`. Na aba "Flight configurations", os motores **E28-KNSU** e **E21-KNSU** devem aparecer. Se aparecerem como "motor não encontrado", selecione-os de novo em "Selecionar motor", filtrando pelo fabricante **DIY-KNSU**.
4. Rode as simulações salvas ("Sem vento", "Vento 3 m/s", "Vento 5 m/s").
5. Depois do teste estático, troque o `.eng` pela curva medida e simule de novo.

## Lista de materiais extra
- 2 tubos de papelão OD 25 mm (160 e 110 mm) e papel alumínio, de preferência fita de alumínio
- 4 parafusos M3×8 de cabeça chata, 2 barras roscadas M3×70 com porcas, 1 olhal M4 com porcas, 4 parafusos M2
- Paraquedas de 50 cm, manta anti-chama, cordão de kevlar ou nylon de 1,5 m
- Altímetro ou timer de recuperação e estágio, bateria e chave de arme
- Cerca de 20 g de lastro, epóxi
- **Vareta de lançamento de aço de 8 mm, com 2 m ou mais** (as guias impressas têm ID de 8,5 mm)

## Checklist antes do lançamento
- [ ] Motores testados em bancada estática, do mesmo lote, sem trincas no grão
- [ ] Curva `.eng` atualizada e simulação com estabilidade de pelo menos 1,0 cal nos dois casos
- [ ] CG medido a cerca de 393 mm da ponta, ou mais à frente
- [ ] Booster solta livre do sustentador e as guias estão alinhadas
- [ ] Eletrônica armada só na rampa, com paraquedas dobrado e protegido
- [ ] Vento abaixo de 5 m/s, área livre num raio de pelo menos 300 m, sem pessoas, casas, fios ou mato seco
- [ ] Ignição elétrica com cabo de 15 m ou mais e chave de segurança. Ninguém a menos de 15 m. Espere 60 s antes de se aproximar de um motor que falhou

## ⚠️ Segurança e legalidade (leia)
- Motores de KNO3 com açúcar podem **explodir (CATO)**, principalmente em tubo de papelão. Sempre teste estaticamente atrás de proteção, à distância, com ignição elétrica. Nunca segure ou aproxime-se de um motor aceso.
- O PLA não resiste ao calor. O alumínio é uma barreira de curta duração, não uma proteção térmica permanente.
- No Brasil, o nitrato de potássio pode ser **produto controlado (PCE/Exército)** e lançamentos precisam respeitar o espaço aéreo (**DECEA/ANAC**). Verifique as regras atuais. O ideal é lançar com um clube ou grupo de foguetemodelismo experimental.
- Este projeto é um modelo de engenharia para estudo. Teste, meça e valide cada etapa. Você é responsável pela operação segura.
