import {Color,Group,Vector2} from 'three'
import {batch,material,mix,seq,smooth,tau} from '../dacia1300/extSurface.js'
import {saloon} from '../dacia1300/extBody.js'
import {pressParts} from '../dacia1300/deformation.js'
import {beaconOn,beaconTurn,roofBlow} from '../../beacon.js'
import {layouts} from './lampPlaces.js'

const turn=(b,mat,[x,y,z],profile,n=40,flute)=>b.grid(mat,seq(n,0,tau),profile,(a,[r,h])=>{
  const k=flute?flute(a,h):0
  return [x+(r+k)*Math.cos(a),y+h,z-(r+k)*Math.sin(a)]
})
// Turned about an axis along the car, with the mouth to the front.
const bell=(b,mat,[x,y,z],profile,n=40)=>b.grid(mat,seq(n,0,tau),profile,(a,[r,d])=>[x+r*Math.cos(a),y+r*Math.sin(a),z+d])

function loudspeaker(b,f,at,stand){
  const [x,y,z]=at
  bell(b,f.horn,at,[[.0985,-.146],[.104,-.147],[.1055,-.143],[.103,-.138],[.093,-.121],[.079,-.093],[.069,-.06],[.064,-.02],
    [.066,.006],[.069,.012],[.069,.07],[.066,.084],[.05,.097],[.022,.103],[0,.104]])
  bell(b,f.horn,at,[[.0985,-.146],[.088,-.122],[.074,-.093],[.063,-.06],[.058,-.03]])
  // The sound folds back round a central cone, which closes the view inside.
  bell(b,f.horn,at,[[.058,-.03],[.052,-.028],[.045,-.05],[.041,-.09],[.037,-.104],[.024,-.113],[0,-.116]],28)
  bell(b,f.dark,at,[[.0645,-.021],[.0665,-.018],[.0665,.003]],32)
  for(const s of [-1,1]){
    b.box(f.dark,[x+s*.073,y-.028,z+.038],[.006,.088,.022],.002)
    b.cyl(f.dark,[x+s*.078,y+.002,z+.038],.009,.008,'x',10)
  }
  b.box(f.dark,[x,y-.0745,z+.038],[.152,.006,.022],.002)
  b.cyl(f.dark,[x,y-.074-stand*.5,z+.038],.011,stand,'y',10)
}

function foot(b,f,s,z,from){
  const [x,y]=saloon.roof(z,1)
  b.box(f.enamel,[s*(x+.004),y+.011,z],[.026,.042,.052],.006)
  b.cyl(f.dark,[s*(x+.019),y+.014,z],.0075,.009,'x',6)
  if(from)b.rod(f.enamel,[s*x,y+.018,z],from,.0125,12)
}

function crossbar(b,f){
  const z=.236,h=1.474
  const path=[]
  for(const s of [-1,1]){
    const side=[[s*.618,1.372,z],[s*.612,1.412,z],[s*.592,1.449,z],[s*.555,1.469,z],[s*.5,h,z]]
    path.push(...(s<0?side:side.reverse()))
  }
  path.splice(5,0,[-.25,h+.004,z],[0,h+.005,z],[.25,h+.004,z])
  b.line(f.enamel,path,.0145,12,72)
  for(const s of [-1,1])foot(b,f,s,z)
  for(const s of [-1,1]){
    b.box(f.enamel,[s*.462,1.4845,z],[.052,.011,.052],.003)
    b.cyl(f.dark,[s*.462,1.468,z],.018,.012,'y',12)
  }
  for(const x of [-.036,.036])b.box(f.dark,[x,h+.006,z+.038],[.013,.036,.033],.003)
}
function frame(b,f){
  const h=1.466,x=.545,front=-.185,back=.395,r=.085
  const loop=[]
  for(let i=0;i<4;i++){
    const sx=i===0||i===3?1:-1,sz=i<2?1:-1
    for(const a of seq(6,Math.PI*.5*i,Math.PI*.5*(i+1)))
      loop.push([sx*(x-r)+r*Math.cos(a),h,(sz>0?back-r:front+r)+r*Math.sin(a)])
  }
  loop.push(loop[0])
  for(let i=1;i<loop.length;i++){
    b.rod(f.enamel,loop[i-1],loop[i],.0135,12)
    b.blob(f.enamel,loop[i],[.0135,.0135,.0135],null,10)
  }
  for(const s of [-1,1])for(const z of [front+.12,back-.12])foot(b,f,s,z,[s*x,h,z])
  // Two flat bars carry the lamp plate.
  for(const z of [.03,.2])b.box(f.enamel,[0,h+.004,z],[2*x-.01,.006,.034],.002)
  b.box(f.enamel,[0,h+.009,.115],[.27,.005,.262],.002)
  b.box(f.enamel,[.355,h+.009,.068],[.17,.005,.06],.002)
}

// The lens glows where the mirror points and flares as the beam crosses the
// eye. Shape and light share the angle, so the flash follows the sweep.
function lensGlass(){
  const beam={value:new Vector2(1,0)},power={value:0}
  const mat=material('Beacon glass',0x050c30,.1,0,{transparent:true,opacity:.92,envMapIntensity:1.35})
  mat.customProgramCacheKey=()=>'beacon-glass'
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{beaconBeam:beam,beaconPower:power})
    shader.vertexShader='varying vec3 lensSide,lensEye;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      lensSide=normal;
      lensEye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-position;
    `)
    shader.fragmentShader='varying vec3 lensSide,lensEye;uniform vec2 beaconBeam;uniform float beaconPower;\n'+
      shader.fragmentShader.replace('#include <opaque_fragment>',`
      if(beaconPower>0.){
        vec2 around=normalize(lensSide.xz+vec2(1e-4,0.));
        float near=max(0.,dot(around,beaconBeam));
        float across=max(0.,dot(normalize(lensEye.xz+vec2(1e-4,0.)),beaconBeam));
        float flash=pow(across,26.)*(.35+.65*near);
        vec3 blue=vec3(.035,.16,1.);
        outgoingLight+=beaconPower*(blue*(.42+2.1*pow(near,5.)+7.*flash)+vec3(.62,.78,1.)*5.5*flash*pow(near,3.));
        diffuseColor.a=mix(diffuseColor.a,1.,beaconPower*(.35+.65*flash));
      }
      #include <opaque_fragment>
    `)
  }
  return {mat,beam,power}
}

function dome(b,mat,at,{r,h,ribs}){
  const profile=[[r,0],[r*1.012,h*.06],[r*.995,h*.3],[r*.975,h*.55],[r*.955,h*.72],[r*.91,h*.83],[r*.8,h*.915],[r*.6,h*.967],[r*.32,h*.993],[0,h]]
  turn(b,mat,at,profile,ribs*6,(a,y)=>.0016*Math.cos(a*ribs)*(1-smooth((y/h-.62)/.14))*smooth(y/h*14))
}
function rotor(f,{r,h}){
  const b=batch('Turning mirror'),w=r*.72,top=h*.74,low=h*.16
  b.grid(f.mirror,seq(16,-1.25,1.25),seq(10),(a,t)=>{
    const y=mix(low,top,t),v=(2*t-1)
    return [-(w*(1-.34*v*v))*Math.cos(a),y,w*(1-.2*v*v)*Math.sin(a)]
  })
  b.cyl(f.metal,[0,low*.5,0],r*.42,low,'y',20)
  b.cyl(f.metal,[0,low+.006,0],.011,.02,'y',12)
  b.blob(f.bulb,[0,h*.42,0],[.011,.017,.011],null,12)
  return b.finish()
}

export function roofKit(m,entry){
  const layout=layouts[entry.beacons],{type}=layout
  const enamel=material('Beacon enamel',0xe9e8e1,.33,.02,{envMapIntensity:1.1})
  const f={enamel,horn:entry.beacons===1?material('Loudspeaker enamel',0xded9c6,.38,.02):enamel,
    dark:material('Beacon fittings',0x1b1d1f,.5,.35),mirror:material('Beacon mirror',0xf2f4f6,.08,1,{envMapIntensity:1.4}),
    metal:material('Beacon motor',0x8f9498,.35,.8),
    bulb:material('Beacon bulb',0xdfe9ff,.2,0,{emissive:new Color(0xbfd4ff),emissiveIntensity:0})}
  const group=new Group();group.name='Beacons and loudspeaker'
  const b=batch('Roof fittings')
  if(entry.beacons===2){
    crossbar(b,f)
    loudspeaker(b,f,[layout.horn[0],layout.horn[1]+.075,layout.horn[2]-.038],.022)
  }else{
    frame(b,f)
    loudspeaker(b,f,[layout.horn[0],layout.horn[1]+.042,layout.horn[2]],.024)
  }
  const lamps=layout.lamps.map(at=>{
    turn(b,f.enamel,at,type.base,40)
    b.cyl(f.dark,[at[0],at[1]+type.base.at(-1)[1]-.001,at[2]],type.r*1.02,.004,'y',36)
    const glass=lensGlass(),shade=batch('Beacon lens'),seat=[at[0],at[1]+type.base.at(-1)[1],at[2]]
    dome(shade,glass.mat,seat,type)
    // What the fall leaves in the rubber seal.
    const stump=batch('Broken beacon lens')
    stump.grid(glass.mat,seq(46,0,tau),1,(a,t)=>{
      const rise=t*type.h*(.1+.07*Math.sin(a*3+1)+.06*Math.sin(a*7+at[0]*9)+.04*Math.sin(a*17))
      return [seat[0]+type.r*Math.cos(a),seat[1]+Math.max(.002,rise),seat[2]-type.r*Math.sin(a)]
    })
    const whole=shade.finish(),broken=stump.finish(),mirror=rotor(f,type)
    broken.visible=false
    mirror.position.set(...seat)
    group.add(whole,broken,mirror)
    return {glass,whole,broken,mirror,seat}
  })
  const fixed=b.finish()
  group.add(fixed)
  // The bent roof carries its fittings along. The turning mirrors stay rigid
  // and follow the sheet under their own lamp.
  const steel=[fixed,...lamps.flatMap(l=>[l.whole,l.broken])].flatMap(g=>g.children)
  const probe=batch('Beacon seats')
  probe.grid(f.dark,lamps.length*2-1,1,(u,v)=>{
    const l=lamps[Math.min(lamps.length-1,Math.round(u*(lamps.length*2-1))>>1)]
    return [l.seat[0]+.002*v,l.seat[1]-.09,l.seat[2]+.002*u]
  })
  const seats=probe.finish().children,follow=pressParts(seats,1,entry),rest=seats[0].geometry.attributes.position.array.slice()
  function update(view={}){
    const c=view.condition,blow=roofBlow(c),crush=Math.min(1,blow/.09),broken=blow>.012,on=beaconOn(view)
    // Flattened between the roof and the road rather than pushed through it.
    const y=saloon.roof(.2,1)[1]
    group.scale.y=1-.66*crush
    group.position.y=y*.66*crush
    follow(c)
    const p=seats[0].geometry.attributes.position.array
    lamps.forEach((l,i)=>{
      l.whole.visible=!broken;l.broken.visible=broken
      let near=0
      for(let k=0;k<rest.length;k+=3)
        if(Math.abs(rest[k]-l.seat[0])<Math.abs(rest[near]-l.seat[0]))near=k
      l.mirror.position.set(l.seat[0]+p[near]-rest[near],l.seat[1]+p[near+1]-rest[near+1],l.seat[2]+p[near+2]-rest[near+2])
      const a=beaconTurn(view.rainClock,i)
      l.mirror.rotation.y=a
      l.glass.beam.value.set(Math.cos(a),-Math.sin(a))
      l.glass.power.value=on?1:0
    })
    f.bulb.emissiveIntensity=on?14:0
  }
  update()
  return {group,steel,update}
}
