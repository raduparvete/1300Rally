import test from 'node:test'
import assert from 'node:assert/strict'
import {GaragePanels} from '../src/garagePanels.js'
import {cars,stepLivery} from '../src/cars/index.js'
import {controlsFooter,paintReadout} from '../src/menus.js'
import {surfaceGrain} from '../src/cars/dacia1300/cargoSurfaces.js'
import {doorStations} from '../src/doorDamage.js'
import {cues} from '../src/soundBank.js'

test('cargo surfaces can be rebuilt and disposed independently without changing the grain',()=>{
  const leather=surfaceGrain('leather'),paper=surfaceGrain('paper'),copy=surfaceGrain('leather')
  assert.notEqual(leather.image.data,copy.image.data)
  assert.deepEqual(leather.image.data,copy.image.data)
  assert.notDeepEqual(leather.image.data,paper.image.data)
  assert.equal(leather.image.data.length,leather.image.width*leather.image.height*4)
  for(const map of [leather,paper,copy])map.dispose()
})
test('landing exactly on the latch delay plays a single release and an early cancellation re-arms it',()=>{
  const rig=new GaragePanels(),events=[]
  const step=t=>rig.advance(t,sound=>events.push(sound))
  rig.select(8)
  step(.035)
  rig.toggle()
  step(.03)
  assert.equal(rig.pose.gate,0)
  rig.toggle()
  step(.075)
  assert.equal(rig.pose.gate,0)
  step(.001)
  assert.ok(rig.pose.gate>0)
  assert.deepEqual(events,['liftHatch','liftHatch'])
})

test('the garage dial wraps in both directions, keeps records and is hidden on single-finish cars',()=>{
  for(const entry of cars){
    let car=entry
    const footer=controlsFooter('garage',false,car)
    assert.equal(footer.includes('aria-label="Previous livery"'),car.liveries.length>1)
    assert.equal(footer.includes('aria-label="Next livery"'),car.liveries.length>1)
    for(const paint of entry.liveries){
      assert.equal(car.livery,paint)
      assert.ok(paintReadout(car).includes(paint.name))
      assert.equal(stepLivery(stepLivery(car,-1),1),car)
      assert.equal(car.dynamics,entry.dynamics)
      car=stepLivery(car,1)
    }
    assert.equal(car,entry)
  }
})
test('one audible release per opening and one closure at the catch, including a reversal halfway',()=>{
  for(const [angle,name,prop] of [[6,'Bonnet','open'],[8,'Hatch','gate']]){
    for(const hz of [29,60,144]){
      const rig=new GaragePanels(),events=[]
      const run=seconds=>{
        for(let i=0;i<Math.round(seconds*hz);i++)rig.advance(1/hz,cue=>events.push(cue))
      }
      rig.select(angle)
      rig.advance(0,()=>assert.fail('silent on redraw'))
      run(.35)
      const raised=rig.pose[prop]
      assert.ok(raised>0&&raised<1)
      rig.toggle()
      run(.085)
      const falling=rig.pose[prop]
      assert.ok(falling>0&&falling<raised)
      rig.toggle()
      assert.equal(rig.pose[prop],falling)
      run(2)
      assert.equal(rig.pose[prop],1)
      assert.deepEqual(events,['lift'+name])
      rig.select(2)
      run(.21)
      assert.ok(rig.pose[prop]>0&&rig.pose[prop]<1)
      assert.equal(events.length,1)
      run(2)
      assert.deepEqual(events,['lift'+name,'shut'+name])
      assert.deepEqual(rig.pose,{gate:0,open:0,inspection:false,doors:null,swung:0})
    }
  }
})
test('an immediate camera cut cancels an unstarted lift, and one moving panel can pass the other',()=>{
  const rig=new GaragePanels(),sounds=[]
  const advance=dt=>rig.advance(dt,cue=>sounds.push(cue))
  rig.select(8)
  rig.select(5)
  advance(2)
  assert.deepEqual(sounds,[])
  rig.select(6)
  advance(1.2)
  rig.select(8)
  advance(.22)
  assert.ok(rig.pose.gate>0&&rig.pose.open>0)
  advance(.6)
  assert.equal(rig.pose.open,0)
  assert.deepEqual(sounds,['liftBonnet','liftHatch','shutBonnet'])
  rig.toggle()
  advance(1)
  assert.equal(sounds.at(-1),'shutHatch')
})

const slotsOf=car=>doorStations(car.dynamics).length>1?[0,1,2,3]:[0,2]
const swing=(rig,seconds,play,hz=60)=>{
  for(let i=0;i<Math.round(seconds*hz);i++)rig.advance(1/hz,play)
}
test('one switch opens every door of every car, one after the other, and closes them again',()=>{
  for(const car of cars){
    const slots=slotsOf(car),rig=new GaragePanels(slots),events=[]
    const play=(cue,side)=>events.push(cue+(side<0?' left':' right'))
    assert.equal(rig.pose.doors,null)
    rig.toggleDoors()
    swing(rig,.12,play)
    assert.ok(rig.pose.doors[0]?.angle>0,car.id)
    assert.equal(rig.pose.doors[2],null,'the other side follows')
    swing(rig,2,play)
    const open=rig.pose.doors
    for(let i=0;i<4;i++){
      if(!slots.includes(i)){assert.equal(open[i],null,car.id+' has no door '+i);continue}
      assert.ok(open[i].loose&&open[i].angle>.9&&open[i].angle<1.2)
    }
    assert.equal(events.length,slots.length)
    assert.equal(events.filter(e=>e.includes('Rear')).length,slots.length-2)
    assert.equal(rig.advance(1/60,play),false,'at rest while open')
    rig.toggleDoors()
    swing(rig,2,play)
    assert.equal(rig.pose.doors,null)
    assert.equal(rig.pose.swung,0)
    assert.equal(events.filter(e=>e.startsWith('shut')).length,slots.length)
    assert.equal(rig.advance(1/60,play),false)
    for(const cue of new Set(events.map(e=>e.split(' ')[0])))assert.ok(cues[cue],cue+' is recorded')
  }
})
test('turning the switch back early never plays a door that did not move',()=>{
  const rig=new GaragePanels([0,1,2,3]),events=[]
  rig.toggleDoors()
  swing(rig,.1,cue=>events.push(cue))
  rig.toggleDoors()
  swing(rig,2,cue=>events.push(cue))
  assert.equal(rig.pose.doors,null)
  assert.deepEqual(events,['liftDoor','shutDoor'])
})
test('the next car or colour starts with its doors shut and keeps the other lids',()=>{
  const rig=new GaragePanels([0,1,2,3])
  rig.select(8)
  rig.toggleDoors()
  swing(rig,3)
  rig.setDoors([0,2])
  assert.equal(rig.pose.doors,null)
  assert.equal(rig.ajar,false)
  assert.equal(rig.pose.gate,1)
  rig.toggleDoors()
  swing(rig,3)
  assert.deepEqual(rig.pose.doors.map(Boolean),[true,false,true,false])
})
test('the footer offers the doors in the garage on keys and pad',()=>{
  for(const car of cars){
    assert.match(controlsFooter('garage',false,car),/id="doorSwitch"[^>]*aria-keyshortcuts="D"[^>]*><kbd>D<\/kbd><span>Open doors/)
    assert.match(controlsFooter('garage',false,car,false,true),/id="doorSwitch".*?<kbd class="padButton">View<\/kbd>/)
  }
})
