import {LatheGeometry,Vector2} from 'three'
import {mix,seq,tau} from '../dacia1300/extSurface.js'
import {boltCircle} from './innerRim.js'

// Each centre fits the hard points of its donor. Dimensions are for the
// 155 × 580 tyre mould. The hub scales all three axes for the actual car.
const wheels={
  '1300-17':   {finish:'Warm white steel wheel',colour:0xf9eed6,count:10,slots:.020,lip:.150},
  '1300-r100': {finish:'Champagne magnesium wheel',colour:0xd9a34a,count:8,width:.018,lip:.145},
  '1300-807':  {finish:'Ice white cast wheel',colour:0xe9efe9,count:6,width:.031,lip:.149},
  '1300-break':{finish:'Forest gravel wheel',colour:0xe2d6ae,count:14,slots:.013,lip:.147},
  '1410-sport':{finish:'Bronze split spoke wheel',colour:0xd79c50,count:5,width:.010,lip:.151},
  '1100-s':    {finish:'Graphite petal wheel',colour:0x363639,count:6,width:.023,lip:.141},
  '1304-4x4':  {finish:'Deep teal steel wheel',colour:0x166072,count:8,slots:.031,lip:.147},
  'aro-m461':  {finish:'Sand steel wheel',colour:0xf6dfaf,count:6,slots:.029,lip:.147},
  '1304-r':    {finish:'Graphite gravel wheel',colour:0x44464a,count:8,width:.019,lip:.145},
  'logan':     {finish:'Gunmetal split spoke wheel',colour:0x565c61,count:7,width:.017,lip:.151},
  'logan-cupa':{finish:'White thin spoke wheel',colour:0xeceae4,count:14,width:.0085,lip:.151}
}
export const wheelSpec=entry=>wheels[entry.design]

// The mould is a 13-inch wheel. On the Logan the rim and the foot of the tyre
// move out to 15 inches. The hub and the tread stay where they are.
const bead=[[0,0],[.1,.1],[.177,.1925],[.29,.29]]
export function rimScale(r){
  if(r<=.1||r>=.29)return 1
  const [[a,c],[b,d]]=r<.177?[bead[1],bead[2]]:[bead[2],bead[3]]
  return mix(c,d,(r-a)/(b-a))/r
}
export function sizeRim(entry,g){
  if(entry.family!=='logan')return g
  const {position:p,uv}=g.attributes
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),z=p.getZ(i),k=rimScale(Math.hypot(y,z))
    // The picture on the side wall is a flat projection. It stays one.
    const flat=uv&&Math.abs(uv.getX(i)-.5+z/.6)<1e-5&&Math.abs(uv.getY(i)-.5-y/.6)<1e-5
    p.setY(i,y*k)
    p.setZ(i,z*k)
    if(flat)uv.setXY(i,.5-p.getZ(i)/.6,.5+p.getY(i)/.6)
  }
  return g
}

const polar=(x,r,a)=>[x,r*Math.cos(a),r*Math.sin(a)]
const ring=(path,n)=>new LatheGeometry(path.map(([x,r])=>new Vector2(r,x)),n).rotateZ(-Math.PI/2)

// Between two punched windows the sheet runs continuously from the
// bolt flange to the barrel. Roll the edges of the openings toward the
// drum. Nothing fills the holes when a hub tears away.
function stamped(b,m,e,def,hub,compact){
  const {count,slots,lip}=def
  const square=e.family==='pickup',pitch=tau/count
  const rows=compact?[0,.26,.7,1]:[0,.22,.257,.31,.405,.5,.612,.72,.773,.81,.838,1]
  function press(t,v){
    const r=mix(.081,lip,t)
    const cut=Math.max(0,1-((t-.53)/.31)**(square?4:2))
    const opening=slots*Math.sqrt(cut)*(square?.68+.49*t:1)
    const a=(pitch*.5-opening/r)*v
    const radius=r-.0015*cut*v**4
    return [mix(hub,.049,t)+.015*Math.sin(t*Math.PI)-.004*cut*v**6,radius,a]
  }
  for(let i=0;i<count;i++){
    const start=(i+.5)*pitch+tau/16
    const at=(t,v,d=0)=>{
      const [x,r,a]=press(t,v)
      return polar(x-d,r,start+a)
    }
    b.grid(m.rim,rows,seq(compact?2:6,-1,1),at)
    if(!compact){
      for(const s of [-1,1])b.grid(m.rim,rows,[0,.005,.014],(t,d)=>at(t,s,d))
    }
  }
}

function cast(b,m,e,def,hub,compact){
  const {count,width,lip}=def
  const twin=e.family==='sport',petal=e.family==='eleven'
  const elbow=e.works&&!e.gordini
  const profile=compact?[-1,0,1]:[-1,-.966,-.818,-.6,0,.6,.818,.966,1]
  const rows=compact?[0,.44,1]:[0,.09,.22,.38,.55,.72,.879,.96,1]
  // A soft eight-spoke magnesium centre, straight vanes on the 807,
  // broad petals on the 1100, and a forked Y casting on the coupé.
  for(let i=0;i<count;i++)for(const branch of twin?[-1,1]:[0]){
    const axis=tau*i/count+(petal?-.138:e.gordini?-.10:twin?-.242:count>9?.5*tau/count:0)
    const at=(t,v,d=0)=>{
      const arch=Math.sin(Math.PI*t)
      const r=mix(e.raid?.068:.074,lip+.007,t)
      const neck=1+(petal?.41*arch-.34*t:elbow?.19*arch:twin?-.01:.18-.43*t)+.196*(2*t-1)**6
      const a=axis+(v*width*neck+branch*(.009+.037*t**1.5))/r+(elbow?.066*arch:0)
      const relief=(elbow?.019:petal?.013:e.gordini?.004:.01)*arch
      const x=mix(hub,.053,t)+relief-.009*v**6-.003*v*v
      return polar(x-d,r,a)
    }
    b.grid(m.rim,rows,profile,at)
    if(!compact){
      for(const s of [-1,1])b.grid(m.rim,rows,[0,.009,.021],(t,d)=>at(t,s,d))
      // Underside of the casting, visible once the wheel is off.
      b.grid(m.rim,[0,.23,.55,.85,1],[1,0,-1],(t,v)=>at(t,v,.028-.007*v*v))
      if(e.gordini||e.raid)b.grid(m.steel,5,[-1,1],(u,v)=>at(.26+u*.53,v*(e.raid?.107:.194),-.001))
    }
  }
}

// Stowed flat on the cradle. Fit the casting or pierced sheet between
// the same two radii as the road wheel, without a brake or fasteners.
export function spareCentre(b,m,entry,compact,x,y,z,r){
  const def=wheelSpec(entry),scale=r/.29,seat=.073
  const hoop={
    grid(mat,rows,cols,at){
      b.grid(mat,rows,cols,(u,v)=>{
        const [h,a,d]=at(u,v)
        return [x-scale*a,y+.081+h,z+scale*d]
      })
    }
  }
  const n=compact?20:40
  function turn(mat,path){
    b.add(mat,new LatheGeometry(path.map(([a,h])=>new Vector2(a*scale,h)),n),[x,y,z])
  }
  turn(m.rim,[[.168,.017],[.18,.15],[.178,.167],[.169,.167],[def.lip,.13],[def.lip,.103]])
  turn(m.trim,[[.179,.166],[.176,.17],[.17,.169]])
  turn(m.rim,[[.082,.139],[.081,.154],[.037,.154],[.033,.143],[.033,.118]])
  if(def.slots)stamped(hoop,m,entry,def,seat,compact)
  else cast(hoop,m,entry,def,seat,compact)
  const bolts=boltCircle({pickup:entry.family==='pickup',loads:{key:entry.works?'r100':entry.family}},compact,false)
  for(const a of bolts.centres)b.cyl(m.grille,[x-scale*a.y,y+.155,z+scale*a.z],.013,.003,'y',8)
}

// The low-poly version shares the radius, offset, dish, spoke pattern
// and paint. The rotor and bolts belong to the upright, never the loose rim.
export function battleRim(b,m,e,compact){
  const def=wheelSpec(e),{lip}=def
  const pickup=e.family==='pickup',eleven=e.family==='eleven'
  const bolts=boltCircle({loads:{key:e.works?'r100':e.family},pickup,raid:e.raid},compact,false)
  const seat=bolts.seat,hub=seat-.004
  const lathe=(mat,path,n=compact?18:48)=>b.add(mat,ring(path,n))
  const bright=e.works||e.family==='sport'||eleven||pickup
  if(compact){
    lathe(m.steel,[[.0306,.139],[.0306,.122]],18)
    lathe(m.trim,[[.0306,.122],[.0306,.066]],18)
    lathe(m.rim,[[-.067,.168],[.076,.175],[.074,lip],[.041,lip]],28)
    lathe(e.raid?m.ivory:m.chrome,[[.077,.173],[.076,bright?.16:.169]],28)
  }else{
    // The full-size car already has a working upright and disc. Leave
    // that space open, including on the spares in the bed of the Raid.
    lathe(m.rim,[[-.073,.164],[-.051,.166],[.037,.177],[.071,.177],[.078,.174],
      [.079,.17],[.078,.164],[.071,.161],[.068,.16],[.056,lip+.004],[.053,lip],[.039,lip]])
    if(bright)lathe(e.raid?m.red:m.chrome,[[.075,.177],[.08,.174],[.08,.165],[.076,.161],[.07,.159]])
    else lathe(m.chrome,[[.079,.173],[.081,.17],[.08,.167],[.077,.165]])
    lathe(m.steel,[[.051,lip-.001],[.053,lip+.002],[.047,lip+.003]])
    if(e.raid){
      for(const a of seq(16,0,tau).slice(1))b.cyl(m.chrome,polar(.082,.169,a),.0045,.008,'x',6)
    }
    b.cyl(m.grille,polar(.069,lip+.003,-.36),.006,.032,'x',8)
    b.cyl(m.steel,polar(.087,lip+.003,-.36),.0049,.009,'x',8)
  }
  if(def.slots)stamped(b,m,e,def,hub,compact)
  else cast(b,m,e,def,hub,compact)
  const base=e.raid?.073:.081
  lathe(m.rim,compact?[[.037,base],[hub,base],[hub,.02]]:[
    [.027,base-.009],[hub-.012,base-.002],[hub-.005,base+.002],[hub,base],
    [hub+.001,base-.005],[hub,.045],[hub+.003,.038],[hub+.003,.02]],compact?16:36)
  const cap=pickup?m.steel:eleven?m.red:m.chrome
  if(compact){
    lathe(cap,[[hub,.037],[hub+.017,.032],[hub+.017,0]],9)
    for(const {y,z} of bolts.centres){
      b.add(m.grille,ring([[seat,.016],[seat,.007]],8),[0,y,z])
      b.add(m.chrome,ring([[seat,.011],[seat+.008,.01],[seat+.008,0]],6),[0,y,z])
    }
  }else{
    lathe(cap,[[hub,.038],[seat+.002,.039],[seat+.003,.035],[seat+.012,.033],
      [seat+(pickup?.029:.018),.027],[seat+(pickup?.03:.02),.022],[seat+(pickup?.03:.021),0]],24)
    if(pickup)lathe(m.chrome,[[seat+.029,.025],[seat+.032,.022],[seat+.033,.018]],20)
    for(const {y,z} of bolts.centres){
      b.cyl(m.grille,[hub+.003,y,z],.016,.005,'x',12)
      b.cyl(m.chrome,[seat+.006,y,z],.011,.016,'x',6)
      b.cyl(m.steel,[seat+.015,y,z],.0058,.004,'x',8)
    }
  }
}
