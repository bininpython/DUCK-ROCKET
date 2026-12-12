/* Voo didático de massa pontual. Coordenadas locais em metros, tempo em s. */
(function(DR){
  const {Aero:A,Motors:Mot,U}=DR;
  DR.flightLabels=['Tempo (s)','Altura (m)','Velocidade vertical (m/s)','Aceleração vertical (m/s²)','Massa (g)','Arrasto (N)','Empuxo (N)','Leste (m)','Norte (m)','Velocidade horizontal (m/s)','Velocidade no ar (m/s)','Mach','Pressão dinâmica (Pa)','Densidade (kg/m³)','Temperatura (°C)','Estágio ativo','Vento (m/s)','Distância horizontal (m)'];
  DR.flight=M=>{
    const {launch,stages}=M.proj;
    const alt=+launch.alt,temp=+launch.temp,wind=Number(launch.wind??0),dir=Number(launch.windFrom??0);
    if(!(alt>=-500&&alt<=5000&&temp>=-40&&temp<=55&&wind>=0&&wind<=30&&dir>=0&&dir<=360))
      throw Error('Confira os valores do ambiente.');
    const angle=dir*Math.PI/180, east=-wind*Math.sin(angle),north=-wind*Math.cos(angle);
    const schedule=[];
    let burn=0;
    for(let k=M.n-1;k>=0;k--){
      const motor=A.motorInfo(M,k).m;
      const number=M.n-k;
      if(!motor?.curve?.length||motor.curve.length>1000||!(Mot.totalImpulse(motor)>0))
        throw Error('Estágio '+number+' sem curva válida. Selecione um motor da biblioteca no projeto.');
      const start=burn+(number===1?0:Number(stages[k].ignitionDelay??0));
      burn=start+Number(Mot.burnTime(motor));
      if(!(start>=0&&burn>start&&burn<=600))throw Error('Sequência de estágios inválida.');
      schedule.push({k,number,motor,start,stop:burn,full:A.massCG(M,k,null).m});
    }
    const rows=[],events=[],ch=stages[0].chute;
    let stage=schedule[0],t=0,s=[0,0,0,0,0,0],peak=null,opened=false,top=0;
    const event=label=>events.push({label,t,index:rows.length});
    // Estado [leste, norte, altura, velocidades nos mesmos eixos].
    function sample(time,state){
      const [x,y,z,u,v,w]=state;
      const air=U.atmos(alt+z,temp-15+.0065*alt);
      const {k,number,motor,start,full}=stage;
      const age=time-start,F=age>=0?Mot.thrust(motor,age):0;
      const mass=full-motor.total+Mot.massAt(motor,Math.max(age,0));
      const dx=u-east,dy=v-north,speed=Math.hypot(dx,dy,w);
      const {cd,Aref,Mach}=A.cd(M,k,speed,air,F>0);
      if(!(mass>0&&Mach<.8&&alt+z<11000&&Number.isFinite(cd)))throw Error('Fora do domínio subsônico ou atmosférico do modelo.');
      const area=cd*Aref+(opened?ch.cd*Math.PI*(ch.D/2000)**2:0);
      const resistance=.5*air.rho*speed*area,scale=1000/mass;
      const az=(F-resistance*w)*scale-U.G0,rest=z<=0&&w<=0&&!peak;
      const d=[u,v,w,rest?0:-resistance*dx*scale,rest?0:-resistance*dy*scale,rest?Math.max(0,az):az];
      const row=[time,z,w,d[5],mass,rest?0:resistance*speed,F,x,y,Math.hypot(u,v),speed,Mach,.5*air.rho*speed**2,air.rho,air.T-273.15,number,wind,Math.hypot(x,y)];
      return {d,row};
    }
    const add=(a,b,dt)=>a.map((n,i)=>n+dt*b[i]);
    const record=()=>{
      const r=sample(t,s).row;
      if(rows.length&&rows.at(-1)[0]===t)rows.pop();
      rows.push(r);return r;
    };
    event('Início · 1');
    let ignition=false,finished=false;
    for(let step=0;step<61000;step++){
      if(!finished&&t>=stage.stop-1e-9){
        if(stage.k){
          stage=schedule[stage.number];
          ignition=true;
          event('Separação · '+(stage.number-1));
        }else{finished=true;event('Fim do empuxo')}
      }
      if(ignition&&t>=stage.start-1e-9){ignition=false;event('Início · '+stage.number)}
      const deployAt=peak?peak[0]+Number(ch.delay||0):Infinity;
      if(peak&&ch.on&&!opened&&(ch.deploy==='altitude'?s[2]<=+ch.alt+1e-7:t>=deployAt-1e-9)){
        opened=true;event('Paraquedas');
      }
      const {d,row}=sample(t,s);
      top=Math.max(top,s[5]);
      if((step%5===0||events.at(-1).t===t)&&rows.at(-1)?.[0]!==t)rows.push(row);
      let dt=Math.min(.01,finished?Infinity:(ignition?stage.start:stage.stop)-t,
        !opened&&ch.on&&ch.deploy!=='altitude'?deployAt-t:Infinity);
      const mid=sample(t+dt/2,add(s,d,dt/2));
      const next=add(s,mid.d,dt);
      if(!peak&&s[5]>0&&next[5]<=0){
        if(!finished&&stage.k>0||ignition)throw Error('A subida terminou antes da sequência de estágios. A prévia foi interrompida.');
        const h=dt*s[5]/(s[5]-next[5]);
        s=add(s,mid.d,h);s[5]=0;t+=h;
        event('Apogeu');peak=record();continue;
      }
      if(peak&&next[2]<=0){
        const h=dt*s[2]/(s[2]-next[2]);
        s=add(s,mid.d,h);s[2]=0;t+=h;event('Solo');record();
        for(const ev of events)ev.index=rows.findIndex(r=>r[0]===ev.t);
        return {rows,events,peak,burn,top,motor:schedule.map(a=>a.motor.name).join(' → ')};
      }
      if(peak&&!opened&&ch.on&&ch.deploy==='altitude'&&next[2]<ch.alt&&s[2]>ch.alt){
        dt*= (s[2]-ch.alt)/(s[2]-next[2]);
        s=add(s,mid.d,dt);s[2]=+ch.alt;
      }else s=next;
      t+=dt;
      if(!peak&&s[2]<=0){
        s[2]=0;s[5]=Math.max(0,s[5]);
        if(t>=schedule[0].stop)throw Error('O modelo não saiu do solo.');
      }
      if(t>=600)break;
    }
    throw Error('A prévia chegou ao limite de dez minutos.');
  };
})(globalThis.DR);
