(function(DR){
  const B=DR.UI;
  const labels=DR.flightLabels;
  const fmt=n=>Number(n).toLocaleString('pt-BR',{maximumFractionDigits:2});
  let ref=null, axis=1;
  function excel(rows){
    const ns='http://schemas.openxmlformats.org/';
    const sheet=rows.map(row=>'<row>'+row.map(x=>typeof x==='string'
      ? '<c t="inlineStr"><is><t>'+x+'</t></is></c>'
      : '<c><v>'+x+'</v></c>').join('')+'</row>').join('');
    const rel=(type,target)=>`<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${ns}officeDocument/2006/relationships/${type}" Target="${target}"/></Relationships>`;
    const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.';
    const files={
      '[Content_Types].xml':`<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="${mime}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${mime}worksheet+xml"/></Types>`,
      '_rels/.rels':rel('officeDocument','xl/workbook.xml'),
      'xl/_rels/workbook.xml.rels':rel('worksheet','worksheets/sheet1.xml'),
      'xl/workbook.xml':`<workbook xmlns="${ns}spreadsheetml/2006/main" xmlns:r="${ns}officeDocument/2006/relationships"><sheets><sheet name="Voo" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      'xl/worksheets/sheet1.xml':`<worksheet xmlns="${ns}spreadsheetml/2006/main"><sheetData>${sheet}</sheetData></worksheet>`
    };
    return B.zip(Object.entries(files).map(([name,data])=>({name,data})));
  }
  function plot(canvas,result,index){
    const ctx=canvas.getContext('2d'), W=canvas.width,H=canvas.height;
    const curves=ref?[ref,result]:[result], values=curves.flatMap(c=>c.rows.map(r=>r[axis]));
    const low=Math.min(0,...values), high=Math.max(.01,...values);
    const duration=Math.max(...curves.map(c=>c.rows.at(-1)[0]));
    const x=t=>104+t/duration*(W-154), y=v=>H-70-(v-low)/(high-low)*(H-164);
    ctx.fillStyle='#0b0d10';ctx.fillRect(0,0,W,H);
    ctx.font='24px Arial';ctx.fillStyle='white';ctx.fillText(labels[axis],26,44);
    ctx.textAlign='right';ctx.fillText('Tempo (s)',W-30,44);
    ctx.font='21px Arial';
    function line(a,b,c,d,color){
      ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke();
    }
    for(let j=0;j<=5;j++){
      const v=low+(high-low)*j/5,t=duration*j/5;
      line(x(0),y(v),x(duration),y(v),'#353941');
      ctx.fillStyle='#ced3dc';ctx.textAlign='right';ctx.fillText(fmt(v),92,y(v)+7);
      ctx.textAlign='center';ctx.fillText(fmt(t),x(t),H-25);
    }
    line(x(0),y(0),x(duration),y(0),'#808792');
    ctx.setLineDash([5,7]);
    for(const ev of result.events)line(x(ev.t),94,x(ev.t),H-70,'#8a94a0');
    ctx.setLineDash([]);
    for(const curve of curves){
      ctx.beginPath();ctx.lineWidth=4;ctx.setLineDash(curve===ref?[12,9]:[]);
      ctx.strokeStyle=curve===ref?'#a9c0d9':'#ff762d';
      for(const row of curve.rows)ctx.lineTo(x(row[0]),y(row[axis]));
      ctx.stroke();
    }
    const r=result.rows[index];
    ctx.lineWidth=1.5;line(x(r[0]),94,x(r[0]),H-70,'#fff9');
    ctx.fillStyle='white';ctx.beginPath();ctx.arc(x(r[0]),y(r[axis]),8,0,Math.PI*2);ctx.fill();
    return fraction=>(fraction*W-104)*duration/(W-154);
  }

  DR.flightView=(S,save,showPath=false)=>{
    const root=B.$('#v-simulacao'), $=s=>root.querySelector(s);
    const {proj:p,M}=S, env=p.launch, st=DR.Aero.stability(M,M.n-1,[]);
    const name=B.slug(p.name)||'duck';
    let flight, reason;
    try { if(S.err) throw Error('Revise os campos do projeto.'); flight=DR.flight(M); }
    catch(e){reason=e.message;}
    root.innerHTML=`<div class="spread"><h2>Voo virtual</h2><button class="btn" id="pdfFlight">Imprimir / PDF</button></div>
      <p class="muted" id="reportName">${B.esc(p.name)} · Ø ${fmt(p.body.D)} mm · ${fmt(M.dims.length)} mm · ${fmt(st.m)} g · CG ${fmt(st.cg)} mm · CP ${fmt(st.cp)} mm · ${fmt(st.cal)} cal</p>
      <svg id="reportCad" aria-label="Desenho técnico"></svg><div id="flightBody"></div>`;
    $('#pdfFlight').onclick=()=>{ $('#reportName').textContent=$('#reportName').textContent.replace(/^.*? · Ø/,()=>p.name+' · Ø'); DR.CadDraw(document.getElementById('reportCad')).set(M); window.print(); };
    if(!flight){
      $('#flightBody').innerHTML=`<div class="card"><h3>Antes de simular</h3><p>${B.esc(reason)}</p><a class="btn" href="#projeto">Voltar ao projeto</a></div>`;
      return;
    }
    const {rows,peak,burn,top}=flight, end=rows.at(-1);
    const stats=[['Apogeu',peak[1],'m'],['Até o apogeu',peak[0],'s'],['Velocidade máxima de subida',top,'m/s'],['Tempo de voo',end[0],'s']];
    $('#flightBody').innerHTML=`<div class="flightStats">${stats.map(([label,value,unit])=>`<div class="card"><span>${label}</span><strong>${fmt(value)} <small>${unit}</small></strong></div>`).join('')}</div>
      <div class="card">
        <div class="spread controls"><div class="seg"><button id="chartMode" aria-selected="true">Gráficos</button><button id="pathMode" aria-selected="false">Trajetória 3D</button></div><select aria-label="Grandeza do gráfico" id="flightAxis">${labels.map((l,i)=>i?`<option value="${i}" ${i===axis?'selected':''}>${l}</option>`:'').join('')}</select>
        <button class="btn small" id="pinFlight">${ref?'Remover referência':'Fixar referência'}</button></div>
        ${ref?`<p>Tracejado · ${B.esc(ref.name)} · diferença de apogeu ${fmt(peak[1]-ref.peak[1])} m</p>`:''}
        <canvas id="flightChart" width="1440" height="510" role="img"></canvas>
        <canvas id="path3" width="${innerWidth<600?880:1280}" height="${innerWidth<600?800:720}" hidden aria-label="Trajetória tridimensional"></canvas>
        <div id="pathHint" hidden>Arraste para girar · roda para ampliar · grade em metros</div>
        <div id="eventStrip" class="controls">${flight.events.map(ev=>`<button class="btn small" data-instant="${ev.index}">${ev.label} · ${fmt(ev.t)} s</button>`).join('')}</div>
        <input id="flightTime" aria-label="Instante do voo" type="range" min="0" max="${rows.length-1}" value="${rows.indexOf(peak)}">
        <output id="flightPoint"></output>
        <div class="flightTools controls"><button class="btn small" id="atPeak">Apogeu</button><button class="btn small" id="atEnd">Solo</button>
        <button class="btn small" id="pngFlight">PNG</button><button class="btn small" id="xlsFlight">Dados Excel</button><button class="btn small" id="csvFlight">CSV</button></div>
      </div>
      <p>${B.esc(flight.motor)} · fim do empuxo em ${fmt(burn)} s · ${fmt(env.alt)} m acima do mar · ${fmt(env.temp)} °C</p>
      <p class="muted">Vento de ${fmt(env.windFrom||0)}° a ${fmt(env.wind||0)} m/s · ${M.n} estágio(s). Modelo didático com orientação vertical fixa e vento constante. Acompanha o conjunto principal após a separação. A curva da biblioteca é aproximada. O gráfico não avalia a segurança do voo.</p>
      <details class="card controls"><summary>Ambiente e método de cálculo</summary>
      <form class="flightTools"><label>Altitude local (m) <input required type="number" min="-500" max="5000" id="simAlt" step="any" value="${Number(env.alt)}"></label>
      <label>Temperatura (°C) <input required type="number" min="-40" max="55" id="simTemp" step="any" value="${Number(env.temp)}"></label>
      <label>Vento (m/s) <input type="number" id="simWind" min="0" max="30" step="any" required value="${Number(env.wind||0)}"></label>
      <label>Vento vindo de (°) <input type="number" id="simDir" min="0" max="360" step="any" required value="${Number(env.windFrom||0)}"></label>
      <button class="btn primary">Recalcular</button><div id="conditions" class="flightTools"></div></form>
      <p>0° indica vento vindo do norte e 90° do leste. O motor atua verticalmente e o arrasto segue a velocidade relativa ao ar. A separação ocorre no fim da queima de cada estágio inferior. O modelo considera o atraso de ignição e a abertura ideal da recuperação do estágio superior conforme o projeto. Não calcula rotação, orientação variável ou o voo das peças separadas. O cálculo atualiza a massa pelo impulso acumulado e o arrasto pela geometria e atmosfera padrão a cada 0,01 s. A integração usa o método do ponto médio até o retorno ao solo. Limite de Mach 0,8.</p></details>
      <details class="card controls"><summary>Como interpretar</summary><p>O apogeu é o ponto mais alto. A velocidade vertical fica negativa na descida. Fixe a referência, altere o projeto e volte para comparar. A referência fica disponível até recarregar a página.</p><p>CG e CP são medidos a partir da ponta. A margem em calibres expressa a distância entre esses pontos em diâmetros do corpo. Confira os alertas na aba Projeto.</p></details>`;
    const slider=$('#flightTime'), canvas=$('#flightChart');
    DR.weatherPresets($('#conditions'),env);
    let spatial=false;
    const path=$('#path3'),drawPath=DR.trajectory(path,flight,ref,update);
    function switchView(use3d){
      spatial=use3d;
      canvas.hidden=$('#flightAxis').hidden=use3d;
      path.hidden=$('#pathHint').hidden=!use3d;
      $('#chartMode').setAttribute('aria-selected',String(!use3d));
      $('#pathMode').setAttribute('aria-selected',String(use3d));
      update();
    }
    $('#chartMode').onclick=()=>switchView(false);
    $('#pathMode').onclick=()=>switchView(true);
    $('#eventStrip').onclick=e=>{if(e.target.dataset.instant!=null){slider.value=e.target.dataset.instant;update()}};
    function update(){
      const r=rows[+slider.value];
      canvas.setAttribute('aria-label',labels[axis]+' ao longo do voo');
      const time=spatial?drawPath(+slider.value):plot(canvas,flight,+slider.value);
      $('#flightPoint').textContent=(spatial?[0,1,7,8,17]:[0,1,2,3,axis]).filter((n,i,a)=>a.indexOf(n)===i).map(n=>labels[n]+'  '+fmt(r[n])).join('   ·   ');
      canvas.onclick=e=>{
        const t=time(e.offsetX/canvas.clientWidth);
        const i=rows.findIndex(r=>r[0]>=t);
        slider.value=i<0?rows.length-1:i; update();
      };
    }
    slider.oninput=update;
    $('#flightAxis').onchange=e=>{axis=+e.target.value;update();};
    $('#atPeak').onclick=()=>{slider.value=rows.indexOf(peak); update();};
    $('#atEnd').onclick=()=>{slider.value=rows.length-1; update();};
    $('#pinFlight').onclick=()=>{ref=ref?null:{...flight,name:p.name};DR.flightView(S,save,spatial);};
    $('form').onsubmit=e=>{
      e.preventDefault();env.alt=+$('#simAlt').value;env.temp=+$('#simTemp').value;env.wind=+$('#simWind').value;env.windFrom=+$('#simDir').value;save();DR.flightView(S,save,spatial);
    };
    $('#pngFlight').onclick=()=>(spatial?path:canvas).toBlob(b=>B.download(name+'-'+(spatial?'3D':axis)+'.png',b));
    $('#xlsFlight').onclick=()=>B.download(name+'.xlsx',excel([labels,...rows]));
    $('#csvFlight').onclick=()=>B.download(name+'.csv','\ufeff'+[labels,...rows].map(row=>row.map(x=>typeof x==='string'?x:x.toFixed(5).replace('.',',')).join(';')).join('\r\n'),'text/csv');
    switchView(showPath);
  };
})(globalThis.DR);

