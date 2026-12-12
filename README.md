# Duck Rocket

<p align="center"><img src="assets/logo.png" alt="Duck Rocket" width="180"></p>

Oficina de minifoguetes em português. Abra o [aplicativo](https://duckrocket.vercel.app/) ou baixe index.html e abra no navegador. Os recursos de edição e cálculo funcionam offline.

## Primeiro projeto

Em **Novo**, escolha **Foguete de 1 estágio**. Selecione uma peça na montagem para editar propriedades. Alterne entre Lateral, Cotas e 3D. A aba Projeto mostra massas, centro de gravidade, centro de pressão, alertas e sugestões. Cotas exporta o desenho em SVG. Impressão 3D oferece prévia, STL e ZIP.

## Simulação

Escolha uma grandeza, clique no gráfico ou use a régua de tempo. Fixe uma referência antes de modificar o modelo para comparar as curvas na mesma sessão. Em Ambiente, ajuste altitude e temperatura e clique em Recalcular.

- PNG guarda o gráfico visível. Excel e CSV contêm os dados do voo atual em sete colunas.
- Imprimir / PDF inclui o desenho e o gráfico selecionado. Escolha Salvar como PDF no navegador.
- A simulação é vertical, subsônica (Mach abaixo de 0,8), com um estágio e curva de empuxo. Usa atmosfera ISA com ajuste térmico, massa variável, arrasto e integração pelo ponto médio a cada 10 ms. A tabela registra amostras a cada 50 ms e os eventos de apogeu e solo.
- Não representa vento, orientação, separação, abertura gradual ou falhas de recuperação. Se houver paraquedas, a abertura é ideal no apogeu. Os resultados são estimativas educacionais sem validação experimental.

## Arquivos e nuvem

O navegador salva o trabalho localmente. Salvar e Abrir usam arquivos .duck.json. A conta Supabase permite guardar projetos e compartilhar na galeria. O filtro project_kind mantém os documentos antigos de outras categorias fora da listagem. As políticas RLS controlam acesso.

## Desenvolvimento

Edite src/core e src/ui. Rode `node tools/build.mjs` com Node 18+ para gerar index.html antes do commit. O simulador está em src/core/flight.js e o painel em src/ui/flightview.js. O histórico SQL fica em supabase/migrations. Os módulos antigos de eletrônica e drones estão fora do pacote gerado.

## Área de trabalho

- **Iniciante** mostra o passo a passo e recolhe propriedades extras. **Avançado** libera a régua entre referências longitudinais e expande os campos. A preferência fica neste navegador.
- Arraste da paleta para o modelo ou toque na peça para adicionar. A montagem controla o estágio de destino. Use a vista 3D para explorar a montagem explodida, focar, ocultar ou aplicar transparência. O bloqueio é do painel de edição da peça, durante a sessão.
- **Projetos** mostra miniaturas ilustrativas dos últimos oito projetos locais e favoritos. O botão de estrela mantém o item na lista. Os favoritos ficam no dispositivo. **Nuvem → Meus projetos → Versões** abre uma versão anterior como cópia. O banco guarda até 20 versões anteriores a partir da migração rocket_versions. Ao excluir o original, o histórico associado também é apagado.
- **Exportar** reúne o documento editável, desenho SVG, captura PNG do modelo, relatório PDF pela impressão do navegador, STL, OBJ e 3MF por peça, ZIP e dados de simulação.

## Testes do editor

Instale Playwright e Chromium para desenvolvimento. Para usar o Chrome local, defina CHROME_CHANNEL=chrome. Execute na raiz:

```sh
node tools/build.mjs
node tests/ui_cad.cjs node_modules/ui_cad
node tests/ui_v2.cjs node_modules/ui_v2
node tests/ui_smoke.cjs node_modules/ui_smoke
node tests/exports.cjs
```

A suíte ui_v2 simula a API da nuvem em memória. A verificação de exportações lê os arquivos produzidos por ui_smoke.

