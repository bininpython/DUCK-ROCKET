const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({channel:process.env.CHROME_CHANNEL});
 try{
 const p=await b.newPage({viewport:{width:1366,height:850}});
 await p.route(/fonts\.|supabase\.co/,r=>r.abort());
 await p.goto(require('url').pathToFileURL(require('path').resolve('index.html')).href);
 await p.click('[data-tpl=duck2]');await p.click('[data-vmode="3d"]');
 console.log(await p.evaluate(()=>{
   const original=DR.Asm.build;let builds=0;
   DR.Asm.build=(...args)=>{builds++;return original(...args)};
   const times=[];
   for(let i=0;i<40;i++){
    const start=performance.now();
    DR.Builder.select(DR.App.S,i%2?'nose':'tube-0');
    times.push(performance.now()-start);
   }
   times.sort((a,b)=>a-b);
   return {builds,medianMs:times[20],p95Ms:times[37]};
 }));
 }finally{await b.close()}
})();
