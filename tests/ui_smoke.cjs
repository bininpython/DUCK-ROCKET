const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const out=process.argv[2]||'node_modules/studio-test';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL});
 try{
 for(const width of [1440,390]){
  const pg=await browser.newPage({viewport:{width,height:900}});
  pg.setDefaultTimeout(5500);
  const errors=[];
  pg.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
  await pg.route(/fonts\.|supabase\.co/,r=>r.abort());
  await pg.goto(require('url').pathToFileURL(path.resolve('index.html')).href);
  const click=s=>pg.locator(s).first().click(), tool=k=>click('[data-tool="'+k+'"]');
  await click('[data-tpl=simples]');
  await pg.waitForSelector('#coach');
  await pg.screenshot({path:out+'/'+width+'.png'});
  assert(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+width);
  await click('button[data-level=pro]');
  await click('[data-node=nose]');
  await tool('measure');
  assert.match(await pg.innerText('#contextHelp'),/mm/);
  await tool('lock');assert(await pg.$eval('#props',e=>e.inert));await tool('lock');
  await click('[data-vmode="3d"]');
  for(const k of ['explode','focus','fade','hide','reset'])await tool(k);
  await click('#cube');
  await pg.locator('#palette [data-add=mass]').dragTo(pg.locator('#vp'));
  await pg.waitForSelector('[data-node^="mass-"]');
  await pg.fill('#pname','Oficina '+width);await pg.waitForTimeout(650);
  await click('#library');await click('[data-star]');await click('[data-recent]');
  assert.equal(await pg.inputValue('#pname'),'Oficina '+width);
  await click('[href="#simulacao"]');
  await pg.waitForSelector('#flightChart');
  await click('#pinFlight');await click('#atEnd');await click('#atPeak');
  for(let n=1;n<=6;n++)await pg.selectOption('#flightAxis',String(n));
  await click('#v-simulacao details summary');await pg.fill('#simAlt','300');await click('#flightBody form button');
  await pg.pdf({path:out+'/report'+width+'.pdf'});
  if(width===1440){
    for(const k of ['json','svg','png','obj','3mf','stl','zip','pngFlight','xlsFlight','csvFlight']){
      await click('nav [href="#projeto"]');await click('#exports');
      const [d]=await Promise.all([pg.waitForEvent('download'),tool(k)]);
      await d.saveAs(out+'/'+k);assert(fs.statSync(out+'/'+k).size>50,k);console.log('OK',k);
    }
  }
  await click('nav [href="#projeto"]');await pg.reload();
  assert.equal(await pg.getAttribute('body','data-level'),'pro');
  await click('button[data-level=basic]');assert.deepEqual(errors,[]);
  console.log('OK',width);await pg.close();
 }
 }finally{await browser.close()}
})();
