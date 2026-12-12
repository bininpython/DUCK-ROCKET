(function(DR){
  const B=DR.UI, $=B.$, G=DR.Guide={};
  const concepts=[
    ['Coifa','A ponta do modelo. Na vista lateral, selecione a coifa para ver a forma e o comprimento.','M8 40Q38 14 91 14V66Q38 66 8 40Z M91 22H114V58H91'],
    ['Ombro','Trecho da coifa que se encaixa dentro do tubo. A vista em corte mostra a parte escondida.','M6 40Q30 18 61 18V62Q30 62 6 40 M61 25H88V55H61 M64 18H116V62H64'],
    ['Diâmetro','Distância entre lados opostos de um círculo passando pelo centro. O símbolo Ø identifica essa medida.','M60 9A31 31 0 1 0 60 71A31 31 0 1 0 60 9 M29 40H91 M36 35L29 40L36 45 M84 35L91 40L84 45'],
    ['Centro de gravidade · CG','O ponto de equilíbrio da massa. Compare o marcador azul na vista lateral com a tabela de massas.','M7 38H113 M60 40L47 62H73Z M14 38V19H36V38 M84 38V19H106V38'],
    ['Centro de pressão · CP','Posição equivalente da força aerodinâmica lateral. O editor mostra sua estimativa em laranja.','M8 40L29 29H110V51H29Z M78 6V29 M72 22L78 29L84 22 M78 51V72'],
    ['Margem em calibres','A distância longitudinal entre CG e CP é expressa em diâmetros do corpo. Use Medir no modo avançado para ler a distância em milímetros.','M23 14V66 M97 14V66 M23 40H97 M30 33L23 40L30 47 M90 33L97 40L90 47'],
    ['Apogeu','Maior altura da trajetória. Em Simulação, toque em Apogeu e observe a velocidade vertical no mesmo instante.','M10 8V69H113 M10 69Q45 -40 110 69 M55 15H68 M61 9V21'],
    ['Arrasto','Força que se opõe ao movimento em relação ao ar. No gráfico, a unidade é o newton (N).','M15 40H105 M94 30L105 40L94 50 M80 16H20L28 9 M20 16L28 23 M80 64H20L28 57 M20 64L28 71'],
    ['Vento e deriva','A direção indica de onde o vento vem. Fixe uma referência sem vento e compare a curva com outro cenário.','M12 26H78C104 26 102 5 85 9 M12 40H110 M12 54H66C92 54 90 74 72 70'],
    ['Malha 3D','Triângulos formam a superfície de cada peça. O arquivo STL registra essa superfície para o fatiador.','M16 27L60 6L104 27V57L60 76L16 57Z M16 27L60 47L104 27 M60 47V76 M16 57L60 47L104 57 M60 6V47']
  ];
  const clean=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  G.bind=(S,setMode)=>{
    const tour=$('#tour'),start=$('#startGuide'),canvas=$('#cad3d');
    let active=false, step=0, previous, version=0, target;
    const steps=[
      ['Selecione uma peça','Clique na ponta do desenho ou em Coifa na montagem. O painel mostra as propriedades da seleção.','lateral','#vp'],
      ['Leia as medidas','A vista Cotas mostra o desenho técnico em milímetros. Toque em uma peça para ver os campos correspondentes.','cad','#vp'],
      ['Explore em 3D','Arraste para girar. Use + e − para mudar o zoom. Ative Mover para deslocar o modelo com um dedo.','3d','#vp'],
      ['Guarde seu projeto','Salvar baixa um arquivo editável. Exportar reúne o desenho, as peças e os relatórios. Você pode repetir a visita na Ajuda.',null,'.studioBar']
    ];
    function show(){
      const [title,copy,mode,selector]=steps[step];
      target?.classList.remove('tutorialFocus');
      target=$(selector);target.classList.add('tutorialFocus');
      if(mode)setMode(mode);
      tour.hidden=false;
      tour.innerHTML=`<div aria-live="polite"><b>${step+1} / 4 · ${title}</b><p>${copy}</p></div>
       <div><button class="btn small ghost" data-tour="exit">Sair</button>
       ${step?'<button class="btn small" data-tour="prev">Voltar</button>':''}
       <button class="btn primary small" data-tour="next">${step===3?'Concluir':'Próximo →'}</button></div>`;
      tour.querySelector('[data-tour=next]').focus({preventScroll:true});
      tour.scrollIntoView({block:'start'});
    }
    G.end=()=>{
      if(!active)return;
      active=false;tour.hidden=true;target?.classList.remove('tutorialFocus');
      document.body.classList.remove('tourActive');setMode(previous);
    };
    function begin(){
      $('#dlgNew').close();
      if(location.hash!=='#projeto'){
        window.addEventListener('hashchange',begin,{once:true});location.hash='#projeto';return;
      }
      previous=S.vmode;step=0;active=true;document.body.classList.add('tourActive');show();
    }
    start.onclick=$('#replayGuide').onclick=begin;
    $('#examples').onclick=()=>$('#library').click();

    for(const sel of ['#library','#bNew','#bOpen'])$(sel).addEventListener('click',G.end);
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('dialog[open]'))G.end()});
    tour.onclick=e=>{
      const a=e.target.dataset.tour;
      if(a==='exit')return G.end();
      if(a==='prev')step--;
      else if(a==='next')step++;
      else return;
      if(step===steps.length){
        G.end();G.save({tour_completed:true});$('#library').focus();
      }else show();
    };
    const status=done=>start.textContent=done?'Rever visita guiada':'Conhecer o editor · 4 passos →';
    status(B.store.get('duck.tour'));
    G.save=async data=>{
      version++;
      if(data.tour_completed){status(true);B.store.set('duck.tour',true)}
      if(!DR.Cloud.user())return;
      try{const rows=await DR.Cloud.preferences(data);if(!rows?.length)throw Error()}
      catch{B.toast('Preferência guardada apenas neste navegador.')}
    };
    G.session=async sess=>{
      const token=++version;
      if(!sess){status(B.store.get('duck.tour'));return}
      try{
        const [row]=await DR.Cloud.preferences();
        if(token!==version||!row)return;
        if(row.editor_level)DR.Studio.level(row.editor_level);
        status(row.tour_completed);
      }catch{ /* Preferências locais continuam disponíveis offline. */ }
    };
    $('#orbitTools').onclick=e=>{
      if(e.target.tagName!=='BUTTON')return;
      if(e.target.hasAttribute('aria-pressed')){
        canvas.dataset.pan=String(canvas.dataset.pan!=='true');
        e.target.setAttribute('aria-pressed',canvas.dataset.pan);
      }else canvas.dispatchEvent(new KeyboardEvent('keydown',{key:e.target.textContent==='+'?'+':'-'}));
    };
    $('#illustrated').innerHTML='<h3>Glossário ilustrado</h3><input type="search" id="findTerm" placeholder="Buscar termo ou sigla" aria-label="Buscar no glossário"><div id="terms"></div>';
    const search=$('#findTerm');
    search.oninput=()=>{
      const results=concepts.filter(([term,text])=>clean(term+' '+text).includes(clean(search.value.trim())));
      $('#terms').innerHTML=results.map(([term,text,path])=>`<article><svg viewBox="0 0 120 80" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"/></svg><div><b>${term}</b><p>${text}</p></div></article>`).join('')||'<p>Nenhum termo encontrado. Tente CG, apogeu ou vento.</p>';
    };
    search.oninput();
  };
})(globalThis.DR);
