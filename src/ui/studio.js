(function(DR){
  const B=DR.UI, $=B.$, D=DR.Studio={}, key='duck.studio.recent';
  let api, pro=!!B.store.get('duck.pro'), exploded=false, hidden=new Set(), faded=new Set(), locked=new Set();
  const part=k=>(k||'nose').replace(/^tube-/,'stage-');
  const entries=()=>B.store.get(key)||[];
  const button=(action,title,on=false)=>`<button class="btn small" data-tool="${action}" aria-pressed="${on}">${title}</button>`;
  D.remember=S=>{
    const p=S.proj;
    p.localKey ||= DR.U.uid();
    const old=entries(), id=p.localKey;
    const item={id,when:Date.now(),star:!!old.find(x=>x.id===id)?.star,p};
    const list=[item,...old.filter(x=>x.id!==id)];
    try{ localStorage.setItem(key,JSON.stringify(list.filter((x,i)=>i<8||x.star))); }
    catch{ B.toast('Biblioteca cheia. Salve uma cópia em arquivo.'); }
  };
  D.reset=(S,id)=>{
    hidden.clear();faded.clear();locked.clear();exploded=false;
    S.proj.localKey=id||DR.U.uid();D.remember(S);
  };
  D.recent=S=>{
    const cards=entries().sort((a,b)=>Number(b.star)-Number(a.star));
    $('#recent').innerHTML=cards.length?`<h3>Recentes neste navegador</h3><div class="recentGrid">${cards.map(({p,star,when},i)=>{
      const r=Math.max(3,Math.min(16,p.body.D*86/(p.nose.L+p.stages.reduce((n,s)=>n+s.L,0))));
      const col=c=>/^#[0-9a-f]{6}$/i.test(c)?c:'#fd6502';
      return `<div><button class="miniProject" data-recent="${i}"><svg viewBox="0 0 180 50"><g transform="translate(6 25)"><path fill="${col(p.nose.color)}" d="M0 0 Q12 ${-r} 36 ${-r} V${r} Q12 ${r} 0 0"/><rect x="37" y="${-r}" width="122" height="${2*r}" fill="${col(p.stages[0].color)}"/>${p.stages.at(-1).fins.n?`<path d="M120 ${-r}L161 -22V${-r} M120 ${r}L161 22V${r}" fill="${col(p.nose.color)}"/>`:''}</g></svg><b>${B.esc(p.name)}</b><small>${new Date(when).toLocaleDateString('pt-BR')}</small></button><button data-star="${i}" aria-label="Favorito" aria-pressed="${star}">${star?'★':'☆'}</button></div>`;
    }).join('')}</div>`:'';
    $('#recent').onclick=e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.dataset.star!=null){
        const item=cards[b.dataset.star];item.star=!item.star;
        B.store.set(key,cards.sort((a,b)=>b.when-a.when));D.recent(S);
      }else{
        const item=cards[b.dataset.recent];$('#dlgNew').close();
        api.load(item.p,null,null,item.id);location.hash='#projeto';
      }
    };
  };
  let cached;
  D.model=S=>{
    const signature=JSON.stringify([$('#xray').checked,exploded,[...hidden],[...faded]]);
    if(cached?.source===S.M&&cached.signature===signature)return cached.mesh;
    const m=DR.Asm.build(S.M,{xray:$('#xray').checked||exploded});
    const gap=m.L*.15;
    if(hidden.size||exploded||faded.size)m.lines=[];
    m.polys=m.polys.filter(q=>!hidden.has(q.part));
    for(const q of m.polys){
      if(faded.has(q.part))q.alpha=.23;
      if(exploded){
        const [type,i]=q.part.split('-'), shift=type==='nose'?0:gap*(1+(+i||0));
        q.pts=q.pts.map(([x,y,z])=>{
          const factor=type==='fins'||type==='lug'?1.45:1;
          return [x+shift,y*factor,z*factor];
        });
      }
    }
    if(exploded){m.L+=gap*S.M.n;m.rmax*=1.45}
    cached={mesh:m,source:S.M,signature};return m;
  };
  D.panel=S=>{
    const k=part(S.sel), three=S.vmode==='3d';
    document.body.dataset.level=pro?'pro':'basic';
    B.$$('button[data-level]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.level===(pro?'pro':'basic'))));
    $('#orbitTools').hidden=$('#cube').hidden=$('#viewActions').hidden=!three;
    $('#viewActions').innerHTML=button('explode','Explodir',exploded)+button('focus','Focar peça')+button('reset','Restaurar vista');
    $('#props').inert=locked.has(k);
    const available=three&&S.M&&k!=='body'&&!DR.Coach.nodes(S.proj).find(n=>n.key===S.sel)?.missing;
    const inspectorKey=[S.sel,pro,three,available,hidden.has(k),faded.has(k),locked.has(k)].join('/');
    if($('#inspector').dataset.key!==inspectorKey){
    $('#inspector').dataset.key=inspectorKey;
    $('#inspector').innerHTML=button('lock',locked.has(k)?'Desbloquear':'Bloquear edição',locked.has(k))+
      (available?button('hide',hidden.has(k)?'Mostrar':'Ocultar',hidden.has(k))+button('fade','Transparência',faded.has(k)):'')+
      (pro&&S.M?button('measure','Medir'):'')+'<div id="contextHelp"></div>';
    }
    B.$$('#tree [data-del]').forEach(b=>b.disabled=locked.has(part(b.dataset.del)));
  };
  function measure(S){
    const m=S.M, st=DR.Aero.stability(m,m.n-1,[]);
    const marks=[['Ponta',0],['Fim da coifa',S.proj.nose.L],['CG',st.cg],['CP',st.cp],...m.dims.pos.map((p,i)=>['Base '+(i+1),p.xBot])];
    const opts=marks.map(([l,v])=>`<option value="${Number(v)}">${l}</option>`).join('');
    const el=$('#contextHelp');
    el.innerHTML=`<p>Distância longitudinal</p><select aria-label="De">${opts}</select> → <select aria-label="Até">${opts}</select><p></p>`;
    const [a,b]=el.querySelectorAll('select');b.selectedIndex=marks.length-1;
    el.onchange=()=>el.lastChild.textContent=DR.U.fmt(Math.abs(a.value-b.value),2)+' mm';
    el.onchange();
  }

  function meshFile(S,index,type){
    const p=S.M.parts[index], name=B.slug(S.proj.name)+'_'+B.slug(p.name);
    const points=[], ids=new Map();
    const faces=DR.Geo.partMesh(p,{res:.1,seg:144}).map(tri=>tri.map(v=>{
      const id=v.join(' ');
      if(!ids.has(id)){ids.set(id,points.length);points.push(v)}
      return ids.get(id);
    }));
    if(type==='obj')return B.download(name+'.obj',points.map(v=>'v '+v.join(' ')).concat(faces.map(f=>'f '+f.map(n=>n+1).join(' '))).join('\n'),'text/plain');
    const files=[
      {name:'[Content_Types].xml',data:'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'},
      {name:'_rels/.rels',data:'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'},
      {name:'3D/3dmodel.model',data:`<model unit="millimeter" xml:lang="pt-BR" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="1" type="model"><mesh><vertices>${points.map(([x,y,z])=>`<vertex x="${x}" y="${y}" z="${z}"/>`).join('')}</vertices><triangles>${faces.map(([a,b,c])=>`<triangle v1="${a}" v2="${b}" v3="${c}"/>`).join('')}</triangles></mesh></object></resources><build><item objectid="1"/></build></model>`}
    ];
    B.download(name+'.3mf',B.zip(files));
  }
  function output(S){
    const dlg=$('#output'), group=(title,opts)=>'<h3>'+title+'</h3>'+opts.map(([a,t])=>button(a,t)).join(' ');
    dlg.innerHTML='<h2>Exportar</h2>'+group('Projeto',[['json','Duck JSON'],['svg','Desenho SVG'],['png','Vista 3D PNG'],['pdfFlight','Relatório PDF']])+
      '<h3>Peça para impressão</h3><select aria-label="Peça">'+S.M.parts.map((p,i)=>`<option value="${i}">${B.esc(p.name)}</option>`).join('')+'</select> '+
      [['stl','STL'],['obj','OBJ'],['3mf','3MF'],['zip','Todas em ZIP']].map(v=>button(...v)).join(' ')+
      group('Voo virtual',[['pngFlight','Gráfico PNG'],['xlsFlight','Excel'],['csvFlight','CSV']])+'<form method="dialog"><button class="btn">Fechar</button></form>';
    dlg.onclick=e=>{
      const a=e.target.dataset.tool;if(!a)return;
      const i=+dlg.querySelector('select').value;dlg.close();
      if(a==='json')return api.saveFile();
      if(a==='zip')return api.zipAll();
      if(a==='svg'){api.setVMode('cad');return api.svgDownload()}
      if(a==='png'){api.setVMode('3d');return requestAnimationFrame(()=>$('#cad3d').toBlob(b=>B.download(B.slug(S.proj.name)+'.png',b)))}
      if(a==='stl'){const p=S.M.parts[i];return B.download(B.slug(p.name)+'.stl',DR.Geo.toSTL(DR.Geo.partMesh(p,{res:.1,seg:144}),p.id),'model/stl')}
      if(['obj','3mf'].includes(a))return meshFile(S,i,a);
      window.addEventListener('hashchange',()=>{const b=$('#'+a);if(b)b.click();else B.toast('Confira os requisitos da simulação.')},{once:true});
      location.hash='#simulacao';
    };
    dlg.showModal();
  }
  D.bind=(S,a)=>{
    api=a;
    $('#exports').onclick=()=>output(S);
    $('#library').onclick=api.showWelcome;
    D.level=level=>{
      pro=level==='pro';B.store.set('duck.pro',pro);D.panel(S);DR.Builder.props(S);
    };
    B.$$('button[data-level]').forEach(b=>b.onclick=()=>{
      D.level(b.dataset.level);DR.Guide.save({editor_level:b.dataset.level});
    });
    let side=0;
    $('#cube').onclick=()=>api.ctx.c3.view(['frente','lado','topo','iso'][side++%4]);
    $('#v-projeto').addEventListener('click',e=>{
      const a=e.target.dataset.tool,k=part(S.sel); if(!a)return;
      if(a==='measure')return measure(S);
      if(a==='focus'){
        hidden.delete(k);
        if(!D.model(S).polys.some(q=>q.part===k))$('#xray').checked=true;
        api.drawVP();D.panel(S);return api.ctx.c3.focus(k);
      }
      if(a==='reset'){$('#cad3d').dataset.pan='false';$('#orbitTools [aria-pressed]').setAttribute('aria-pressed','false');hidden.clear();faded.clear();exploded=false;$('#xray').checked=false;api.ctx.c3.view('iso');api.ctx.c3.fit()}
      if(a==='explode')exploded=!exploded;
      const set={lock:locked,hide:hidden,fade:faded}[a];
      if(set)set.has(k)?set.delete(k):set.add(k);
      D.panel(S);api.drawVP();
    });
    document.addEventListener('click',e=>{
      if(!locked.size)return;
      const b=e.target.closest('[data-add],[data-coach],[data-del]');
      if(!b)return;
      const kind=b.dataset.add||b.dataset.kind;
      if((b.dataset.del&&locked.has(part(b.dataset.del)))||
        (kind&&locked.has(kind+'-'+S.addStage))||
        (b.dataset.coach&&b.dataset.coach!=='add')||
        (b.dataset.del?.startsWith('tube-'))){
        e.preventDefault();e.stopImmediatePropagation();B.toast('Desbloqueie as peças antes de aplicar esta alteração.');
      }
    },true);
    $('#palette').ondragstart=e=>{
      const b=e.target.closest('[data-add]');if(b&&!b.disabled)e.dataTransfer.setData('application/x-duck',b.dataset.add);
    };
    for(const zone of [$('#vp'),$('#tree')]){
      zone.ondragover=e=>{if(e.dataTransfer.types.includes('application/x-duck'))e.preventDefault()};
      zone.ondrop=e=>{
        e.preventDefault();
        const kind=e.dataTransfer.getData('application/x-duck');
        const node=e.target.closest('[data-node]');
        if(node)DR.Builder.select(S,node.dataset.node);
        B.$$('#palette [data-add]').find(b=>b.dataset.add===kind)?.click();
      };
    }
    $('#props').onfocusin=e=>{
      const f=e.target.closest('.f');if(!f)return;
      const label=f.querySelector('label')?.textContent.replace('?','').trim(), unit=f.querySelector('.u')?.textContent||'';
      const help=f.querySelector('.help')?.title||({mm:'Medida em milímetros. Dez milímetros equivalem a um centímetro.',g:'Massa em gramas. A tabela de massas soma as contribuições de cada peça.'}[unit]||'A vista é atualizada ao editar este campo.');
      const icon=DR.Coach.nodes(S.proj).find(n=>n.key===S.sel)?.icon;
      $('#contextHelp').innerHTML=`<span class="ic">${DR.Icons[icon]||''}</span> <b>${B.esc(label)} · ${B.esc(unit)}</b><p>${B.esc(help)}</p>`;
    };
  };
})(globalThis.DR);
