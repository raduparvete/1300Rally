import test from 'node:test'
import assert from 'node:assert/strict'
import {DirectionalLight, Object3D, PerspectiveCamera, BufferAttribute, Vector2, Vector3} from 'three'
import {Controls} from '../src/controls.js'
import {lookBack} from '../src/lookBack.js'
import {Course} from '../src/scenery.js'
import {shadowWindow} from '../src/daylight.js'
import {RallyRenderer} from '../src/render.js'
import {DirectPass} from '../src/optics.js'
import {DrivingMirrors} from '../src/rearview.js'
import {cars} from '../src/cars/index.js'
import {Vehicle, neutralInput} from '../src/physics.js'
import {stages} from '../src/stages.js'
import {selectView,insideMode,perch} from '../src/drivingViews.js'

function install(t,key,value) {
  const saved = Object.getOwnPropertyDescriptor(globalThis,key)
  Object.defineProperty(globalThis,key,{value,configurable:true})
  t.after(() => {
    if (saved) Object.defineProperty(globalThis,key,saved)
    else delete globalThis[key]
  })
}

test('keys support held pedals, single shifts, individual camera presses and loss of focus', t => {
  const events = new EventTarget()
  install(t,'window',events)
  const actions = []
  const controller = new Controls(code => actions.push(code))
  const key = (code,repeat=false) => events.dispatchEvent(Object.assign(new Event('keydown'),{code,repeat}))
  key('ArrowUp')
  key('KeyA')
  key('KeyE')
  key('KeyE',true)
  assert.deepEqual(controller.read(),{...neutralInput(),gas:1,turn:-1,shift:1})
  assert.equal(controller.read().shift,0)
  for (let i=0; i<3; i++) {
    key('KeyC')
    key('KeyC',true)
    events.dispatchEvent(Object.assign(new Event('keyup'),{code:'KeyC'}))
  }
  assert.equal(actions.filter(k=>k==='KeyC').length,3)
  key('KeyX')
  assert.ok(controller.lookingBack)
  events.dispatchEvent(Object.assign(new Event('keyup'),{code:'KeyX'}))
  assert.ok(!controller.lookingBack)
  key('KeyX')
  events.dispatchEvent(new Event('blur'))
  assert.ok(!controller.lookingBack)
  assert.deepEqual(controller.read(),neutralInput())
})

test('a standard controller supplies analog input and disconnect clears its held state', t => {
  const events = new EventTarget()
  install(t,'window',events)
  const pad = {
    index: 1, mapping: 'standard', axes: [.545],
    buttons: Array.from({length:16},()=>({pressed:false,value:0}))
  }
  install(t,'navigator',{getGamepads:()=>[null,pad]})
  const actions = []
  const controller = new Controls(code=>actions.push(code))
  pad.buttons[2].pressed = true
  pad.buttons[7].value = .7
  pad.axes[3] = .71
  controller.poll()
  controller.poll()
  assert.deepEqual(actions,['KeyC'])
  const input = controller.read()
  assert.equal(input.gas,.7)
  assert.equal(input.analog,true)
  assert.ok(controller.lookingBack)
  assert.ok(Math.abs(input.turn-.5) < 1e-6)
  events.dispatchEvent(Object.assign(new Event('gamepaddisconnected'),{gamepad:pad}))
  assert.equal(actions.at(-1),'Blur')
  assert.ok(!controller.lookingBack)
  assert.deepEqual(controller.read(),neutralInput())
})

test('stage hints follow deliberate input including the controller camera, recovery and restart buttons',t=>{
  const events=new EventTarget(),actions=[]
  const pad={index:0,mapping:'standard',axes:[.08,0,0,0],
    buttons:Array.from({length:16},()=>({pressed:false,value:0}))}
  install(t,'window',events)
  install(t,'navigator',{getGamepads:()=>[pad]})
  const input=new Controls(code=>actions.push(code))
  const key=code=>events.dispatchEvent(Object.assign(new Event('keydown'),{code}))
  key('ArrowUp')
  input.poll()
  assert.equal(input.device,'arrows')
  key('KeyC')
  assert.equal(input.device,'arrows')
  pad.buttons[7].value=.65
  input.poll()
  assert.equal(input.device,'pad')
  key('KeyW')
  input.poll()
  assert.equal(input.device,'keyboard')
  for(const [index,code] of [[2,'KeyC'],[3,'Backspace'],[8,'KeyR'],[9,'Escape'],[4,'KeyQ'],[5,'KeyE']]){
    const previous=actions.length
    pad.buttons[index].pressed=true
    input.poll();input.poll()
    assert.equal(input.device,'pad')
    assert.deepEqual(actions.slice(previous),[code])
    pad.buttons[index].pressed=false
    input.poll()
  }
  events.dispatchEvent(Object.assign(new Event('gamepaddisconnected'),{gamepad:pad}))
  assert.equal(input.device,'keyboard')
})

function menuPad(t,mapping='standard'){
  const events=new EventTarget(),actions=[]
  const pad={index:1,mapping,axes:[0,0,0,0],
    buttons:Array.from({length:16},()=>({pressed:false,value:0}))}
  const list=[{...structuredClone(pad),index:0,mapping:'standard'},pad]
  install(t,'window',events)
  install(t,'navigator',{getGamepads:()=>list})
  const input=new Controls(code=>actions.push(code))
  input.poll('home',0)
  return {events,actions,pad,list,input}
}

test('menu stick ignores drift, picks one axis and repeats at a time-based rate',t=>{
  const {input,actions,pad}=menuPad(t)
  pad.axes[0]=.27
  input.poll('home',15)
  assert.equal(input.device,'keyboard')
  pad.axes=[.76,.64]
  input.poll('home',50)
  assert.equal(input.padIndex,1)
  assert.equal(input.device,'pad')
  pad.axes=[.62,.65]
  input.poll('home',75)
  pad.axes=[.43,.2]
  input.poll('home',449)
  assert.deepEqual(actions,['ArrowRight'])
  input.poll('home',450);input.poll('home',591);input.poll('home',600)
  assert.deepEqual(actions,Array(3).fill('ArrowRight'))
  pad.axes=[0,0];input.poll('home',800)
  pad.axes=[.03,-.8];input.poll('home',830)
  assert.equal(actions.at(-1),'ArrowUp')
  input.clear()
  input.poll('settings',2000)
  assert.equal(actions.length,4,'no held direction on a new page')
  pad.axes=[0,0];input.poll('settings',2100)
  pad.axes=[-.7,0];input.poll('settings',2130)
  assert.equal(actions.at(-1),'ArrowLeft')
})

test('D-pad and face buttons work on the active pad without duplicate confirms or accidental handbraking',t=>{
  const {input,actions,pad,list}=menuPad(t)
  pad.buttons[13].pressed=true
  pad.axes[0]=.9
  input.poll('pause',10)
  assert.deepEqual(actions,['ArrowDown'])
  pad.buttons[0].pressed=true
  input.poll('pause',20)
  input.clear()
  input.poll('pause',820)
  input.poll('race',850)
  assert.deepEqual(actions,['ArrowDown','Enter'])
  assert.equal(input.read().hand,false)
  pad.buttons[0].pressed=false;input.poll('race',870)
  pad.buttons[0].pressed=true;input.poll('race',880)
  assert.equal(input.read().hand,true)
  list[0].buttons[1].pressed=true
  input.poll('settings',900)
  assert.equal(actions.at(-1),'Escape')
  assert.equal(input.padIndex,0)
})

test('untagged menu controllers keep button edges through loading and drop them on disconnect',t=>{
  const {input,actions,pad,events}=menuPad(t,'')
  pad.buttons[0].pressed=true
  input.poll('home',5);input.poll('loading',10);input.poll('garage',90)
  assert.deepEqual(actions,['Enter'])
  pad.buttons[0].pressed=false
  pad.axes[1]=.9
  input.poll('garage',120)
  assert.equal(actions.at(-1),'ArrowDown')
  events.dispatchEvent(Object.assign(new Event('gamepaddisconnected'),{gamepad:pad}))
  assert.equal(actions.at(-1),'Blur')
  assert.equal(input.device,'keyboard')
  assert.deepEqual(input.read(),neutralInput())
})

test('no menu repeats in driving or camera modes and no menu action while unfocused',t=>{
  const {input,actions,pad,events}=menuPad(t)
  for(const screen of ['race','count','photo','replay','film']){
    pad.axes[0]=1;input.poll(screen,100)
    pad.axes[0]=0;input.poll(screen,600)
  }
  events.dispatchEvent(new Event('blur'))
  pad.buttons[0].pressed=true
  input.poll('pause',750)
  events.dispatchEvent(new Event('focus'))
  input.poll('pause',800)
  assert.deepEqual(actions,[])
  pad.buttons[0].pressed=false;input.poll('pause',810)
  pad.buttons[0].pressed=true;input.poll('pause',820)
  assert.deepEqual(actions,['Enter'])
})

test('looking back follows a tilted car and both interior views use the rear glass',()=>{
  const c=new PerspectiveCamera(),car=new Object3D()
  car.position.set(-68,31,5)
  car.rotation.set(.16,-1.7,-.12,'YXZ')
  assert.equal(lookBack(0),lookBack(3))
  assert.ok(lookBack(0).rearCabin)
  for(const entry of cars){
    const v=new Vehicle(stages[0],entry.dynamics)
    v.pitch=.021
    v.roll=-.037
    for(const mode of [0,1,3]){
      lookBack(mode).place(c,car,v)
      const direction=c.getWorldDirection(new Vector3()).applyQuaternion(car.quaternion.clone().invert())
      assert.ok(direction.z>.96)
      const local=car.worldToLocal(c.position.clone())
      // The Sport's cabin sits further aft of its own axle midpoint.
      const seat=local.z-perch(entry.dynamics.loads?.key).driver[2]
      assert.ok(Math.abs(local.x)<.1&&local.y>1)
      if(mode===1)assert.ok(local.z>(entry.pickup?2.36:2))
      else if(entry.pickup)assert.ok(local.z>.07&&local.z<.22,'the cab lens must be forward of the bed and its headboard')
      else assert.ok(seat>(entry.rearEngine?.29:.34)&&seat<.49)
    }
  }
})

test('the reverse chase lens retracts before a wall and extends once it is broken',()=>{
  const course=new Course(()=>0),world={course,ground:course.ground}
  const prop=course.box({x:0,y:0,z:-3.24},6,.36,4,0,'concrete')
  const c=new PerspectiveCamera(),car=new Object3D()
  const v=new Vehicle(stages[1],cars[3].dynamics,undefined,course)
  lookBack(2).place(c,car,v,world)
  assert.ok(c.position.z> -3&&c.position.z<-.4)
  v.cleared.add(prop.id)
  lookBack(2).place(c,car,v,world)
  assert.ok(c.position.z< -5)
  assert.ok(c.getWorldDirection(new Vector3()).z>.95)
})

test('all four views can be selected individually or cycled, both onboard seats sound inside',()=>{
  assert.deepEqual([0,1,2,3].map(i=>selectView('KeyC',i)),[1,2,3,0])
  assert.deepEqual([1,2,3,4].map(i=>selectView('Digit'+i,0)),[0,1,2,3])
  assert.equal(selectView('Digit5',0),null)
  assert.deepEqual([0,1,2,3].map(insideMode),[0,1,2,0])
})

test('cockpit, hood, chase and shoulder cameras move between distinct positions without moving the car', () => {
  // Run the real camera placement logic. Stub only the browser/GPU drawing
  // and scene assets, leaving the Three.js transforms and vehicle intact.
  const car = cars[0], vehicle = new Vehicle(stages[0],car.dynamics)
  vehicle.recover(180)
  const body = new Object3D(), seen = [], reflected = [], captures = []
  const mirrors=new DrivingMirrors(false)
  const optics={frame:body,centre:{point:[0,1.25,-.17],down:.078,fov:12.5},
    door:{point:[-.836,1.045,-.605],down:.12,out:.198,fov:18.5}}
  const cam = new PerspectiveCamera(60,16/9,.13,1500)
  const renderer = Object.assign(Object.create(RallyRenderer.prototype),{
    car, cam, mirrors, frame:0, quality:'high', direct:new DirectPass(false),
    ext:{root:body,mirrors:optics,update(){}}, marker:new Object3D(),
    world:{lightAt(_,out){return out.setScalar(0)},update(){},reflect(r,c,s){reflected.push([c===cam,s])},rearView(active){captures.push(active)}},
    cockpit:{update(view){seen.push(view)}},
    illumination:{sample(){return vehicle.climate}},
    roadAhead:new Vector3(),sun:new DirectionalLight(),sunVector:new Vector3(-90,120,65),
    dust:{geometry:{attributes:{position:new BufferAttribute(new Float32Array(9),3)}}},
    r:{shadowMap:{},getRenderTarget(){return null},setRenderTarget(){},render(){},clear(){},clearDepth(){}}
  })
  renderer.aimSun=shadowWindow(renderer.sun,renderer.sunVector,new Vector2())
  const positions = []
  const before = vehicle.view
  for (const mode of [0,1,2,3,0]) {
    renderer.draw(vehicle,mode,1/60)
    assert.deepEqual(reflected[positions.length],[true,vehicle.s])
    assert.equal(body.visible,mode===1||mode===2)
    const position = body.worldToLocal(cam.position.clone())
    assert.ok(position.toArray().every(Number.isFinite))
    assert.ok(cam.projectionMatrix.elements.every(Number.isFinite))
    positions.push(position)
  }
  assert.deepEqual(seen.map(v=>v.shoulder),[false,true,false])
  assert.deepEqual(captures,[true,false,true,false,true,false])
  const [cockpit,hood,chase,shoulder,returned] = positions
  assert.ok(Math.abs(shoulder.x)<.09 && shoulder.y>1.21 && shoulder.z>cockpit.z+.35)
  assert.ok(cockpit.x < 0 && cockpit.y > 1)
  assert.ok(hood.z < cockpit.z && hood.y < cockpit.y)
  assert.ok(chase.z > 3 && chase.y > cockpit.y)
  assert.ok(cockpit.distanceTo(returned) < 1e-6)
  let back
  renderer.ext.update=view=>{back=view.rearCabin}
  renderer.draw(vehicle,2,1/60,1,lookBack(0))
  assert.ok(back&&body.visible)
  assert.ok(body.worldToLocal(cam.position.clone()).z>.35)
  renderer.draw(vehicle,0,1/60)
  assert.ok(!back&&!body.visible)
  assert.ok(cockpit.distanceTo(body.worldToLocal(cam.position.clone()))<1e-6)
  mirrors.dispose()
  assert.deepEqual(vehicle.view,before)
  renderer.draw(vehicle,2,1/60,1,lookBack(2))
  vehicle.yaw+=1.2
  renderer.draw(vehicle,2,1/60)
  assert.ok(Math.abs(renderer.chaseHeading-stages[0].sample(vehicle.s).heading-vehicle.yaw)<1e-4)
})
