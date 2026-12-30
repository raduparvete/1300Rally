import * as T from 'three'
import {plateFrame,inset,seq,pi,outline} from './extSurface.js'

// Locations are in unformed coachwork space. The quarter-panel sweep and
// lower valance rake are applied once to the complete assembly in exterior.js.
export const backPanel={
  stop:[.513,.637,2.201],
  tail:[.57,.637,2.201],
  reverse:[.595,.538,2.197],
  filler:[.289,.584,2.154],
  plate:[-.056,.585,2.154]
}
export const tailSweep=(x,y)=>-.055*x*x+.137*(y-.74)-.27*Math.max(0,.408-y)
export function fittedLamp([x,y,z]){
  return [x,y,z+tailSweep(x,y)]
}
const rectangle=(x,y,z,w,h)=>(u,v,d=0)=>[x+(u-.5)*w,y+(v-.5)*h,z+d]

function stainless(b,m){
  // The rolled bead spans the entire opening. A dark seam under the folded
  // lip and two changes in radius keep it legible in sky and ground reflections.
  const path=(x,dy,dz)=>[x,.702+dy-.019*x*x,2.178+dz-.004*x*x]
  const profile=[[.007,-.002],[.01,.003],[.01,.009],[.008,.014],[.004,.016],
    [-.002,.0165],[-.006,.015],[-.008,.011],[-.008,.004],[-.007,-.003]]
  b.grid(m.chrome,seq(70,-.643,.643),profile,(x,[y,z])=>path(x,y,z),(x,[y])=>[.5+.7*x,.5+44*y])
  b.line(m.seals,seq(52,-.642,.642).map(x=>path(x,-.008,.007)),.0025,6,56)
  for(const s of [-1,1])b.blob(m.chrome,path(s*.643,0,.008),[.007,.009,.009])
  // A single short push-button lock sits above the trim.
  b.cyl(m.rubber,[0,.731,2.176],.016,.005,'z',24)
  b.cyl(m.chrome,[0,.731,2.185],.0128,.017,'z',24,.015)
  b.blob(m.chrome,[0,.731,2.194],[.0128,.0128,.0038],null,24)
  b.box(m.steel,[0,.731,2.198],[.0024,.01,.0012],.0004)
}

function fuelAndRegistration(b,m){
  // On the 1300 saloon the filler is on the right, in the same pressed
  // recess as the number plate. The small metal cap leans upwards in its cup.
  const [x,y,z]=backPanel.filler
  const lip=rectangle(x,y,2.158,.113,.154)
  inset(b,m.seals,lip,.494,.449,9)
  b.line(m.ivory,outline(lip,.494,.449,.002,12,4),.0042,8,90,true)
  b.blob(m.rubber,[x,y-.007,z],[.051,.065,.016],null,26)
  b.cyl(m.steel,[x,y-.001,z+.007],.046,.028,[pi*.5-.31,0,0],32)
  b.add(m.chrome,new T.TorusGeometry(.0435,.0031,6,36),[x,y+.005,z+.022],[-.35,0,0])
  b.cyl(m.trim,[x,y+.007,z+.024],.041,.014,[pi*.5-.35,0,0],40,.044)
  b.blob(m.trim,[x,y+.011,z+.031],[.041,.041,.009],[-.35,0,0],24)
  b.cyl(m.steel,[x,y+.015,z+.04],.007,.002,[pi*.5-.35,0,0],16)
  b.box(m.grille,[x,y+.015,z+.041],[.003,.009,.002],.0008,[-.35,0,0])
  for(let i=0;i<32;i++){
    const a=pi*i/16,dx=Math.sin(a)*.042,dy=Math.cos(a)*.042
    b.rod(m.trim,[x+dx,y+.005+dy*.94,z+.021-dy*.343],[x+dx,y+.008+dy*.94,z+.03-dy*.343],.0011,4)
  }
  const [a,c,d]=backPanel.plate
  plateFrame(b,m.rubber,[a,c,d],[.54,.132,.014],1)
  plateFrame(b,m.trim,[a,c,d+.008],[.526,.116,.005],1)
  inset(b,m.rearPlate,rectangle(a,c,d+.013,.52,.11),.012,.045,8,36)
  for(const s of [-1,1]){
    b.cyl(m.steel,[a+s*.241,c,d+.012],.0048,.002,'z',12)
    b.blob(m.chrome,[a+s*.241,c,d+.013],[.0037,.0037,.0025])
  }
}

function clusters(b,m){
  const [,y,z]=backPanel.stop
  for(const s of [-1,1]){
    const x=s*.55
    // A slim gasket and formed metal rim around the complete lens.
    b.box(m.rubber,[x,y,2.175],[.28,.102,.017],.008)
    b.box(m.trim,[x,y,2.182],[.276,.098,.018],.008)
    b.box(m.garnet,[x,y,2.188],[.272,.094,.018],.008)
    const edge=rectangle(x,y,2.193,.27,.092)
    b.line(m.chrome,outline(edge,.044,.119,.0003,6,8),.0014,6,76,true)
    // The inboard square is a corner-cube reflector. The two adjoining
    // red sections share a bulb cavity and a continuous fluted cover.
    b.box(m.garnet,[s*.456,y,z-.005],[.069,.08,.01],.004)
    b.box(m.reflex,[s*.457,y-.002,z],[.056,.063,.008],.0035)
    b.box(m.brake,[s*.516,y,z-.002],[.057,.085,.011],.003)
    b.box(m.tail,[s*.571,y,z-.002],[.054,.085,.011],.003)
    b.box(m.indicator,[s*.6385,y,z-.004],[.081,.085,.014],.005)
    for(const a of [.434,.662]){
      b.cyl(m.seals,[s*a,y,z+.004],.005,.002,'z',12)
      b.cyl(m.trim,[s*a,y,z+.005],.0037,.002,'z',12)
      b.box(m.steel,[s*a,y,z+.006],[.0012,.005,.0006],0,[0,0,s*.65])
    }
    const [rx,ry,rz]=backPanel.reverse
    b.box(m.rubber,[s*rx,ry,2.177],[.139,.063,.017],.008)
    b.box(m.chrome,[s*rx,ry,rz-.011],[.136,.058,.017],.008)
    b.box(m.reverse,[s*rx,ry,rz-.002],[.126,.049,.015],.007)
    for(const dx of [-.055,.055])b.cyl(m.trim,[s*rx+dx,ry,rz+.006],.0039,.003,'z',8)
  }
}

function rearBumper(b,m){
  // A fairly broad horizontal shelf and a shallow rolled front. The soft
  // corners curl forward in plan and the two rubber saddles wrap over the top.
  const path=new T.CatmullRomCurve3([
    [-.783,2.029],[-.781,2.149],[-.774,2.218],[-.75,2.252],[-.706,2.275],
    [-.649,2.282],[-.409,2.288],[0,2.289],[.409,2.288],[.649,2.282],
    [.706,2.275],[.75,2.252],[.774,2.218],[.781,2.149],[.783,2.029]
  ].map(([x,z])=>new T.Vector3(x-Math.sign(x)*(m.estate?.006:.022),0,z)))
  const shape=[[.001,-.137],[.016,-.126],[.024,-.101],[.029,-.076],[.031,-.052],[.03,-.026],
    [.028,-.013],[.026,-.008],[.022,-.003],[.016,.0005],[.009,.002],
    [.004,.002],[.002,.001],[-.002,.001],[-.005,.002],[-.014,.0008],
    [-.02,-.002],[-.025,-.006],[-.029,-.016],[-.03,-.022],[-.027,-.062],[-.017,-.094]]
  const beam=(t,h,r)=>{
    const p=path.getPoint(t),n=path.getTangent(t)
    const tuck=.274+.726*Math.min(1,Math.min(t,1-t)*5.25)
    // The last few centimetres round off into the quarter panel.
    const end=Math.sqrt(1-Math.max(0,1-Math.min(t,1-t)/.03)**2*.88)
    return [p.x-n.z*r*tuck-Math.sign(p.x)*.009*(1-end),.439+h*end+.004*(1-end),p.z+n.x*r*tuck-.009*tuck]
  }
  b.grid(m.bumper,[0,.002,.005,.01,.017,...seq(136,.026,.974),.983,.99,.995,.998,1],shape,(t,[h,r])=>beam(t,h,r),(t,[h])=>[t,.5+h/.065])
  b.line(m.chrome,seq(80).map(t=>beam(t,-.024,-.004)),.003,6,126)
  for(const s of [-1,1]){
    b.box(m.steel,[s*(m.estate?.755:.739),.443,2.04],[.026,.026,.012],.004)
    const x=s*.416
    b.box(m.steel,[x,.429,2.167],[.065,.047,.16],.005)
    b.box(m.rubber,[x,.436,2.296],[.087,.122,.049],.009,[-.112,0,0])
    b.box(m.rubber,[x,.482,2.246],[.087,.031,.139],.009,[-.012,0,0])
    b.box(m.rubber,[x,.392,2.256],[.086,.026,.104],.009)
    b.box(m.rubber,[x,.44,2.192],[.086,.08,.027],.008)
    for(const d of [-1,1])b.rod(m.seals,[x+d*.037,.4945,2.194],[x+d*.037,.496,2.304],.0011,5)
  }
  if(m.estate)return
  // The low number-plate light is mounted on the bumper, facing inwards.
  b.blob(m.rubber,[0,.47,2.214],[.052,.005,.033])
  b.blob(m.chrome,[0,.473,2.214],[.046,.029,.03],null,26)
  b.box(m.clear,[0,.481,2.191],[.063,.014,.006],.003)
  for(const s of [-1,1])b.cyl(m.steel,[s*.039,.48,2.218],.003,.004,'y',8)
}

export function buildTail(b,m,aft=b,boot=b){
  if(m.estate)return rearBumper(aft,m)
  stainless(boot,m)
  fuelAndRegistration(b,m)
  clusters(b,m)
  rearBumper(aft,m)
}
