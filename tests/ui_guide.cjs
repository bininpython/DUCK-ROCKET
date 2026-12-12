const {chromium}=require('playwright'),assert=require('node:assert/strict');
const out=process.argv[2]||'node_modules/ui_guide';
require('node:fs').mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:process.env.CHROME_CHANNEL});
 try{
 for(const width of [390,1440]){
  const p=await b.newPage({viewport:{width,height:850},hasTouch:true});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
  p.setDefaultTimeout(6000);
  await p.route(/fonts\.|supabase\.co/,r=>r.abort());
  await p.goto(require('url').pathToFileURL(require('path').resolve('index.html')).href);
  const tap=s=>p.locator(s).first().tap(),next=()=>tap('[data-tour=next]');
  const before=await p.evaluate(()=>JSON.stringify(DR.App.S.proj));
  await tap('#startGuide');await next();await tap('[data-tour=prev]');await next();await next();
  await p.waitForSelector('#orbitTools button');
  await tap('#orbitTools button');await tap('#orbitTools [aria-pressed]');
  assert.equal(await p.getAttribute('#cad3d','data-pan'),'true');
  await p.screenshot({path:out+'/guide'+width+'.png'});
  await next();await next();
  assert.equal(await p.evaluate(()=>JSON.stringify(DR.App.S.proj)),before);
  await tap('nav [href="#ajuda"]');
  await p.fill('#findTerm','diametro');
  assert.equal(await p.locator('#terms article').count(),2);
  await p.fill('#findTerm','CG');
  assert.equal(await p.locator('#terms article').count(),2);
  await p.fill('#findTerm','');
  assert.equal(await p.locator('#terms svg').count(),10);
  await tap('#replayGuide');await p.waitForSelector('#tour');await p.keyboard.press('Escape');
  assert(!await p.isVisible('#tour'));
  await tap('#library');assert.match(await p.innerText('#startGuide'),/Rever/i);
  await tap('[data-tpl=simples]');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);console.log('OK',width);await p.close();
 }
 }finally{await b.close()}
})();
