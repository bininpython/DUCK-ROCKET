/* Modelo educacional unidimensional. SI internamente, massa exibida em g. */
(function (DR) {
  const { Aero, Motors, U } = DR;
  DR.flight = M => {
    if (M.n !== 1) throw Error('A simulação vertical usa um estágio. Para experimentar, abra o modelo simples em Novo.');
    const { chute } = M.proj.stages[0], motor = Aero.motorInfo(M, 0).m;
    if (!motor?.curve?.length) throw Error('A simulação precisa de uma curva de empuxo. Escolha um modelo da biblioteca no porta-motor ou abra o exemplo de um estágio.');
    if (motor.curve.length > 1000) throw Error('Curva extensa demais para a prévia.');
    const { alt, temp } = M.proj.launch;
    const delta = +temp - 15 + .0065 * alt;
    const burn = Motors.burnTime(motor), dry = Aero.massCG(M,0,[0]).m - motor.total;
    let h=0, v=0, t=0, peak=null;
    const rows=[];
    function sample(time,height,speed) {
      const air=U.atmos(+alt+height,delta);
      const mass=dry+Motors.massAt(motor,time);
      const F=Motors.thrust(motor,time);
      const {cd,Aref,Mach}=Aero.cd(M,0,Math.abs(speed),air,F>0);
      const canopy=peak && chute.on ? chute.cd*Math.PI*(chute.D/2000)**2 : 0;
      const drag=.5*air.rho*speed*Math.abs(speed)*(cd*Aref+canopy);
      let a=(F-drag)*1000/mass-U.G0;
      if(height<=0 && speed<=0) a=Math.max(0,a);
      if(!(mass>0 && Mach<.8 && Number.isFinite(a) && +alt+height<11000))
        throw Error('Fora dos limites da aproximação subsônica. Confira as dimensões e as massas.');
      return [time,height,speed,a,mass,Math.abs(drag),F];
    }
    // Método do ponto médio. Interrompe o passo nos eventos de apogeu e solo.
    for(let i=0;i<60000;i++) {
      const r=sample(t,h,v);
      if(i%5===0) rows.push(r);
      const dt=.01, mid=sample(t+dt/2,h+v*dt/2,v+r[3]*dt/2);
      const nextH=h+mid[2]*dt, nextV=v+mid[3]*dt;
      if(!peak && v>0 && nextV<=0) {
        const sub=dt*v/(v-nextV);
        t+=sub; h+=sub*v/2; v=0;
        peak=sample(t,h,v); rows.push(peak); continue;
      }
      if(peak && nextH<=0) {
        const f=h/(h-nextH);
        rows.push(sample(t+dt*f,0,v+(nextV-v)*f));
        return {rows,peak,burn,motor:motor.name,top:Math.max(...rows.map(r=>r[2]))};
      }
      h=Math.max(0,nextH); v=h===0?Math.max(0,nextV):nextV; t+=dt;
      if(!h && t>burn) throw Error('O modelo não saiu do solo na simulação.');
    }
    throw Error('A simulação excedeu dez minutos de voo virtual.');
  };
})(globalThis.DR);
