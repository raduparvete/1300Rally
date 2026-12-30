import {seq,pi,mix,inset,outline} from '../dacia1300/extSurface.js'

// Heights and stations come from the car photographed in Turda. The sides of
// the last saloons carry no metal at all: black cups with a grip across them,
// a rubber strip along both doors and a plastic vent in the rear pillar.
const strip=[[-.0185,.0006],[-.0178,.0055],[-.0145,.0092],[-.006,.0112],[.006,.0112],[.0145,.0092],[.0178,.0055],[.0185,.0006]]
const rail=z=>.553+.012*(z+.8)/1.85

function moulding(b,m,s,width,from,to){
  const skin=(z,h,d)=>{const y=rail(z)+h;return [s*(width(z,y)+d),y,z]}
  // Short rounded ends, so that the strip does not stop as a cut section.
  const close=z=>Math.sqrt(1-Math.max(0,1-Math.min(z-from,to-z)/.009)**2*.96)
  const rows=[from,from+.001,from+.003,from+.006,from+.01,...seq(26,from+.02,to-.02),to-.01,to-.006,to-.003,to-.001,to]
  b.grid(m.surround,s>0?strip:strip.slice().reverse(),rows,([h,d],z)=>skin(z,h*mix(.5,1,close(z)),d*close(z)))
  return skin
}

export function wingTrim(b,m,s,width){
  moulding(b,m,s,width,-.972,-.7785)
  const at=(z,y,d)=>[s*(width(z,y)+d),y,z]
  // Amber repeater, a plain oval dome on the paint.
  const dome=(u,v)=>at(-.952+.079*((s<0?u:1-u)-.5),.768+.036*(v-.5),.0008+.0105*Math.sin(pi*u)**.6*Math.sin(pi*v)**.6)
  inset(b,m.amber,dome,.36,.5,9,22)
  b.line(m.seals,outline((u,v)=>at(-.952+.08*(u-.5),.768+.037*(v-.5),.0004),.36,.5,0,8,4),.0011,5,64,true)
  b.grid(m.wingModel,6,1,(u,v)=>at(-.817+.058*((s<0?u:1-u)-.5),.7235+.0145*(v-.5),.0008))
}

export function doorTrim(b,m,s,width,rear){
  const [z,y,from,to]=rear?[.953,.822,.2165,1.028]:[.062,.826,-.7625,.2005]
  const skin=moulding(b,m,s,width,from,to)
  if(!rear)b.grid(m.stripName,6,1,(u,v)=>skin(-.59+.066*((s<0?u:1-u)-.5),.017*(v-.5),.0119))
  // The cup is a separate moulding set into the panel. Its lip stands a
  // little proud, the grip bridges the middle and leaves room for fingers.
  const wide=.158,high=.069
  const cup=(u,v,d)=>{
    const a=y+high*(v-.5),c=z+wide*(u-.5)
    return [s*(width(c,a)+d),a,c]
  }
  const ring=outline((u,v)=>[u,v],.21,.48,0,9,5)
  ring.push(ring[0])
  const lip=[[1.018,.0002],[1.016,.0032],[1,.0052],[.965,.0046],[.94,.0012]]
  b.grid(m.handle,s>0?ring:ring.slice().reverse(),lip,([u,v],[k,d])=>cup(.5+(u-.5)*k,.5+(v-.5)*k,d))
  inset(b,m.grille,(u,v)=>cup(mix(.03,.97,u),mix(.04,.96,v),.0011),.21,.48,6,14)
  const grip=[[-.0165,.0022],[-.0155,.0078],[-.0105,.0112],[.004,.0121],[.0135,.0108],[.0195,.0068],[.0215,.0022]]
  const along=seq(18,-.0725,.0725)
  b.grid(m.handle,s>0?grip:grip.slice().reverse(),along,([h,d],q)=>{
    const k=Math.sqrt(1-Math.min(1,Math.max(0,Math.abs(q)-.05)/.0232)**2)
    const a=y+.0045+h*mix(.35,1,k),c=z+q
    return [s*(width(c,a)+.0012+(d-.0012)*mix(.4,1,k)),a,c]
  })
  if(rear)return
  const key=[s*(width(z+.088,y+.05)+.001),y+.05,z+.088]
  b.cyl(m.rubber,key,.0118,.004,'x',22)
  b.cyl(m.trim,[key[0]+s*.0022,key[1],key[2]],.0098,.004,'x',22)
  b.box(m.grille,[key[0]+s*.0044,key[1],key[2]],[.0008,.0085,.0018])
}

// Two horizontal louvres in a dark frame, leaning with the rear window.
export function quarterVent(b,m,wall,end){
  const foot=.262,head=.408
  const vent=(u,v,d)=>{
    const t=mix(foot,head,v)
    return wall(end(t)+.112+.172*u-.052*(v-.5),t,d)
  }
  inset(b,m.grille,(u,v)=>vent(u,v,.0012),.05,.12,4,8)
  const ring=outline((u,v)=>[u,v],.05,.12,0,4,6)
  ring.push(ring[0])
  b.grid(m.handle,ring,[[1.012,.0002],[1.01,.0044],[.985,.0062],[.9,.0052],[.885,.0014]],([u,v],[k,d])=>
    vent(.5+(u-.5)*(1-(1-k)*.45),.5+(v-.5)*k,d))
  for(const v of [.31,.55,.79])b.grid(m.handle,8,[[.062,.0014],[.02,.0048],[-.052,.0052],[-.075,.0016]],(u,[h,d])=>vent(mix(.055,.945,u),v+h,d))
}
