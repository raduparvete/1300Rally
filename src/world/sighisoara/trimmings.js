import {mix,noise} from '../core.js'
import {finish,shade} from './masonry.js'
import {unit} from './roofs.js'
import {facets,prism,revolve} from './shapes.js'

// Features that tell one house from the next: dormers, battlements, stepped
// gables, pilasters and the painted stag of the corner house.
export function dormers(o,fine,site){
  const {parts,style}=site,d=style.dormers
  if(!d)return
  for(const part of parts)for(const {edge:e} of part.faces){
    if(e.kind!=='eave'||e.length<3||!(e.front>.2||e.street))continue
    const slope=e.plane.slope,run=(part.ridge-e.plane.at)/slope,n=Array.isArray(d.n)?d.n.length:Math.min(d.n,Math.floor(e.length/((d.w??1.2)+.7)))
    for(let i=0;i<n;i++){
      const u=(Array.isArray(d.n)?d.n[i]:(i+.5)/n)*e.length
      dormer(o,fine,site,e,u,run*(d.at??.22),slope,d)
    }
  }
}
function dormer(o,fine,site,e,u,v0,slope,{kind='shed',w=1.2,h=.95,frame,tint,glow=0}){
  const {style,r}=site,y0=e.plane.at+slope*v0,a=w/2,at=[e.a[0],e.a[1]]
  const P=(t,y,v)=>[e.a[0]-e.nz*(u+t)-e.nx*v,y,e.a[1]+e.nx*(u+t)-e.nz*v]
  const n=[e.nx,0,e.nz],side=s=>[-e.nz*s,0,e.nx*s],wood=tint??0x5a3a26,skin=[[0,0],[1,0],[1,1],[0,1]],H={h:9,at}
  if(kind==='tri'){
    // Small peaked vents with a dark board behind.
    const back=h/slope
    o.face([P(-a,y0,v0),P(a,y0,v0),P(0,y0+h,v0)],n,[[0,0],[w,0],[a,h]],finish.smooth,0x15100c,H)
    for(const s of [-1,1]){
      const N=unit([side(s)[0]*h,a,side(s)[2]*h])
      o.face([P(s*(a+.13),y0-.06,v0-.14),P(0,y0+h+.12,v0-.14),P(0,y0+h+.12,v0+back+.12/slope)],N,[[0,0],[1,0],[1,1]],finish.scales,style.tiles,{...H,snow:.95})
    }
    return
  }
  // The little front wall with its window, and boarded cheeks.
  o.face([P(-a,y0-.1,v0),P(a,y0-.1,v0),P(a,y0+h,v0),P(-a,y0+h,v0)],n,[[0,0],[w,0],[w,h],[0,h]],kind==='hip'?finish.plaster:finish.planks,kind==='hip'?style.wall:shade(wood,.8),H)
  const b=a-.12,k0=y0+.1,k1=y0+h-.08
  o.joinery([P(b,k0,v0-.015),P(-b,k0,v0-.015),P(-b,k1,v0-.015),P(b,k1,v0-.015)],n,finish.casement,frame??style.frame,2*b,k1-k0,r(),glow||(r()<.22?.7:0),at)
  const flat=kind==='shed'?slope*.24:0,rear=h/(slope-flat)
  for(const s of [-1,1])o.face([P(s*a,y0,v0),P(s*a,y0+h,v0),P(s*a,y0+h+flat*rear,v0+rear)],side(s),[[0,0],[0,h],[rear,h]],kind==='hip'?finish.plaster:finish.planks,kind==='hip'?style.wall:shade(wood,.7),H)
  const over=.2,deep=.15,lies=k=>deep*(.75+.5*noise(k*3.1+site.style.seed*9,u))
  if(kind==='shed'){
    const N=unit([-e.nx*-flat,1,-e.nz*-flat]),y=v=>y0+h+flat*(v-v0),c=a+over,f=v0-over
    o.face([P(-c,y(f),f),P(c,y(f),f),P(c,y(f)+.08,f),P(-c,y(f)+.08,f)],n,skin,finish.planks,wood,H)
    o.face([P(-c,y(f),f),P(c,y(f),f),P(c,y(v0),v0),P(-c,y(v0),v0)],[0,-1,0],skin,finish.planks,shade(wood,.5),H)
    const m=6,rows=[[0,.05],[-.03,.6],[.08,1],[.55,1],[1,.8]].map(([q,k])=>Array.from({length:m+1},(_,i)=>{
      const v=mix(f,v0+rear,q),t=mix(-c,c,i/m),s=1-.42*Math.abs(i/m*2-1)**5
      return P(t*(q<.02&&k<.7?1.01:1),y(v)+.08+lies(i)*k*s,v)
    }))
    o.sheet(rows,[0,1,0],finish.snow,0xffffff,{h:9,at})
    for(const s of [-1,1])o.face([P(s*c,y(f),f),P(s*c,y(v0+rear),v0+rear),P(s*c,y(v0+rear)+.14,v0+rear),P(s*c,y(f)+.14,f)],side(s),skin,finish.snow,0xffffff,H)
    return
  }
  // A ridge that runs back into the roof, hipped or gabled at the front.
  const rise=a*(kind==='hip'?1.05:1.15),c=a+over,f=v0-over,top=y0+h+rise,eave=y0+h-.06,ridge=(h+rise)/slope,hip=kind==='hip'?c*.86:0
  if(!hip)o.face([P(-a,y0+h,v0),P(a,y0+h,v0),P(0,top-.05,v0)],n,[[0,0],[w,0],[a,rise]],finish.plaster,style.wall,H)
  for(const [lift,skinKind,tone,snow] of [[0,finish.scales,style.tiles,.5],[deep,finish.snow,0xffffff,0]]){
    const q=lift?.94:1,A=s=>P(s*c*q,eave+lift,f+(lift?.05:0)),B=s=>P(s*c*q,eave+lift,v0+h/slope+lift/slope),R0=P(0,top+lift,f+hip+(lift?.03:0)),R1=P(0,top+lift,v0+ridge+lift/slope)
    for(const s of [-1,1]){
      const N=unit([side(s)[0]*rise,c,side(s)[2]*rise])
      o.face([A(s),R0,R1,B(s)],N,[[0,0],[1,1.4],[2.4,1.4],[1.6,0]],skinKind,tone,{...H,snow})
      if(lift)o.face([A(s),B(s),P(s*c,eave,v0+h/slope),P(s*c,eave,f)],side(s),skin,finish.snow,0xffffff,H)
    }
    if(hip)o.face([A(-1),A(1),R0],unit([e.nx*rise,hip,e.nz*rise]),[[0,0],[2*c,0],[c,1.5]],skinKind,tone,{...H,snow})
    if(lift)o.face([A(-1),A(1),P(c,eave,f),P(-c,eave,f)],n,skin,finish.snow,0xffffff,H)
  }
}

// Low curved windows that lift the tiles like half-open eyes.
export function eyelids(o,site){
  const {parts,style,r}=site
  if(!(style.eyelids>0))return
  for(const part of parts)for(const {edge:e} of part.faces){
    if(e.kind!=='eave'||e.length<5||part.ridge-e.plane.at<2.6||!(e.front>.2||e.street)||r()>style.eyelids)continue
    const n=style.eyes??Math.max(1,Math.min(4,Math.floor(e.length/4.6))),slope=e.plane.slope,v=(part.ridge-e.plane.at)/slope*(style.eyeAt??.36)
    for(let i=0;i<n;i++){
      const u=e.length*(i+.5)/n,k=style.eyeSize??1,W=1.35*k,H=.5*k,m=12,front=[],back=[],crest=[]
      const P=(t,y,inside)=>[e.a[0]-e.nz*t-e.nx*inside,y,e.a[1]+e.nx*t-e.nz*inside],y0=e.plane.at+slope*v
      for(let j=0;j<=m;j++){
        const t=j/m*2-1,h=H*(.5+.5*Math.cos(Math.PI*t))**1.15
        front.push(P(u+t*W,y0+h+.02,v-.1))
        crest.push(P(u+t*W,y0+h+.13,v-.14))
        back.push(P(u+t*W,y0+h+.15,v+(h+.12)/slope))
      }
      const face=[P(u-W,y0-.05,v),...front.map((p,j)=>P(u+(j/m*2-1)*W,p[1]-.04,v)),P(u+W,y0-.05,v)]
      o.face(face,[e.nx,0,e.nz],face.map((p,j)=>[j*.2,p[1]]),finish.smooth,0x17110d,{h:8,decay:0})
      const w2=.56*k,h2=H*.62,q=[P(u+w2,y0+.02,v-.02),P(u-w2,y0+.02,v-.02),P(u-w2,y0+h2,v-.02),P(u+w2,y0+h2,v-.02)]
      o.joinery(q,[e.nx,0,e.nz],finish.shutter,0x2a1c13,w2*2,h2,.4,0)
      o.sheet([front,crest],[e.nx*.6,.7,e.nz*.6],finish.snow,0xffffff,{h:8})
      o.sheet([crest,back],[0,1,0],finish.snow,0xffffff,{h:8})
    }
  }
}

// A corbel table of small arches under a battlemented parapet.
export function battlements(o,wall,eave,tint){
  const L=wall.length,n=Math.max(2,Math.round(L/.62)),p=L/n
  for(let i=0;i<n;i++){
    const u=p*i
    wall.shape([[u,eave-.62],[u+p*.14,eave-.62],[u+p*.14,eave+.02],[u,eave+.02]],.16,finish.smooth,tint)
    wall.shape([[u+p*.86,eave-.62],[u+p,eave-.62],[u+p,eave+.02],[u+p*.86,eave+.02]],.16,finish.smooth,tint)
    wall.shape([[u+p*.14,eave-.3],[u+p*.3,eave-.14],[u+p*.3,eave+.02],[u+p*.14,eave+.02]],.16,finish.smooth,tint)
    wall.shape([[u+p*.3,eave-.14],[u+p*.5,eave-.08],[u+p*.7,eave-.14],[u+p*.7,eave+.02],[u+p*.3,eave+.02]],.16,finish.smooth,tint)
    wall.shape([[u+p*.7,eave-.14],[u+p*.86,eave-.3],[u+p*.86,eave+.02],[u+p*.7,eave+.02]],.16,finish.smooth,tint)
  }
  wall.bar(-.16,L+.16,eave+.02,eave+.62,-.26,.18,finish.plaster,tint,{snow:1,fine:false})
  const m=Math.max(2,Math.round(L/1.24)),q=L/m
  for(let i=0;i<m;i++)wall.bar(q*(i+.2),q*(i+.8),eave+.62,eave+1.2,-.26,.18,finish.plaster,tint,{snow:1,fine:false,under:false})
}

// Tall neo-Gothic gables with pinnacles that stand up over the street front.
export function gablets(o,wall,eave,{n=2,w=4.2,h=5.2,tint,trim}){
  const L=wall.length
  for(let i=0;i<n;i++){
    const u=L*(i+.5)/n,a=Math.min(w,L/n-.3)/2,f=eave-.2
    wall.shape([[u-a,f],[u+a,f],[u+a*.78,f+h*.42],[u+a*.18,f+h],[u-a*.18,f+h],[u-a*.78,f+h*.42]],.14,finish.plaster,tint,{decay:.08})
    o.face([[u-a,f],[u+a,f],[u+a*.78,f+h*.42],[u+a*.18,f+h],[u-a*.18,f+h],[u-a*.78,f+h*.42]].map(([p,q])=>wall.at(p,q,-.28)),[-wall.nx,0,-wall.nz],[[0,0],[1,0],[1,1],[1,1],[0,1],[0,1]],finish.plaster,tint,{h:9})
    for(const s of [-1,1])for(const [p,q] of [[[a,0],[a*.78,.42]],[[a*.78,.42],[a*.18,1]]]){
      const A=wall.at(u+s*p[0],f+h*p[1],-.07),B=wall.at(u+s*q[0],f+h*q[1],-.07)
      o.beam(A,B,.52,.16,finish.smooth,trim,{h:9,snow:1})
    }
    const pin=(d,y,k)=>{
      const p=wall.at(u+d,y,.02),turn=Math.atan2(wall.ez,wall.ex)+Math.PI/4
      prism(o,[p[0],p[2]],y-1.2*k,.27*k,y+.7*k,.27*k,4,finish.smooth,trim,{turn})
      prism(o,[p[0],p[2]],y+.7*k,.4*k,y+.86*k,.36*k,4,finish.smooth,trim,{turn,snow:1})
      facets(o,[p[0],p[2]],y+.86*k,[[.27*k,0],[.05,1.7*k]],4,finish.metal,0x66706a,{turn,snow:.3})
      revolve(o,[p[0],p[2]],y+2.5*k,[[.02,0],[.09,.08],[.09,.18],[.02,.26],[.02,.8]],5,finish.metal,0x3a3f3a)
    }
    pin(0,f+h+.5,1.15);pin(-a*.86,f+h*.42+.2,.7);pin(a*.86,f+h*.42+.2,.7)
    for(const [x0,x1,y0,y1] of [[-.42,.42,.55,2],[-.2,.2,2.9,3.7]])wall.opening({u0:u+x0,u1:u+x1,y0:f+y0,y1:f+y1,arch:(x1-x0)*.55,point:true,kind:finish.casement,tint:0x3a281c,seed:.4,trim,wide:.12,deep:.1},finish.plaster,tint,{plane:.15})
  }
}

// Flat strips between the windows from the plinth to the cornice.
export function pilasters(wall,n,y0,y1,tint,list=[]){
  for(let i=0;i<=n;i++){
    const u=Math.min(wall.length-.2,Math.max(.2,wall.length*i/n))
    // One that would cross a window or an arch starts above it.
    let foot=y0
    for(const q of list)if(q.u0-(q.wide??0)<u+.24&&q.u1+(q.wide??0)>u-.24)foot=Math.max(foot,q.y1+(q.wide??0)+.1)
    if(y1-foot<.9)continue
    wall.bar(u-.2,u+.2,foot,y1,0,.055,finish.smooth,tint,{under:false})
    wall.bar(u-.26,u+.26,y1-.24,y1-.06,0,.1,finish.smooth,tint,{snow:1})
    wall.bar(u-.25,u+.25,foot,foot+.3,0,.085,finish.smooth,tint,{under:false,snow:.6})
  }
}

// The Stag House carries a stag painted round its corner, with one head
// and a pair of real antlers on the arris itself.
export function stag(k,left,right,y,eave){
  const {o,fine}=k,hide=0x8b7660,dark=0x6a5745,line=0xb4604f
  // left ends at the corner and right begins there. d runs away from it.
  const sides=[[left,d=>left.length-d],[right,d=>d]]
  const body=[[[.32,1.18],[.55,1.32],[.98,1.2],[1.62,1.22],[1.92,1.08],[1.9,.72],[1.55,.62],[1,.6],[.62,.72],[.42,.95]],
    [[.02,1.52],[.05,1.86],[.2,1.95],[.36,1.78],[.52,1.32],[.36,1.02],[.2,1.2]],
    [[.66,.72],[.86,.68],[.8,.3],[.84,.02],[.74,.02],[.7,.32]],[[.96,.68],[1.12,.64],[1.02,.34],[1.12,.06],[1.02,.04],[.9,.36]],
    [[1.5,.7],[1.84,.86],[1.72,.44],[1.84,.04],[1.74,.02],[1.6,.42]],[[1.72,.74],[1.92,.86],[1.94,.46],[2.02,.06],[1.92,.05],[1.84,.44]]]
  for(const [wall,u] of sides){
    wall.shape([[u(.02),y-.12],[u(2.5),y-.12],[u(2.5),y+2.35],[u(.02),y+2.35]],.008,finish.plaster,0xbdb4a1,{decay:.3})
    body.forEach((q,i)=>{
      // Fans need convex outlines, so split each shape round its middle.
      const c=[q.reduce((s,p)=>s+p[0],0)/q.length,q.reduce((s,p)=>s+p[1],0)/q.length]
      q.forEach((p,j)=>{const e=q[(j+1)%q.length];wall.shape([[u(c[0]),y+c[1]],[u(p[0]),y+p[1]],[u(e[0]),y+e[1]]],.014,finish.plaster,i>1?shade(hide,.8):hide,{decay:.12})})
    })
  }
  // Corner stones painted on the plaster as red joints, below the picture and
  // above it. Each stone is long on one face and short on the other.
  const course=.42,wide=.035,sole=Math.max(...sides.map(([wall,u])=>wall.ground(u(.3))))+.1
  const stripe=(wall,a,b,y0,y1)=>wall.flat(Math.min(a,b),y0,Math.max(a,b),y1,.012,finish.plaster,line)
  for(const [y0,y1] of [[sole,y-.16],[y+2.38,eave-.12]]){
    const n=Math.floor((y1-y0)/course)
    sides.forEach(([wall,u],side)=>{
      for(let i=0;i<=n;i++){
        const at=y1-course*(n-i)
        stripe(wall,u(0),u(.64),at-wide,at)
        if(!i)continue
        const end=(i+side)%2?.36:.64
        stripe(wall,u(end-wide),u(end),at-course,at)
      }
    })
  }
  const c=right.at(0,y,0),n=unit([left.nx+right.nx,0,left.nz+right.nz]),x=[-n[2],0,n[0]]
  const at=(a,h,d)=>[c[0]+x[0]*a+n[0]*d,y+h,c[2]+x[2]*a+n[2]*d]
  o.beam(at(0,1.62,-.02),at(0,1.42,.36),.24,.28,finish.smooth,hide,{h:5})
  o.beam(at(0,1.46,.3),at(0,1.34,.5),.15,.16,finish.smooth,dark,{h:5})
  for(const s of [-1,1]){
    const p=[[.06,1.74,.1],[.3,2.02,.16],[.5,2.3,.1],[.52,2.62,.0]].map(([a,h,d])=>at(a*s,h,d))
    for(let i=1;i<p.length;i++)fine.beam(p[i-1],p[i],.05,.05,finish.smooth,0x8a7350,{h:6,snow:.7})
    for(const [i,a,h,d] of [[1,.22,2.24,.42],[2,.44,2.5,.36],[1,.46,2.1,.32],[2,.74,2.46,.06]])fine.beam(p[i],at(a*s,h,d),.032,.032,finish.smooth,0x8a7350,{h:6,snow:.6})
    fine.beam(at(.08*s,1.7,.02),at(.26*s,1.78,.0),.05,.1,finish.smooth,hide,{h:5})
  }
}
