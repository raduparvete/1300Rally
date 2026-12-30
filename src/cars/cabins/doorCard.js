import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {batch,mix,seq,smooth} from '../dacia1300/extSurface.js'
import {bareDoor} from '../wild/maxi/room.js'
import {dye,thinFromAfar,upholstery,weave} from './weave.js'

// Inside of an open door, laid out like the card beside the driver: ribbed
// lower panel, chrome opener in its recess, window crank and padded pull.
// face(u,t,d) follows the pressing from front to back, sill to window, and
// d metres into the car.
const black=dye(0x17181a,.62,.03),rib=dye(0x232428,.7,.02),rubber=dye(0x0f1011,.85)
const polished=dye(0xe0ddd2,.2,.85),graphite=dye(0x56585a,.38,.55),knob=dye(0x151516,.3,.05)

export function doorCard({face,s,rear,profile,paint,late}){
  const b=batch('Door card',0,true)
  if(profile?.wild){bareDoor(b,face,s,paint,profile.wild);return hung(b)}
  // The last 1310 has the plain black card and speaker of the pickup.
  const {eleven,sport}=profile||{},pickup=profile?.pickup||late,chrome=late?knob:polished
  const card=eleven?dye(paint.getHex(),.32,.12):sport?dye(0x5f636d,.8,.02):pickup?dye(0x34353a,.66,.02):dye(0x3b3d42,.58,.03)
  const box=(mat,[u,t,d],[w,h,l],r=.004,turn=0)=>
    b.add(mat,new RoundedBoxGeometry(w,h,l,2,Math.min(r,w*.49,h*.49,l*.49)),face(u,t,d),[turn,0,0])
  const disc=(mat,[u,t,d],r,h,n=20)=>b.cyl(mat,face(u,t,d),r,h,'x',n)

  const round=v=>1-Math.abs(2*v-1)**18
  b.grid(card,seq(16,.024,.978),[0,.006,.02,.05,...seq(10,.1,.9),.95,.98,.994,1],(u,v)=>
    face(u,mix(.028,.882,v),.002+.0085*Math.min(round(v),round((u-.024)/.954))))
  // Padded rail below the window.
  b.grid(black,seq(16,.02,.982),seq(9),(u,v)=>face(u,mix(.874,.99,v),.004+.021*Math.sin(Math.PI*Math.min(1,v*.92+.04))**.6))
  b.line(chrome,seq(14,.03,.972).map(u=>face(u,.868,.0135)),.0032,6,40)
  const top=.43,ribs=eleven?0:10
  if(eleven){
    b.grid(black,seq(14,.055,.945),[0,.02,.05,.5,.95,.98,1],(u,v)=>face(u,mix(.545,.835,v),.0095+.007*round(v)))
    for(const t of [.545,.835])b.line(chrome,seq(12,.055,.945).map(u=>face(u,t,.012)),.002,5,30)
  }else{
    b.grid(rib,seq(14,.05,.95),seq(ribs*4),(u,v)=>
      face(u,mix(.055,top-.012,v),.0085+.0062*Math.abs(Math.sin(Math.PI*v*ribs))**.7*smooth(Math.min(u-.05,.95-u)/.008+.1)))
    b.line(graphite,seq(12,.045,.955).map(u=>face(u,top,.0125)),.0022,5,30)
  }

  // The rear doors are shorter below, so the handles sit nearer the hinge.
  const at=rear?{pull:[.62,.565],open:[.3,.785],crank:[.31,.625]}:{pull:[.735,.565],open:[.575,.775],crank:[.395,.655]}
  const [ou,ot]=at.open
  box(pickup?graphite:chrome,[ou,ot,.0125],[.009,.046,.128])
  box(rubber,[ou,ot,.0145],[.0095,.037,.117])
  const lever=[-.043,-.024,.043].map((z,i)=>{
    const [x,y,q]=face(ou,ot,.014+[.004,.013,.019][i])
    return [x,y+[0,.001,.005][i],q+z]
  })
  b.line(pickup?knob:chrome,lever,.0066,8,9)

  const spindle=[...at.crank,.013]
  disc(black,spindle,.03,.012,24)
  disc(chrome,[at.crank[0],at.crank[1],.022],.0205,.012,24)
  disc(knob,[at.crank[0],at.crank[1],.029],.0125,.005,18)
  const hub=face(...at.crank,.03),grip=[hub[0]-s*.004,hub[1]-.092,hub[2]+.066]
  b.rod(pickup?knob:chrome,hub,grip,.0068,9)
  b.cyl(knob,[grip[0]-s*.019,grip[1],grip[2]],.0135,.036,'x',14,.0165)
  b.cyl(chrome,[grip[0]-s*.0015,grip[1],grip[2]],.0135,.007,'x',14)

  const [pu,pt]=at.pull,[px,py,pz]=face(pu,pt,.052),half=rear?.118:.142
  for(const e of [-1,1]){
    b.add(graphite,new RoundedBoxGeometry(.05,.044,.052,2,.008),[px+s*.024,py,pz+e*(half-.03)])
    b.cyl(chrome,[px-s*.024,py,pz+e*(half-.03)],.0055,.004,'x',10)
  }
  b.add(sport?card:black,new RoundedBoxGeometry(.044,.05,half*2,4,.019),[px,py,pz])
  b.box(chrome,[px-s*.0225,py-.009,pz],[.003,.0055,half*1.84],.001)

  if(pickup||sport&&!rear){
    // Moulded pocket along the foot of the door.
    const lip=u=>.05*smooth(Math.min(u-.06,.72-u)/.05)
    b.grid(black,seq(18,.06,.72),seq(5),(u,v)=>face(u,mix(.06,.24,v),.012+lip(u)*mix(.75,1,v)))
    b.grid(rubber,seq(18,.06,.72),1,(u,v)=>face(u,.24-.06*v,.012+lip(u)*(1-.12*v)))
    b.line(black,seq(18,.06,.72).map(u=>face(u,.24,.012+lip(u))),.005,6,36)
  }
  if(pickup&&!(late&&rear)){
    const c=[.2,.4,.014]
    disc(black,c,.08,.02,30)
    disc(rubber,[c[0],c[1],.0255],.069,.004,30)
    for(let i=-6;i<=6;i++){
      const [x,y,z]=face(c[0],c[1],.029)
      b.box(card,[x,y+i*.0098,z],[.004,.0042,2*Math.sqrt(.066**2-(i*.0098)**2)],0)
    }
  }
  // Locking button through the window ledge.
  const [lx,ly,lz]=face(.935,.995,-.02)
  b.cyl(knob,[lx,ly+.013,lz],.0052,.032,'y',10)

  return hung(b)
}
function hung(b){
  const mesh=new T.Mesh(weave(b),cloth)
  mesh.name='Door card'
  mesh.castShadow=mesh.receiveShadow=true
  return thinFromAfar(mesh)
}
const cloth=upholstery()
