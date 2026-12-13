# 🦆 Duck Rocket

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

| Aba | Para que serve |
|---|---|
| **Projeto** | Monte o foguete (coifa, estágios, aletas, baia de eletrônica, paraquedas, massas extras). O desenho mostra o CG e o CP, a estabilidade em calibres e um corte por dentro. Há desfazer e refazer (Ctrl+Z / Ctrl+Y). |
| **Motor** | Biblioteca de motores e **projetista de motor KNSU / KNDX / KNSB**: grãos BATES, pressão na câmara, curva de empuxo, classe (D, E, F…), avisos de segurança. Importa e exporta `.eng` (o mesmo formato do OpenRocket). |
| **Simulação** | Voo em 2D com vento, vareta de lançamento, separação de estágios, paraquedas e queda do booster. Mostra apogeu, velocidades e Mach, gráficos que você escolhe, trajetória animada e comparação com vento de 0 a 6 m/s. |
| **Impressão** | Divide o foguete em peças que cabem na sua impressora (A1 mini, A1, P1S, Ender 3, MK4 ou medida própria). As peças são pensadas para **imprimir sem suporte**. Mostra a prévia em 3D, a massa e o tempo de cada peça, e baixa o STL de uma peça ou um ZIP com tudo, junto com a lista de materiais e a ordem de impressão. |
| **Ajuda** | Guia passo a passo, glossário, explicação dos métodos de cálculo e cuidados de segurança. |

Os alertas aparecem em linguagem simples. Por exemplo: "estabilidade baixa", "velocidade baixa ao sair da vareta", "descida rápida demais" ou "pressão do motor perigosa".

---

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

## Estrutura

```
index.html            ← o programa pronto (gerado, não edite à mão)
src/core/             ← cálculos: motores, KNSU, geometria/STL, aerodinâmica, simulação, alertas
src/ui/               ← interface: estilo, desenho, gráficos, visualizador 3D, editor
tools/build.mjs       ← junta src/ em index.html
tests/                ← testes (malhas STL e interface)
projetos/             ← projetos de exemplo (foguete de 2 estágios KNSU com STL, OpenRocket, tutorial em PDF)
```

Para desenvolver (precisa de Node.js 18 ou mais novo):

```bash
node tools/build.mjs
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
