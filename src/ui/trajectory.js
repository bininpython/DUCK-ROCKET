(function(DR){
  const B=DR.UI;
  DR.trajectory=(canvas,flight,ref,onChange)=>{
    const g=canvas.getContext('2d'),{rows,peak}=flight;
    let yaw=.75,tilt=.36,zoom=1,drag;
    const all=ref?rows.concat(ref.rows):rows;
    const radius=Math.max(1,...all.map(r=>r[17]),...all.map(r=>r[1]*.25));
    const height=Math.max(1,...all.map(r=>r[1]));
    canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]};
    canvas.onpointermove=e=>{
      if(!drag)return;
      yaw+=(e.clientX-drag[0])*.012;
      tilt=Math.min(1.55,Math.max(.05,tilt+(e.clientY-drag[1])*.008));
      drag=[e.clientX,e.clientY];onChange();
    };
    canvas.onlostpointercapture=()=>drag=null;
    canvas.onwheel=e=>{
      e.preventDefault();zoom=Math.min(3,Math.max(.65,zoom*Math.exp(-e.deltaY*.001)));onChange();
    };
    return index=>{
      const W=canvas.width,H=canvas.height;
      const c=Math.cos(yaw),s=Math.sin(yaw),p=Math.cos(tilt),q=Math.sin(tilt);
      const k=zoom*Math.min((W-210)/(2.9*radius),(H-155)/(height*p+2.9*radius*q));
      const project=(x,y,z)=>[W/2+k*(x*c-y*s),H/2+12-k*((z-height/2)*p+(x*s+y*c)*q)];
      const pt=r=>project(r[7],r[8],r[1]);
      function line(a,b,color,width=1){
        g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke();
      }
      g.fillStyle='#090b0e';g.fillRect(0,0,W,H);
      const compact=canvas.clientWidth<550;
      g.font=compact?'30px Arial':'23px Arial';g.fillStyle='#eee';
      g.fillText('Trajetória 3D   /   m',28,40);
      g.fillText('t = '+rows[index][0].toFixed(2)+' s',W-200,40);
      for(let i=-5;i<=5;i++){
        const d=i*radius/5;
        line(project(d,-radius,0),project(d,radius,0),i?'#30343a':'#89929e');
        line(project(-radius,d,0),project(radius,d,0),i?'#30343a':'#89929e');
      }
      g.fillText('L',...project(radius*1.08,0,0));
      g.fillText('N',...project(0,radius*1.08,0));
      g.fillText('0',...project(0,0,0));
      line(project(0,0,0),project(0,0,height),'#adb3bc');
      if(ref){
        g.setLineDash([9,7]);g.strokeStyle='#b2bfd3';g.lineWidth=3;g.beginPath();
        for(const r of ref.rows)g.lineTo(...pt(r));g.stroke();g.setLineDash([]);
      }
      for(let i=1;i<rows.length;i++)line(pt(rows[i-1]),pt(rows[i]),rows[i][0]<=peak[0]?'#ff762d':'#62c9eb',4);
      const r=rows[index], [x,y]=pt(r);
      line([x,y],project(r[7],r[8],0),'#ddd',1.5);
      for(const ev of flight.events){
        g.beginPath();g.arc(...pt(rows[ev.index]),5,0,7);g.fillStyle='#ddd';g.fill();
      }
      g.beginPath();g.arc(x,y,10,0,7);g.fillStyle='#fff';g.fill();
      const [a,b]=pt(peak);
      g.fillText('Apogeu · '+peak[1].toFixed(1)+' m',Math.min(a+13,W-280),Math.max(72,b-10));
      g.fillStyle='#ff762d';g.fillText('Subida',28,H-23);
      g.fillStyle='#62c9eb';g.fillText('Descida',145,H-23);
      g.fillStyle='#ddd';g.fillText('Grade · '+(radius/5).toFixed(1)+' m',W-262,H-23);
    };
  };
  DR.weatherPresets=async(root,env)=>{
    const cloud=DR.Cloud, user=cloud.user();
    const store='duck.conditions.v1';
    root.innerHTML='<label>Cenários '+(user?'da conta':'locais')+' <select aria-label="Cenários"></select></label><button class="btn small" type="button">Salvar cenário</button><button class="btn small" type="button">Excluir</button>';
    const select=root.querySelector('select'),[add,del]=root.querySelectorAll('button');
    const form=root.closest('form');
    let list=[];
    const refresh=async()=>{
      try{
        list=user?await cloud.conditions():B.store.get(store)||[];
        select.innerHTML='<option value="">Carregar…</option>'+list.map((r,i)=>'<option value="'+i+'">'+B.esc(r.name)+'</option>').join('');
        del.disabled=true;
      }catch(e){B.toast(e.message)}
    };
    const fields={altitude:'simAlt',temperature:'simTemp',wind:'simWind',direction:'simDir'};
    select.onchange=()=>{
      del.disabled=!select.value;
      if(select.value)for(const [k,id] of Object.entries(fields))form.querySelector('#'+id).value=list[select.value][k];
    };
    add.onclick=async()=>{
      if(!form.reportValidity())return;
      const name=prompt('Nome do cenário (até 48 caracteres)')?.trim();
      if(!name||name.length>48)return;
      if(list.some(r=>r.name===name)&&!confirm('Substituir o cenário existente?'))return;
      const row={name};
      for(const [k,id] of Object.entries(fields))row[k]=+form.querySelector('#'+id).value;
      try{
        if(user)await cloud.saveCondition(row);
        else if(!B.store.set(store,[row,...list.filter(r=>r.name!==name)]))throw Error('Sem espaço local.');
        await refresh();B.toast('Cenário salvo.');
      }catch(e){B.toast(e.message)}
    };
    del.onclick=async()=>{
      if(!select.value||!confirm('Excluir o cenário selecionado?'))return;
      const row=list[select.value];
      try{
        if(user)await cloud.deleteCondition(row.name);
        else B.store.set(store,list.filter(r=>r!==row));
        await refresh();
      }catch(e){B.toast(e.message)}
    };
    await refresh();
  };
})(globalThis.DR);
