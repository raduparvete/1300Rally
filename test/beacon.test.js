import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Group,Vector4} from 'three'
import {aimBeacon,beaconBeam,beaconOn,beaconTurn,toggleBeacon} from '../src/beacon.js'
import {SirenSound} from '../src/sirenSound.js'
import {siren} from '../src/sirenCues.js'
import {packs,looped,drivePacks,carPacks} from '../src/soundPacks.js'
import {lampCentres} from '../src/cars/militie/lampPlaces.js'
import {makeLampRig,projectors} from '../src/world/lamps.js'
import {controlRows} from '../src/stageGuide.js'
import {cars,inLivery} from '../src/cars/index.js'
import {battleCars} from '../src/battle/cars.js'
import {RallyTape,replayReader,forkVehicle} from '../src/replay.js'
import {Vehicle} from '../src/physics.js'
import {stages} from '../src/stages.js'
import {strike} from '../src/damage.js'

const patrol=cars[0],two=patrol.liveries.find(e=>e.beacons===2),one=patrol.liveries.find(e=>e.beacons===1)
const track=stages.find(t=>t.id==='apuseni')
const fresh=(entry=two,car=patrol)=>new Vehicle(track,car.dynamics,undefined,null,entry)
const gas={gas:.6,brake:0,turn:0,hand:false,shift:0,analog:false}
const roll=car=>{for(const x of [-.3,.3])strike(car,{x,y:1.42,z:.2,ny:-1,closing:12,delta:12,material:'rock'})}

test('the key works on the patrol cars and does nothing on any other',()=>{
  const v=fresh()
  assert.equal(v.beacon,false)
  assert.equal(toggleBeacon(v),true)
  assert.ok(v.view.beacon&&beaconOn(v.view))
  assert.equal(toggleBeacon(v),false)
  // Nothing is left to switch on after a roll.
  roll(v)
  assert.equal(toggleBeacon(v),null)
  assert.ok(!beaconOn(v.view))
  for(const car of [...cars,...battleCars])for(const entry of car.liveries||[car.livery]){
    if(entry===two||entry===one)continue
    const other=fresh(entry,car)
    assert.equal(toggleBeacon(other),null,entry?.id)
    assert.ok(!('beacon' in other)&&!('beacon' in other.view),entry?.id)
  }
  const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
  assert.match(main,/if\(on!==null\)feedback\(tr\('Beacon and siren'\)/)
  assert.ok(controlRows.some(([,key,pad])=>key==='N'&&pad==='D-pad down'))
})
test('the beacon stays on through a recovery and is off again after a restart',()=>{
  const v=fresh();toggleBeacon(v);v.recover(300)
  assert.equal(v.beacon,true)
  assert.equal(forkVehicle(v).beacon,true)
  assert.equal(fresh().beacon,false)
})
test('a replay switches the beacon at the same place of the road',()=>{
  const v=fresh(),tape=new RallyTape(),at=[]
  for(let i=0;i<900;i++){
    if(i===331||i===700){toggleBeacon(v);at.push(v.s)}
    tape.advance(v,gas)
  }
  const reader=replayReader(tape),lit=tick=>beaconOn(reader.atTick(tick).view)
  // Seek about, not only forwards.
  for(const [tick,on] of [[340,true],[320,false],[699,true],[330,false],[332,true],[705,false],[890,false],[500,true],[10,false]])
    assert.equal(lit(tick),on,'tick '+tick)
  assert.ok(Math.abs(reader.atTick(331).s-at[0])<.05)
  // The mirrors stand at the same angle as during the drive.
  assert.equal(beaconTurn(reader.atTick(900).view.rainClock),beaconTurn(v.view.rainClock))
})
test('both lamps turn, out of step with each other',()=>{
  for(const t of [0,.4,3.1]){
    const [a,b]=[beaconBeam(t,0),beaconBeam(t,1)]
    assert.ok(Math.abs(Math.hypot(...a)-1)<1e-9&&Math.abs(Math.hypot(...b)-1)<1e-9)
  }
  assert.notDeepEqual(beaconBeam(2,0),beaconBeam(2,1))
  const turns=(beaconTurn(60)-beaconTurn(0))/(2*Math.PI)
  assert.ok(turns>60&&turns<110,turns+' turns a minute')
})
test('the light on the road comes from the lamps and only while they turn',()=>{
  const lamp=new Vector4(9,9,9,9),sweep=new Vector4(),v=fresh()
  aimBeacon(lamp,sweep,lampCentres(two),v.view,1)
  assert.equal(lamp.w,0)
  toggleBeacon(v)
  aimBeacon(lamp,sweep,lampCentres(two),v.view,1)
  assert.ok(lamp.w>0&&lamp.x<0&&lamp.y>1.45&&lamp.y<1.7&&sweep.z**2+sweep.w**2>.99)
  // One lamp stands in the middle, so the second beam has no direction.
  aimBeacon(lamp,sweep,lampCentres(one),v.view,1)
  assert.deepEqual([lamp.x,sweep.z,sweep.w],[0,0,0])
  roll(v)
  aimBeacon(lamp,sweep,lampCentres(two),v.view,1)
  assert.equal(lamp.w,0,'a crushed roof puts the lamps out')
  assert.deepEqual(lampCentres(cars[0].liveries[0]),[])
})
test('every other car keeps the beacon out of the world light',()=>{
  const w={climate:{lamps:.8,rain:0,sun:.4},track};makeLampRig(w)
  const u=w.lampUniforms
  for(const [car,entry,on] of [[patrol,two,true],[cars[0],cars[0].liveries[0],false]]){
    w.fitLighting({...car,livery:entry},null)
    const v=fresh(entry,car);toggleBeacon(v)
    const root=new Group();root.updateMatrixWorld(true)
    w.aimLights(1/60,root,v.view,2)
    assert.equal(u.beaconLamp.value.w>0,on,car.id)
  }
  assert.match(projectors,/if\(beaconLamp\.w<=0\.\)return vec3\(0\.\)/)
})
function mixer(){
  const loops=[],s={renderTime:0,ctx:{currentTime:0},roadBus:'road',takes:{siren:[{buffer:{duration:siren.siren[0]/32000}}]},
    filter:()=>({frequency:{value:0},connect(){}}),
    loop(buffer,to,start,offset){const l={buffer,to,start,offset,gain:{value:0},rate:{value:1},stop(at){l.ended=at}};loops.push(l);return l}}
  return {s,loops,set:(p,x)=>{p.value=x}}
}
test('the siren sounds with the beacon and falls silent with it',()=>{
  const {s,loops,set}=mixer(),v=fresh(),sound=new SirenSound(),field={source:1,front:0}
  sound.update(s,set,v,0,field)
  assert.equal(loops.length,0)
  toggleBeacon(v)
  for(let i=0;i<5;i++)sound.update(s,set,v,0,field)
  assert.equal(loops.length,1)
  const inside=sound.skin.frequency.value
  assert.ok(loops[0].gain.value>.05&&loops[0].gain.value<.3)
  sound.update(s,set,v,2,{source:1.06,front:1})
  assert.ok(sound.skin.frequency.value>2*inside,'the roof dulls it for the crew')
  assert.equal(loops[0].rate.value,1.06)
  toggleBeacon(v);sound.update(s,set,v,2,field)
  assert.equal(loops[0].gain.value,0)
  assert.ok(loops[0].ended<.5)
  toggleBeacon(v);sound.update(s,set,v,2,field)
  assert.equal(loops.length,2)
  roll(v);sound.update(s,set,v,2,field)
  assert.equal(loops[1].gain.value,0)
  // Without the recording the car simply stays quiet.
  const quiet=mixer();quiet.s.takes={}
  new SirenSound().update(quiet.s,quiet.set,Object.assign(fresh(),{beacon:true}),0,field)
  assert.equal(quiet.loops.length,0)
})
test('pause, finish and garage end the siren, and only the patrol cars load it',()=>{
  const audio=readFileSync(new URL('../src/audio.js',import.meta.url),'utf8')
  const stop=audio.slice(audio.indexOf('  stop(){'),audio.indexOf('  update(vehicle,profile'))
  assert.match(stop,/this\.siren\?\.rest\(/)
  assert.match(audio,/if\(profile\.siren&&!workshop\)/)
  assert.deepEqual(carPacks,{siren:['siren']})
  assert.ok(packs.siren.cues===siren&&looped.has('siren')&&!drivePacks.includes('siren'))
  for(const car of [...cars,...battleCars])for(const e of car.liveries||[car.livery])
    assert.equal(!!inLivery(car,e.id).sound.siren,e===two||e===one,e.id)
})
