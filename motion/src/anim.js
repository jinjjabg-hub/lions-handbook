const Y='#f8d21a',N='#1c3f7a',GOLD='#f0c040',CX=599,CY=577,DUR=7;
const P={};for(const k in PARTS)if(k!='ring')P[k]=new Path2D(PARTS[k]);
const poly=a=>{const p=new Path2D();a.forEach((q,i)=>i?p.lineTo(...q):p.moveTo(...q));p.closePath();return p};
const RI=PARTS.ring[0],RO=PARTS.ring[1];
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),pr=(t,a,b)=>clamp((t-a)/(b-a)),lerp=(a,b,k)=>a+(b-a)*k;
const eo=x=>1-Math.pow(1-x,3),eo5=x=>1-Math.pow(1-x,5),eio=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2,ei=x=>x*x*x;
const back=(x,s=1.4)=>1+(s+1)*Math.pow(x-1,3)+s*Math.pow(x-1,2);
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const wob=(t,s)=>Math.sin(t*61+s*3.1)*.5+Math.sin(t*97+s*7.7)*.3+Math.sin(t*143+s*1.3)*.2;
// timing
const T={ring:[.1,1.05],L:1.35,heads:[2,2.55],eye:2.62,roar:3.05,roarEnd:4.35,ban:[4.4,5.1],shine:[5.05,5.75],mv:[5.25,6.05],txt:5.6};
const pd=d=>new Path2D(d);
// mirror helper for the right side (x -> 1197-x)
const REG={
 L:{hinge:[297,662],mouth:[178,694],eye:[188,437],dir:Math.PI*.95,
  up:pd('M0 180L236 236C262 262 282 292 312 318C340 342 380 380 430 400L430 655L330 655L285 668L250 655L216 652L192 708L100 709L0 709Z'),
  jaw:pd('M60 709L192 708L216 695L285 668L330 655L430 655L430 740C360 770 320 775 290 795C258 820 235 856 200 856C185 856 170 850 150 835L60 835Z'),
  neck:pd('M216 640L420 640L420 740C390 760 350 762 325 762C290 752 240 735 222 700Z'),
  fill:poly([[118,672],[160,650],[222,640],[250,720],[205,770],[172,752],[150,705]])},
 R:{hinge:[897,668],mouth:[1016,704],eye:[1010,433],dir:Math.PI*.05,
  up:pd('M1200 180L962 236C936 262 916 292 886 318C858 342 818 380 768 400L768 655L868 655L912 672L950 660L972 665L1003 711L1100 713L1200 713Z'),
  jaw:pd('M1140 713L1003 711L974 700L912 672L868 655L768 655L768 740C838 770 878 780 908 800C940 826 963 866 998 866C1013 866 1028 858 1048 843L1140 843Z'),
  neck:pd('M974 640L778 640L778 740C808 760 848 762 873 762C908 752 958 738 975 705Z'),
  fill:poly([[1080,676],[1037,655],[972,645],[945,720],[990,775],[1027,762],[1045,710]])}};
let ZM,W,H,F,c,g,noise,EM,eg,parts;
function init(w,h){W=w;H=h;c=document.getElementById('c');c.width=W;c.height=H;g=c.getContext('2d');
 F=window.APP?{s0:1.02,s1:.72,s2:.72,y1:1080,y2:1080}:w>h?{s0:.95,s1:.74,s2:.56,y1:540,y2:384,ty:[812,894,982],fs:[86,42,29],gap:0}:{s0:1.02,s1:.75,s2:.80,y1:900,y2:760,ty:[1366,1466,1580],fs:[96,48,36]};
 EM=new OffscreenCanvas(W,H);eg=EM.getContext('2d');
 const n=new OffscreenCanvas(512,512),q=n.getContext('2d'),d=q.createImageData(512,512),r=rng(9);
 for(let i=0;i<d.data.length;i+=4){const v=r()*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255}q.putImageData(d,0,0);noise=n;
 return Promise.all(['800 40px P','700 40px P','500 40px P'].map(f=>document.fonts.load(f,'부산라'))).then(()=>document.fonts.ready)}
const ell=(x,e,d=0,a0=0,a1=Math.PI*2)=>{x.ellipse(e[0],e[1],e[2]+d,e[3]+d,0,a0,a1)};
function roarK(t){ // 0 closed,1 open(original); overshoot during roar
 if(t<T.roar)return 0;const a=back(pr(t,T.roar,T.roar+.2),1.6);const ov=.62*pr(t,T.roar,T.roar+.15)*(1-eio(pr(t,3.75,T.roarEnd)));return a+ov}
function head(x,t,S){const R=REG[S],m=S=='L'?1:-1;const p=pr(t,...T.heads);if(p<=0)return;
 const k=back(p,.9),o=roarK(t);
 const ant=Math.sin(Math.PI*pr(t,2.82,3.08))*1;          // anticipation: pull in
 const thr=eo(pr(t,T.roar,T.roar+.14))*(1-eio(pr(t,3.7,T.roarEnd))); // thrust
 const tr=thr*wob(t,m);
 x.save();
 x.translate(m*(lerp(215,0,k)+ant*16-thr*26)+tr*2.5,lerp(26,0,k)-thr*8+wob(t*1.1,m+4)*thr*2);
 x.translate(300*0+(m>0?330:868),620);x.rotate(m*(lerp(-.16,0,k)-ant*.045+thr*.075+tr*.006));x.translate(-(m>0?330:868),-620);
 // neck
 x.save();x.clip(R.neck);x.fillStyle=N;x.fill(P.sil,'evenodd');x.restore();
 // closed-mouth filler (lips together) vanishes as jaws part
 const cl=1-clamp(o*3);if(cl>0){x.save();x.globalAlpha=cl;x.fillStyle=N;x.fill(R.fill);x.restore()}
 // jaw
 x.save();x.translate(...R.hinge);x.rotate(m*(1-o)*.40);x.translate(-R.hinge[0],-R.hinge[1]);
 x.clip(R.jaw);x.fillStyle=N;x.fill(P.sil,'evenodd');x.fillStyle=Y;
 x.fill(S=='L'?P.headL:P.jawR,'evenodd');if(S=='L')x.fill(P.jawL,'evenodd');
 const ia=clamp((o-.3)*3);if(ia>0){x.globalAlpha=ia;x.fill(P['in'+S],'evenodd');x.globalAlpha=1}
 x.restore();
 // upper head
 x.save();x.clip(R.up);x.fillStyle=N;x.fill(P.sil,'evenodd');x.fillStyle=Y;x.fill(P['head'+S],'evenodd');x.restore();
 // eye glint
 const e=pr(t,T.eye,T.eye+.1)*(1-pr(t,T.eye+.22,T.eye+.55))+.75*thr;
 if(e>0){x.save();x.globalCompositeOperation='lighter';const [ex,ey]=R.eye;
  let q=x.createRadialGradient(ex,ey,0,ex,ey,70);q.addColorStop(0,`rgba(255,250,220,${e})`);q.addColorStop(.12,`rgba(255,190,30,${.7*e})`);q.addColorStop(1,'rgba(255,120,0,0)');x.fillStyle=q;x.fillRect(ex-70,ey-70,140,140);
  x.translate(ex,ey);x.scale(1,.035);q=x.createRadialGradient(0,0,0,0,0,120*e+1);q.addColorStop(0,`rgba(255,255,240,${e})`);q.addColorStop(1,'rgba(255,200,60,0)');x.fillStyle=q;x.fillRect(-130,-130,260,260);x.restore()}
 x.restore()}
function banner(x,t,k0){const p=eio(pr(t,...T.ban));if(p<=0)return;const top=k0=='top',a=(top?-Math.PI/2:Math.PI/2),w=p*1.25;
 x.save();x.beginPath();x.moveTo(CX,558);x.arc(CX,558,900,a-w,a+w);x.closePath();x.clip();
 const s=lerp(.93,1,eo(p));x.translate(CX,558);x.scale(s,s);x.translate(-CX,-558);
 x.save();x.clip(P.sil,'evenodd');x.strokeStyle=N;x.lineWidth=50;x.lineJoin='round';x.stroke(P[k0]);x.fillStyle=N;x.fill(P[k0]);x.restore();
 // letters stay navy: fill whole banner navy first, then yellow with holes
 x.fillStyle=N;x.save();x.clip(P.sil,'evenodd');x.beginPath();x.rect(250,top?60:800,700,top?240:300);x.clip();x.fill(P[k0]);x.restore();
 x.fillStyle=Y;x.fill(P[k0],'evenodd');x.restore();
 const e=Math.sin(Math.PI*pr(t,...T.ban));if(e>.01){x.save();x.globalCompositeOperation='lighter';for(const s of[-1,1]){const an=a+s*Math.min(w,1.02),r0=top?345:345,ex=CX+Math.cos(an)*r0*1.15,ey=558+Math.sin(an)*r0*1.18;
  const q=x.createRadialGradient(ex,ey,0,ex,ey,120);q.addColorStop(0,`rgba(255,240,180,${.9*e})`);q.addColorStop(.25,`rgba(255,200,60,${.4*e})`);q.addColorStop(1,'rgba(255,160,0,0)');x.fillStyle=q;x.fillRect(ex-120,ey-120,240,240)}x.restore()}}
function emblem(x,t){
 head(x,t,'L');head(x,t,'R');
 if(t>T.ban[1]){x.globalAlpha=pr(t,T.ban[1],T.ban[1]+.05);x.fillStyle=N;x.fill(P.sil,'evenodd');x.globalAlpha=1;
  if(t>T.ban[1]+.05){x.fillStyle=Y;for(const k of['headL','headR','jawL','jawR','inL','inR'])x.fill(P[k],'evenodd')}else{head(x,t,'L');head(x,t,'R')}}
 // disc
 const d=eo(pr(t,.75,1.25));if(d>0){x.globalAlpha=d;x.fillStyle=N;x.beginPath();ell(x,RO,24);x.fill();x.globalAlpha=1}
 banner(x,t,'top');banner(x,t,'bot');
 // ring
 const rp=eio(pr(t,...T.ring));if(rp>0){const a0=-Math.PI/2,a1=a0+rp*Math.PI*2;const thick=lerp(.25,1,eo(pr(t,.7,1.2)));
  x.save();x.strokeStyle=Y;x.lineWidth=(RO[2]-RI[2])*thick;x.lineCap=rp<1?'round':'butt';x.beginPath();x.ellipse(RO[0],RO[1],(RO[2]+RI[2])/2,(RO[3]+RI[3])/2,0,a0,a1);x.stroke();
  const e=(1-pr(t,1.0,1.4));if(e>0){x.globalCompositeOperation='lighter';x.shadowColor='#ffb820';x.shadowBlur=40;x.globalAlpha=.55*e;x.stroke();x.shadowBlur=0;
   const ex=RO[0]+Math.cos(a1)*(RO[2]-12),ey=RO[1]+Math.sin(a1)*(RO[3]-12),r=110;const q=x.createRadialGradient(ex,ey,0,ex,ey,r);q.addColorStop(0,'#fff');q.addColorStop(.12,'rgba(255,225,130,.9)');q.addColorStop(1,'rgba(255,160,0,0)');x.globalAlpha=e;x.fillStyle=q;x.fillRect(ex-r,ey-r,2*r,2*r)}x.restore()}
 // L
 const lp=pr(t,1.02,T.L);if(lp>0){const s=lerp(2.1,1,ei(lp))*(1+.05*Math.exp(-(Math.max(0,t-T.L))*14)*Math.sin((t-T.L)*50)*(t>T.L));
  x.save();x.translate(CX+10,549);x.scale(s,s);x.translate(-CX-10,-549);x.globalAlpha=eo(lp);if(lp<1)x.filter=`blur(${(1-lp)*9}px)`;x.fillStyle=Y;x.fill(P.L);x.restore()}
}
// particles
function parts0(){const r=rng(77),a=[];for(let i=0;i<150;i++)a.push({k:'dust',x:r(),y:r(),z:.3+r()*.9,ph:r()*6.28,sp:.3+r()});
 for(let i=0;i<110;i++){const an=r()*6.283;a.push({k:'hit',t0:T.L,life:.4+r()*.8,x:CX+Math.cos(an)*290,y:558+Math.sin(an)*296,vx:Math.cos(an)*(150+r()*650),vy:Math.sin(an)*(150+r()*650),z:.5+r()*1.3})}
 for(let i=0;i<380;i++){const S=i%2?'L':'R',R=REG[S],an=R.dir+(r()-.5)*1.25,v=450+r()*r()*2300;a.push({k:'roar',t0:T.roar+.04+r()*.8,life:.5+r()*1.1,x:R.mouth[0],y:R.mouth[1]+(r()-.5)*40,vx:Math.cos(an)*v,vy:Math.sin(an)*v,z:.5+r()*1.7})}
 for(let i=0;i<260;i++){const an=r()*6.283,v=500+r()*1500;a.push({k:'ring',t0:T.roar+.05+r()*.06,life:.6+r()*1.0,x:CX+Math.cos(an)*300,y:558+Math.sin(an)*300,vx:Math.cos(an)*v,vy:Math.sin(an)*v,z:.4+r()*1.2})}
 return a}
const PT=parts0();
let GL;function glow(){if(GL)return GL;GL=new OffscreenCanvas(64,64);const x=GL.getContext('2d'),q=x.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'rgba(255,190,50,1)');q.addColorStop(.3,'rgba(255,165,25,.35)');q.addColorStop(1,'rgba(255,140,0,0)');x.fillStyle=q;x.fillRect(0,0,64,64);return GL}
function particles(t,cam,front){g.save();const u=Math.min(W,H)/1080,sp=glow();
 for(const p of PT){if((p.k=='roar')!=front)continue;let x,y,a,r=p.z*2.2*u,vx=0,vy=0;
  if(p.k=='dust'){x=((p.x+Math.sin(t*.3*p.sp+p.ph)*.012)%1)*W;y=((p.y-t*.018*p.sp*p.z+1)%1)*H;a=(.16+.2*Math.sin(t*1.7*p.sp+p.ph)**2)*pr(t,.2,1.6)*p.z;a*=1+1.6*Math.exp(-Math.max(0,t-T.roar)*1.4)*(t>T.roar);r=p.z*1.7*u}
  else{const d=t-p.t0;if(d<0||d>p.life)continue;const k=2.6,q=(1-Math.exp(-k*d))/k,X=p.x+p.vx*q,Yy=p.y+p.vy*q+70*d*d,e=Math.exp(-k*d);vx=p.vx*e*.02*cam.s;vy=(p.vy*e*.02+140*d*.02)*cam.s;
   x=cam.x+(X-CX)*cam.s;y=cam.y+(Yy-CY)*cam.s;a=(1-d/p.life)**1.3*(front?clamp(d/.07):1)}
  a=clamp(a);g.globalCompositeOperation='lighter';g.globalAlpha=a*.55;const R=r*5;g.drawImage(sp,x-R,y-R,2*R,2*R);
  g.globalCompositeOperation='source-over';g.globalAlpha=a;g.fillStyle=g.strokeStyle='#ffdf7a';
  if(Math.hypot(vx,vy)>2){g.lineWidth=r*1.3;g.lineCap='round';g.beginPath();g.moveTo(x-vx,y-vy);g.lineTo(x,y);g.stroke()}else{g.beginPath();g.arc(x,y,r,0,7);g.fill()}}
 g.restore()}
function rays(t,cam){const a=.05*pr(t,1.2,2)+.5*pr(t,T.roar,T.roar+.1)*(1-eio(pr(t,3.7,4.6)))+.10*pr(t,4.6,5.4);if(a<=0)return;
 g.save();g.globalCompositeOperation='lighter';g.globalAlpha=a;const R=Math.hypot(W,H)*.62;const l=RAY(t);g.translate(cam.x,cam.y);g.drawImage(l,-R,-R,2*R,2*R);g.restore()}
let rc;function RAY(t){rc=rc||new OffscreenCanvas(720,720);const x=rc.getContext('2d');x.globalCompositeOperation='source-over';x.clearRect(0,0,720,720);
 for(const[seed,sp]of[[3,.05],[8,-.035]]){const r=rng(seed),q=x.createConicGradient(t*sp*2,360,360);const n=44;for(let i=0;i<n;i++){const v=i%2?0:.25+.6*r();q.addColorStop(clamp((i+(i%2?0:r()*.5))/n),`rgba(255,158,14,${v})`)}q.addColorStop(1,'rgba(255,158,14,.5)');x.globalAlpha=.6;x.fillStyle=q;x.fillRect(0,0,720,720)}
 x.globalAlpha=1;x.globalCompositeOperation='destination-in';const m=x.createRadialGradient(360,360,60,360,360,360);m.addColorStop(0,'rgba(0,0,0,1)');m.addColorStop(.45,'rgba(0,0,0,.45)');m.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=m;x.fillRect(0,0,720,720);return rc}
function shock(t,cam){g.save();g.globalCompositeOperation='lighter';
 for(const[t0,amp,sp,R0]of[[T.L,.35,900,280],[T.roar+.03,1,2100,300],[T.roar+.2,.6,1800,300],[T.roar+.42,.45,1600,300],[T.roar+.68,.3,1500,300]]){const d=t-t0;if(d<0||d>1)continue;
  const r=(R0+sp*(1-Math.exp(-1.7*d))/1.7*1.25)*cam.s,a=amp*Math.pow(1-d,2.2),w=(50+190*d)*cam.s;const q=g.createRadialGradient(cam.x,cam.y,Math.max(0,r-w),cam.x,cam.y,r+w*.25);
  q.addColorStop(0,'rgba(255,170,30,0)');q.addColorStop(.62,`rgba(255,150,14,${.28*a})`);q.addColorStop(.8,`rgba(255,238,170,${.95*a})`);q.addColorStop(.86,`rgba(255,170,30,${.4*a})`);q.addColorStop(1,'rgba(255,170,30,0)');g.fillStyle=q;g.fillRect(0,0,W,H)}
 // directional sound arcs from both mouths
 for(const S of['L','R']){const R=REG[S];for(let i=0;i<9;i++){const d=t-(T.roar+.02+i*.11);if(d<0||d>.6)continue;const p=d/.6,r=(50+780*eo(p))*cam.s,a=(1-p)**1.6*.75*(1-i*.06);
  const x=cam.x+(R.mouth[0]-CX)*cam.s,y=cam.y+(R.mouth[1]-CY)*cam.s;g.strokeStyle='#ffd35a';g.lineCap='round';for(const[lw,aa]of[[16,.18],[5,.9]]){g.globalAlpha=a*aa;g.lineWidth=lw*cam.s*(1-.5*p);g.beginPath();g.arc(x,y,r,R.dir-.55,R.dir+.55);g.stroke()}}}
 g.restore()}
function shine(t,cam){const p=pr(t,...T.shine);if(p<=0||p>=1)return;eg.save();eg.setTransform(1,0,0,1,0,0);eg.globalCompositeOperation='source-atop';
 const x=lerp(cam.x-900*cam.s,cam.x+900*cam.s,eio(p)),w=150*cam.s;eg.translate(x,cam.y);eg.rotate(.35);const q=eg.createLinearGradient(-w,0,w,0);q.addColorStop(0,'rgba(255,255,255,0)');q.addColorStop(.5,'rgba(255,252,225,.85)');q.addColorStop(1,'rgba(255,255,255,0)');eg.fillStyle=q;eg.fillRect(-w,-1500,2*w,3000);eg.restore()}
function text(t){const[y1,y2,y3]=F.ty,[f1,f2,f3]=F.fs;g.save();g.textAlign='center';g.textBaseline='alphabetic';
 // main title: letters rise in
 const s='부산라이온스클럽';g.font=`800 ${f1}px P`;g.letterSpacing='0px';const sp=f1*.05,ws=[...s].map(ch=>g.measureText(ch).width+sp);let x=W/2-(ws.reduce((a,b)=>a+b)-sp)/2;
 [...s].forEach((ch,i)=>{const p=eo(pr(t,T.txt+i*.035,T.txt+i*.035+.4));g.globalAlpha=p;g.fillStyle='#fff';g.fillText(ch,x+(ws[i]-sp)/2,y1+(1-p)*f1*.45);x+=ws[i]});
 let p=eo(pr(t,T.txt+.3,T.txt+.7));g.globalAlpha=p;g.font=`700 ${f2}px P`;const a='제67대',b='2026 – 2027',wa=g.measureText(a).width,wb=g.measureText(b).width,gp=f2*1.3,tw=wa+wb+gp;let x0=W/2-tw/2;const yy=y2+(1-p)*14;
 g.textAlign='left';g.fillStyle=GOLD;g.fillText(a,x0,yy);g.beginPath();g.arc(x0+wa+gp/2,yy-f2*.34,f2*.1,0,7);g.fill();g.fillStyle='#fff';g.fillText(b,x0+wa+gp,yy);
 p=eo(pr(t,T.txt+.45,T.txt+.9));g.globalAlpha=p;g.textAlign='center';g.font=`500 ${f3}px P`;const ls=lerp(.9,.5,p)*f3;g.letterSpacing=ls+'px';g.fillStyle='#f7e6ad';g.fillText('WE  SERVE',W/2+ls/2,y3);
 const tw3=g.measureText('WE  SERVE').width;g.letterSpacing='0px';g.fillStyle=GOLD;g.globalAlpha=p*.7;for(const s of[-1,1]){const L=70*p*f3/26;g.fillRect(s<0?W/2-tw3/2-24-L:W/2+tw3/2+24,y3-f3*.36,L,1.5)}
 g.restore()}
function render(t){
 // camera
 const push=eio(pr(t,2.55,3.05))*(1-eio(pr(t,4.4,5.2))),punch=eo(pr(t,T.roar,T.roar+.12))*(1-eio(pr(t,3.6,4.4)));
 const s=lerp(lerp(F.s0,F.s1,eio(pr(t,1.9,2.6)))*(1+.03*push)*(1+.055*punch),F.s2,eio(pr(t,...T.mv)));
 const sh=11*Math.exp(-Math.max(0,t-T.roar-.03)*7)*(t>T.roar+.03&&t<T.roar+.4)+5*Math.exp(-Math.max(0,t-T.L)*14)*(t>T.L&&t<T.L+.25);
 const u=Math.min(W,H)/1080,cam={x:W/2+wob(t*1.3,1)*sh*u,y:lerp(F.y1,F.y2,eio(pr(t,...T.mv)))+wob(t*1.3,5)*sh*u,s};
 // background
 const flash=pr(t,T.roar,T.roar+.06)*Math.exp(-Math.max(0,t-T.roar-.06)*4);const lit=.25+.75*pr(t,.3,1.6);
 g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';g.fillStyle='#060e1f';g.fillRect(0,0,W,H);
 let q=g.createRadialGradient(cam.x,cam.y,0,cam.x,cam.y,Math.hypot(W,H)*.6);q.addColorStop(0,'#16315f');q.addColorStop(.45,'#0d1f3d');q.addColorStop(1,'#060e1f');g.globalAlpha=lit;g.fillStyle=q;g.fillRect(0,0,W,H);g.globalAlpha=1;
 rays(t,cam);
 // halo behind the mark so the navy outline reads
 const hl=.30*pr(t,.8,1.8)+.6*punch+.10*pr(t,4.5,5.3);g.save();g.globalCompositeOperation='lighter';q=g.createRadialGradient(cam.x,cam.y,250*cam.s,cam.x,cam.y,900*cam.s);q.addColorStop(0,`rgba(255,160,24,${.55*hl})`);q.addColorStop(.35,`rgba(225,128,16,${.33*hl})`);q.addColorStop(1,'rgba(200,100,0,0)');g.fillStyle=q;g.fillRect(0,0,W,H);g.restore();
 shock(t,cam);
 // emblem on its own layer
 eg.setTransform(1,0,0,1,0,0);eg.globalAlpha=1;eg.globalCompositeOperation='source-over';eg.clearRect(0,0,W,H);eg.setTransform(cam.s,0,0,cam.s,cam.x-CX*cam.s,cam.y-CY*cam.s);emblem(eg,t);shine(t,cam);
 if(flash>.01){g.save();g.globalCompositeOperation='lighter';g.fillStyle=`rgba(255,150,20,${.15*flash})`;g.fillRect(0,0,W,H);g.restore()}
 particles(t,cam,false);
 const zb=pr(t,T.roar,T.roar+.05)*Math.exp(-Math.max(0,t-T.roar-.05)*5.5);if(zb>.02){ZM=ZM||new OffscreenCanvas(W,H);const z=ZM.getContext('2d');z.globalCompositeOperation='copy';z.drawImage(EM,0,0);z.globalCompositeOperation='source-atop';z.fillStyle='rgba(255,140,10,.85)';z.fillRect(0,0,W,H);
  g.save();g.globalCompositeOperation='lighter';const n=36;for(let i=1;i<=n;i++){const k=1+i*.0085*zb;g.globalAlpha=.06*zb*(1-i/(n+2));g.setTransform(k,0,0,k,cam.x*(1-k),cam.y*(1-k));g.drawImage(ZM,0,0)}g.restore()}
 g.save();g.shadowColor='rgba(0,0,0,.45)';g.shadowBlur=40*cam.s;g.shadowOffsetY=10*cam.s;g.drawImage(EM,0,0);g.restore();
 particles(t,cam,true);
 if(t>T.txt&&!window.APP)text(t);
 // grain against banding
 g.save();g.globalCompositeOperation='overlay';g.globalAlpha=window.APP?.02:.05;const f=Math.round(t*60),ox=(f*173)%512,oy=(f*311)%512;for(let y=-oy;y<H;y+=512)for(let x=-ox;x<W;x+=512)g.drawImage(noise,x,y);g.restore();
 const fi=1-pr(t,0,.25);if(fi>0){g.fillStyle=`rgba(3,7,16,${fi})`;g.fillRect(0,0,W,H)}
}
