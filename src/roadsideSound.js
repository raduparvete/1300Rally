import {clamp,stagePoint} from './stages.js'

// The propagation times stay fixed. Crossfade between short bright returns,
// a more distant pair and a dark tail. Moving a delay line every frame
// would add an extra pitch bend to a passing engine.
const paths=[
  [.014,-.87,4090,.034],[.017,.86,3910,.037],
  [.056,-.72,1840,.083],[.041,.71,2230,.072],
  [.137,.19,1190,.137]
]
const sat=x=>clamp(x,0,1)

export function createReflections(sound){
  const c=sound.ctx
  if(!c.createDelay||!c.createStereoPanner)return
  const send=sound.filter('highpass',94,.26)
  sound.ignition.connect(send)
  sound.evBus?.connect(send)
  sound.roadBus.connect(send)
  // Remote sources already have their own distance and occlusion. Allow
  // a quieter return in a gallery, without reapplying the driver's mic.
  sound.fieldSend=c.createGain()
  sound.fieldSend.gain.value=.36
  sound.fieldSend.connect(send)
  return paths.map(([dt,pan,hz])=>{
    const delay=c.createDelay(.2),gain=c.createGain(),p=c.createStereoPanner()
    delay.delayTime.value=dt;p.pan.value=pan;gain.gain.value=0
    send.connect(delay).connect(sound.filter('lowpass',hz,.3)).connect(gain).connect(p).connect(sound.vehicleBus)
    return gain.gain
  })
}

// Follow actual cuts, trees, factory walls and rock faces in the same
// spatial grid used for collisions. The samples are within the 2.52 m
// overlap of consecutive cells, even for thin walls between them.
function bank(v,pos,dx,dz,out,i){
  const course=v.course
  let early=0,late=0,trees=0
  for(let k=0;k<5;k++){
    const d=2.85+k*4.28,x=pos.x+d*dx,z=pos.z+d*dz
    const rise=course.terrain(x,z)-pos.y
    let wall=sat((rise-.43)/(.45*d))*.84,wood=0
    const objects=course.near(x,z)
    if(objects)for(const o of objects){
      if(o.h<.84||o.y+o.h<pos.y+.59||o.y>pos.y+2.6||v.cleared?.has(o.id))continue
      const u=x-o.x,w=z-o.z
      if(o.material==='tree'){
        const r2=u*u+w*w
        if(r2<6.2)wood=Math.max(wood,(1-r2/6.2)*sat(o.h*.16))
        continue
      }
      if(o.material!=='rock'&&o.material!=='concrete'&&o.material!=='stone'&&o.material!=='steel')continue
      const a=Math.max(0,Math.abs(o.co*u+o.si*w)-o.a)
      const b=Math.max(0,Math.abs(o.co*w-o.si*u)-o.b)
      const r2=a*a+b*b
      if(r2>5.72)continue
      const face=sat((o.a+o.b)*.51)*sat((o.y+o.h-pos.y-.57)/2.6)
      wall=Math.max(wall,face*(1-r2/5.72))
    }
    trees+=wood*.42
    early=Math.max(early,wall*sat(1.34-.098*d))
    late=Math.max(late,wall*(1-.027*d))
  }
  out[i]=early
  out[i+2]=late
  out[i+4]=sat(trees)
}

export function reflections(v,field,inside,hood,mic,out=new Float32Array(6)){
  if(v.track.id==='workshop'){
    // The test bench has a flat floor and no track spline. Keep the
    // returns from the sides of the bay short as the engine winds up.
    out.set([.114,.131,.047,.034,.014,0])
    return out
  }
  if(v.course?.near&&v.course.terrain){
    const ear=mic?.listener
    const p=ear?stagePoint(ear.track,ear.s,ear.offset):
      v.excursion?.location??v.field??stagePoint(v.track,v.s,v.offset)
    // A replay's stereo pair stays put when the camera operator pans.
    const h=ear?p.heading+ear.yaw:v.excursion?.heading??v.field?.heading??p.heading+v.yaw
    const c=Math.cos(h),s=Math.sin(h)
    const dx=mic?c:c*field.across+s*field.along,dz=mic?s:s*field.across-c*field.along
    bank(v,p,-dx,-dz,out,0)
    bank(v,p,dx,dz,out,1)
  }else out.fill(0)
  const roof=v.cover||0
  const scale=(inside?.55+.13*(field.opening||0):hood?.82:1)*field.echo
  for(let i=0;i<2;i++){
    const close=out[i],far=out[i+2],leaves=out[i+4]
    out[i]=scale*(.009+.147*close+.155*roof)
    out[i+2]=scale*(.031+.138*far+.086*leaves+.214*roof)
  }
  out[4]=scale*(.024+.043*(out[4]+out[5])+.15*roof)+.22*(out[2]+out[3])
  return out
}

export function updateReflections(sound,v,field,inside,hood,mic,set){
  const values=reflections(v,field,inside,hood,mic,sound.reflectValues??=new Float32Array(6))
  for(let i=0;i<paths.length;i++)set(sound.echo[i],values[i],paths[i][3])
}
