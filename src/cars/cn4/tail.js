import {CatmullRomCurve3,Vector3} from 'three'
import {seq,pi,mix,smooth,clamp,inset} from '../dacia1300/extSurface.js'
import {saloon,deckSeam,panelY} from '../dacia1300/extBody.js'
import {plate} from '../coachworks/hardware.js'
import {onCar,stations} from './place.js'

// Measured on the rear three-quarter photograph with the 520 mm plate as rule.
const back=saloon.tail
const lens={low:.5565,high:.6985}
export const innerEdge=v=>.332+.037*v
// A strip of painted wing stays in sight outside the glass.
export const outerEdge=v=>mix(.6785,.6885,smooth(v))
export const plateAt=[-.058,.6165],filler=[.268,.6175]

function cluster(b,m,s){
  const at=(q,v,d)=>[s*mix(innerEdge(v),outerEdge(v),q),mix(lens.low,lens.high,v),back+d]
  const across=cols=>s>0?cols:cols.slice().reverse()
  // Black trim along the top and down the inner side only. On the outside and
  // at the bottom the glass itself runs out to the metal.
  const bead=[[0,-.002],[0,.0125],[.12,.0152],[.55,.0155],[.88,.0142],[1,.0085]]
  b.grid(m.handle,across([0,.014,...seq(12,.05,.985),1]),bead.slice().reverse(),(q,[k,d])=>at(q,1-.052*k,q>.99?Math.min(d,.004):d))
  b.grid(m.handle,across(bead),[...seq(14,0,.955),1],([k,d],v)=>at(.03*k,v,d))
  b.grid(m.handle,across(seq(12)),6,(q,v)=>at(mix(.004,.988,q),mix(.012,.97,v),.0058))
  // Amber and clear above, one long dark red field below. Every edge of the
  // glass is rolled over, and a black rib divides the two rows. The outer end
  // turns forward and closes against the wing.
  const field=(mat,q0,q1,v0,v1,n,open=[1,1])=>{
    const rows=[0,.02,.06,.13,.25,.4,.55,.7,.84,.93,.98,1],wrap=q1===1
    const cols=wrap?[...seq(n).slice(0,-1),1-.35/n,1-.18/n,1-.08/n,1-.025/n,1]:seq(n)
    b.grid(mat,across(cols),rows,(u,v)=>{
      const end=wrap?1:1-u+(1-open[1])
      const rim=Math.min(1,Math.min(u+(1-open[0]),end)*n*1.1,Math.min(v,1-v)/.075)
      const d=.0088+.0052*Math.sqrt(1-(1-rim)**2)+.0012*Math.sin(pi*v)
      const turn=wrap?Math.sqrt(1-clamp(1-(1-u)*n/.4)**2):1
      return at(mix(q0,q1,u),mix(v0,v1,v),mix(-.0015,d,turn))
    },(u,v)=>[s>0?u:1-u,v])
  }
  field(m.reverse,.034,.443,.523,.942,18)
  field(m.indicator,.447,1,.523,.942,20)
  field(m.reflex,.03,.292,.012,.468,14,[1,0])
  field(m.brake,.292,.58,.012,.468,14,[0,0])
  field(m.tail,.58,1,.012,.468,16,[0,1])
  for(const [q,v] of [[.2,.80],[.82,.74],[.085,.12],[.9,.1]]){
    const p=at(q,v,.0152)
    b.cyl(m.seals,p,.0052,.0012,'z',12)
    b.cyl(m.trim,[p[0],p[1],p[2]+.0008],.0037,.0014,'z',10)
  }
}

// Black screw cap standing in a round cup beside the plate.
function fuel(b,m){
  const [x,y]=filler,z=back-.0135
  const ring=(mat,rows,n=44)=>b.grid(mat,seq(n,0,2*pi),rows,(a,[r,d,e=0])=>[x+r*Math.cos(a),y+e+r*Math.sin(a),z+d-(e?.0075:0)])
  ring(m.ivory,[[.0625,.0003,.006],[.0585,.0028,.006],[.0565,.0012,.006]])
  ring(m.seals,[[.0565,.0012,.006],[.0545,.0002,.006],[0,.0002,.006]])
  ring(m.handle,[[.0455,.001],[.047,.009],[.0475,.026],[.0462,.0315],[.042,.0335],[.0405,.0322],[.0225,.0322],[.0195,.0345],[0,.0349]])
  for(let i=0;i<14;i++){
    const a=i*pi/7
    b.box(m.handle,[x+.0468*Math.cos(a),y+.0468*Math.sin(a),z+.0185],[.0062,.0095,.022],.002,[0,0,a])
  }
  b.cyl(m.trim,[x,y,z+.0352],.0088,.0014,'z',20)
  b.box(m.grille,[x,y,z+.0361],[.0016,.0085,.0008],0,[0,0,.5])
}

// The lid of the last saloons ends in a crisp raised edge over a taller
// face than the first 1300's. The pressing is laid over the lid itself.
const face={foot:.7095,rise:.0088}
function lidEdge(g,m){
  const wide=deckSeam(back)-.0035
  const top=(x,z)=>panelY(Math.min(Math.abs(x),wide),z)
  const xs=[0,.12,.24,.36,.46,.53,.57,.592,.604,.613,wide]
  // From right to left, so that the sheet faces up and not into its own shadow.
  const cols=[...xs.slice(1).reverse(),...xs.map(x=>-x)]
  const ends=x=>Math.sqrt(1-clamp((Math.abs(x)-wide+.035)/.035)**2)
  const flank=q=>smooth(clamp((q+.24)/.225))
  const roof=[...[-.24,-.225,-.205,-.18,-.15,-.12,-.09,-.06,-.035,-.02,-.01].map(q=>[q,flank(q)]),[-.003,1],[.003,.985],[.007,.93],[.0088,.84]]
  g.grid(m.deck,cols,roof,(x,[dz,k])=>{
    const z=back+dz,lift=face.rise*k*ends(x)
    return [x,top(x,Math.min(z,back-.012))+.0006+lift-.0042*smooth(clamp((dz+.004)/.014)),z]
  },(_u,_v,[x,,z])=>[.5+.5*x,.5-z/4.8])
  const crest=x=>top(x,back-.012)+.0006+face.rise*.84*ends(x)-.0042*smooth(.9)
  g.grid(m.ends,cols,[1,.96,.88,.7,.45,.2,.08,.02,0],(x,v)=>{
    const y=mix(face.foot,crest(x),v)
    return [x,y,back+.0088-.0042*Math.sin(pi*v)*ends(x)-.0062*(1-smooth(clamp(v/.09)))]
  },(_u,_v,[x,y])=>[.5+x*.5,y])
  for(const s of [-1,1])g.grid(m.ends,1,[1,.7,.35,0],(u,v)=>[s*wide,mix(face.foot,crest(wide),v),back+.0045-.012*(s>0?u:1-u)])
  // The lock sits at the bottom of a small square pressing.
  const lip=back+.0062
  inset(g,m.ends,(u,v)=>[.043*(u-.5),.7225+.048*v,lip+.0002],.09,.09,3,6)
  g.line(m.seals,[[-.0215,.7225,lip],[-.0215,.7705,lip],[.0215,.7705,lip],[.0215,.7225,lip]],.0011,5,30)
  g.cyl(m.handle,[0,.7365,lip+.003],.0145,.008,'z',28,.0155)
  g.cyl(m.rubber,[0,.7365,lip+.0076],.0112,.002,'z',24)
  g.cyl(m.trim,[0,.7365,lip+.0088],.0066,.0012,'z',18)
  g.box(m.grille,[0,.7365,lip+.0096],[.0014,.0068,.0006])
  const name=(mat,x,y,w,h)=>g.grid(mat,10,3,(u,v)=>{
    const a=x+w*(u-.5),b=y+h*(v-.5)
    return [a,b,back+.0095]
  })
  name(m.lidName,-.466,.7415,.252,.0472)
  name(m.lidModel,.466,.7415,.172,.043)
}

// A broad shelf, a groove and a plain face. Two corner pieces are separate
// mouldings, and a lower apron closes the gap under the boot.
const crown=[[.5545,-.09],[.5625,-.05],[.564,-.026],[.5622,-.01],[.5572,.0012],[.549,.0078],[.537,.0105],[.525,.0098],[.517,.0072],[.5135,.004],[.512,.0002]]
const wall=[[.512,.0002],[.5085,.0012],[.503,.0042],[.492,.0058],[.455,.0066],[.41,.006],[.375,.0038],[.352,-.0002],[.339,-.0062],[.331,-.0165],[.328,-.036],[.328,-.09]]
export const rearPlan=[[0,2.234],[.2,2.232],[.38,2.225],[.52,2.213],[.61,2.194],[.668,2.166],[.705,2.125],[.7255,2.06],[.7365,1.98],[.7485,1.87],[.7595,1.73],[.7695,1.62],[.7715,1.5715]]
function bumper(aft,m){
  const line=new CatmullRomCurve3([...rearPlan.slice(1).reverse().map(([x,z])=>new Vector3(-x,0,z)),
    ...rearPlan.map(([x,z])=>new Vector3(x,0,z))])
  const spot=stations(line,.15,.85)
  const point=(t,y,d)=>{const a=line.getPoint(t),n=line.getTangent(t);return [a.x-n.z*d,y,a.z+n.x*d]}
  const at=(t,[y,d])=>point(t,y,d)
  const joint=spot(.603),middle=[...seq(40,1-joint,joint)]
  const corner=[joint,...seq(26,spot(.612),1)]
  for(const band of [crown,wall]){
    aft.grid(m.mould,middle,band.slice().reverse(),at)
    aft.grid(m.mould,corner,band.slice().reverse(),at)
    aft.grid(m.mould,corner.map(t=>1-t).reverse(),band.slice().reverse(),at)
  }
  const section=[...wall.slice().reverse(),...crown.slice(1).reverse()]
  for(const s of [-1,1]){
    const seam=s>0?joint:1-joint
    aft.line(m.grille,section.slice(1,-1).map(([y,d])=>point(seam,y,d+.0004)),.0019,5,34)
    const t=s>0?1:0
    aft.grid(m.mould,s>0?[1,0]:[0,1],section,(u,[y,d])=>point(t,y,mix(d,-.05,u)))
    // The corner pieces reach a little lower than the beam between them.
    const drop=[[.330,-.03],[.318,-.0165],[.291,-.0185],[.2865,-.026],[.2855,-.07]]
    const from=s>0?spot(.565):0,to=s>0?1:spot(-.565)
    aft.grid(m.handle,seq(16,from,to),drop.slice().reverse(),at)
    aft.grid(m.handle,[0,1],drop.slice().reverse(),(u,[y,d])=>point(s>0?from:to,y,mix(d,-.075,s>0?1-u:u)))
  }
  // Apron, cut away around the tail pipe on the left.
  aft.grid(m.handle,seq(20,spot(-.345),spot(.565)),[[.281,-.06],[.283,-.044],[.33,-.036]],at)
}

function plateLamps(b,m){
  const [x,y]=plateAt
  for(const s of [-1,1]){
    const a=x+s*.137,h=y+.0675
    b.box(m.handle,[a,h,back-.006],[.083,.024,.03],.005)
    b.box(m.handle,[a,h-.0035,back+.0095],[.074,.017,.012],.004)
    b.box(m.clear,[a,h-.0135,back+.004],[.052,.0025,.014],.001)
    for(const k of [-1,1])b.cyl(m.seals,[a+k*.0375,h,back+.0095],.0034,.003,'z',8)
  }
}

export function tail(b,m,aft,boot){
  for(const s of [-1,1])cluster(b,m,s)
  fuel(b,m)
  plate(b,m,1,plateAt[1],back-.0165,plateAt[0],.503)
  plateLamps(b,m)
  lidEdge(boot,m)
  bumper(onCar(aft),m)
}
