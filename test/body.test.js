import {steeringColumn} from '../src/cars/dacia1300/seating.js'
import {Vehicle,stepSize} from '../src/physics.js'
import {freshCondition,strike,conditionStep} from '../src/damage.js'
import {Ghost,ghostLayer,ghostFade} from '../src/ghost.js'
import {stages} from '../src/stages.js'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {grip} from '../src/cars/dacia1300/crew.js'
import {Box3, Quaternion, ShaderLib, Vector3} from 'three'
import {createExterior,tireRadius} from '../src/cars/dacia1300/exterior.js'
import {profiles,shellFor} from '../src/cars/coachworks/profiles.js'
import {cars,inLivery} from '../src/cars/index.js'
import {stance} from '../src/cars/wild/stance.js'
import {platePocket,deckSeam,windscreen,panelY,rearEdge,saloon} from '../src/cars/dacia1300/extBody.js'
import {backPanel} from '../src/cars/dacia1300/rear.js'
import {PerspectiveCamera,Group,Raycaster} from 'three'
import {rearStudy} from '../src/photography.js'

// No GPU needed. Geometry uses the same constructors as the live title,
// garage and rally. Only 2D painting on the texture canvases is stubbed.
function coachwork(entry,setup){
  const noop=()=>{}
  const canvasPaint=new Proxy({
    measureText:text=>({width:8*text.length}),
    createLinearGradient:()=>({addColorStop:noop}),
    createRadialGradient:()=>({addColorStop:noop}),
  },{get:(obj,key)=>obj[key]??noop})
  const previous=globalThis.document
  try{
    globalThis.document={createElement:()=>({getContext:()=>canvasPaint})}
    const ext=createExterior(entry)
    setup?.(ext)
    return ext
  } finally{
    if(previous)globalThis.document=previous
    else delete globalThis.document
  }
}
const car=coachwork()
const bounds=o=>new Box3().setFromObject(o,true)
const byName=name=>car.root.getObjectByName(name)
const near=(x,want,tol)=>assert.ok(Math.abs(x-want)<=tol,`${x} outside ${want} ± ${tol}`)

test('four wheel tubs are closed from the upper return of the sill to the top of each arch',()=>{
  const shell=byName('Dacia 1300 coachwork')
  car.root.updateMatrixWorld(true)
  for(const side of [-1,1])for(const end of [-1,1]){
    const dir=new Vector3(-side,0,0)
    const ray=new Raycaster(new Vector3(),dir,0,.625)
    const centre=end*1.2205
    for(let i=-6;i<=6;i++){
      const z=centre+i*.055
      for(const y of [.26,.29,.311,.38,.45,.53,.58,.635]){
        ray.ray.origin.set(side*.952,y,z)
        const hit=ray.intersectObject(shell,true)
        assert.ok(hit.length,`open wheel tub at ${side} / ${y} / ${z}`)
      }
    }
  }
})

test('period livery shares results and running gear, and lights match their two mounting heights',()=>{
  const ivory=cars[0],tour=inLivery(ivory,'tour')
  assert.equal(tour.id,ivory.id)
  assert.equal(tour.dynamics,ivory.dynamics)
  assert.equal(tour.number,'11')
  assert.equal(tour,inLivery(ivory,'tour'))
  assert.equal(ivory,inLivery(tour,'ivory'))
  assert.equal(ivory,inLivery(tour,'unavailable'))
  const painted=coachwork(tour.livery)
  const object=name=>painted.root.getObjectByName(name)
  assert.ok(object('Tour windscreen lettering'))
  assert.equal(object('Tour enamel').material.color.getHexString(),tour.livery.colour.slice(1))
  assert.equal(car.root.getObjectByName('Tour enamel'),undefined)
  for(const [name,index] of [['Driving lights',2],['Auxiliary lights',4]]){
    const box=bounds(object(name)), [x,y,z]=tour.headlights[index]
    near(box.min.z,z,.012)
    near(box.getCenter(new Vector3()).y,y,.002)
    near(Math.abs(x),box.max.x-(box.max.y-box.min.y)*.5,.002)
  }
})

test('Dacia 1300 hubs align with the physical track and wheelbase',()=>{
  const front=byName('Front left'), rear=byName('Rear right')
  const spec=cars.find(c=>c.id==='1300-17').dynamics
  near(tireRadius,spec.wheelRadius,.001)
  near(rear.position.z-front.position.z,2.441,.0001)
  near(rear.position.x-front.position.x,1.312,.0001)
  near(rear.position.z-front.position.z,spec.wheelbase,.0001)
  near(rear.position.x-front.position.x,spec.track,.0001)
  near(bounds(front).min.y,0,.002)
})

test('height, bumper span, door skins and width stay near the original saloon',()=>{
  const box=bounds(car.root)
  near(box.max.y,1.434,.013)
  const panels=bounds(byName('Driver’s livery')).union(bounds(byName('Passenger’s livery')))
  near(panels.max.x-panels.min.x,1.636,.014)
  const front=byName('Front bumper assembly').getObjectByName('Chrome with road dust')
  const rear=byName('Rear bumper assembly').getObjectByName('Chrome with road dust')
  const chrome=bounds(front).union(bounds(rear))
  near(chrome.min.z,-2.0795,.038)
  near(chrome.max.z,2.2605,.04)
  near(chrome.getSize(new Vector3()).x,1.636,.028)
})

test('coachwork has finite coordinates, a rising roof, and a falling boot',()=>{
  const deck=byName('Racing stripes')
  const roof=deck.geometry.attributes.position
  const peak=(lo,hi)=>{
    let top=0
    for(let i=0;i<roof.count;i++){
      const z=roof.getZ(i)
      if(z>=lo&&z<=hi)top=Math.max(top,roof.getY(i))
    }
    return top
  }
  assert.ok(peak(.5,.99)>peak(-.35,-.25)+.032)
  assert.ok(peak(1.53,1.62)>peak(2.12,2.2)+.108)
  car.root.traverse(o=>{
    if(!o.isMesh)return
    for(const a of Object.values(o.geometry.attributes))assert.ok(a.array.every(Number.isFinite),o.name)
  })
})

test('saloon has a recessed plate to the left of the filler, with reverse lenses above the bumper',()=>{
  const plate=bounds(byName('Rear registration'))
  const bumper=bounds(byName('Rear bumper assembly').getObjectByName('Chrome with road dust'))
  const clear=bounds(byName('Reversing lights'))
  const cluster=bounds(byName('Ruby lens border'))
  const [capX,capY]=backPanel.filler
  assert.ok(plate.getCenter(new Vector3()).x<-.045)
  assert.ok(plate.max.x<capX-.053&&capX+.067<.4)
  near(plate.max.x-plate.min.x,.52,.001)
  near(platePocket(capX,capY),-.022,.001)
  near(platePocket(.621,.601),0,.001)
  assert.ok(clear.min.y>bumper.max.y&&clear.max.y<cluster.min.y)
  // The factory's plan view draws the tail in behind the rear wheels.
  near(cluster.max.x,.686,.002)
  near(cluster.max.y-cluster.min.y,.094,.002)
  assert.ok(Math.abs(deckSeam(1.53)-deckSeam(2.17))<.01)
  for(const [name,light] of [['Tail lenses','tail'],['Stop lenses','stop'],['Reversing lights','reverse']]){
    const box=bounds(byName(name))
    const [x,y,z]=cars[0].rearLights[light]
    near(box.getCenter(new Vector3()).y,y,.003)
    near(box.getCenter(new Vector3()).z,z,.004)
    assert.ok(x<box.max.x&&x>box.max.x-.11)
  }
})

test('rear glazing, deck and lamp locations stay in proportion at the rear three-quarter angle',()=>{
  const camera=new PerspectiveCamera(35,1280/858,.03,1000)
  rearStudy().place(camera,new Group())
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  function check(p,x,y,margin){
    const uv=new Vector3(...p).project(camera)
    near(640*(uv.x+1),x,margin)
    near(429*(1-uv.y),y,margin)
  }
  const corner=(s,t)=>windscreen(1,s*(rearEdge(t)-.006),t)
  check(corner(-1,.038),444,357,16)
  check(corner(1,.038),884,412,16)
  check(corner(-1,.923),551,243,18)
  check(corner(1,.923),879,260,18)
  check(bounds(byName('Rear registration')).getCenter(new Vector3()).toArray(),463,605,15)
  check(cars[0].rearLights.reverse,774,707,16)
  check(cars[0].rearLights.tail,756,659,16)
})

test('the saloon follows the factory drawing in side view and in plan',()=>{
  const v=new Vector3(),sheets=[]
  car.root.updateMatrixWorld(true)
  car.root.traverse(o=>{if(o.name==='Racing stripes')sheets.push(o)})
  const skyline=at=>{
    let top=0
    for(const o of sheets){
      const a=o.geometry.attributes.position
      for(let i=0;i<a.count;i++){
        v.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld)
        if(Math.abs(v.z-at)<.03)top=Math.max(top,v.y)
      }
    }
    return top
  }
  // Height above the road, read from the side elevation.
  for(const [z,y] of [[-1.5,.888],[-1.1,.929],[0,1.416],[.5,1.431],[1.7,.932],[1.9,.872],[2.1,.81]])near(skyline(z),y,.026)
  // Half widths, read from the plan. The door pulls stand a little proud.
  const side=byName('Driver’s livery').geometry.attributes.position
  for(const [z,x] of [[-1.45,.797],[.6,.8],[1.45,.766],[1.65,.7505],[1.85,.736],[2,.727]]){
    let wide=0
    for(let i=0;i<side.count;i++)if(Math.abs(side.getZ(i)-z)<.03)wide=Math.max(wide,Math.abs(side.getX(i)))
    near(wide,x,.014)
  }
})

test('rear running lights, reversing lenses and stop lamps have independent circuits',()=>{
  const signal=name=>byName(name).material.emissiveIntensity
  car.setFinish(null,0,0,false)
  car.update({gear:1})
  const idle=signal('Stop lenses'),tail=signal('Tail lenses'),off=signal('Reversing lights')
  car.update({gear:-1})
  assert.ok(signal('Reversing lights')>off+1)
  assert.equal(signal('Stop lenses'),idle)
  car.update({gear:-1,brake:.81})
  assert.ok(signal('Stop lenses')>idle+3&&signal('Reversing lights')>off+1)
  car.setFinish(null,0,0,true)
  car.update()
  assert.ok(signal('Tail lenses')>tail)
  assert.equal(signal('Reversing lights'),off)
})

test('the paint of every car takes the light of the lamps over it, chrome and glass do not',()=>{
  const lit=/#ifndef METAL_TRIM[^#]*outgoingLight\+=diffuseColor\.rgb\*overhead/
  for(const entry of cars){
    const model=coachwork(entry.livery),found={}
    model.root.traverse(o=>{
      for(const mat of [o.material].flat())if(mat?.userData.roadCoat){
        const {vertexShader,fragmentShader}=ShaderLib.physical
        const shader={uniforms:{},vertexShader,fragmentShader}
        mat.onBeforeCompile(shader)
        if(!shader.uniforms.overhead)continue
        const kind=/#define (CLEAR_PANE|METAL_TRIM)/.exec(shader.fragmentShader)?.[1]||(lit.test(shader.fragmentShader)?'paint':'plate')
        ;(found[kind]??=[]).push(shader.uniforms.overhead.value)
      }
    })
    assert.ok(found.paint?.length>=4&&found.CLEAR_PANE&&found.METAL_TRIM,`${entry.id}: ${Object.keys(found)}`)
    model.setFinish(null,.3,.2,true,0,null,new Vector3(.4,.24,.1))
    for(const light of found.paint)assert.deepEqual(light.toArray(),[.4,.24,.1],entry.id)
    // The showroom has its own lamps.
    model.setFinish()
    for(const light of found.paint)assert.equal(light.length(),0,entry.id)
  }
})

test('steering passes between gloved hands without a jump or two hands off the rim',()=>{
  const {radius}=steeringColumn,center=new Vector3(...steeringColumn.centre)
  const a=new Vector3(),b=new Vector3(),last=new Vector3()
  let releases=0
  for(let i=0;i<3200;i++){
    const angle=(i-1600)*.0055
    const l=grip(angle,-1,a),r=grip(angle,1,b)
    assert.ok(l*r===0)
    if(i)assert.ok(a.distanceTo(last)<.006)
    last.copy(a)
    if(l>.99)releases++
    if(!l)near(a.distanceTo(center),radius,.0001)
    if(!r)near(b.distanceTo(center),radius,.0001)
    assert.ok(a.x<center.x&&b.x>center.x)
  }
  assert.ok(releases>10)
})

test('the crew clears the headliner at full travel and the driver reaches the shifter',()=>{
  const crew=byName('Rally crew'),rim=byName('Steering rim')
  car.update({occupied:false})
  assert.equal(crew.visible,false)
  const v=new Vector3()
  for(let i=0;i<110;i++){
    const angle=8.67*Math.sin(i*.27)
    car.update({steeringAngle:angle,steer:angle/15.5,time:i*.047,speed:57,turnRate:1,
      pitch:.1*Math.sin(i),heave:.082*Math.cos(i),forward:-7.9*Math.sin(i),lateral:9.1*Math.cos(i)})
    assert.equal(crew.visible,true)
    near(rim.rotation.z,-angle,.0001)
    for(const name of ['Driver helmet','Navigator helmet']){
      const head=byName(name),a=head.geometry.attributes.position
      head.updateMatrix()
      for(let j=0;j<a.count;j++){
        v.fromBufferAttribute(a,j).applyMatrix4(head.matrix)
        assert.ok(v.y<1.321&&v.y>.96)
      }
    }
    for(const name of ['Left sleeve','Right sleeve','Left forearm','Right forearm']){
      const o=byName(name)
      assert.ok(o.scale.y>.25&&o.scale.y<.27)
    }
  }
  car.update({shiftWait:.225,gear:2})
  near(byName('Right glove').position.x,-.028,.002)
  near(byName('Left glove').position.distanceTo(byName('Column axis').position),.188,.002)
  car.update()
})

test('timing car follows the recorded pose and uses only the driving camera',()=>{
  const moving=new Ghost(car,cars[0].dynamics)
  const g=moving.geometry
  assert.ok(g.index.count/3<40000)
  assert.ok(g.index.array instanceof Uint16Array)
  for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite))
  g.computeBoundingBox()
  const ref=bounds(car.root)
  near(g.boundingBox.min.y,0,.001)
  near(g.boundingBox.max.y,1.432,.004)
  near(g.boundingBox.max.z,ref.max.z,.014)
  assert.ok(g.attributes.ink.array.some(c=>c<0))
  const pose={s:89,offset:.21,yaw:.41,roll:.05,pitch:-.054,steer:.12,heave:.019,brake:.6}
  const v={s:68,track:stages[0]}
  moving.update(v,pose)
  assert.equal(moving.root.visible,true)
  assert.equal(moving.uniforms.stopLight.value,1)
  assert.deepEqual(moving.uniforms.chassis.value.toArray(),[.05,-.054,.019,.12])
  assert.equal(moving.uniforms.fade.value,1)
  for(const mesh of moving.root.children){
    assert.equal(mesh.castShadow,false)
    assert.equal(mesh.layers.mask,1<<ghostLayer)
  }
  moving.update(v,null)
  assert.equal(moving.root.visible,false)
  moving.update({...v,s:87},pose)
  assert.equal(moving.root.visible,false)
  assert.equal(ghostFade(-21),0)
  assert.ok(ghostFade(8)>ghostFade(6))
  assert.ok(ghostFade(81)<ghostFade(51))
  assert.equal(ghostFade(123),0)
  moving.dispose()
})

// Rays through the middle of the pillars in three views of the owner's
// miniature. Each increment is one pixel at a 1280 px long edge. Include
// the rubber and brightwork in the silhouette, excluding transparent glass.
test('A-pillars match the projected thickness in profile and both oblique views',()=>{
  const shell=byName('Dacia 1300 coachwork')
  const solid=shell.children.filter(o=>o.isMesh&&['Ivory enamel','Window rubber','Polished chrome','Smoked safety glass'].includes(o.name))
  shell.updateWorldMatrix(true,true)
  const views=[
    [[5.689643,1.381379,.329108],[-.998059,-.055467,-.173952],[-.0000847,.0007182,-.0006872],15],
    [[-3.735752,2.957158,-3.873938],[.626306,-.379995,.682408],[.000762,.0003557,-.0004837],20.5],
    [[4.031242,2.866326,-3.160299],[-.7334,-.385865,.572484],[-.0006449,.0005414,-.0006769],19.5]
  ]
  for(const [pos,line,step,span] of views){
    const origin=new Vector3(...pos),base=new Vector3(...line),px=new Vector3(...step)
    const centre=new Vector3(...windscreen(-1,pos[0]>0?1:-1,.47))
    const ray=new Raycaster(origin,base.clone(),0,centre.distanceTo(origin)+.175)
    let width=0
    for(let i=-15;i<=18;i+=.5){
      ray.ray.direction.copy(base).addScaledVector(px,i).normalize()
      const o=ray.intersectObjects(solid,false)[0]?.object
      if(o&&o.name!=='Smoked safety glass')width+=.5
    }
    near(width,span,1.65)
  }
})

test('all three longitudinal engines fit under the skin and the latch rises clear',()=>{
  const stock='810-99 • 1,289 cc'
  const motors={standard:stock,break:stock,cn4:'1.6 SPI • 1,557 cc',r100:'R100 • twin sidedrafts',gordini:'807-20 • twin Weber 45 DCOE'}
  const point=new Vector3()
  for(const c of cars.filter(car=>!car.livery.family)){
    const ext=coachwork(c.livery),get=name=>ext.root.getObjectByName(name)
    ext.update({open:1,rpm:1200,crank:1})
    const part=get(c.dynamics.wild==='lup'?'2.0 16V • 1,998 cc':motors[c.dynamics.loads.key]),hood=get('Bonnet skin')
    assert.ok(part?.visible)
    ext.root.updateMatrixWorld(true)
    const fan=get('Water pump fan')
    const angle=fan.rotation.z
    assert.ok(bounds(hood).max.y>1.68)
    ext.update({open:1,rpm:3700,crank:2})
    assert.notEqual(fan.rotation.z,angle)
    ext.update({open:0,underside:true})
    ext.root.updateMatrixWorld(true)
    assert.ok(get('Engine bay, radiator and electrical system').visible)
    assert.ok(bounds(hood).max.y<.951)
    for(const o of [part,get('Engine bay, radiator and electrical system')]){
      const p=o.geometry.getAttribute('position')
      let least=Infinity
      for(let i=0;i<p.count;i++){
        point.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld)
        if(point.z>-.98||point.y<.56)continue
        least=Math.min(least,panelY(point.x,point.z)-point.y)
      }
      assert.ok(least>(o===part?.033:.005),'under-bonnet clearance '+least)
    }
    ext.update()
    assert.equal(get('Engine bay, radiator and electrical system').visible,false)
  }
})

test('opposite rear wheel travel articulates the dead axle and front shaft follows steering',()=>{
  const get=name=>car.root.getObjectByName(name)
  const beam=get('Rear dead axle'),cv=get('Half shaft and CV boots')
  const rest=cv.quaternion.clone()
  for(const sign of [-1,1]){
    car.update({wheelDrop:[.041,.051*sign,-.022,-.051*sign],steer:.42,heave:.027,pitch:.032})
    near(beam.rotation.z,-Math.atan(.102/1.312)*sign,.00001)
    assert.ok(cv.quaternion.angleTo(rest)>.03)
    assert.ok(bounds(get('Suspension and steering')).min.y>.06)
    assert.ok(bounds(get('Suspension and steering')).max.y<.94)
  }
  car.update()
  near(beam.rotation.z,0,.0001)
  near(cv.quaternion.angleTo(rest),0,.0001)
})

test('a crumpled front corner follows the recorded impulse and restores its exact rest shape on rewind',()=>{
  const car=coachwork()
  const b=car.root.getObjectByName('Dacia 1300 coachwork')
  const lens=b.children.find(o=>o.material?.name==='Fluted headlights')
  const {position,normal}=lens.geometry.attributes
  const rest=position.array.slice(),direction=normal.array.slice()
  const v={condition:freshCondition(),spec:cars[0].dynamics,elapsed:1}
  strike(v,{x:-.55,y:.61,z:-2.042,nz:1,closing:14,delta:12,material:'rock'})
  car.update(v)
  const pressed=position.array.slice()
  let moves=0
  for(let i=0;i<position.count;i++){
    if(rest[i*3]<0&&position.getZ(i)-rest[i*3+2]>.14)moves++
    if(rest[i*3]>0)assert.equal(position.getZ(i),rest[i*3+2])
    near(new Vector3().fromBufferAttribute(normal,i).length(),1,.001)
  }
  assert.ok(moves>position.count*.4)
  car.update()
  assert.deepEqual(position.array,rest)
  assert.deepEqual(normal.array,direction)
  car.update(v)
  assert.deepEqual(position.array,pressed)
})

test('broken mounts, displaced accessories and hinge motion rewind on all three engines',()=>{
  const ray=new Raycaster(new Vector3(),new Vector3(0,0,1))
  for(const entry of cars.filter(car=>!car.livery.family)){
    const ext=coachwork(entry.livery),get=name=>ext.root.getObjectByName(name)
    ext.update({open:1})
    const motor=get('Engine mounts').children[0]
    const positions=motor.geometry.attributes.position.array
    const original=positions.slice()
    const v=new Vehicle(stages[2],entry.dynamics)
    strike(v,{x:-.552,y:.579,z:-2.036,nx:.27,nz:1,closing:21,delta:17.01,along:7,material:'rock'})
    for(let i=0;i<300;i++)conditionStep(v,stepSize)
    v.recover(149)
    ext.update(v.view)
    ext.root.updateMatrixWorld(true)
    assert.ok(get('Front bonnet hinges').rotation.x<-.08)
    assert.ok(get('Front bumper assembly').rotation.z>.13)
    near(get('Rear bumper assembly').rotation.z,0,.0001)
    assert.notDeepEqual(positions,original)
    for(const x of [-.23,-.20])for(const y of [.5,.55]){
      ray.ray.origin.set(x,y,-4)
      const hit=ray.intersectObject(ext.root,true).find(h=>h.object.visible&&h.object.parent.visible)
      assert.ok(hit&&hit.object!==motor,entry.id+' accessory drive must stay inside the nose')
    }
    ext.update({open:1})
    assert.deepEqual(positions,original)
    near(get('Front bumper assembly').rotation.z,0,.0001)
  }
})

test('tempered door and boot glass are separate from the windscreen, and the rear catch can release',()=>{
  const ext=coachwork(),get=name=>ext.root.getObjectByName(name)
  const pane=get('Dacia 1300 coachwork').children.find(o=>o.geometry?.attributes.paneSlot)
  const {paneSlot:tags,position:p}=pane.geometry.attributes
  const rest=tags.array.slice()
  assert.equal(new Set(rest).size,6)
  for(let i=0;i<p.count;i+=3){
    const code=tags.getX(i)
    assert.ok(code===tags.getX(i+1)&&code===tags.getX(i+2))
    if(code===0)assert.ok(p.getZ(i)<0)
    else if(code===5)assert.ok(p.getZ(i)>0)
    else assert.equal(p.getX(i)<0,code<=2)
  }
  const v=new Vehicle(stages[1],cars[0].dynamics)
  strike(v,{x:.552,y:.579,z:2.104,nx:-.27,nz:-1,closing:21,delta:17.01,along:7,material:'rock'})
  for(let i=0;i<300;i++)conditionStep(v,stepSize)
  ext.update(v.view)
  assert.ok(get('Boot hinges').rotation.x<-.07)
  assert.ok(get('Rear bumper assembly').rotation.z<-.13)
  assert.deepEqual(tags.array,rest)
  ext.update()
  near(get('Boot hinges').rotation.x,0,.00001)
  near(get('Rear bumper assembly').position.y,0,.00001)
})

test('Break liftgate seals, clears the full-width load bay and extends its telescopic stays',()=>{
  const wagon=cars.find(c=>c.id==='1300-break')
  for(const entry of wagon.liveries){
    const ext=coachwork(entry,o=>o.update({gate:0,inspection:true,occupied:false}))
    const find=n=>ext.root.getObjectByName(n)
    const door=find('Break tailgate'),cabin=find('Break luggage compartment')
    assert.ok(cabin.visible&&find('Tailgate lining').visible)
    const hasSpare=['pitesti','fulger','delta'].includes(entry.id)
    assert.equal(!!find('Secured spare wheel'),hasSpare)
    for(const [part,id] of [['Waybill','posta'],['Throwing ring','delta'],['Foot pump pressure gauge','fulger'],
      ['Oxblood case','visiniu'],['Waxed holdall','carpati']]){
      assert.equal(!!find(part),entry.id===id,entry.id+' / '+part)
    }
    assert.equal(!!find('Plaited cord'),['carpati','salvamont'].includes(entry.id))
    ext.root.updateMatrixWorld(true)
    const closed=bounds(door)
    near(closed.min.y,.486,.003)
    near(closed.max.z,2.232,.008)
    let last=0
    for(let i=0;i<=12;i++){
      ext.update({gate:i/12,inspection:true,occupied:false})
      ext.root.updateMatrixWorld(true)
      const piston=find('Liftgate piston'),sleeve=find('Liftgate sleeve')
      assert.ok(sleeve.scale.y>last&&sleeve.scale.y<.275)
      near(piston.scale.y,sleeve.scale.y,.00001)
      last=sleeve.scale.y
      const end=sleeve.localToWorld(new Vector3(0,.5,0))
      near(end.distanceTo(piston.localToWorld(new Vector3(0,-.5,0))),.001,.00001)
    }
    const raised=bounds(door)
    near(raised.max.y,1.935,.005)
    assert.ok(raised.min.y>1.36&&raised.max.z>2.54)
    ext.update({occupied:false})
    ext.root.updateMatrixWorld(true)
    assert.ok(!cabin.visible&&!find('Tailgate lining').visible)
    assert.ok(bounds(door).equals(closed))
    ext.root.traverse(o=>{
      if(o.geometry)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite),entry.id)
    })
  }
})
test('the rear view shows the cargo with a closed or damaged hatch and clears when released',()=>{
  const wagon=cars.find(c=>c.id==='1300-break')
  const entry=wagon.liveries.find(l=>l.id==='posta')
  const ext=coachwork(entry,o=>o.prepareRear())
  const find=name=>ext.root.getObjectByName(name)
  const panels=find('Rear upholstery and lining'),cargo=find('Break luggage compartment')
  const hinge=find('Tailgate hinges')
  assert.ok(!panels.visible&&!cargo.visible)
  ext.prepareRear()
  ext.update({rearCabin:true})
  assert.ok(panels.visible&&cargo.visible&&find('Waybill'))
  near(hinge.rotation.x,0,1e-8)
  ext.update({rearCabin:true,condition:{...freshCondition(),trunk:.21}})
  near(hinge.rotation.x,-.21,1e-8)
  ext.update()
  assert.ok(!panels.visible&&!cargo.visible)
  ext.update({inspection:true,gate:1})
  assert.ok(!panels.visible&&cargo.visible)
  near(hinge.rotation.x,-1.605,1e-8)
})

test('saloon rear shelf and headlining span both sides of the rear glass',()=>{
  const ext=coachwork(cars[0].livery,o=>o.update({rearCabin:true}))
  const felt=ext.root.getObjectByName('Rear felt').geometry.attributes.position
  const edges=[[-Infinity,-Infinity],[-Infinity,-Infinity]]
  for(let i=0;i<felt.count;i++){
    const h=felt.getY(i)>1.1?1:0
    const x=felt.getX(i),s=x<0?0:1
    edges[h][s]=Math.max(edges[h][s],Math.abs(x))
  }
  assert.ok(edges.flat().every(d=>d>.6))
  assert.ok(!ext.root.getObjectByName('Break luggage compartment'))
})

test('Break quarter glass, rear door glass and tailgate react separately and rewind',()=>{
  const wagon=cars.find(c=>c.id==='1300-break')
  const ext=coachwork(wagon.livery,o=>o.update({gate:1,inspection:true}))
  const paneSlots=new Set()
  ext.root.traverse(o=>{
    const slot=o.geometry?.getAttribute('paneSlot')
    if(slot)for(const tag of slot.array)paneSlots.add(tag)
  })
  assert.deepEqual(paneSlots,new Set([0,1,2,3,4,5,6,7]))
  function impact(x,y,z,nx,nz){
    const v=new Vehicle(stages[3],wagon.dynamics)
    strike(v,{x,y,z,nx,nz,material:'stone',closing:16,delta:14})
    return v
  }
  for(const side of [-1,1]){
    const c=impact(side*.735,1.08,1.48,-side,0).condition
    assert.equal(side>0?c.rightQuarter:c.leftQuarter,1)
    assert.equal(side>0?c.leftQuarter:c.rightQuarter,0)
    assert.ok(c.corners.every(corner=>corner.pane<.15))
    const hit=impact(side*.743,1.08,.614,-side,0).condition
    assert.equal(hit.corners[side>0?3:1].pane,1)
    assert.ok(!hit.rightQuarter&&!hit.leftQuarter)
  }
  const hinge=ext.root.getObjectByName('Tailgate hinges')
  const v=impact(0,.54,2.13,0,-1)
  let peak=0
  for(let i=0;i<195;i++){
    conditionStep(v,stepSize)
    if(v.condition.trunk>peak){
      peak=v.condition.trunk
      ext.update({condition:v.condition})
      near(hinge.rotation.x,-peak,1e-8)
    }
  }
  assert.ok(peak>.09&&peak<.31)
  ext.update({condition:freshCondition()})
  near(hinge.rotation.x,0,1e-8)
  assert.ok(!ext.root.getObjectByName('Break luggage compartment').visible)
})

test('Delta Beer moves the original meshes to the road and restores each tie-down on rewind',()=>{
  const car=inLivery(cars.find(c=>c.id==='1300-break'),'delta-beer')
  const ext=coachwork(car.livery,o=>o.prepareStage())
  const v=new Vehicle(stages[0],car.dynamics,undefined,null,car.livery)
  const kegs=ext.root.getObjectsByProperty('name','Delta Beer keg')
  const belts=ext.root.getObjectsByProperty('name','Keg tie-downs')
  assert.equal(kegs.length,8)
  assert.equal(belts.length,4)
  const mounts=kegs.map(k=>k.parent)
  ext.update({gate:1,inspection:true})
  assert.ok(kegs.every(k=>k.visible))
  strike(v,{x:.38,y:.52,z:2.104,nz:-1,closing:15,delta:11,material:'rock'})
  for(let i=0;i<40;i++)v.advance({turn:0,gas:0,hand:false,shift:0,brake:0})
  ext.update(v.view)
  const spilled=ext.loose.getObjectsByProperty('name','Delta Beer keg')
  assert.ok(spilled.length>4)
  assert.equal(spilled.length,v.kegs.loose.length)
  assert.equal(belts.filter(b=>!b.visible).length,v.kegs.loose.filter(b=>b.roof).length)
  for(const b of v.kegs.loose)assert.ok(spilled.some(k=>k.position.equals(b.x)&&k.quaternion.equals(b.q)))
  ext.update()
  assert.ok(kegs.every((k,i)=>k.parent===mounts[i]))
  assert.ok(belts.every(b=>b.visible))
})

test('a detached Break rack stays in world space and returns to the shell when time goes back',()=>{
  const wagon=cars.find(c=>c.id==='1300-break')
  for(const entry of wagon.liveries.filter(l=>l.rack)){
    const ext=coachwork(entry),root=ext.root
    const rack=root.getObjectByName('Break roof carrier')
    assert.ok(rack)
    const mount=rack.parent,position=rack.position.clone()
    assert.notEqual(mount,root)
    const v=new Vehicle(stages[3],wagon.dynamics,undefined,null,entry)
    v.carrier.x=.018
    v.carrier.z=-.021
    ext.update(v.view)
    assert.ok(rack.position.distanceTo(position)>.004)
    const body={q:new Quaternion().setFromAxisAngle(new Vector3(1,2,-1).normalize(),2.15),x:new Vector3(345,-61,715)}
    v.carrier.body=body
    v.carrier.wear=1
    for(const a of [-.9,.9,1.43]){
      root.rotation.set(a,.67*a,-.81*a)
      root.position.set(346+a,-62,714-2*a)
      ext.update(v.view)
      root.updateMatrixWorld(true)
      assert.equal(rack.parent,root)
      near(rack.getWorldPosition(new Vector3()).distanceTo(body.x),0,1e-8)
      near(rack.getWorldQuaternion(new Quaternion()).angleTo(body.q),0,1e-7)
    }
    ext.update()
    assert.equal(rack.parent,mount)
    assert.ok(rack.position.equals(position))
    assert.equal(rack.scale.y,1)
  }
})

test('a bent door mirror changes the reflected ray without moving the other housing or centre glass',()=>{
  const model=coachwork()
  const {door,centre}=model.mirrors
  const get=side=>model.root.getObjectByName(side+' door mirror')
  const left=get('Left'),right=get('Right')
  const normal=structuredClone(door),inside=structuredClone(centre)
  const base=left.position.clone(),q=right.quaternion.clone()
  const corners=[{mirror:.65},{},{},{}]
  const strikes=[{x:-.76,y:.929,z:-.62,nx:1,ny:0,nz:0,depth:.085,width:.55,scar:.1,id:1,stress:.8,along:6}]
  model.update({condition:{corners,strikes}})
  assert.ok(left.rotation.y>.47&&left.position.x>base.x+.071)
  assert.ok(door.point[2]>normal.point[2]+.057)
  near(door.out,normal.out-2*left.rotation.y,1e-7)
  assert.deepEqual(centre,inside)
  assert.ok(q.equals(right.quaternion))
  model.update()
  assert.deepEqual(door,normal)
  assert.ok(base.equals(left.position))
})

test('coachwork puts every tyre on its own contact point and preserves end-to-end proportions',()=>{
  for(const entry of cars.filter(c=>c.livery.family)){
    const ext=coachwork(entry.livery),get=name=>ext.root.getObjectByName(name)
    const p=shellFor(entry.livery)
    const b=bounds(ext.root)
    // The intake is the highest point above the stock cab on the 1304 R.
    // The Papuc's length includes the tubular guard in front of its plate.
    const [length,height]=entry.raid?[4.842,1.614]:entry.wild?{maxi:[4.29,1.356],varf:[4.923,1.853],coasta:[3.965,1.372]}[entry.wild]:({m461:[3.99,2.628],sport:[4.151,1.3],eleven:[3.99,1.41],pickup:[4.842,1.55],logan:[4.247,1.534]})[entry.livery.family]
    const box=ext.root.userData.shutterBounds
    assert.ok(box.z<b.min.z-.05&&box.w>b.max.z+.05)
    assert.ok(box.y>=b.max.y+.1&&box.x>Math.max(-b.min.x,b.max.x))
    near(b.max.z-b.min.z,length,.076)
    // Published heights leave out the aerial on the Logan's roof.
    near(p.logan?bounds(get(entry.name+' upper panels')).max.y:b.max.y,height,.039)
    near(b.min.y,0,.005)
    const ghost=new Ghost(ext,entry.dynamics),mesh=ghost.geometry
    mesh.computeBoundingBox()
    // The ghost sinks onto its springs in the shader. It does without tow straps,
    // and without the megaphone that ends behind the bumper of the Coastă.
    near(mesh.boundingBox.max.y-(stance[entry.wild]?.drop??0),b.max.y,.024)
    const back=entry.wild==='coasta'?bounds(get('Rear bumper assembly')):b
    near(mesh.boundingBox.max.z,back.max.z,['varf','coasta'].includes(entry.wild)?.055:.036)
    near(mesh.boundingBox.min.z,b.min.z,.036)
    assert.ok(mesh.index.array instanceof Uint16Array)
    const {ink,position}=mesh.attributes
    const tailLights=new Set()
    let rim=0
    for(let i=0;i<ink.count;i++){
      if(ink.getX(i)<0&&position.getZ(i)>p.axle)tailLights.add(Math.sign(position.getX(i)))
      if(ink.getY(i))rim=Math.max(rim,Math.abs(position.getX(i)))
    }
    assert.equal(tailLights.size,2)
    near(2*rim,entry.dynamics.track+(entry.dynamics.rearTyreWidth??entry.dynamics.tyreWidth)+.022,.001)
    ghost.dispose()
    for(const sign of [-1,1])for(const end of [-1,1]){
      const ax=get((end<0?'Front':'Rear')+(sign<0?' left':' right'))
      near(ax.position.x,.5*entry.dynamics.track*sign,.0001)
      near(ax.position.z,.5*entry.dynamics.wheelbase*end,.0001)
      near(bounds(ax).min.y,0,.001)
      near(p.axle*2,entry.dynamics.wheelbase,.0001)
    }
  }
})

test('the 1100 rear half-axles can articulate separately, the truck has two connected prop shafts and shackles',()=>{
  const eleven=coachwork(cars.find(c=>c.rearEngine).livery)
  const arms=eleven.root.getObjectsByProperty('name','1100 swing axle tube')
  assert.equal(arms.length,2)
  assert.equal(eleven.root.getObjectsByProperty('name','1100 rear disc and parking brake').length,2)
  assert.equal(eleven.root.getObjectByName('Rear dead axle'),undefined)
  assert.equal(eleven.root.getObjectByName('Half shaft and CV boots'),undefined)
  const ends=arms.map(a=>a.quaternion.clone())
  eleven.update({wheelDrop:[0,.064,0,0]})
  assert.ok(arms[0].quaternion.angleTo(ends[0])>.13)
  near(arms[1].quaternion.angleTo(ends[1]),0,1e-6)
  const utility=coachwork(cars.find(c=>c.pickup).livery)
  const get=n=>utility.root.getObjectByName(n)
  const front=get('Forward propeller shaft'),aft=get('Rear propeller shaft')
  const beam=get('1304 live axle and final drive'),leaves=utility.root.getObjectsByProperty('name','Rear leaf pack and shackle')
  const end=obj=>new Vector3(0,1,0).applyMatrix4(obj.matrixWorld)
  assert.equal(leaves.length,2)
  const start=front.quaternion.clone()
  for(const s of [-1,1]){
    utility.update({wheelDrop:[.04,s*.064,.04,-s*.064],wheelSpin:[2,.33,1,.21],roll:.053,pitch:.014})
    utility.root.updateMatrixWorld(true)
    near(beam.rotation.z,-s*Math.atan(.128/1.327),.00001)
    near(end(front).distanceTo(aft.position),0,1e-6)
    near(end(aft).distanceTo(new Vector3(0,0,-.19).applyMatrix4(beam.matrixWorld)),0,1e-6)
    assert.ok(front.quaternion.angleTo(start)>.8)
    for(const [i,l] of leaves.entries()){
      near(l.position.distanceTo(new Vector3((i?1:-1)*.452,-.061,0).applyMatrix4(beam.matrixWorld)),0,1e-6)
      assert.ok(l.scale.y>.6)
    }
  }
  utility.update()
  near(front.quaternion.angleTo(start),0,1e-6)
})

test('sunlit doors, bonnet and roof face outwards under double-sided shadow rendering',()=>{
  for(const entry of cars.filter(c=>c.livery.family)){
    const ext=coachwork(entry.livery),root=ext.root
    root.updateMatrixWorld(true)
    function face(mesh,from,dir){
      const ray=new Raycaster(new Vector3(...from),new Vector3(...dir))
      const [hit]=ray.intersectObject(mesh,false)
      assert.ok(hit,entry.name+' misses '+mesh.name)
      // Raycaster flips the interpolated normal on a back face. Inspect
      // the original triangle as well as the actual normal buffer.
      const v=new Vector3().fromBufferAttribute(mesh.geometry.attributes.normal,hit.face.a)
      assert.ok(hit.face.normal.dot(ray.ray.direction)<-.84,entry.name+' winding '+mesh.name)
      assert.ok(v.dot(ray.ray.direction)<-.84,entry.name+' normal '+mesh.name)
    }
    for(const s of [-1,1]){
      const door=root.getObjectByName(s<0?'Driver’s livery':'Passenger’s livery')
      for(const z of entry.livery.radio?[-.4,-.19,.04]:[-.56,-.39,-.14])face(door,[s*2,.68,z],[-s,0,0])
    }
    const panels=entry.name+' upper panels'
    face(root.getObjectByName('Bonnet skin').getObjectByName(panels),[.265,2,-1.47],[0,-1,0])
    face(root.getObjectByName(entry.livery.radio?'Canvas hood • upper panels':panels),[-.23,2.9,0],[0,-1,0])
  }
})

// The Maxi's bay under the rear lid has tests of its own.
test('the service view opens the correct end and clears the closed covers on all three engine layouts',()=>{
  for(const entry of cars.filter(c=>c.livery.family&&!c.engineAt)){
    const ext=coachwork(entry.livery,car=>car.update({underside:true,open:0}))
    const p=shellFor(entry.livery)
    const get=n=>ext.root.getObjectByName(n)
    ext.root.updateMatrixWorld(true)
    const mount=get('Engine mounts'),pt=new Vector3()
    // Neither climber has a fan on its engine: the radiator is at the other end.
    for(const o of [mount.children[0],mount.parent,...entry.dynamics.radiatorAt?[]:[get('Water pump fan')]]){
      const a=o.geometry.getAttribute('position')
      let gap=Infinity
      for(let i=0;i<a.count;i++){
        pt.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld)
        if((p.eleven?pt.z<1.17:pt.z>p.bonnet[1])||pt.y<.56)continue
        gap=Math.min(gap,p.top(pt.z,pt.x)-pt.y)
      }
      assert.ok(gap>=.008,entry.name+' clearance '+o.name+' '+gap)
    }
    assert.ok((entry.rearEngine?1:-1)*bounds(mount).getCenter(pt).z>1)
    ext.update({inspection:true,open:1})
    const lid=get('Front bonnet hinges'),boot=get('Boot hinges')
    // The Logan's bonnet hinges at the windscreen, the others at the nose.
    near(lid.rotation.x,entry.rearEngine?0:p.logan?1.02:-1.238,.0001)
    near(boot.rotation.x,entry.rearEngine?-1.605:0,.0001)
    if(entry.pickup){
      const tail=get('Papuc tailgate')
      ext.root.updateMatrixWorld(true)
      const y=bounds(tail).max.y
      ext.update({inspection:true,gate:1})
      ext.root.updateMatrixWorld(true)
      near(boot.rotation.x,1.569,.0001)
      assert.ok(y-bounds(tail).max.y>.25)
      ext.update({gate:1})
      near(boot.rotation.x,0,.0001)
    }
  }
})

test('pickup side mouldings clear the two wheel arches and both headlamps are uncovered',()=>{
  const entry=cars.find(c=>c.pickup),ext=coachwork(entry.livery)
  const p=profiles.pickup
  ext.root.updateMatrixWorld(true)
  const shell=ext.root.getObjectByName(entry.name+' coachwork')
  const trim=shell.getObjectByName('Louvred mask')
  for(const side of [-1,1]){
    for(const axle of [p.axle,-p.axle]){
      for(const y of [.403,.441,.468,.535,.578]){
        const ray=new Raycaster(new Vector3(side*1.1,y,axle),new Vector3(-side,0,0),0,.38)
        assert.equal(ray.intersectObject(trim).length,0)
      }
    }
    for(const x of [.444,.491,.582]){
      const ray=new Raycaster(new Vector3(x*side,.741,-3),new Vector3(0,0,1))
      const [hit]=ray.intersectObject(shell,true)
      assert.equal(hit.object.name,'Headlamp glass')
    }
  }
})

test('light sources of the newer bodies sit on the lamp glass, which is set back into the Sport mask',()=>{
  const glass=['Fluted headlights','Headlamp glass','Driving lights','Auxiliary lights','Clear lamp cover']
  for(const entry of cars.filter(c=>c.livery.family)){
    const ext=coachwork(entry.livery)
    ext.root.updateMatrixWorld(true)
    const front=(x,y)=>new Raycaster(new Vector3(x,y,-3),new Vector3(0,0,1),0,1.6).intersectObject(ext.root,true)
      .filter(h=>h.object.visible)[0]
    // A car let down on its springs carries the lamps down with it.
    const sunk=stance[entry.wild]?.drop??0
    for(const [x,at,z] of entry.headlights){
      const y=at-sunk,hit=front(x,y)
      assert.ok(glass.includes(hit.object.name),entry.name+' '+x+' '+hit.object.name)
      near(hit.point.z,z,.012)
      // A shaped lamp has no middle to find: the Papuc's and the Logan's.
      if(['pickup','logan'].includes(entry.livery.family))continue
      // Planar coordinates put the bulb in the middle of every round lamp.
      near(hit.uv.x,.5,.03);near(hit.uv.y,.5,.03)
    }
    if(entry.livery.family!=='sport')continue
    const [x,y,z]=entry.headlights[1]
    const mask=[-.085,.085].map(d=>front(x+d,y))
    for(const h of mask)assert.equal(h.object.name,'Louvred mask')
    assert.ok(z-(mask[0].point.z+mask[1].point.z)/2>.002,'domed glass stays behind the moulding')
  }
})

test('a folded rear valance keeps the frame, filler and radiator under the skin before and after rewind',()=>{
  const ray=new Raycaster()
  for(const entry of cars.filter(c=>c.id==='1300-17'||c.livery.family)){
    const ext=coachwork(entry.livery,o=>o.prepareStage())
    const root=ext.root
    const engine=root.getObjectByName(entry.engineAt?'Maxi engine bay':'Engine bay, radiator and electrical system')
    // The cover of the Coastă is always propped open.
    const seen=entry.wild==='coasta'
    assert.ok(engine&&engine.visible===seen)
    const ghost=new Ghost(ext,entry.dynamics)
    assert.ok(ghost.geometry.index.count<120000,entry.name+' timing car')
    assert.ok(ghost.geometry.index.array instanceof Uint16Array)
    ghost.dispose()
    const v=new Vehicle(stages[0],entry.dynamics)
    strike(v,{x:-.552,y:.579,z:2.104,nx:.27,nz:-1,closing:19,delta:19*.81,along:7,material:'rock'})
    for(let i=0;i<300;i++)conditionStep(v,stepSize)
    const probes=[[-.326,.555],[-.438,.643],[-.351,.412],[.2925,.506],[.117,.412],[.2925,.412]]
    const inspect=condition=>{
      ext.update({condition,open:.025})
      root.updateMatrixWorld(true)
      assert.ok(engine.visible)
      const meshes=[]
      root.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
      return probes.map(([x,y])=>{
        ray.set(new Vector3(x,y+(entry.pickup?.07:0),3),new Vector3(0,0,-1))
        const [h]=ray.intersectObjects(meshes,false)
        assert.ok(h&&h.point.z>1.3,entry.name+' at '+[x,y])
        assert.notEqual(h.object.material.name,'Oiled castings and stampings',entry.name+' at '+[x,y])
        return h.point.z
      })
    }
    const before=inspect()
    const dent=inspect(v.condition)
    assert.ok(before[0]-dent[0]>.11)
    assert.deepEqual(inspect(),before)
    assert.deepEqual(inspect(v.condition),dent)
    ext.update()
    assert.ok(engine.visible===seen)
  }
})

test('the three later bodies keep the proportions measured from photographs of real cars',()=>{
  const {sport,eleven,pickup}=profiles
  // Sport: 200 mm out of the floor, the R12 front overhang unchanged.
  near(sport.axle*2,2.24,.001)
  near(-sport.nose-sport.axle,1.988-1.2205,.002)
  // Wings, bonnet and boot are the saloon's own pressings at either end.
  for(const d of [0,.004,.02,.05,.12,.3,.6]){
    for(const [z,from] of [[sport.nose+d,-1.988+d],[sport.tail-d,saloon.tail-d]]){
      near(sport.halfWidth(z),saloon.halfWidth(from),1e-6)
      near(sport.belt(z),saloon.belt(from),1e-6)
      near(sport.top(z,.4),panelY(.4,from),1e-6)
    }
  }
  // 1100: the engine hangs well behind the rear axle, the nose is short.
  assert.ok(eleven.tail-eleven.axle>-eleven.nose-eleven.axle+.14)
  // The front lid is a clamshell. Its V is lowest between the lamps.
  assert.ok(eleven.shut>eleven.crease(-1.5)&&eleven.shut<eleven.belt(-1.5))
  assert.ok(eleven.top(eleven.nose,.55)-eleven.top(eleven.nose,0)>.05)
  assert.ok(pickup.belt(pickup.nose)<pickup.belt(-1.89)-.08)
  const ext=coachwork(cars.find(c=>c.rearEngine).livery)
  const lid=ext.root.getObjectByName('Bonnet skin')
  near(bounds(lid).max.x,eleven.sideWidth(-.9,eleven.shut),.03)
})

test('1304 R leaves the full travel clear at each tyre and carries both spares above the bed',()=>{
  const entry=cars.find(c=>c.raid)
  const truck=coachwork(entry.livery)
  const find=name=>truck.root.getObjectByName(name)
  const shell=find('Dacia 1304 R coachwork')
  const rack=find('Service bed and twin carriers')
  const panel=find('Papuc tailgate')
  truck.root.updateMatrixWorld(true)
  const p=shellFor(entry.livery)
  for(const s of [-1,1]){
    const ray=new Raycaster(new Vector3(),new Vector3(-s,0,0),0,.64)
    for(const y of [.71,.744,.768,.781])for(const end of [-1,1]){
      ray.ray.origin.set(s,y,end*p.axle)
      const hits=ray.intersectObject(shell,true)
      assert.ok(hits.length&&Math.abs(hits[0].point.x)<.57,'check inner tub and arch returns')
    }
    const vertical=new Raycaster(new Vector3(.33*s,1.58,1.19),new Vector3(0,-1,0),0,.35)
    // Centreline passes between the two middle banks of tread blocks.
    const hits=vertical.intersectObject(rack,true)
    const tyre=hits.find(h=>h.object.material.name==='Tire compound')
    assert.ok(tyre,'spare at '+s)
    near(tyre.point.y,1.421,.002)
    assert.equal(hits[0].object.material.name,'Woven wheel restraints')
    near(hits[0].point.y,1.434,.002)
  }
  const rackAtRest=bounds(rack),closed=bounds(panel)
  truck.update({inspection:true,gate:1,brakeReach:1,steeringAngle:.85})
  truck.root.updateMatrixWorld(true)
  const lever=find('Hydraulic brake')
  near(lever.rotation.x,.232,1e-5)
  near(find('Right glove').position.distanceTo(lever.position),.315,.001)
  near(find('Left glove').position.distanceTo(find('Column axis').position),.188,.002)
  near(find('Steering rim').rotation.z,-.85,.0001)
  near(bounds(rack).max.y,rackAtRest.max.y,.002)
  assert.ok(bounds(panel).max.y<closed.max.y-.15)
})
