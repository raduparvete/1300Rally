import {Group,Object3D,Vector3} from 'three'
import {exhaustLayout,sportPoint,muscelPoint} from '../exhaustDamage.js'
import {megaphone} from './wild/coasta/road.js'
import {foundry,alloy,iron,bright,baked,casting,galvanised,cavity} from './dacia1300/machining.js'

const tau=Math.PI*2
const steel=alloy(0xb2aba1,.43,.81),tin=alloy(0x87847a,.598,.623)
const oxide=alloy(0x6a4834,.69,.32)

// A hollow, sooted mouth with a turned-over steel lip. The outer edge of
// the lip is the rim that contacts the road, including on the short Sport.
function outlet(b,m,form,length,plain=false){
  const [x,y,z]=form.tip,r=form.radius
  const tube=m?.pipe||(plain?baked:steel),dark=m?.grille||cavity
  const n=m?9:26
  const skin=(mat,a,bottom,radius)=>b.grid(mat,n,1,(u,t)=>
    [x+radius*Math.cos(u*tau),y+radius*Math.sin(u*tau),z+a+(bottom-a)*t])
  skin(tube,-length,-.001,r-.0015)
  skin(dark,0,-.061,r-.004)
  b.cyl(dark,[x,y,z-.061],r-.003,.001,'z',n)
  if(m)return
  b.ring(plain?oxide:bright,[x,y,z],r-.002,.002,'z',n)
  if(plain)return
  b.ring(oxide,[x,y,z-length+.012],r-.001,.0018,'z',n)
  skin(iron,-length+.017,-length+.026,r-.0005)
}

function longitudinal(b,m,form,entry){
  const at=entry?.family==='sport'?sportPoint:entry?.family==='m461'?muscelPoint:p=>p
  const r=form.radius-.01
  b.line(m?.steel||steel,[form.hinge,at([-.39,.297,1.554]),at([-.465,.271,1.605]),
    at([-.478,.257,1.66])],r,12,16)
  // Rolled oval jacket, swaged end caps and the hooks still welded to
  // both bands. The torn upper rubber stays on the boot floor.
  const oval=(mat,z,r,d)=>b.grid(mat,28,1,(u,t)=>at([
    -.478+Math.cos(u*tau)*r,.278+Math.sin(u*tau)*r*.714,z+(t-.5)*d]))
  oval(m?.pipe||steel,1.85,.095,.438)
  for(const z of [1.631,2.069]){
    b.blob(m?.steel||casting,at([-.478,.278,z]),[.096,.069,.015],null,24)
    if(m)continue
    oval(bright,z,.097,.011)
    b.cyl(iron,at([-.478,.257,z]),r+.014,.049,'z',17)
  }
  if(!m){
    for(const z of [1.684,2.015]){
      oval(galvanised,z,.097,.022)
      b.rod(iron,at([-.572,.283,z]),at([-.577,.344,z]),.008)
      b.cyl(steel,at([-.578,.344,z]),.008,.046,'x',9)
      b.bolt(at([-.602,.344,z]),.009,'x',galvanised)
    }
    b.rod(oxide,at([-.558,.241,1.637]),at([-.558,.241,2.063]),.003)
  }
  outlet(b,m,form,form.tip[2]-at([0,0,2.054])[2])
}

function transverse(b,m,form){
  b.cyl(m?.pipe||tin,[0,.3,1.799],.061,.599,'x',22)
  if(!m){
    for(const x of [-.294,-.248,.248,.294]){
      b.ring(iron,[x,.3,1.799],.062,.004,'x',19)
      if(Math.abs(x)<.29)b.rod(iron,[x,.351,1.803],[x,.372,1.762],.009)
    }
    b.cyl(oxide,[-.3,.303,1.796],.031,.016,'x',17)
  }
  b.line(m?.steel||baked,[[-.298,.303,1.796],[-.345,.299,1.8],[-.395,.291,1.844],
    [-.436,.287,1.909],[-.437,.287,1.933]],.024,12,18)
  outlet(b,m,form,.091)
}

function utility(b,m,form){
  b.line(m?.steel||baked,[form.hinge,[-.357,.319,1.742],[-.369,.292,2.148],
    [-.384,.283,2.196],[-.388,.28,2.235]],.024,12,24)
  if(!m){
    b.ring(iron,[-.37,.292,2.145],.026,.004,'z')
    b.rod(iron,[-.377,.312,2.135],[-.424,.367,2.133],.009)
    b.cyl(galvanised,[-.425,.367,2.133],.009,.061,'x',11)
    b.cyl(galvanised,[-.386,.28,2.226],form.radius+.002,.029,'z',20)
  }
  outlet(b,m,form,.115)
}

// Wide, flat silencer beside the spare wheel and a plain cut pipe.
function saddle(b,m,form){
  b.line(m?.steel||baked,[form.hinge,[-.41,.288,1.36],[-.428,.29,1.42],[-.436,.293,1.46]],.0215,12,12)
  const can=[[1.432,.3],[1.442,.84],[1.456,.98],[1.468,1],[1.782,1],[1.794,.98],[1.808,.84],[1.818,.3]]
  b.grid(m?.pipe||tin,m?14:34,m?can.filter((_,i)=>i%2):can,(u,[z,r])=>{
    const c=Math.cos(u*tau),s=Math.sin(u*tau),p=.72,x=-.436-.022*(z-1.45)/.36
    return [x+.082*r*Math.sign(c)*Math.abs(c)**p,.296+.047*r*Math.sign(s)*Math.abs(s)**p,z]
  })
  const [x,y,z]=form.tip,wide=form.radius
  b.line(m?.steel||baked,[[-.457,.3,1.808],[-.445,.302,1.86],[-.418,y-.028,1.94],[x-.003,y-.008,2.0],[x,y,z-.052]],wide-.001,m?8:18,m?10:18)
  if(!m){
    for(const z of [1.52,1.74]){b.rod(iron,[-.44,.34,z],[-.44,.372,z],.005);b.box(casting,[-.44,.35,z],[.05,.012,.02],.003)}
    b.rod(iron,[-.418,.336,1.94],[-.36,.36,1.94],.005)
  }
  outlet(b,m,form,.06,wide<.03)
}

// Short and wide, from a box across the back of the gearbox.
function racing(b,m,form){
  const [x,y,z]=form.tip,r=form.radius
  b.line(m?.steel||baked,[form.hinge,[0,.326,1.61],[0,.31,1.68]],.034,14,10)
  b.cyl(m?.pipe||tin,[0,.31,1.82],.078,.3,'z',26)
  for(const a of [1.67,1.97])b.blob(m?.steel||casting,[0,.31,a],[.078,.078,.014],null,24)
  if(!m)for(const a of [1.74,1.9]){b.ring(galvanised,[0,.31,a],.079,.004,'z',24);b.rod(iron,[0,.388,a],[0,.45,a],.007)}
  b.line(m?.steel||baked,[[0,.31,1.97],[0,.314,2.05],[x,y,z-.09]],r-.004,20,10)
  outlet(b,m,form,.1)
}

// Under the cab floor to the left and out through the sill, cut off square.
function sidePipe(b,m,form){
  const [x,y,z]=form.tip,r=form.radius,tube=m?.pipe||steel,dark=m?.grille||cavity,n=m?10:30
  b.line(m?.steel||tin,[form.hinge,[-.385,.252,.42],[-.47,.258,.56],[-.58,.264,.67],[-.69,y,z],[-.78,y,z]],r-.003,m?14:36,m?9:18)
  const skin=(mat,a,c,radius)=>b.grid(mat,n,1,(u,t)=>[x+a+(c-a)*t,y+radius*Math.cos(u*tau),z+radius*Math.sin(u*tau)])
  skin(tube,.13,.001,r-.0015);skin(dark,0,.075,r-.004)
  b.cyl(dark,[x+.075,y,z],r-.003,.001,'x',n)
  if(m)return
  b.ring(bright,[x,y,z],r-.002,.002,'x',n)
  b.ring(oxide,[x+.115,y,z],r-.001,.0022,'x',n)
  b.ring(galvanised,[-.47,.258,.56],r+.002,.0045,'x',n)
  b.rod(iron,[-.56,.3,.66],[-.56,.345,.66],.006);b.cyl(galvanised,[-.56,.345,.66],.014,.03,'y',10)
}

// A heavy shunt can move the fixed pipe several centimetres towards the
// axle. Connect that displaced socket to the rigid assembly with a ribbed
// flex. The mount follows the very same vertices used for dents and rewind.
function coupling(shell,floor,form){
  const axis=new Vector3(0,0,1),delta=new Vector3(),hinge=new Vector3(...form.hinge)
  const a=floor.geometry.attributes.position
  let socket=0,nearest=Infinity,version=-1
  for(let i=0;i<a.count;i++){
    const d=delta.fromBufferAttribute(a,i).distanceToSquared(hinge)
    if(d<nearest){nearest=d;socket=i}
  }
  const rest=new Vector3().fromBufferAttribute(a,socket)
  const b=foundry('Exhaust bellows')
  b.grid(iron,12,24,(u,t)=>{
    const r=.022+.003*Math.cos(12*tau*t)
    return [r*Math.cos(tau*u),r*Math.sin(tau*u),.128*t]
  })
  const flex=b.finish(.76)
  flex.position.copy(hinge)
  flex.visible=false
  flex.scale.z=.001
  shell.add(flex)
  return ()=>{
    if(version===a.version)return
    version=a.version
    delta.fromBufferAttribute(a,socket).sub(rest)
    const length=delta.length()
    flex.visible=length>.01
    if(!flex.visible)return
    flex.quaternion.setFromUnitVectors(axis,delta.normalize())
    flex.scale.z=length/.128
  }
}

// A single rigid assembly pivots at the flexible joint. Compact cars use
// their existing paint atlas and the same LOD, shadow and fade passes.
export function fitExhaust(shell,entry,{m,lightBatch,floor}={}){
  const form=exhaustLayout(entry)
  const name='Trailing exhaust'
  const b=m?lightBatch(name,m):foundry(name)
  if(m){
    const [x,y,z]=form.hinge
    b.rod(m.steel,form.hinge,[x,y+.108,z-.064],.029)
  }
  if(form.side)sidePipe(b,m,form)
  else if(form.transverse)transverse(b,m,form)
  else if(entry?.wild==='maxi')racing(b,m,form)
  else if(entry?.wild==='coasta')megaphone(b,m,form)
  else if(entry?.family==='logan')saddle(b,m,form)
  else if(entry?.family==='pickup')utility(b,m,form)
  else longitudinal(b,m,form,entry)
  const part=m?b.finish():b.finish((x,y)=>.96-.55*Math.max(0,y-.16),-1)
  const pivot=new Group()
  pivot.name='Exhaust flex joint'
  pivot.position.set(...form.hinge)
  part.position.copy(pivot.position).negate()
  // Gas and flame start here, wherever dents, springs and shake put it.
  const mouth=new Object3D()
  mouth.name='Tailpipe mouth'
  mouth.position.set(...form.tip).sub(pivot.position)
  if(form.side)mouth.rotation.y=-Math.PI/2
  pivot.add(part,mouth)
  shell.add(pivot)
  const connect=floor&&coupling(shell,floor,form)
  function update(view){
    connect?.()
    const tail=view?.condition?.tail
    const drop=tail?.angle||0
    const down=drop+(view?.pipe?.lift||0),across=(tail?.pan||0)+(view?.pipe?.swing||0)
    pivot.rotation.set(form.transverse?0:down,across,form.transverse?down:0,'YXZ')
  }
  update.outlet={mouth,radius:form.radius}
  return update
}
