const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('fs'),out=process.argv[2]||'node_modules/ui_flight';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:process.env.CHROME_CHANNEL});
 try{
 for(const width of [390,1440]){
  const p=await b.newPage({viewport:{width,height:900}});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
  p.setDefaultTimeout(8000);
  await p.route(/fonts\.|supabase\.co/,r=>r.abort());
  await p.goto(require('url').pathToFileURL(require('path').resolve('index.html')).href);
  await p.click('[data-tpl=duck2]');await p.click('nav [href="#simulacao"]');
  const summary='#flightBody details:first-of-type summary';
  await p.click(summary);
  await p.fill('#simWind','4');await p.fill('#simDir','225');
  p.on('dialog',d=>d.accept(d.type()==='prompt'?'Brisa':undefined));
  await p.locator('#conditions button').first().click();
  await p.waitForSelector('#conditions option[value="0"]',{state:'attached'});
  await p.fill('#simWind','0');await p.selectOption('#conditions select','0');
  assert.equal(await p.inputValue('#simWind'),'4');
  await p.click('#flightBody form .primary');await p.click('#pinFlight');
  for(let i=1;i<=17;i++)await p.selectOption('#flightAxis',String(i));
  await p.click('#pathMode');
  assert(await p.isVisible('#path3'));
  assert.equal(await p.locator('[data-instant]').count(),7);
  for(const btn of await p.locator('[data-instant]').all())await btn.click();
  await p.locator('#path3').scrollIntoViewIfNeeded();
  const box=await p.locator('#path3').boundingBox();
  const img=()=>p.$eval('#path3',c=>c.toDataURL());
  const initial=await img();
  await p.mouse.move(box.x+60,box.y+50);await p.mouse.down();await p.mouse.move(box.x+120,box.y+65);await p.mouse.up();
  assert.notEqual(await img(),initial);
  await p.screenshot({path:out+'/'+width+'.png'});
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const [download]=await Promise.all([p.waitForEvent('download'),p.click('#pngFlight')]);
  assert(download.suggestedFilename().endsWith('3D.png'));
  await p.pdf({path:out+'/'+width+'.pdf'});
  await p.click('#chartMode');await p.click(summary);
  await p.selectOption('#conditions select','0');await p.locator('#conditions button').last().click();
  assert.equal(await p.locator('#conditions option').count(),1);
  assert.deepEqual(errors,[]);console.log('OK',width);await p.close();
 }
 }finally{await b.close()}
})();
