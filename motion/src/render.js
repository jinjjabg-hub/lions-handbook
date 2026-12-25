// node render.js W H outdir fps [times,comma]
const {chromium}=require('playwright'),fs=require('fs');(async()=>{const[W,H,out,fps,times]=[+process.argv[2],+process.argv[3],process.argv[4],+process.argv[5],process.argv[6]];fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch();const p=await b.newPage({viewport:{width:W,height:H}});p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('file://'+__dirname+'/anim.html');await p.evaluate(([w,h,a])=>{window.APP=a;return init(w,h)},[W,H,!!process.env.APP]);
const ts=times?times.split(',').map(Number):Array.from({length:7*fps},(_,i)=>i/fps);const [k,n]=(process.argv[7]||'0/1').split('/').map(Number);
const s=Date.now();for(let i=k;i<ts.length;i+=n){const d=await p.evaluate(t=>{render(t);return c.toDataURL('image/jpeg',.97)},ts[i]);fs.writeFileSync(`${out}/${String(i).padStart(4,'0')}.jpg`,Buffer.from(d.split(',')[1],'base64'))}
console.log(ts.length,'frames',(Date.now()-s)/1000,'s');await b.close()})()
