const fs=require('node:fs'),assert=require('node:assert/strict');
const read=name=>fs.readFileSync((process.argv[2]||'node_modules/ui_smoke')+'/'+name);
function unpack(file){
 const b=read(file), files={};let i=0;
 while(b.readUInt32LE(i)===0x04034b50){
  const size=b.readUInt32LE(i+18),n=b.readUInt16LE(i+26),start=i+30+n+b.readUInt16LE(i+28);
  assert.equal(b.readUInt16LE(i+8),0);
  files[b.toString('utf8',i+30,i+30+n)]=b.subarray(start,start+size);i=start+size;
 }
 assert.equal(b.readUInt32LE(i),0x02014b50);return files;
}
const stl=read('stl'), count=stl.readUInt32LE(80);
assert.equal(stl.length,84+count*50);
const obj=read('obj').toString(), vertices=obj.match(/^v /gm).length;
const faces=obj.split('\n').filter(s=>s.startsWith('f '));assert.equal(faces.length,count);
const edges=new Map();
for(const line of faces){
 const ids=line.slice(2).split(' ').map(Number);
 assert(ids.every(id=>id>=1&&id<=vertices));
 for(let j=0;j<3;j++){
  const k=[ids[j],ids[(j+1)%3]].sort().join('-');edges.set(k,(edges.get(k)||0)+1);
 }
}
assert([...edges.values()].every(n=>n===2),'malha aberta ou não-manifold');
assert.equal(unpack('3mf')['3D/3dmodel.model'].toString().match(/<triangle /g).length,count);
assert(Object.keys(unpack('zip')).some(s=>s.endsWith('.stl')));
const rows=read('csvFlight').toString().split('\n');
assert(rows.every(r=>r.split(';').length===18));
assert.equal(unpack('xlsFlight')['xl/worksheets/sheet1.xml'].toString().match(/<row>/g).length,rows.length);
assert(JSON.parse(read('json')).stages.length);
for(const n of ['png','pngFlight'])assert.equal(read(n).readUInt32BE(0),0x89504e47);
assert(read('svg').toString().includes('<svg'));
for(const n of [390,1440])assert.equal(read('report'+n+'.pdf').toString('ascii',0,4),'%PDF');
console.log(count,'triângulos,',rows.length,'linhas, formatos OK');
