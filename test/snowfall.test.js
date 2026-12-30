import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {stages} from '../src/stages.js'
import {cars} from '../src/cars/index.js'
import {Daylight} from '../src/daylight.js'
import {forecastAt,raceWeather} from '../src/forecast.js'
import {onGlass} from '../src/climate.js'
import {Vehicle,neutralInput,stepSize} from '../src/physics.js'
import {Spray} from '../src/weather.js'
import {Snowfall} from '../src/world/winter/snowfall.js'
import {driverInput} from '../tools/pilot.js'

const winter=stages.find(t=>t.winter),settings={transmission:'automatic',sensitivity:1}
const spec=cars.find(c=>c.id==='1300-17').dynamics
// The first flurry, the gap behind it, the heavy snow and the clearing after.
const flurry=18,gap=60,heavy=115,clear=170

function sky(dynamic){
  const climate=raceWeather(winter,dynamic),fall=new Snowfall(new T.Scene(),climate,winter,null)
  const renderer={getDrawingBufferSize:v=>v.set(1600,900)},car=new T.Object3D(),camera=new T.PerspectiveCamera()
  return (seconds,quality='high',plough=0)=>{
    fall.update(camera,1/60,quality,renderer,car,{wiper:{clock:seconds+4},elapsed:seconds,climate:forecastAt(climate,seconds),plough})
    const {array}=fall.mesh.geometry.getAttribute('drop'),n=fall.mesh.geometry.instanceCount
    let falling=0
    for(let i=0;i<n;i++)if(array[4*i+3]>.0701)falling++
    return {falling,thrown:n-falling,uniforms:fall.uniforms}
  }
}

test('as many flakes fall as the forecast says',()=>{
  const steady=sky(false),changing=sky(true)
  const usual=steady(0).falling
  assert.ok(usual>25000,usual)
  assert.ok(Math.abs(changing(0).falling/usual-1)<.02,'both skies start alike')
  assert.ok(changing(heavy).falling>usual*2.1,'heavy snow is more than twice as thick')
  assert.equal(changing(gap).falling,0)
  assert.equal(changing(clear).falling,0)
  assert.equal(steady(heavy).falling,usual)
  for(const seconds of [0,heavy])assert.ok(changing(seconds,'low').falling<changing(seconds,'medium').falling&&changing(seconds,'medium').falling<changing(seconds).falling)
})
test('a bank still bursts into flakes when none fall from the sky',()=>{
  const steady=sky(false)(0,'high',.8),changing=sky(true)(gap,'high',.8)
  assert.ok(steady.thrown>1500)
  assert.equal(changing.thrown,steady.thrown)
  assert.ok(changing.uniforms.flurry.value>.5)
})
test('a gust carries the flakes along and never makes them jump',()=>{
  const changing=sky(true),{wind}=raceWeather(winter)
  let last=changing(0).uniforms.transport.value,slow=9,fast=0
  for(let i=1;i<=60*225;i++){
    const now=changing(i/60).uniforms,step=(now.transport.value-last)*60
    // The forecast is a table with four rows a second.
    assert.ok(Math.abs(step-now.wind.value)<.3,`${(i/60).toFixed(1)} s: ${step.toFixed(2)} m/s in a wind of ${now.wind.value.toFixed(2)}`)
    last=now.transport.value;slow=Math.min(slow,step);fast=Math.max(fast,step)
  }
  assert.ok(fast>slow+1)
  const steady=sky(false)
  assert.ok(Math.abs(steady(100).uniforms.transport.value-steady(0).uniforms.transport.value-100*wind)<1e-3)
})
test('melting flakes keep the wipers going, faster in heavy snow, and they rest when it stops',()=>{
  const v=new Vehicle(winter,spec,raceWeather(winter,true)),strokes=[]
  for(let i=0;i<120*180;i++){
    if(i%120===0)strokes.push(v.wiper.strokes)
    v.advance({...neutralInput(),brake:1},settings,stepSize)
    assert.equal(v.wiper.rain,onGlass(v.climate))
    assert.equal(v.view.rain,v.wiper.rain)
  }
  const during=(from,to)=>strokes[to]-strokes[from]
  assert.ok(during(10,30)>=4,`${during(10,30)} strokes in the flurry`)
  assert.ok(during(100,130)>during(10,30)*1.5+2,`${during(100,130)} strokes in heavy snow`)
  assert.equal(during(52,70),0)
  assert.equal(during(160,178),0)
})
test('heavy snow greys the light and closes in, and the clearing opens it again',()=>{
  const climate=raceWeather(winter,true),scene={fog:new T.FogExp2(climate.fog,climate.density)}
  const day=new Daylight(winter,climate,scene,{color:new T.Color()},{color:new T.Color()})
  const at=seconds=>({...day.sample(1500,seconds),sight:Math.sqrt(3)/scene.fog.density})
  for(const seconds of [flurry,gap,heavy,clear])assert.ok(Math.abs(at(seconds).snow-forecastAt(climate,seconds).snow)<1e-9)
  // Weather services call it heavy snow when it hides whatever is 400 m off.
  assert.ok(at(heavy).sight<400&&at(heavy).sight>250,`${at(heavy).sight.toFixed(0)} m`)
  assert.ok(at(gap).sight>2.2*at(heavy).sight,`${at(gap).sight.toFixed(0)} m`)
  assert.ok(at(heavy).sun<.75&&at(gap).sun>2.5,`${at(heavy).sun.toFixed(2)} ${at(gap).sun.toFixed(2)}`)
})
test('the wheels still throw powder when no snow is falling',()=>{
  const climate=raceWeather(winter,true),live={...climate}
  const spray=new Spray(new T.Scene(),live,spec),car=new T.Object3D()
  live.snow=0
  const v={u:15,v:0,plough:.7,ploughSide:1,wiper:{clock:gap}}
  spray.burst(car,v,.1)
  assert.ok(spray.items.some(i=>i.burst&&i.age<1),'a bank bursts over the bonnet under a clear sky')
})
test('a car finishes the winter stage in changing weather as quickly as in light snow',()=>{
  // Two minutes of heavy snowfall lay down a millimetre or two. It hides the
  // road ahead but does not change what is under the tyres.
  const run=dynamic=>{
    const v=new Vehicle(winter,{...spec,tyreSet:'snow'},raceWeather(winter,dynamic))
    for(let i=0;i<120*600&&!v.finished;i++)v.advance(driverInput(v,19),settings,stepSize)
    assert.ok(v.finished,`stopped at ${v.s.toFixed(0)} m`)
    assert.equal(v.impactCount,0)
    return v.time
  }
  const [changing,steady]=[run(true),run(false)]
  assert.ok(Math.abs(changing/steady-1)<.01,`${changing.toFixed(1)} s against ${steady.toFixed(1)} s`)
})
