import {nose,tailSkirt,cast,sideAt,mix,smooth} from './shape.js'
import {through,strip,lay} from './cut.js'
import {proud,both} from './fit.js'
import {seq} from '../dacia1300/extSurface.js'

// What a Logan wears for Rally Battle, bolted to its own bumpers and sills:
// rubber blocks on the corners, a skid plate, a rubbing bar and jacking rails.
const {abs}=Math
const sides=[-1,1]
const low=proud(nose,-.002),aft=proud(tailSkirt,-.0015)
const front=(x,y)=>cast(low,[x,y,-1.5],[0,0,-1],0,.8)
const rear=(x,y)=>cast(aft,[x,y,1.5],[0,0,1],0,.8)
const flank=(z,y)=>cast(z<0?low:aft,[.3,y,z],[1,0,0],0,.75)

// Polyurethane blocks that hug the corner of the bumper from the face round to
// the flank. A painted band crosses them, two screws hold each one.
const block=(h,d)=>[[-h,-.004],[-h,d*.66],[-h*.9,d*.88],[-h*.72,d],[h*.72,d],[h*.9,d*.88],[h,d*.66],[h,-.004]]
function corner(b,m,f,line,h,d){
  const n=line.length,at=t=>line[Math.round(t*(n-1))]
  both(b,m.slats,strip(f,line,block(h,d),{caps:true}))
  const a=Math.round(n*.3),c=Math.max(a+2,Math.round(n*.47))
  both(b,m.stripe,strip(f,line.slice(a,c),[[-h*.7,d+.0012],[h*.7,d+.0012]]))
  for(const t of [.13,.86]){
    const p=at(t),q=flat(f,p)
    for(const s of sides)b.cyl(m.trim,[s*(p[0]+q[0]*(d+.001)),p[1],p[2]+q[2]*(d+.001)],.008,.007,abs(q[0])>.7?'x':'z',6)
  }
}
// Horizontal direction away from the skin.
function flat(f,[x,y,z],d=.002){
  const u=f(x+d,y,z)-f(x-d,y,z),v=f(x,y,z+d)-f(x,y,z-d),l=Math.hypot(u,v)||1
  return [u/l,0,v/l]
}

// Folded sheet from the lip of the bumper back to the engine cradle.
function skid(b,m){
  const w=.405,profile=[[-.012,.012],[-.014,-.004],[-.004,-.02],[.03,-.043],[.13,-.062],[.31,-.071],[.33,-.066]]
  const at=(u,[d,h])=>{
    const x=u*w,p=front(abs(x),.262)
    return [x*(1+.16*Math.max(0,d)),.262+h+.012*u**6,p[2]+d]
  }
  b.grid(m.trim,seq(16,-1,1),profile,at)
  for(const s of sides){
    b.grid(m.steel,1,profile,(u,q)=>{const [x,y,z]=at(s,q);return [x-.012*s*u,y+.02*u,z+.014*u]})
    for(const t of [.3,.84]){const [x,y,z]=at(s*t,[-.0145,-.001]);b.cyl(m.steel,[x,y,z],.011,.008,'z',7)}
    b.rod(m.steel,at(s*.8,[.2,-.05]),[s*.36,.27,-1.72],.014,6)
  }
  // Slots that let the mud out.
  for(const t of [-2,-1,0,1,2]){const [x,y,z]=at(t*.13,[.085,-.0555]);b.box(m.grille,[x,y-.001,z],[.034,.004,.011],.0015,[.18,0,0])}
}

// Round bar that follows the bumper below the number plate and turns in at
// its ends. Two brackets carry it.
function bar(b,m,y,off){
  const run=seq(22,-1,1).map(u=>{
    const x=u*.6,p=rear(abs(x),y),end=smooth((abs(u)-.9)/.1)
    return [x,y,p[2]+mix(off,-.012,end)]
  })
  b.line(m.slats,run,.0205,9,40)
  for(const s of sides){
    const p=rear(.29,y)
    b.box(m.steel,[s*.29,y,p[2]+off*.42],[.062,.058,off*.8],.005)
    b.rod(m.stripe,[s*.36,y,rear(.36,y)[2]+off],[s*.44,y,rear(.44,y)[2]+off],.0218,9)
    for(const dy of [-.017,.017])b.cyl(m.trim,[s*.318,y+dy,p[2]+off*.82],.006,.006,'z',6)
  }
}

export function loganGuard(b,m,end,tow){
  if(end<0){
    const turn=through([[.58,.279],[.65,.281],[.71,.283]],front,.02),side=through([[-1.845,.285],[-1.79,.287],[-1.745,.289]],flank,.02)
    corner(b,m,low,[...turn,...side],.026,.021)
    skid(b,m)
    tow(b,m,-.468,.266,front(.468,.262)[2]-.016,-1)
  }else{
    const turn=through([[.655,.398],[.7,.398],[.735,.398]],rear,.02),side=through([[1.94,.398],[1.87,.396],[1.8,.394]],flank,.02)
    corner(b,m,aft,[...turn,...side],.029,.021)
    bar(b,m,.4,.045)
    tow(b,m,.205,.372,rear(.205,.4)[2]+.045,1)
  }
}

// Pressed rail under the door opening, with a socket for the jack near each
// end and the arrow that marks it on the sill.
export function loganRail(b,m,s){
  const half=.845,span=seq(26,-1,1)
  const at=(u,y,d=0)=>{
    const z=u*half,tip=smooth((abs(u)-.9)/.1)
    return [s*(sideAt(z,Math.max(.246,y))+d*(1-tip)-.006*tip),y+.012*tip,z]
  }
  const wall=[[.274,-.002],[.273,.0055],[.268,.0085],[.214,.0095],[.206,.007],[.2025,.0],[.203,-.03],[.214,-.075]]
  b.grid(m.slats,span,wall,(u,[y,d])=>at(u,y,d))
  b.grid(m.stripe,span,1,(u,t)=>at(u,.224+.014*t,.0102))
  for(const e of sides){
    const u=e*.76
    b.box(m.steel,at(u,.224,.008),[.02,.034,.082],.004)
    b.box(m.grille,at(u,.224,.0185),[.004,.02,.06],.002)
    b.grid(m.red,1,1,(v,t)=>at(u+.026*t*(2*v-1),.2795+.021*t,.002))
    for(const a of [.12,.46,.9])b.cyl(m.trim,at(a*e,.257,.009),.0045,.005,'x',7)
    b.rod(m.steel,at(.7*e,.214,-.17),at(.7*e,.212,-.02),.018,6)
  }
}
