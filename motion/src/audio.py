import numpy as np
from scipy.signal import butter,sosfilt,fftconvolve,lfilter
from scipy.io import wavfile
SR=48000;D=7.0;N=int(SR*D);t=np.arange(N)/SR
mix=np.zeros((N,2));wet=np.zeros((N,2))
R=np.random.default_rng(5)
bp=lambda x,a,b,o=2:sosfilt(butter(o,[a,b],'band',fs=SR,output='sos'),x)
lp=lambda x,f,o=2:sosfilt(butter(o,f,'low',fs=SR,output='sos'),x)
hp=lambda x,f,o=2:sosfilt(butter(o,f,'high',fs=SR,output='sos'),x)
def slow(n,f,seed):
    r=np.random.default_rng(seed);k=max(4,int(n/SR*f)+4);return np.interp(np.linspace(0,k-1,n),np.arange(k),r.standard_normal(k))
def add(x,t0,g=1,pan=0,send=.25):
    i=int(t0*SR);x=x[:N-i];l,r=np.cos((pan+1)*np.pi/4)*1.414,np.sin((pan+1)*np.pi/4)*1.414
    s=np.stack([x*l,x*r],1)*g;mix[i:i+len(x)]+=s;wet[i:i+len(x)]+=s*send
env=lambda n,pts:np.interp(np.arange(n)/SR,*zip(*pts))
def reson(x,F,B):   # time-varying two-pole resonator, block-wise coefficients
    y=np.zeros_like(x);zi=np.zeros(2);bl=240
    for i in range(0,len(x),bl):
        f=F[min(i,len(F)-1)];r=np.exp(-np.pi*B/SR);a=[1,-2*r*np.cos(2*np.pi*f/SR),r*r];g0=(1-r)*2*np.sin(2*np.pi*f/SR)*8
        y[i:i+bl],zi=lfilter([g0],a,x[i:i+bl],zi=zi)
    return y
def lion(dur,f0pts,ap,open_,seed,size=1.,rough=.6,growl=False):
    n=int(dur*SR);tt=np.arange(n)/SR
    f0=env(n,f0pts)*(1+.035*slow(n,14,seed)+.05*rough*slow(n,70,seed+1))
    ph=np.cumsum(f0)/SR
    # asymmetrical glottal pulse with irregular cycle strengths (gives the rasp)
    cyc=np.floor(ph).astype(int);r=np.random.default_rng(seed+2);st=1+rough*.75*r.standard_normal(cyc[-1]+2);st[1::2]*=1-.45*rough
    fr=ph%1;pul=np.where(fr<.62,np.sin(np.pi*fr/.62)**2,0);pul=np.gradient(pul)*SR/400*st[cyc]
    sub=np.sin(np.pi*ph)*.35
    nz=r.standard_normal(n);nz=bp(nz,180,5200)*(.25+1.0*np.where(fr<.6,np.sin(np.pi*fr/.6),0))*np.clip(st[cyc],.2,2.2)
    src=pul*1.0+sub*.25+nz*(.55 if not growl else .3)
    o=env(n,open_)      # mouth opening 0..1 moves the formants up
    y=0
    for a,b,B,g in[(230,440,110,1.),(560,950,160,1.25),(1250,1700,260,1.15),(2300,2700,420,.8),(3400,3800,650,.45)]:
        y=y+reson(src,(a+(b-a)*o)/size,B)*g
    y+=lp(src,170/size)*.5
    rms=lambda v:np.sqrt(np.mean(v**2))
    lo,md,hi=lp(y,420),bp(y,420,2200),hp(y,2200)   # rebalance so the rasp survives on small speakers
    m=(.35+.65*o)*(.62 if not growl else .55)
    y=lo+md*(rms(lo)/rms(md))*m*2.0+hi*(rms(lo)/rms(hi))*m*.6
    y/=rms(y)*3.2;e=env(n,ap)
    am=1+.28*rough*slow(n,34,seed+3);y=np.tanh(y*(1.2+2.4*e)*am)*e
    return hp(y,38)
# --- bed: low drone that opens up
f=np.array([36.7,55,73.4,110])
dr=sum(np.sin(2*np.pi*x*t*(1+d)+i)*g for i,x in enumerate(f) for d,g in((0,.5/(1+i*.5)),(.003,.3/(1+i*.5))))
dr*=np.interp(t,[0,.5,1.3,2.6,3.0,3.1,4.6,5.2,6.2,7],[0,.35,.5,.7,.25,.5,.35,.3,.18,0]);add(dr,0,.085,send=.2)
# --- ring being drawn: rising airy shimmer, circling L->R
n=int(1.1*SR);w=bp(R.standard_normal(n),900,5200)*env(n,[(0,0),(.75,1),(1.0,.5),(1.1,0)]);p=np.sin(np.arange(n)/n*2*np.pi)
for s,q in((0,-1),(1,1)):
    v=w*(1+q*p*.8)*.05;mix[int(.05*SR):int(.05*SR)+n,s]+=v;wet[int(.05*SR):int(.05*SR)+n,s]+=v*.6
def boom(f1,f2,d,dr,nz):
    n=int(d*SR);tt=np.arange(n)/SR;ph=np.cumsum(f2+(f1-f2)*np.exp(-tt*22))/SR
    x=np.sin(2*np.pi*ph)*np.exp(-tt*dr);x+=.35*np.sin(4*np.pi*ph)*np.exp(-tt*dr*1.6);x+=lp(R.standard_normal(n),900)*np.exp(-tt*38)*nz;return np.tanh(x*1.7)
add(boom(150,46,1.4,4.2,1.4),1.33,.52,send=.35)                      # L lands
n=int(1.6*SR);tt=np.arange(n)/SR;add(sum(np.sin(2*np.pi*f*tt)*np.exp(-tt*k)*g for f,k,g in((293.7,3,1),(587.9,4,.5),(811,5,.35),(1246,7,.2))),1.34,.055,send=.8)
# --- growl of two lions
add(lion(1.05,[(0,44),(.5,50),(1.05,62)],[(0,0),(.25,.55),(.85,.8),(1.05,.1)],[(0,0),(1.05,.12)],21,1.08,.8,True),2.05,.42,-.45,.3)
add(lion(.95,[(0,50),(.5,56),(.95,70)],[(0,0),(.3,.5),(.8,.8),(.95,.1)],[(0,0),(.95,.12)],33,.98,.8,True),2.15,.38,.45,.3)
# reverse swell into the roar
n=int(.55*SR);add(bp(R.standard_normal(n),200,3000)*(np.arange(n)/n)**3,2.5,.12,send=.4)
# --- THE ROAR
A=[(0,0),(.05,.75),(.16,1),(.75,.95),(1.1,.62),(1.45,.22),(1.8,0)]
O=[(0,.1),(.14,.85),(.6,1),(1.0,.7),(1.5,.15),(1.8,.05)]
F0=[(0,78),(.16,150),(.45,168),(.85,128),(1.3,74),(1.8,48)]
sc=lambda p,k:[(a,b*k) for a,b in p]
add(lion(1.8,F0,A,O,51,1.08,.75),3.03,.62,-.38,.42)
add(lion(1.8,sc(F0,1.13),A,O,64,.97,.75),3.075,.52,.38,.42)
add(lion(1.8,sc(F0,.5),A,O,78,1.28,.9),3.03,.36,0,.3)                 # chest layer
add(boom(120,38,1.8,2.6,1.2),3.04,.62,send=.4)
n=int(1.2*SR);tt=np.arange(n)/SR;add(bp(R.standard_normal(n),120,2400)*np.exp(-tt*4.5)*(1-np.exp(-tt*90)),3.05,.16,send=.6)
# --- banners unfurl
n=int(.75*SR);e=env(n,[(0,0),(.38,1),(.75,0)])**1.5
for pan in(-.7,.7):add(bp(R.standard_normal(n),500,4200)*e,4.38,.075,pan,.5)
add(boom(130,55,.9,6,.6),5.0,.26,send=.4)
# --- closing chord (D major, warm brass-like) + bell shimmer
def chord(fs,d,cut):
    n=int(d*SR);tt=np.arange(n)/SR;y=0
    for f in fs:
        for de in(-.0018,.0021):y=y+sum(np.sin(2*np.pi*f*(1+de)*k*tt+k*f)/k**1.5 for k in range(1,9))
    return lp(y,cut)/len(fs)
ch=chord([73.4,110,146.8,220,293.7,370],2.0,1500);n=len(ch);ch*=env(n,[(0,0),(.22,1),(.9,.8),(2.0,0)]);add(ch,5.0,.12,send=.6)
for k,(f,d) in enumerate([(1174.7,.0),(1480,.09),(1760,.18),(2349.3,.29)]):
    n=int(1.5*SR);tt=np.arange(n)/SR;add((np.sin(2*np.pi*f*tt)+.3*np.sin(2*np.pi*f*2.76*tt)*np.exp(-tt*9))*np.exp(-tt*4),5.1+d,.026,(-.5,.5,-.25,.25)[k],.9)
# hall
n=int(2.3*SR);tt=np.arange(n)/SR;out=mix.copy()
for s in(0,1):
    ir=np.random.default_rng(90+s).standard_normal(n)*np.exp(-tt*3.1);ir=lp(ir,4200,1);ir[:int(.018*SR)]=0;ir/=np.sqrt(np.sum(ir**2))
    out[:,s]+=fftconvolve(hp(wet[:,s],90),ir)[:N]*.75
out=hp(out.T,28).T
out*=np.interp(t,[0,.02,6.55,7],[0,1,1,0])[:,None]
out=np.tanh(out/np.abs(out).max()*1.75);out*=.89/np.abs(out).max()
wavfile.write('sound.wav',SR,(out*32767).astype(np.int16))
for a,b,l in((0,1,'ring'),(1.3,2,'L'),(2.05,3,'growl'),(3.05,4.3,'ROAR'),(4.4,5,'banner'),(5,6.2,'chord'),(6.6,7,'tail')):
    s=out[int(a*SR):int(b*SR)].mean(1);P=np.abs(np.fft.rfft(s))**2;f=np.fft.rfftfreq(len(s),1/SR);E=P.sum()
    print(f"{l:7s} rms {20*np.log10(np.sqrt(np.mean(s**2))+1e-9):6.1f} dB  <150Hz {P[f<150].sum()/E:.2f}  150-500 {P[(f>=150)&(f<500)].sum()/E:.2f} 500-3k {P[(f>=500)&(f<3000)].sum()/E:.2f} >3k {P[f>=3000].sum()/E:.3f}")
