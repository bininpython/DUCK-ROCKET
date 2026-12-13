# Duck Rocket

<p align="center"><img src="assets/logo.png" alt="Logo Duck Rocket" width="220"></p>

**Monte e modele foguetes, circuitos e drones — direto no navegador.**

Duck Rocket é uma oficina de projeto para iniciantes, simples e minimalista. Você monta **minifoguetes** peça por peça (com estabilidade CG/CP), liga **Arduino, ESP32 e Raspberry Pi** pino a pino e desenha **drones** do frame aos componentes. Tudo sai em STL, pronto para imprimir em 3D.

> É um arquivo só (`index.html`), sem instalar nada. Funciona offline, no computador ou no celular.

---

## Como abrir

**Opção 1: no seu computador**
1. Baixe o arquivo [`index.html`](index.html). No GitHub, abra o arquivo e clique em *Download raw file*.
2. Dê dois cliques nele para abrir no Chrome, Edge ou Firefox.

**Opção 2: como site (GitHub Pages)**
1. No repositório, vá em **Settings → Pages**.
2. Em *Source*, escolha **Deploy from a branch**, depois a branch `main` e a pasta `/ (root)`. Clique em **Save**.
3. Depois de 1 ou 2 minutos, o programa abre em `https://bininpython.github.io/DUCK-ROCKET/`.

Seu projeto é salvo automaticamente no navegador. Use **Salvar** para baixar um arquivo `.duck.json` e **Abrir** para carregá-lo depois.

---

## O que ele faz

O foco é **montagem e modelagem**: não tem simulação de voo nem projeto de motor.

### Foguete
1. Clique em **Novo → Começar do zero**. O foguete começa só com coifa e tubo.
2. A **barra de passos** no topo mostra o caminho: corpo, porta-motor, aletas, estabilidade, paraquedas e impressão. Ela diz qual é o próximo passo, com um botão que faz o passo por você.
3. Em **Adicionar peça**, clique em Porta-motor, Aletas, Paraquedas, Fita, Baia eletrônica, Massa, Lastro, Guia de lançamento ou Booster. Cada peça já vem com um tamanho bom para o seu diâmetro.
4. No **Porta-motor**, digite diâmetro, comprimento e massa do seu motor (ou escolha um da lista, ou "Maior que cabe no tubo").
5. Clique numa peça da **Montagem** ou do desenho para editar. A vista fica fixa e muda ao vivo: **Lateral** (CG/CP), **Cotas** (desenho técnico com carimbo, baixa em SVG) e **3D** (gira, aproxima, Raio-X, clique para editar).
6. **Ajustar estabilidade** muda aletas, tubo e lastro até cerca de 1,6 calibre (motor cheio e vazio).
7. **Impressão 3D**: peças que cabem na sua impressora, sem suporte, com prévia, massa, tempo e STL/ZIP.

### Eletrônica (Arduino, ESP32, Raspberry Pi)
| Vista | Para que serve |
|---|---|
| **Circuito** | Escolha a placa (Uno, Nano, Mega, ESP32, Pico, Pi 4, Pi Zero 2 W ou controladora de drone) e adicione módulos: sensores, GPS, LoRa, cartão SD, tela, servo, relé, baterias. Eles entram ligados nos pinos certos. Para ligar à mão, clique num pino e depois no outro. A **verificação** avisa tensão errada, corrente demais, pino repetido, TX/RX trocados, endereço I²C repetido e pinos de boot. Sai a **lista de ligações** e o esquema em SVG. |
| **Placa 3D** | A placa em tamanho real, com os furos de fixação e as medidas. |
| **Caixa** | Gera **caixa com tampa** (furos dos conectores, ventilação, encaixe por pressão), **base com espaçadores** ou o **trenó da baia do foguete**, que usa o diâmetro interno do seu tubo. STL e ZIP. |
| **Código** | Programa inicial já com os pinos do seu circuito: Arduino (C++), MicroPython, Python (Raspberry Pi) ou Betaflight CLI. |

### Drone
- **Frame:** quad X, quad H ou hexa X; hélice de 2,5" a 10"; distância entre motores; braços, placas e espaçadores; peça única ou braços parafusados; PLA, PETG, ASA, PA-CF ou fibra de carbono.
- **Componentes:** motores, bateria, ESC, controladora, câmera, vídeo, receptor e GPS, com massa total, **empuxo/peso**, **tempo de voo**, corrente, ponta da hélice e resistência dos braços.
- **Corrigir projeto** ajusta motor, bateria, ESC, distância entre motores e braços. **Melhores combinações** lista as peças que dão mais tempo de voo, mais agilidade ou menos peso.
- **Vistas:** Cotas (de cima, com carimbo, em SVG), 3D e **Ligações** (controladora, ESC, receptor, GPS e vídeo, no mesmo editor de circuitos).
- **STL** do frame e lista de ferragens.

### Nuvem
Conta grátis (Supabase) para guardar **foguetes, circuitos e drones**, abrir em qualquer lugar e compartilhar na **galeria da comunidade**.

### Arquivos
Cada aba salva e abre o seu tipo de projeto (`.duck.json`). O botão **Abrir** reconhece sozinho se é foguete, circuito ou drone. Desfazer/Refazer (Ctrl+Z / Ctrl+Y) funciona em todas as abas.

Métodos de cálculo:
- **CP do foguete:** Barrowman, com interferência corpo-aleta.
- **Massas:** volume exato de cada peça impressa × densidade do material.
- **Drone:** empuxo e corrente escalados da medição de referência de cada motor; tempo de voo pela teoria do momento; flexão dos braços na raiz.
- **Peças 3D:** sólidos fechados (sem furos na malha), conferidos com trimesh.

---

## Nuvem (Supabase)

O banco está no projeto Supabase **DUCKROCKET**. O SQL das tabelas e das regras de segurança fica em [`supabase/migrations`](supabase/migrations). Os projetos (foguete, circuito ou drone) ficam na tabela `projects`; o campo `data.kind` diz o tipo.

Cada usuário só lê e altera o que é dele. Projetos marcados como públicos aparecem para todos.

O programa usa a chave **publicável** do Supabase, que pode ficar no código. Quem protege os dados são as regras de segurança por linha (RLS) do banco.

Depois de ativar o GitHub Pages, configure o endereço do site no Supabase. Assim, o link de confirmação de e-mail volta para o programa:

1. Abra **Authentication → URL Configuration**.
2. Em **Site URL**, coloque `https://bininpython.github.io/DUCK-ROCKET/`.
3. Adicione o mesmo endereço em **Redirect URLs**.

Se preferir não confirmar e-mails, desligue **Confirm email** em *Authentication → Providers → Email*.

---

## Estrutura

```
index.html            ← o programa pronto (gerado, não edite à mão)
src/core/             ← cálculos: geometria/STL, estabilidade (aero.js), alertas, assistente (coach.js),
                        modelo 3D montado (assembly.js), placas e módulos (boards.js), regras de
                        circuito e código (circuit.js), sólidos (solid.js), caixas (enclosure.js), drone (drone.js)
src/ui/               ← interface: desenho lateral, desenho cotado (cad2d.js), vista 3D (cad3d.js),
                        construtor (builder.js), editor de circuito (circuitview.js),
                        abas Eletrônica (elecview.js) e Drone (droneview.js), nuvem (cloud.js)
assets/               ← logo
supabase/migrations/  ← banco de dados da nuvem
tools/build.mjs       ← junta src/ em index.html
tests/                ← testes (malhas STL e interface)
projetos/             ← projetos de exemplo
```

Para desenvolver (precisa de Node.js 18 ou mais novo):

```bash
node tools/build.mjs
```

Testes da interface (Playwright, com a nuvem simulada):

```bash
node tests/ui_smoke.cjs /tmp/telas       # todas as abas (use 390 no fim para celular)
node tests/ui_v2.cjs /tmp/telas          # do zero, assistente e nuvem
node tests/ui_cad.cjs /tmp/telas         # vistas, 3D e edição ao vivo
```

Para conferir se as malhas STL estão fechadas (precisa de Python com trimesh):

```bash
node tests/mesh_check.cjs duck2 /tmp/stl && python3 tests/mesh_check.py /tmp/stl
```

---

## ⚠️ Segurança

- Use motores de foguete certificados ou testados atrás de proteção. Lance em área aberta, sem pessoas, casas ou linhas de energia, e respeite o espaço aéreo (DECEA/ANAC).
- Baterias LiPo pegam fogo se furadas, amassadas ou carregadas errado. Carregue num saco à prova de fogo e nunca sem supervisão.
- Tire as hélices do drone antes de mexer na eletrônica ou configurar a controladora.
- Drones acima de 250 g precisam de cadastro no SISANT (ANAC).

Os números do programa são **estimativas**. Confira as medidas reais com um paquímetro antes de imprimir.
