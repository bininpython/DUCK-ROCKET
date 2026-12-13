# Duck Rocket

<p align="center"><img src="assets/logo.png" alt="Logo Duck Rocket" width="220"></p>

**Projete, simule e imprima foguetes amadores — direto no navegador.**

Duck Rocket é um programa no estilo do OpenRocket, feito para iniciantes. Ele é simples e minimalista, mas usa os mesmos métodos de cálculo. Também gera as peças em STL, prontas para imprimir em 3D.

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

### Construir do zero, peça por peça
1. Clique em **Novo → Começar do zero**. O foguete começa só com coifa e tubo.
2. A **barra de passos** no topo mostra os 7 passos: corpo, motor, aletas, estabilidade, paraquedas, voo seguro e impressão. Ela também diz qual é o próximo, com um botão que faz o passo por você.
3. Em **Adicionar peça**, clique em Aletas, Motor, Paraquedas, Fita, Baia eletrônica, Massa, Lastro, Guia de lançamento ou Booster. Cada peça já vem com um tamanho bom para o seu diâmetro.
4. Clique numa peça da **Montagem** ou do **desenho** para editar as medidas. O painel de **Dicas** explica a peça com os números do seu foguete.
5. Ajustes automáticos:
   - **Ajustar estabilidade:** muda aletas, tubo e lastro até chegar a cerca de 1,6 calibre, respeitando a mesa da impressora.
   - **Dimensionar paraquedas:** escolhe um tamanho que desce a 5 m/s.
   - **Escolher o melhor motor:** simula todos os motores da biblioteca e mostra um ranking.

### Abas
| Aba | Para que serve |
|---|---|
| **Projeto** | Área de trabalho estilo CAD. A vista fica fixa e muda ao vivo enquanto você edita. Tem três vistas: **Lateral** (CG/CP), **Cotas** (desenho técnico com medidas, vista traseira e carimbo, baixa em SVG) e **3D** (gira, aproxima e move; tem Raio-X e clique na peça para editar). Também tem montagem, propriedades, dicas, o otimizador **Corrigir projeto**, estabilidade, alertas e massas. |
| **Motor** | Biblioteca e **projetista de motor KNSU / KNDX / KNSB** (grãos BATES, pressão, curva de empuxo). Importa e exporta `.eng`. |
| **Simulação** | Voo 2D com vento, vareta, estágios e paraquedas. Mostra gráficos, trajetória animada e efeito do vento. |
| **Aerodinâmica** | CP de cada peça (Barrowman), arrasto por componente, Cd × velocidade, CG/CP durante a queima, estabilidade e Mach no voo, flutter das aletas e sugestões de melhoria com o ganho de altura já simulado. |
| **Calculadoras** | Tamanho do paraquedas, velocidade de descida, empuxo/peso e saída da vareta, classe do motor, estabilidade rápida, lastro necessário, flutter, cordão de choque, energia no pouso e conversor de unidades. |
| **Impressão 3D** | Peças que cabem na sua impressora, sem suporte. Mostra prévia 3D, massa e tempo, e gera STL ou ZIP com tudo. |
| **Nuvem** | Conta grátis (Supabase). Você pode: <ul><li>guardar projetos e abri-los em qualquer lugar;</li><li>compartilhar na **galeria da comunidade**;</li><li>guardar motores;</li><li>usar o **diário de voos**, que compara o apogeu real com o simulado.</li></ul> |
| **Ajuda** | Guia, glossário, métodos de cálculo e segurança. |

### Corrigir projeto (otimizador)
Você escolhe o objetivo: **Máxima altura**, **Equilibrado** ou **Mais seguro**. Também escolhe o que pode mudar: coifa, aletas, motor, corpo e acabamento. O otimizador faz uma busca por coordenadas, simulando cada candidato. Em cada um:
- o lastro é corrigido para a estabilidade-alvo;
- o candidato é penalizado se sair da vareta abaixo de 14 m/s, tiver pouca folga de flutter, passar de Mach 0,8 ou não couber na mesa da impressora.

O resultado tem três partes:
- o antes e depois;
- um **plano de melhorias**, com o ganho de cada mudança sozinha e um botão para aplicar cada uma ou todas;
- as **melhores combinações de coifa e aletas**.

Tudo pode ser desfeito com Ctrl+Z.

## Precisão (comparação com o OpenRocket)

O teste usou o foguete de 2 estágios da pasta [`projetos/foguete_2_estagios`](projetos/foguete_2_estagios), com motores KNSU E28 + E21.

| Grandeza | OpenRocket 23.09 | Duck Rocket |
|---|---|---|
| Estabilidade (foguete completo) | 1,37 cal | 1,45 cal |
| Apogeu | 367,9 m | 368,5 m |
| Tempo até o apogeu | 9,45 s | 9,42 s |
| Velocidade máxima | 83,8 m/s | 83,3 m/s |
| Velocidade na saída da vareta | 14,1 m/s | 13,7 m/s |
| Massa da peça de aletas do estágio 2 | 142,0 g | 142,3 g |

Métodos usados:
- **CP:** Barrowman, com interferência corpo-aleta e correção de compressibilidade.
- **Arrasto:** atrito de pele com rugosidade do acabamento, base, bordas das aletas e guias.
- **Voo:** integração RK4 com atmosfera ISA.
- **Motor:** taxa de queima de Nakka (r = a·Pⁿ) e equilíbrio da pressão na câmara.

---

## Nuvem (Supabase)

O banco está no projeto Supabase **DUCKROCKET**. O SQL das tabelas e das regras de segurança fica em [`supabase/migrations`](supabase/migrations). São 4 tabelas: `projects`, `motors`, `flights` e `profiles`.

Cada usuário só lê e altera o que é dele. Projetos e motores marcados como públicos aparecem para todos.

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
src/core/             ← cálculos: motores, KNSU, geometria/STL, aerodinâmica, simulação, alertas,
                        calculadoras (calc.js), assistente/dicas/ajustes automáticos (coach.js),
                        otimizador (optimize.js) e modelo 3D montado (assembly.js)
src/ui/               ← interface: estilo, desenho lateral, desenho técnico cotado (cad2d.js),
                        vista 3D CAD (cad3d.js), gráficos, construtor (builder.js),
                        aerodinâmica, calculadoras, otimizador (optview.js), nuvem (cloud.js)
assets/               ← logo
supabase/migrations/  ← banco de dados da nuvem
tools/build.mjs       ← junta src/ em index.html
tests/                ← testes (malhas STL e interface)
projetos/             ← projetos de exemplo (foguete de 2 estágios KNSU com STL, OpenRocket, tutorial em PDF)
```

Para desenvolver (precisa de Node.js 18 ou mais novo):

```bash
node tools/build.mjs
```

Testes da interface (Playwright, com a nuvem simulada):

```bash
node tests/ui_v2.cjs /tmp/telas
node tests/ui_cad.cjs /tmp/telas   # vistas, 3D, edição ao vivo e otimizador
```

Para conferir se as malhas STL estão fechadas (precisa de Python com trimesh):

```bash
node tests/mesh_check.cjs duck2 /tmp/stl && python3 tests/mesh_check.py /tmp/stl
```

---

## ⚠️ Segurança

Motores de propelente sólido caseiro (KNSU e similares) podem **explodir**.

- Fabrique e lance somente com supervisão de um grupo experiente.
- Siga as regras locais.
- Respeite a distância mínima e lance em área aberta, sem pessoas, casas ou linhas de energia.

Os números do programa são **estimativas**. Sempre faça um teste estático do motor antes de voar.
