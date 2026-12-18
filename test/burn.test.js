const assert=require('assert'),fs=require('fs'),path=require('path');
require('../lib/core.js');require('../lib/impose.js');require('../lib/tools.js');require('../lib/burn.js');
const KT=globalThis.KT,out=path.join(__dirname,'out');
const png=Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR4nGP8z8Dwn4EIwESMolGFpAMAbVECA9WZ2wEAAAAASUVORK5CYII=','base64'));
(async()=>{
  let b=await KT.sample({count:4,size:'A5'}); b=await KT.pageTool(b,{action:'rotate',pages:'2',deg:90}); b=await KT.pageTool(b,{action:'rotate',pages:'3',deg:180}); b=await KT.pageTool(b,{action:'rotate',pages:'4',deg:270});
  const objs=[{t:'white',x:20,y:20,w:150,h:30},{t:'text',x:22,y:22,w:150,h:30,text:'Teks BARU edit\nbaris kedua',size:12,color:'#cc0000',bold:true,underline:true},{t:'rect',x:60,y:100,w:80,h:50,fill:'#ffee00',opacity:.5,stroke:'#000000'},{t:'hl',x:20,y:200,w:100,h:14,fill:'#ffff00'},{t:'line',x1:20,y1:300,x2:200,y2:340,color:'#0000ff',width:2},{t:'img',x:100,y:250,w:60,h:30,mime:'image/png',data:png}];
  const r=await KT.burn(b,{0:objs,1:objs,2:objs,3:objs});fs.writeFileSync(path.join(out,'burn.pdf'),r);
  // pastikan underline menambah operasi garis pada halaman (stream tanpa underline lebih kecil)
  const a1=await KT.burn(b,{0:[{t:'text',x:22,y:22,text:'Garis bawah',size:14,color:'#000000',underline:false}]});
  const a2=await KT.burn(b,{0:[{t:'text',x:22,y:22,text:'Garis bawah',size:14,color:'#000000',underline:true}]});
  assert.ok(a2.length > a1.length, 'underline harus menggambar garis bawah pada PDF');
  console.log('burn ok',(await KT.info(r)).pages.length);
})().catch(e=>{console.error(e);process.exit(1)});
