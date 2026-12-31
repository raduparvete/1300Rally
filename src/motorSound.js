import {motorReplay} from './motorReplay.js'
import {fetchShelf} from './engineShelf.js'

const sat=x=>Math.min(1,Math.max(0,x))
const controls=['rpm','load','throttle','cut','open','run','pace']
const resting={rpm:850,run:0,pace:1}

// The audio thread gets the player as text, so the portable file needs no
// second script and the build cannot rename one half without the other. The
// recordings arrive once, with the first node, and every car reads from them.
export const processorSource=`const motorReplay=${motorReplay}
const names=${JSON.stringify(controls)},resting=${JSON.stringify(resting)}
let shelf
registerProcessor('rally-shelf',class extends AudioWorkletProcessor{
  constructor({processorOptions}){super();shelf=processorOptions}
  process(){return false}
})
registerProcessor('rally-motor',class extends AudioWorkletProcessor{
  static get parameterDescriptors(){
    return names.map(name=>({name,defaultValue:resting[name]??0,automationRate:'k-rate'}))
  }
  constructor({processorOptions}){
    super()
    this.motor=motorReplay(sampleRate,processorOptions,shelf)
    this.to={};this.live=true
    this.port.onmessage=()=>{this.live=false}
  }
  process(inputs,outputs,values){
    for(const name of names)this.to[name]=values[name][0]
    const out=outputs.map(o=>o[0])
    if(this.live&&out[0])this.motor.render(out,out[0].length,this.to)
    return this.live
  }
})`

export async function loadMotor(ctx,recordings=fetchShelf){
  if(!ctx.audioWorklet||!globalThis.AudioWorkletNode)return false
  try{
    const [shelf]=await Promise.all([recordings(),addProcessor(ctx)])
    new AudioWorkletNode(ctx,'rally-shelf',{numberOfInputs:0,processorOptions:shelf})
    return true
  }catch(error){
    console.warn('Using the recorded engine loops',error)
    return false
  }
}
// A page opened from disk has no origin, and browsers refuse to load an audio
// module from its blobs. They accept the same text as a data URL. The offline
// file allows nothing else, wherever it is opened from. Web hosts may forbid it.
async function addProcessor(ctx){
  const data=()=>ctx.audioWorklet.addModule('data:text/javascript;charset=utf-8,'+encodeURIComponent(processorSource))
  if(globalThis.location?.protocol==='file:')return data()
  const url=URL.createObjectURL(new Blob([processorSource],{type:'text/javascript'}))
  try{await ctx.audioWorklet.addModule(url)}
  catch(error){await data().catch(()=>{throw error})}
  finally{URL.revokeObjectURL(url)}
}

// Which sweeps each car plays. Every type has its own exhaust. Those that
// breathe alike share an intake and a cabin.
const race={inlet:'trumpets',cabin:'bare',idle:'lumps',idleTop:1750,level:1.14}
export function motorSpec(profile,spec,seed=1){
  if(profile.logan==='road')return {seed,tail:'logan',size:2,level:.7,rasp:-.2,tickover:.55,carry:.7}
  if(profile.logan==='cupa')return {seed,tail:'cupa',cabin:'bare',size:2,level:.68,rasp:.2,tickover:.7,carry:.76}
  if(profile.turbo)return {seed,tail:profile.turbo,cabin:'bare',idle:'lumps',idleTop:1750}
  // The 1304 R's exhaust sweeps behind a big silencer, with the intake, cabin and
  // idle of a road car.
  if(profile.sleeper)return {seed,tail:'raid',size:1.12,rasp:.02,tickover:.72}
  if(profile.sixteenValve)return {seed,...race,tail:'raid',rasp:.18}
  // Four trumpets in the open air above the engine, and a megaphone below it.
  if(profile.race)return {seed,...race,tail:profile.race,inlet:'horns',rasp:.1}
  if(profile.weber)return {seed,...race,tail:'weber',rasp:.12}
  if(profile.twinCarbs)return {seed,...race,tail:'r100',rasp:.08}
  if(profile.rearEngine)return {seed,tail:'rear',size:.9}
  if(profile.m207)return {seed,tail:'pickup',m207:true,idleTop:1230,size:1.16,level:1.04}
  if(spec.pickup)return {seed,tail:'pickup'}
  return {seed,tail:spec.ratios.length>4?'sport':'road'}
}

export function motorNode(sound,spec,outputs=3){
  const node=new AudioWorkletNode(sound.ctx,'rally-motor',{
    numberOfInputs:0,numberOfOutputs:outputs,outputChannelCount:Array(outputs).fill(1),processorOptions:spec})
  const set=Object.fromEntries(controls.map(name=>[name,node.parameters.get(name)]))
  // An offline mix has not rendered yet when a car leaves, so its engine
  // fades on the timeline instead of being unplugged.
  return {node,set,retire(t){
    set.run.setTargetAtTime(0,t,.008)
    if(sound.renderTime==null)setTimeout(()=>{node.port.postMessage(0);node.disconnect()},140)
  }}
}

// What each path loses on its way to the ear: [level, low-pass in Hz].
// The bulkhead holds back the exhaust. No path carries a gearbox: a clean
// note that climbs with road speed reads as a turbo, and no Dacia had one.
const paths={
  cockpit:{tail:[.29,1000],inlet:[.52,3700],block:[.62,5600]},
  hood:{tail:[.18,2300],inlet:[.5,12000],block:[.76,12000]},
  garage:{tail:[.54,5200],inlet:[.66,12000],block:[.86,12000]},
  chase:{tail:[.43,16000],inlet:[.32,7600],block:[.3,7500]}
}
// A Logan has a catalyst, a big silencer and a sealed air box. Each path:
// [the highest low-pass it keeps, its gain at the seat, its gain on the
// nose]. Its spec turns all three paths down. Up close the exhaust gets most
// of that back, because every Dacia shares the intake and block recordings.
const modern={
  road:{tail:[2600,1.6,2.1],inlet:[3600,1.12,1.2],block:[3800,1.4,1.4]},
  cupa:{tail:[16000,1.75,2.2],inlet:[3600,1.12,1.2],block:[8000,1.33,1.33]}
}
// A fat pipe and a tired silencer: deep, with the top taken off.
const muffled={tail:[5600,1.12,1.12],inlet:[9000,1.06,1.06],block:[9000,1,1]}
// With the motor right behind the seats, more of it gets into the cabin.
const amidships={tail:[16000,1.45,1.3],inlet:[16000,1.15,1.15],block:[16000,1.2,1.12]}
// A short pipe that ends under the sill, right beside a cab of bare metal.
const alongside={tail:[16000,1.65,1.3],inlet:[16000,1.13,1],block:[16000,1.18,1]}
// Open trumpets behind a bare cabin, with only the rear window between them.
const openly={inlet:[16000,1.2,1]}
const coated={maxi:amidships,varf:alongside,coasta:openly}
const outputs=['tail','inlet','block']

export function modelledPowertrain(sound){
  const {space,engineBus}=sound
  const to={tail:space?.pipe??engineBus,inlet:space?.inlet??engineBus,
    block:space?.block??space?.inlet??engineBus}
  const coats=outputs.map(name=>{
    const filter=sound.filter('lowpass',4000,.55),gain=sound.ctx.createGain()
    gain.gain.value=0
    filter.connect(gain).connect(to[name])
    return {name,filter,gain:gain.gain}
  })
  let motor,fitted,seed
  function fit(v,profile){
    if(motor&&fitted===profile&&seed===v.soundSeed)return
    motor?.retire(sound.renderTime??sound.ctx.currentTime)
    fitted=profile;seed=v.soundSeed
    motor=motorNode(sound,motorSpec(profile,v.spec,(seed||0)%100000+7))
    coats.forEach((c,i)=>motor.node.connect(c.filter,i))
  }
  function drive(set,v,crank,load,cam,shift,field,profile,startFade=1){
    fit(v,profile)
    const p=motor.set,c=v.condition,interior=cam===0,hood=cam===1
    const open=field.opening||0
    // The plate opens much faster than the manifold fills. Between gears
    // the driver lifts, so the mixture and the noise stop together.
    set(p.rpm,Math.max(120,crank),.011)
    set(p.throttle,v.gas*(1-.9*shift),.012)
    set(p.load,sat(load*1.12)**.78,.026)
    set(p.cut,v.limiting?1:0,.0015)
    set(p.open,sat((c?.exhaust||0)*.9),.05)
    set(p.run,startFade,.03)
    set(p.pace,Math.max(.25,field.source),.014)
    const path=v.track.id==='workshop'?paths.garage:interior?paths.cockpit:hood?paths.hood:paths.chase
    // From the nose of an 1100 the motor is a car's length behind. It must
    // still lead the tyres, or the driver has nothing to shift by.
    const behind=hood&&profile.rearEngine?2:1
    const place={tail:field.pipe*(interior||hood?1:1-.24*field.front),
      inlet:field.inlet*(interior||hood?1:1+.55*field.front),
      block:field.inlet*(interior||hood?1:1+.35*field.front)}
    for(const {name,filter,gain} of coats){
      const [level,hz]=path[name],[cap,seat,nose]=(coated[profile.turbo||profile.race]??(profile.sleeper?muffled:modern[profile.logan]))?.[name]??[16000,1,1]
      const share=interior?seat:!hood?1:profile.turbo==='maxi'&&path===paths.garage?.88:nose
      // A torn pipe lets the top of the exhaust out again.
      const kept=cap*(name==='tail'?1+5*sat(c?.exhaust||0):1)
      set(filter.frequency,Math.min(16000,kept,hz*(interior?1+2.6*open:1)),.05)
      set(gain,share*behind*level*place[name]*(interior&&name==='tail'?1+.8*open:1),.03)
    }
  }
  return {engine:[],drive,modelled:true,
    rest(){if(motor)motor.set.run.setTargetAtTime(0,sound.ctx.currentTime,.02)}}
}
