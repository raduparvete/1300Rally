import * as T from 'three'
import {axial,batch,block,canvasMap,group,mesh,ring,surface,tube} from '../../dacia1300/cabParts.js'
import {gate,hydraulicAngle} from '../../dacia1300/movements.js'
import {framePoint} from '../../dacia1300/screenFrame.js'
import {onScreen} from '../../dacia1300/linkage.js'
import {hydraulicLever} from '../../raid/cabin.js'
import {moulded} from '../bucket.js'
import {alloyOf,aramid,cagePaint,tint} from './dash.js'

// The cabin around the driver's eye. Metres from the middle of the head, with
// the car's centre line at x = .34. Bare paint, sheet and tubes, no trim.
const mid=.34,sides=[-1,1]
const floorPaint=m=>m.floor??=tint(m.bakelite,0x767a7b,{roughness:.55,metalness:.12})

function seat(shell,m,s){
  const cloth=tint(m.padded,0x55575c,{roughness:.93}),side=tint(m.padded,0x232428,{roughness:.9})
  const grid=(mat,us,vs,fn)=>surface(shell,mat,us.length-1,vs.length-1,(u,v,i,j)=>fn(us[i],vs[j]))
  const line=(mat,points,r)=>tube(shell,mat,r,points,Math.min(80,points.length*2),6)
  moulded({grid,line},{centre:cloth,side,piping:m.lacquer,edge:m.black,shell:aramid(m)},
    ([x,y,z])=>[mid+s*.35+x,y-1.245,z-.04],{to:.47,back:false,fine:1.3})
  // The side of the shell and its brackets down to the rails.
  for(const k of sides){
    block(shell,aramid(m),.007,.15,.38,mid+s*.35+k*.258,-.665,-.09,.003)
    block(shell,alloyOf(m),.005,.13,.3,mid+s*.35+k*.264,-.79,-.05,.002)
  }
}

function pedals(shell,m){
  const alloy=alloyOf(m)
  for(const [x,w,h,bend] of [[-.173,.062,.074,.028],[-.045,.062,.074,-.029],[.081,.046,.136,.016]]){
    tube(shell,m.graphite,.0085,[[x+bend,-.588,-.695],[x+bend,-.677,-.652],[x,-.755,-.602],[x,-.778,-.55]])
    const pad=group(shell,x,-.778,-.552,-.52)
    block(pad,alloy,w,h,.007,0,0,0,.003)
    for(let i=0;i<(h>.1?5:3);i++)for(const k of w>.05?[-1,0,1]:[-.5,.5])
      axial(pad,m.seam,.0055,.0014,k*.018,(i-(h>.1?2:1))*.0235,.0036,.0055,12)
    for(const y of [-.5,.5])block(pad,m.graphite,w-.006,.0028,.004,0,y*(h-.007),.0045)
  }
  // Perforated heel plates on both sides.
  for(const s of sides){
    const plate=group(shell,mid+s*.355,-.879,-.44)
    block(plate,alloy,.5,.007,.44,0,0,0,.002)
    for(let i=0;i<11;i++)for(let j=0;j<9;j++)axial(plate,m.seam,.0085,.0015,-.215+.043*i,.0036,-.18+.045*j,.0085,10).rotation.x=0
  }
  const rest=group(shell,.7,-.777,-.574,-.504)
  block(rest,alloy,.44,.246,.009,0,0,0,.003)
  for(let j=0;j<3;j++)for(let i=-4;i<=4;i++)axial(rest,m.seam,.016,.003,i*.046,(j-1)*.063,.0045,.016,14)
  for(const s of sides)tube(rest,cagePaint(m),.0125,[[s*.2,-.1,-.01],[s*.2,.08,-.09]],1,10)
}

function shifter(shell,m,dynamic,pipes){
  // A folded box carries the lever at knee height. Its rod and both water
  // pipes run back along the floor to the engine behind the seats.
  const alloy=alloyOf(m),floor=floorPaint(m)
  block(shell,floor,.15,.075,1.3,mid-.007,-.852,.05,.012)
  if(pipes)for(const s of sides){
    tube(shell,alloy,.0185,[[mid-.007+s*.1,-.858,-.6],[mid-.007+s*.1,-.858,.62]],1,16)
    for(const z of [-.45,.02,.42])block(shell,m.rubber,.048,.012,.022,mid-.007+s*.1,-.838,z,.004)
  }
  const tower=group(shell,.333,-.735,-.394)
  for(const s of sides){
    const cheek=new T.Shape()
    for(const [i,[a,b]] of [[-.13,-.09],[-.13,-.03],[-.034,.062],[.034,.062],[.13,-.03],[.13,-.09]].entries())cheek[i?'lineTo':'moveTo'](a,b)
    cheek.closePath()
    for(const x of [-.07,0,.07]){const hole=new T.Path();hole.absarc(x,-.045,.017,0,Math.PI*2,true);cheek.holes.push(hole)}
    const plate=new T.ExtrudeGeometry(cheek,{depth:.004,bevelEnabled:false,curveSegments:14})
    mesh(tower,plate,alloy,s*.038+(s>0?0:-.004),0,0,0,Math.PI/2)
    axial(tower,m.bright,.009,.006,s*.045,.036,0,.009,6).rotation.set(0,0,Math.PI/2)
  }
  block(tower,alloy,.08,.004,.07,0,.06,0,.0015)
  mesh(tower,new T.SphereGeometry(.021,20,12),m.graphite,0,.059,0)
  ring(tower,m.metal,.021,.003,0,.062,0,28).rotation.x=Math.PI/2
  tube(shell,m.bright,.009,[[.333,-.742,-.37],[.333,-.752,.62]],1,14)
  mesh(shell,new T.SphereGeometry(.0145,14,10),m.metal,.333,-.742,-.375)

  const lever=group(dynamic,.333,-.676,-.394,-.172,0,-.047)
  lever.name='Gear lever'
  tube(lever,m.bright,.0068,[[0,-.05,0],[0,.292,0]],1,16)
  tube(lever,m.graphite,.0105,[[0,.262,0],[0,.29,0]],1,18)
  mesh(lever,new T.SphereGeometry(.0255,32,20),alloy,0,.314,0).scale.y=1.12
  ring(lever,m.graphite,.0252,.0009,0,.314,0,40).rotation.x=Math.PI/2
  const plan=canvasMap(128,128,c=>{
    c.fillStyle='#1a1b1d';c.fillRect(0,0,128,128)
    c.strokeStyle=c.fillStyle='#ece8dc';c.textAlign='center';c.font='bold 24px Arial, sans-serif';c.lineWidth=4
    c.beginPath()
    for(let j=0;j<3;j++){
      const x=33+31*j
      c.fillText(1+j*2,x,40);c.fillText(j===2?'R':2+j*2,x,107);c.moveTo(x,46);c.lineTo(x,84)
    }
    c.moveTo(33,65);c.lineTo(95,65);c.stroke()
  })
  mesh(lever,new T.CircleGeometry(.0145,28),new T.MeshStandardMaterial({map:plan,roughness:.4}),0,.3432,0,-Math.PI/2)
  const brake=group(dynamic,.321,-.764,.064)
  brake.name='Handbrake'
  hydraulicLever(shell,brake,m)
  batch(lever);batch(brake)
  const motion={upright:true,knob:new T.Vector3(),handle:new T.Vector3()}
  return view=>{
    gate(view,motion)
    lever.rotation.z=-.047-(view.gear?motion.horizontal*.097:0)
    lever.rotation.x=-.172+(view.gear?motion.longitudinal*.115:0)
    brake.rotation.x=hydraulicAngle(motion.brake)
    motion.knob.set(0,.314,0).applyQuaternion(lever.quaternion).add(lever.position)
    motion.handle.set(0,.315,0).applyQuaternion(brake.quaternion).add(brake.position)
    return motion
  }
}

function door(shell,m,s,end){
  // Local +Z faces the crew. A painted frame with one aramid panel on it.
  const panel=group(shell,mid+.755*s,0,0,0,-s*Math.PI/2),w=end+.944,x=s*(end-.944)*.5
  block(panel,m.paint,w,.69,.05,x,-.55,-.045,.012)
  block(panel,m.black,end+.111,.02,.026,s*(end-.111)*.5,-.183,-.033,.005)
  block(panel,aramid(m),w-.1,.46,.005,x,-.6,-.0165,.002)
  tube(panel,m.black,.004,[[-1,-1],[-1,1],[1,1],[1,-1],[-1,-1]].map(([a,b])=>[x+a*(w-.1)/2,-.6+b*.23,-.015]).flatMap((p,i,all)=>i?[[(p[0]*.02+all[i-1][0]*.98),(p[1]*.02+all[i-1][1]*.98),p[2]],[(p[0]*.98+all[i-1][0]*.02),(p[1]*.98+all[i-1][1]*.02),p[2]]]:[]),60,6)
  for(const a of [-1,0,1])for(const b of [-1,1]){
    const [px,py]=[x+a*(w-.15)/2,-.6+b*.206]
    axial(panel,m.bright,.0085,.004,px,py,-.0125,.0095,16)
    block(panel,m.seam,.0105,.0018,.001,px,py,-.0102,0,0,0,.6)
  }
  // Webbing to pull it shut and a bare lever for the lock.
  const strap=u=>{const t=u*2-1;return [s*(-.12+.13*t),-.335-.052*(1-t*t),-.012+.03*(1-t**4)]}
  surface(panel,m.lacquer,20,1,(u,v)=>{const [a,b,c]=strap(s>0?u:1-u);return [a,b+(v-.5)*.036,c]})
  for(const t of [0,1]){const [a,b,c]=strap(t);block(panel,m.graphite,.026,.046,.006,a,b,c,.002);axial(panel,m.bright,.0055,.004,a,b,c+.005,.0055,6)}
  block(panel,m.graphite,.05,.034,.006,-.33*s,-.33,-.014,.002)
  tube(panel,m.metal,.005,[[-.345*s,-.33,-.01],[-.33*s,-.329,.012],[-.245*s,-.322,.016]],12,8)
}

function extinguisher(shell,m){
  const root=group(shell,.72,-.812,-.225)
  const bottle=axial(root,m.lacquer,.052,.29,0,0,0,.052,36)
  bottle.rotation.set(0,0,Math.PI/2)
  for(const s of sides){const cap=mesh(root,new T.SphereGeometry(.052,28,14),m.lacquer,s*.145,0,0);cap.scale.x=.55}
  axial(root,m.bright,.014,.05,.185,0,0,.014,16).rotation.set(0,0,Math.PI/2)
  block(root,m.graphite,.02,.03,.03,.2,.01,0,.004)
  for(const x of [-.085,.085]){
    ring(root,m.metal,.0535,.0032,x,0,0,40).rotation.y=Math.PI/2
    block(root,m.graphite,.026,.05,.075,x,-.045,0,.003)
  }
  tube(shell,alloyOf(m),.0045,[[.92,-.8,-.225],[.95,-.79,-.32],[.97,-.6,-.62],[.96,-.46,-.8]],30,7)
}

export function maxiLower(shell,m,dynamic,doors,pipes=true){
  const floor=floorPaint(m)
  block(shell,floor,1.66,.067,1.77,mid,-.919,-.162)
  block(shell,floor,1.65,.158,.28,mid,-.827,-.724)
  block(shell,floor,1.66,.52,.05,mid,-.63,-.915)
  for(const x of [-.32,-.14,.14,.32])block(shell,floor,.03,.009,1.05,mid+x*1.02,-.883,.1,.004)
  for(const s of sides){door(doors.get(s),m,s,doors.end);seat(shell,m,s)}
  pedals(shell,m)
  extinguisher(shell,m)
  return shifter(shell,m,dynamic,pipes)
}

// The bare roof and the front half of the cage. It follows the pillars a hand's
// width behind the glass, so it hides no more of the road than they do.
export function maxiSurround(shell,m,doors){
  const roof=tint(m.bakelite,0xb9b8b0,{roughness:.5,metalness:.06}),pipe=cagePaint(m),r=.0185
  const sheet=(u,v)=>{const a=2*u-1;return [mid+a*.768,.262+.036*(1-a*a),-.215+.8*v]}
  surface(shell,roof,30,12,sheet)
  surface(shell,roof,38,4,(u,v)=>{
    const [x,y,z]=onScreen(u*2-1,1,-.012),[a,b,c]=sheet(u,0),k=1-(1-v)**1.6
    return [T.MathUtils.lerp(x,a,v),T.MathUtils.lerp(y+.01,b,k),T.MathUtils.lerp(z,c+.004,v)]
  })
  block(shell,m.black,1.512,.022,.03,mid,.262,-.296,.008)
  for(const z of [.0,.3])block(shell,roof,1.42,.016,.05,mid,.281,z,.006)
  const pillar=(s,t)=>framePoint(s,t,.012,.062)
  for(const s of sides){
    const head=pillar(s,.97),x=mid+s*.703
    tube(shell,pipe,r,[[x+s*.03,-.89,-.7],[x+s*.035,-.45,-.86],pillar(s,.03),pillar(s,.35),pillar(s,.7),head,
      [mid+s*.7,.222,-.12],[mid+s*.69,.222,.15],[mid+s*.68,.215,.56]],70,14)
    // Crossed bars in the lower half of the door, joined by a plate.
    tube(shell,pipe,r,[[x,-.826,-.696],[x,-.424,.251],[x,-.32,.5]],8,14)
    tube(shell,pipe,r,[[x,-.523,-.697],[x,-.825,.264]],1,14)
    block(shell,pipe,.011,.085,.1,x,-.635,-.262,.004)
    tube(shell,m.rubber,.027,[[x,-.56,-.07],[x,-.43,.236]],1,14)
    const cap=group(doors.get(s),mid+.792*s,-.211,-.526)
    block(cap,m.paint,.051,.03,.84,0,.014,0,.006)
    block(cap,m.black,.027,.026,.84,0,.03,0,.004)
    block(cap,m.graphite,.004,.012,.6,-.027*s,.006,.04)
  }
  tube(shell,pipe,r,[[mid-.737,-.42,-.86],[mid+.737,-.42,-.86]],1,16)
  const [a,b]=sides.map(s=>pillar(s,.965))
  tube(shell,pipe,r,[a,[mid,a[1]+.022,a[2]+.012],b],30,14)
  tube(shell,pipe,.0165,[[mid-.66,.222,-.1],[mid+.66,.216,.52]],1,14)
  // Reading lamp for the notes on a bent stalk.
  tube(shell,m.black,.0052,[[mid+.69,.2,-.16],[mid+.64,.13,-.2],[mid+.585,.075,-.235]],16,8)
  axial(shell,m.graphite,.015,.034,mid+.578,.066,-.24,.011,18).rotation.set(.9,0,.5)
}

// The inside mirror looks out between the blades of the engine cover.
export function louvredMirror(mirror){
  const map=canvasMap(512,136,(c,w,h)=>{
    c.fillStyle='rgba(9,10,11,.97)';c.fillRect(0,0,w,h)
    c.globalCompositeOperation='destination-out'
    c.fillStyle='#000';c.beginPath();c.roundRect(38,14,w-76,h-28,16);c.fill()
    c.globalCompositeOperation='source-over'
    c.save();c.beginPath();c.roundRect(38,14,w-76,h-28,16);c.clip()
    for(let i=0;i<6;i++){
      const y=17+i*19.4,shade=c.createLinearGradient(0,y,0,y+8)
      shade.addColorStop(0,'rgba(48,50,52,.96)');shade.addColorStop(.4,'rgba(19,20,21,.97)');shade.addColorStop(1,'rgba(12,13,14,.95)')
      c.fillStyle=shade;c.fillRect(38,y,w-76,7.4)
    }
    c.restore()
    c.strokeStyle='rgba(20,21,22,1)';c.lineWidth=5;c.beginPath();c.roundRect(38,14,w-76,h-28,16);c.stroke()
  })
  const o=mesh(mirror,new T.PlaneGeometry(.201,.201/3.8),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),0,0,.0068)
  o.name='Louvres in the mirror'
}
