import {liveAxle,springPack,propShaft,swingArm,rearDisc} from '../coachworks/axleParts.js'
import {shellFor} from '../coachworks/profiles.js'
import {trailingArm,twistBeam,springPan} from '../logan/under.js'
import {exposedBrake,placeBrake,brokenBall,rearBeamPose} from '../exposedBrake.js'
import {stubRadius} from '../../hubs.js'
import {wildBrake} from '../wild/brakes.js'
import {coilAxle} from '../wild/lup/axle.js'
import {stance} from '../wild/stance.js'
import * as T from 'three'
import {axle} from './extBody.js'
import {foundry,iron,bright,rubber,galvanised,casting,graphite,alloy,enamel} from './machining.js'
import {tau} from './extSurface.js'

const pressed=alloy(0x474440,.5,.5)
function rearBeam(){
  const b=foundry('Rear dead axle')
  const rows=[[-.044,.021],[-.046,-.016],[-.035,-.03],[.033,-.03],[.043,-.021],[.043,.021],[-.044,.021]]
  const path=[[-.59,-.009],[-.546,-.044],[-.48,-.058],[-.371,-.055],[-.293,-.042],
    [-.18,-.008],[0,-.004],[.177,-.007],[.283,-.039],[.373,-.056],[.48,-.058],[.548,-.046],[.59,-.009]]
  b.grid(pressed,rows,path,([z,y],[x,v])=>[x,y+v,z])
  for(const s of [-1,1]){
    b.grid(graphite,[.041,.051],path,(z,[x,v])=>[x,v+.01,s*z])
    const x=s*.454
    b.cyl(graphite,[x,-.047,-.01],.09,.028,'y',23,.07)
    b.ring(iron,[x,-.034,-.01],.078,.005)
    b.cyl(iron,[s*.564,-.009,0],.053,.066,'x')
    b.cyl(graphite,[s*.433,-.047,0],.032,.119,'x')
    b.bolt([s*.497,-.047,0],.011,'x',galvanised,true)
  }
  b.line(galvanised,path.map(([x,v])=>[x,v+.019,.047]),.003,5,21)
  b.box(iron,[0,-.003,-.051],[.162,.039,.045],.006)
  return b.finish(.82)
}

// X is outboard in the wheel basis. The upright steers without spinning.
function brakes(front,sport,raid,battle,logan){
  const b=foundry(front?'Front upright and caliper':'Rear hub and backplate')
  const radius=logan?(front?.1295:.1085):raid?(front?.14:.127):battle?(front?.127:.111):front?.114:sport?.113:.09
  if(battle){
    // The open Battle wheels expose the hub and pad carrier. The carrier
    // steers with this upright, clear of the spinning rim and spokes.
    b.cyl(iron,[-.021,0,0],.072,.087,'x',20)
    b.cyl(galvanised,[.024,0,0],.065,.017,'x',24)
    if(front){
      b.cyl(galvanised,[-.055,0,0],radius-.004,.007,'x',40)
      b.cyl(graphite,[-.049,0,0],.082,.006,'x',32)
      for(const delta of [.012,.029])b.ring(casting,[-.051,0,0],radius-delta,.001,'x',36)
      const tint=alloy(raid||sport?0xb32718:0x79675a,.52,.24)
      b.box(tint,[-.027,.023,radius-.019],[.066,.099,.042],.009,[-.22,0,0])
      for(const s of [-1,1])b.cyl(iron,[.006,.023+s*.031,radius-.021-s*.006],.008,.008,'x',6)
    }
  }else if(raid){
    // Leave the spokes open all the way to these real hub surfaces.
    b.cyl(iron,[-.021,0,0],.074,.095,'x',22)
    b.cyl(galvanised,[.021,0,0],.062,.019,'x',24)
    if(front){
      b.cyl(graphite,[-.053,0,0],.132,.012,'x',32)
      b.cyl(iron,[-.044,0,0],.14,.009,'x',32)
      b.box(alloy(0xb61c12,.48,.21),[-.02,.04,.122],[.068,.112,.045],.012,[-.31,0,0])
    }
  }
  if(front){
    b.cyl(casting,[-.061,0,0],radius,.01,'x',32)
    b.ring(bright,[-.066,0,0],radius-.006,.003,'x',32)
    b.cyl(iron,[-.069,0,0],.063,.028,'x',20)
    b.box(iron,[-.066,.017,.089],[.084,.109,.066],.017,[-.24,0,0])
    b.cyl(casting,[-.106,.02,.088],.032,.024,'x',14)
    b.box(graphite,[-.094,0,0],[.056,.222,.056],.015,[.096,0,0])
    for(const s of [-1,1])b.cyl(graphite,[-.099,s*.11,s*.007],.027,.058,'z',11)
    b.rod(iron,[-.083,0,.026],[-.103,-.022,.127],.019)
    b.bolt([-.103,-.011,.127],.012,'y',galvanised,true)
  }else{
    b.cyl(graphite,[-.062,0,0],radius,.057,'x',28)
    b.cyl(iron,[-.091,0,0],radius*.79,.01,'x',22)
    b.cyl(graphite,[-.097,0,0],radius*.36,.032,'x',14)
    b.ring(iron,[-.089,0,0],radius,.004,'x',28)
  }
  for(let i=0;i<4;i++)b.bolt([front?-.084:-.097,.05*Math.cos(tau*i/4),.05*Math.sin(tau*i/4)],.008,'x')
  return b.finish(.81)
}

function coiledStrut(front){
  const b=foundry(front?'Front coil spring':'Rear coil spring')
  b.helix(enamel,[0,.5,0],front?.066:.068,.007,1,front?7:5,12)
  b.cyl(graphite,[0,.085,0],.081,.059,'y',18)
  b.ring(iron,[0,.117,0],.073,.006)
  b.cyl(rubber,[0,.971,0],.077,.058,'y',18)
  return b.finish(.93)
}

function shaft(){
  const b=foundry('Half shaft and CV boots')
  b.cyl(iron,[0,.5,0],.0145,.995)
  b.cyl(graphite,[0,.488,0],.025,.089)
  for(const d of [0,1]){
    b.cyl(graphite,[0,d?.942:.058,0],.043,.118,'y',14)
    b.cyl(bright,[0,d?.984:.016,0],.046,.028,'y',14)
    for(let i=0;i<6;i++){
      const v=.063+i*.033,r=.042-.0036*i
      b.cyl(rubber,[0,d?1-v:v,0],r,.021,'y',12,r+.005)
      b.cyl(rubber,[0,d?.986-v:v+.012,0],r-.006,.022,'y',12,r)
    }
    b.cyl(galvanised,[0,d?.734:.266,0],.022,.031,'y',14)
  }
  return b.finish(.85)
}

const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),up=vec(0,1,0),ahead=vec(0,0,1),right=vec(1,0,0)
const armLength=.42
const cylinder=new T.CylinderGeometry(1,1,1,9)
export function articulate(root,shell,wheels,entry){
  const shape=shellFor(entry)
  const truck=shape?.pickup||shape?.ims,swing=shape?.eleven,twist=shape?.logan,mid=shape?.engineAt==='middle',halfBase=shape?.axle||axle
  const lup=entry?.wild==='lup',track=lup?stance.lup.track:shape?.track||1.312
  const lift=truck?.079:0,dx=swing?-.034:0
  const beam=swing||twist||mid?null:truck?liveAxle(shape.track):lup?coilAxle(track):rearBeam()
  // Struts in front, two trailing arms joined by a beam that twists behind.
  const arms=twist?[-1,1].map(()=>trailingArm(armLength)):null,cross=twist?twistBeam():null,pans=twist?[springPan(),springPan()]:null
  const strut=[coiledStrut(true),truck?null:coiledStrut(false)]
  const brake=mid||shape?.wild==='varf'?[wildBrake(true),wildBrake(false,!mid)]:[brakes(true,entry?.works,shape?.raid,entry?.battle,twist),
    swing?rearDisc():brakes(false,entry?.gordini||truck,shape?.raid,entry?.battle,twist)]
  const bare=[exposedBrake(entry,true),exposedBrake(entry,false)]
  const drive=swing?swingArm():shaft()
  const packs=truck?[springPack(-1),springPack(1)]:null
  // Gearbox flange and centre bearing, in the body.
  const line=truck?[[0,.354,-.715],[0,.357,.14]]:lup?[[0,.32,-.611],[0,.29,.06]]:null
  const cardan=line?[propShaft('Forward propeller shaft'),propShaft('Rear propeller shaft')]:null
  const moving=new T.Group()
  moving.name='Suspension and steering'
  const rods=new T.InstancedMesh(cylinder,new T.MeshStandardMaterial({metalness:.59,roughness:.43}),48)
  rods.name='Links, wishbones and dampers'
  rods.castShadow=rods.receiveShadow=true
  rods.instanceMatrix.setUsage(T.DynamicDrawUsage)
  rods.frustumCulled=false
  moving.add(rods)
  if(beam)moving.add(beam)
  if(twist)moving.add(...arms,cross,...pans)
  if(cardan)moving.add(...cardan)
  root.add(moving)
  const rack=wheels.map(({hub,end,s})=>{
    const coil=strut[+(end>0)]?.clone()
    const leaves=truck&&end>0?packs.map(part=>part.clone()):null
    const half=(swing||mid?end>0:end<0)?drive.clone():null
    const clamp=brake[+(end>0)].clone()
    const stub=bare[+(end>0)].clone()
    // Left-hand wheel has a 180° rotation. Keep both steering arms aft.
    if(s<0)clamp.scale.z=stub.scale.z=-1
    hub.add(clamp,stub)
    if(coil)moving.add(coil)
    if(half)moving.add(half)
    if(leaves)moving.add(...leaves)
    return {coil,half,leaves,clamp,stub}
  })
  const mat=new T.Matrix4(),transform=new T.Matrix4()
  const v=vec(),centre=vec(),scale=vec(),q=new T.Quaternion(),A=vec(),B=vec(),C=vec()
  const shaftRoll=new T.Quaternion(),pin=vec(),low=vec(),ends=[vec(),vec()]
  let at=0,painted=false
  const body=(p,x,y,z)=>p.set(x,y,z).applyMatrix4(transform)
  const mount=(piece,a,b)=>{
    v.subVectors(b,a)
    piece.scale.y=v.length()
    piece.quaternion.setFromUnitVectors(up,v.normalize())
    // Spring and CV boot profiles have their origin at the lower end.
    piece.position.copy(a)
  }
  function link(a,b,r,finish=iron){
    centre.copy(a).lerp(b,.5)
    scale.set(r,v.subVectors(b,a).length(),r)
    q.setFromUnitVectors(up,v.normalize())
    rods.setMatrixAt(at,mat.compose(centre,q,scale))
    if(!painted)rods.setColorAt(at,finish.colour)
    at++
  }
  function shock(a,b,r){
    link(a,b,.009,bright)
    link(a,C.copy(a).lerp(b,.54),r,enamel)
    link(b,C.copy(a).lerp(b,.71),r*1.1,graphite)
  }
  return function move(){
    const pivot=shell.parent
    pivot.updateMatrix()
    shell.updateMatrix()
    transform.multiplyMatrices(pivot.matrix,shell.matrix)
    if(beam)rearBeamPose(beam,wheels,track)
    if(cardan){
      pin.set(0,0,-.19).applyMatrix4(beam.matrix)
      const phase=(wheels[1].rolling.rotation.x-wheels[3].rolling.rotation.x)*.5*41/9
      shaftRoll.setFromAxisAngle(up,phase)
      mount(cardan[0],body(A,...line[0]),body(B,...line[1]))
      mount(cardan[1],B,pin)
      for(const shaft of cardan)shaft.quaternion.multiply(shaftRoll)
    }
    at=0
    for(let i=0;i<4;i++){
      const {s,hub,end,rolling}=wheels[i]
      const {coil,half,leaves,clamp,stub}=rack[i]
      clamp.visible=rolling.visible
      placeBrake(stub,rolling)
      if(end<0){
        hub.updateMatrix()
        const wheel=(x,y,z)=>B.set(-x,y,z*s).applyMatrix4(hub.matrix)
        if(half)mount(half,twist?body(A,s<0?-.268:.02,.315,-1.36):body(A,s*.167,.297+lift,-halfBase),wheel(.094,0,0))
        if(twist){
          // Pressed lower arm, ball joint, strut with its coil, track rod and
          // the drop link of the anti-roll bar.
          wheel(.085,stub.visible?brokenBall:-.088,0)
          // With the wheel gone the car rests on its hub. The arm stays off the road.
          const least=stub.visible?hub.position.y-stubRadius+.03:-1
          const inboard=z=>{body(A,s*.42,.226,z);A.y=Math.max(A.y,least);return A}
          for(const z of [-1.4,-1.23])link(inboard(z),B,z<-1.3?.015:.019,pressed)
          inboard(-1.315);link(A,C.copy(A).lerp(B,.6),.024,pressed)
          wheel(.098,.03,.0);body(A,s*.56,.86,-1.3)
          const foot=low.copy(B)
          link(foot,C.copy(foot).lerp(A,.52),.026,enamel);link(A,C.copy(A).lerp(foot,.52),.011,bright)
          mount(coil,C.copy(foot).lerp(A,.5),A)
          wheel(.09,.03,.122);link(body(A,s*(.43)+.07*Math.sin(hub.rotation.y-(s<0?Math.PI:0)),.318,-1.17),B,.0085,galvanised)
          link(C.copy(foot).lerp(body(A,s*.56,.86,-1.3),.12),body(A,s*.47,.25,-1.2),.006,galvanised)
          if(s<0)link(body(A,-.47,.25,-1.2),body(B,.47,.25,-1.2),.011,pressed)
          continue
        }
        for(const upper of [false,true]){
          const y=upper?.11:stub.visible?brokenBall:-.11,h=upper?.424:.202,z=upper?.136:.177
          wheel(.099,y,y*.062)
          const x=s*((upper?.35:.343)+dx)
          for(const d of [-1,1]){
            body(A,x,h+lift*.62,-halfBase+d*z)
            if(stub.visible&&!upper)A.y=Math.max(A.y,hub.position.y-stubRadius+.024)
            link(A,B,upper?.017:.023,pressed)
            if(!upper){
              C.copy(B).lerp(A,.2)
              C.y+=.018
              link(A,C,.0125,graphite)
            }
          }
        }
        body(A,s*(.335+dx)+.101*Math.sin(hub.rotation.y-(s<0?Math.PI:0)),.266+lift*.7,-halfBase+.129)
        wheel(.103,-.02,.127)
        link(A,B,.0097,galvanised)
        link(A,C.copy(A).lerp(B,.52),.019,rubber)
        // The tall coil bears on the upper arm. Its top follows the shell.
        wheel(.099,.116,.007)
        B.lerp(body(A,s*(.35+dx),.424+lift*.6,-halfBase),.29)
        body(A,s*(.443+dx),.735+lift,-halfBase)
        mount(coil,B,A)
        shock(B,A,.021)
      }else if(mid){
        // Double wishbones, a toe link and a coil-over ahead of the shaft. The
        // front leg of the lower arm bends outwards to carry the coil.
        hub.updateMatrix()
        const wheel=(x,y,z)=>B.set(-x,y,z*s).applyMatrix4(hub.matrix)
        mount(half,body(A,s*.167,.297,halfBase),wheel(.094,0,0))
        const least=stub.visible?hub.position.y-stubRadius+.024:-1
        for(const upper of [false,true]){
          wheel(.099,upper?.11:stub.visible?brokenBall:-.11,0)
          for(const d of [-1,1]){
            body(A,s*(upper?.36:.33),upper?.4:.205,halfBase+d*(upper?.12:.17))
            if(!upper)A.y=Math.max(A.y,least)
            if(upper||d>0){link(A,B,upper?.016:.0205,pressed);continue}
            low.copy(B).lerp(A,.35);low.z-=.07
            link(A,low,.0205,pressed)
            link(low,B,.0205,pressed)
          }
        }
        body(A,s*.34,.27,halfBase+.19)
        wheel(.103,-.02,.127)
        link(A,B,.0097,galvanised)
        low.y+=.02
        mount(coil,low,body(A,s*.478,.7,halfBase-.13))
        shock(low,A,.021)
      }else if(twist){
        const n=+(s>0),bush=body(A,s*.575,.292,.9)
        hub.updateMatrix()
        B.set(-.127,0,0).applyMatrix4(hub.matrix)
        const arm=arms[n]
        arm.position.copy(bush)
        arm.quaternion.setFromUnitVectors(ahead,v.subVectors(B,bush).normalize())
        arm.scale.z=bush.distanceTo(B)/armLength
        // Spring seat on the inside of the arm, damper behind the wheel.
        ends[n].copy(bush).lerp(B,.34)
        low.copy(bush).lerp(B,.52);low.x-=s*.1;low.y-=.03
        pans[n].position.copy(low)
        link(low,C.copy(bush).lerp(B,.5),.022,pressed)
        mount(coil,low,body(A,s*.456,.44,1.115))
        C.copy(B);C.x-=s*.03;C.z+=.05;C.y-=.03
        shock(C,body(A,s*.545,.66,1.31),.021)
        if(n){
          v.subVectors(ends[1],ends[0])
          cross.position.copy(ends[0]);cross.scale.x=v.length()
          cross.quaternion.setFromUnitVectors(right,v.normalize())
        }
      }else if(swing){
        // No connecting beam. Ride and camber move each stub around the
        // trunnion at the side of the transaxle.
        hub.updateMatrix()
        B.set(-.087,0,0).applyMatrix4(hub.matrix)
        mount(half,body(A,.133*s,.301,halfBase),B)
        B.lerp(A,.206)
        B.y+=.038
        mount(coil,B,body(A,.439*s,.607,halfBase-.022))
        B.set(-.112,-.019,s*.038).applyMatrix4(hub.matrix)
        shock(B,body(A,.482*s,.581,halfBase+.103),.017)
        B.set(-.138,-.023,-.053*s).applyMatrix4(hub.matrix)
        link(B,body(A,.411*s,.26,.582),.021,pressed)
        link(B,body(A,.236*s,.27,.745),.013,iron)
      }else if(truck){
        B.set(.452*s,-.061,0).applyMatrix4(beam.matrix)
        mount(leaves[0],B,body(A,.452*s,.373,halfBase-.626))
        mount(leaves[1],B,body(A,.452*s,.39,halfBase+.664))
        B.set(.513*s,-.041,-.044).applyMatrix4(beam.matrix)
        shock(B,body(A,.422*s,.578,halfBase-.235),.022)
      }else{
        B.set(.433*s,-.047,0).applyMatrix4(beam.matrix)
        body(A,.432*s,.225,.651)
        link(A,B,.031,pressed)
        A.y+=.017;B.y+=.017
        link(A,B,.026,graphite)
        B.set(s*.454,-.034,-.01).applyMatrix4(beam.matrix)
        mount(coil,B,body(A,s*.454,.431,1.21))
        B.set(.51*s,-.04,.013).applyMatrix4(beam.matrix)
        shock(B,body(A,s*.494,.516,1.327),.018)
        if(lup)B.set(s*.061,.052,-.062).applyMatrix4(beam.matrix)
        else B.set(s*.061,-.003,-.051).applyMatrix4(beam.matrix)
        link(B,body(A,s*.245,.303,.786),.018)
      }
    }
    rods.count=at
    rods.instanceMatrix.needsUpdate=true
    painted=true
  }
}
