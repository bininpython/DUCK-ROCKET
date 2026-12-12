// Cross-check selected calculations against external reference data and closed forms.
// NASA Glenn: https://www.grc.nasa.gov/www/k-12/airplane/atmosmet.html
const D=require('./load.cjs'),assert=require('node:assert/strict');
function close(actual,expected,tolerance){
 assert(Number.isFinite(actual)&&Math.abs(actual-expected)<=tolerance,actual+' vs '+expected);
}
for(const height of [0,1000,3000,5000,8000,10000]){
 const temperature=15.04-.00649*height;
 const pressure=101.29*((temperature+273.1)/288.08)**5.256;
 const air=D.U.atmos(height);
 close(air.rho,pressure/(.2869*(temperature+273.1)),.003);
 close(air.P,pressure*1000,200);
}
close(D.Calc.q(20,1.225),245,1e-8);
const p=D.Project.templates.simples.make();
p.stages[0].chute.on=false;
const M=D.Aero.build(p);
const original=D.Aero.cd;
try{
 D.Aero.cd=()=>({cd:0,Aref:1,Mach:0});
 const f=D.flight(M),fallTime=Math.sqrt(2*f.peak[1]/9.80665);
 close(f.rows.at(-1)[0]-f.peak[0],fallTime,.0001);
 for(const r of f.rows.filter(r=>r[0]>=f.peak[0])){
  const dt=r[0]-f.peak[0];
  close(r[1],f.peak[1]-4.903325*dt*dt,.001);
  close(r[2],-9.80665*dt,.0001);
 }
}finally{D.Aero.cd=original}
console.log('OK · atmosfera, pressão dinâmica e queda livre ideal');
