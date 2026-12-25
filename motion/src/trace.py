import numpy as np, cv2, json, potrace
from PIL import Image
S=6; K=2/S
im=np.array(Image.open('../../photo/lions_symbol.png').convert('RGB').crop((460,60,1060,640))).astype(np.float32)
big=cv2.resize(im,None,fx=S,fy=S,interpolation=cv2.INTER_LANCZOS4); big=cv2.GaussianBlur(big,(0,0),1.9)
R,G,B=big[...,0],big[...,1],big[...,2]
Y=.3*R+.59*G+.11*B
yel=(Y>122)
ff=((B>=135)&(Y>140)).astype(np.uint8); nn,ll,ss,_=cv2.connectedComponentsWithStats(ff); sil=ll!=(1+np.argmax(ss[1:,4])); 
n,l,st,_=cv2.connectedComponentsWithStats(sil.astype(np.uint8)); sil=l==1+np.argmax(st[1:,4]); yel&=cv2.erode(sil.astype(np.uint8),np.ones((3,3)),iterations=9)>0
H,W=yel.shape
def path(m,turd=40,am=0.9):
    p=potrace.Bitmap(Image.fromarray(np.where(m,0,255).astype(np.uint8))).trace(turdsize=turd,alphamax=am,opttolerance=0.5)
    f=lambda q:f"{q.x*K:.2f} {q.y*K:.2f}"; d=''
    for c in p:
        d+='M'+f(c.start_point)
        for g in c.segments: d+=('L'+f(g.c)+'L'+f(g.end_point)) if g.is_corner else ('C'+f(g.c1)+' '+f(g.c2)+' '+f(g.end_point))
        d+='Z'
    return d
n,l,st,_=cv2.connectedComponentsWithStats(yel.astype(np.uint8),connectivity=4)
g={k:np.zeros_like(yel) for k in['L','top','bot','headL','headR','jawL','jawR','inL','inR']}
ringm=None
for i in range(1,n):
    if st[i,4]<250: continue
    x,y,w,h=[v*K for v in st[i,:4]]; cx,cy=x+w/2,y+h/2; m=l==i
    if w>500 and h>500: ringm=m; continue
    if cy<330 and 230<x and x+w<965: k='top'
    elif cy>860 and x>230: k='bot'
    elif w>200 and h>300 and x>400 and x<600: k='L'
    else:
        side='L' if cx<600 else 'R'
        # tongue, lower fang, jaw line => jaw ; upper fang & rest => head
        k=('in' if (w<60 and 694<cy<765 and y>655) else 'jaw' if cy>694 else 'head')+side
    g[k]|=m
# ring ellipses
cs,_=cv2.findContours(ringm.astype(np.uint8),cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE)
el=[cv2.fitEllipse(c) for c in sorted(cs,key=len)[-2:]]
ring=[[e[0][0]*K,e[0][1]*K,e[1][0]*K/2,e[1][1]*K/2,e[2]] for e in el]; print('ring',ring)
# clean ® disc: fill the damaged glyph, redrawn as vectors later
rc=(599,1063)
yy,xx=np.mgrid[0:H,0:W]; d2=(xx*K-rc[0])**2+(yy*K-rc[1])**2

out={k:path(m) for k,m in g.items()}; out['sil']=path(sil); out['ring']=ring
json.dump(out,open('parts.json','w')); print({k:len(v) for k,v in out.items()})
cv2.imwrite('reg.png',cv2.resize(cv2.cvtColor(np.clip(big[3000:3400,1550:2050],0,255).astype(np.uint8),cv2.COLOR_RGB2BGR),None,fx=2,fy=2))
