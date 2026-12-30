import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Scene,Vector3} from 'three'
import {battleCars} from '../src/battle/cars.js'
import {battleTracks} from '../src/battle/tracks.js'
import {parts} from '../src/battle/breakage.js'
import {cars} from '../src/cars/index.js'
import {strike,copyCondition,freshCondition} from '../src/damage.js'
import {Vehicle} from '../src/physics.js'
import {applyFuel} from '../src/mass.js'
import {CrashEffects} from '../src/fragments.js'
import {LensBloom} from '../src/lenses.js'
import {placeCar} from '../src/photography.js'
import {silhouetteGeometry} from '../src/ghost.js'
import {pressedLens} from '../src/cars/dacia1300/headlight.js'
import {mirrorLamp} from '../src/cars/coachworks/lens.js'

test('a detached lamp never serializes the live six-face reflection probe',()=>{
  const probe={toJSON(){assert.fail('cannot serialize a live render target')}}
  for(const mat of [pressedLens(),mirrorLamp('spot',{span:[.1,.1],focal:.07,bulb:.01,tint:[1,.8,.6]})]){
    mat.userData.optics.lampProbe.value=probe
    mat.userData.glassLight=true
    const detached=mat.clone()
    assert.equal(detached.userData.optics,undefined)
    assert.equal(detached.userData.glassLight,true)
    assert.equal(mat.userData.optics.lampProbe.value,probe)
  }
})

const make=(car=battleCars[0])=>new Vehicle(battleTracks[0],car.dynamics)
const shove=(v,options={})=>strike(v,{x:.25,y:.51,z:-2,nz:1,closing:13,delta:7.8,carContact:true,...options})

// Use the production body builders, geometry, animation and impact solver.
// Only canvas painting is stubbed for a test process without a browser.
async function workshop(check){
  const noop=()=>{}
  const paint=new Proxy({
    measureText:text=>({width:8*text.length}),
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    createLinearGradient:()=>({addColorStop:noop}),
    createRadialGradient:()=>({addColorStop:noop})
  },{get:(obj,key)=>obj[key]??noop})
  const previous=globalThis.document
  try{
    globalThis.document={createElement:()=>({getContext:()=>paint})}
    await check()
  } finally{
    if(previous)globalThis.document=previous
    else delete globalThis.document
  }
}

test('each donor has a separate reinforced, balanced entrant with the advertised output',()=>{
  const donors=cars.filter(c=>!c.stageOnly)
  assert.equal(battleCars.length,donors.length)
  for(const key of ['id','battleName','number'])assert.equal(new Set(battleCars.map(c=>c[key])).size,donors.length)
  for(const [i,car] of battleCars.entries()){
    const donor=donors[i],base=donor.dynamics,d=car.dynamics
    assert.equal(car.baseId,donor.id)
    assert.equal(car.layout,donor.layout)
    assert.equal(car.sound,donor.sound)
    assert.equal(car.battle,true)
    assert.equal(car.number,car.livery.number)
    assert.notEqual(car.livery.colour,car.livery.accent)
    assert.ok(!base.battle&&d.battle)
    assert.equal(d.loads.key,base.loads.key)
    assert.notEqual(d.loads,base.loads)
    assert.notEqual(d.suspension.front,base.suspension.front)
    assert.equal(d.wheelbase,base.wheelbase)
    assert.ok(d.mass>base.mass&&d.inertia>base.inertia)
    assert.equal(Math.round(d.mass)+' kg',car.weight)
    const power=Math.max(...d.torque.map(([rpm,nm])=>rpm*nm*Math.PI/30/735.49875))
    assert.equal(Math.round(power)+' PS',car.power)
    assert.ok(power*1000/d.mass>110&&power*1000/d.mass<130)
    const fill={...d}
    applyFuel(fill,0)
    assert.ok(fill.mass<d.mass&&fill.mass>base.loads.dryMass)
    assert.equal(d.ratios.length,base.ratios.length)
    assert.ok(d.shift.full<d.redline&&d.shift.part>d.shift.down)
  }
})

test('mount fatigue is local and the first guard absorbs damage before the next direct blow',()=>{
  const v=make()
  const tap={closing:3.74,delta:2.81}
  shove(v,tap)
  assert.ok(!v.condition.missing)
  const before=copyCondition(v.condition)
  v.elapsed=.4
  shove(v,tap)
  assert.equal(v.condition.missing,parts.front)
  assert.ok(!before.missing&&before.mountWork[parts.front]<1)
  const retry=make()
  shove(retry)
  const initial=retry.condition.radiator
  assert.ok(initial>0)
  retry.elapsed=.5
  shove(retry)
  assert.ok(retry.condition.radiator-initial>initial*2)
  assert.deepEqual(retry.condition.releases.map(k=>k.bits),[parts.front|parts.bonnet])
  for(let i=0;i<15;i++){
    retry.elapsed+=.3
    shove(retry,{...tap,x:.81,z:0,nx:-1,nz:0})
  }
  assert.ok(retry.condition.missing&parts.right)
  assert.equal(retry.condition.missing&parts.left,0)
  assert.equal(retry.condition.events.length,12)
  assert.equal(retry.condition.releases[0].bits,parts.front|parts.bonnet)
  retry.recover(95)
  assert.ok(retry.condition.missing&parts.front)
  const stock=make(cars[0])
  shove(stock)
  assert.equal(stock.condition.missing,parts.front)
  assert.ok(stock.condition.radiator>initial)
})

test('a destroyed upright releases only its own wheel and retires the chassis',()=>{
  for(const car of battleCars){
    const v=make(car)
    shove(v,{x:.61,y:.43,z:-1.22,nx:-1,nz:0,closing:41,delta:35})
    const c=v.condition
    assert.ok(c.failure,car.name)
    assert.equal(c.corners[2].arm,1)
    assert.deepEqual(parts.wheels.map(bit=>!!(c.missing&bit)),[false,false,true,false])
  }
})

test('all eight rivals reuse their own deformed panels, lose the actual parts and reset on rematch',()=>workshop(async()=>{
  for(const car of battleCars){
    const model=await car.rival(),v=make(car)
    const byName=name=>model.root.getObjectByName(name)
    placeCar(model.root,v)
    model.update(v.view,false,1)
    const bounds=model.root.userData.shutterBounds
    assert.ok(bounds.x>.77&&bounds.y>1.3&&bounds.z< -1.6&&bounds.w>1.85)
    const visibleCount=()=>{
      let n=0
      model.root.traverseVisible(o=>{
        if(!o.geometry)return
        const {index,drawRange,attributes}=o.geometry
        const end=drawRange.start+drawRange.count
        assert.ok(end<=index.count)
        const span=index.array.subarray(drawRange.start,end)
        assert.ok(span.every(i=>i<attributes.position.count))
        n+=drawRange.count
      })
      return n
    }
    const near=visibleCount()
    model.update(v.view,false,80)
    const far=visibleCount()
    assert.ok(far>0&&far<near*.5)
    model.update(v.view,false,1)
    assert.equal(visibleCount(),near)
    const mount=byName('Front bumper assembly'),lid=byName('Bonnet skin')
    const left=byName('Left rub rail'),right=byName('Right rub rail')
    const wing=byName('Rear wing')
    v.u=21
    shove(v)
    shove(v,{z:2,nz:-1})
    shove(v,{x:.8,z:0,nx:-1,nz:0})
    model.update(v.view)
    model.loose.update(v)
    assert.ok(!mount.visible&&!lid.visible&&!wing.visible&&!right.visible&&left.visible)
    const detached=model.loose.children
    assert.equal(detached.length,6)
    const skin=detached.find(g=>g.name==='Detached Bonnet skin').children[0]
    assert.notEqual(skin.geometry,lid.children[0].geometry)
    assert.deepEqual(skin.geometry.attributes.position.array,lid.children[0].geometry.attributes.position.array)
    const start=detached[0].position.clone(),frozen=skin.geometry.attributes.position.array.slice()
    v.elapsed=.38
    shove(v,{x:-.28})
    model.update({...v.view,exitFade:.81},false,80)
    model.loose.update(v)
    assert.deepEqual(skin.geometry.attributes.position.array,frozen)
    assert.ok(detached[0].position.distanceTo(start)>1)
    const end=()=>{
      v.elapsed=6.5
      model.loose.update(v)
      return detached.map(o=>[...o.position.toArray(),...o.quaternion.toArray()])
    }
    const settled=end()
    assert.ok(settled.flat().every(Number.isFinite))
    v.elapsed=.08
    model.loose.update(v)
    assert.deepEqual(end(),settled)
    v.condition=freshCondition()
    model.update(v.view)
    model.loose.update(v)
    assert.ok(mount.visible&&lid.visible&&wing.visible&&right.visible)
    assert.equal(detached.length,0)
    model.dispose()
  }
}))

test('real tread and rim vertices do not jump or double their steering angle when torn free',()=>workshop(async()=>{
  for(const [car,compact,i] of [[cars[0],false,0],[battleCars[7],false,2],[battleCars[3],true,0]]){
    const model=await (compact?car.rival():car.exterior()),v=make(car)
    model.prepareStage?.()
    v.yaw=.28
    v.u=28
    v.wheelSpin[i]=3.47
    v.wheelSteer[i]=.275
    v.tyres[i].camber=.061
    v.wheelDrop[i]=.043
    placeCar(model.root,v)
    model.update(v.view,false,1)
    model.root.updateMatrixWorld(true)
    const s=i===0?-1:1
    const hubs=model.root.children.filter(o=>Math.abs(o.position.y-v.spec.wheelRadius-.043)<.0001)
    assert.equal(hubs.length,1)
    const samples=[]
    hubs[0].children[0].traverse(o=>{
      if(o.isMesh)samples.push(new Vector3().fromBufferAttribute(o.geometry.attributes.position,2).applyMatrix4(o.matrixWorld))
    })
    assert.ok(samples.length>0)
    shove(v,{x:s*.61,y:.43,z:-1.22,nx:-s,nz:0,closing:41,delta:35})
    model.update(v.view,false,1)
    model.loose.update(v)
    model.loose.updateMatrixWorld(true)
    const wheel=model.loose.children.find(o=>o.userData.part===parts.wheels[i])
    assert.equal(wheel.children.length,samples.length)
    wheel.children.forEach((mesh,j)=>{
      const position=new Vector3().fromBufferAttribute(mesh.geometry.attributes.position,2).applyMatrix4(mesh.matrixWorld)
      assert.ok(position.distanceTo(samples[j])<1e-6,car.id)
    })
    model.loose.clear()
    model.dispose?.()
  }
}))

test('a late camera sees the same dent, hinge and flight as a camera present at release',()=>workshop(async()=>{
  for(const [index,compact] of [[2,false],[3,true],[7,true]]){
    const car=battleCars[index],v=make(car)
    const model=await (compact?car.rival():car.exterior())
    model.prepareStage?.()
    const draw=()=>{
      placeCar(model.root,v)
      model.update(v.view,false,2)
      model.loose.update(v)
    }
    const pieces=()=>model.loose.children.map(o=>({
      pose:[...o.position.toArray(),...o.quaternion.toArray()],
      bodies:o.children.map(mesh=>({
        matrix:mesh.matrix.toArray(),skin:mesh.geometry.attributes.position.array.slice()
      }))
    }))
    v.u=22
    v.pitch=.056
    v.roll=-.096
    v.heave=.072
    v.condition.lid=.25
    shove(v)
    draw()
    assert.ok(model.loose.children.length>=2)
    v.elapsed=.425
    v.s=5.1
    v.pitch=-.085
    v.roll=.043
    v.heave=-.041
    v.condition.lid=.76
    shove(v,{x:-.43,z:-1.85,closing:12,delta:8.1})
    draw()
    v.elapsed=1.675
    draw()
    const current=pieces()
    model.loose.clear()
    model.root.visible=false
    model.root.position.set(-312,51,106)
    model.loose.update(v)
    const late=pieces()
    for(let i=0;i<late.length;i++){
      assert.deepEqual(late[i].pose,current[i].pose)
      for(const [j,obj] of late[i].bodies.entries()){
        const early=current[i].bodies[j]
        assert.deepEqual(obj.matrix,early.matrix)
        assert.ok(obj.skin.every((x,p)=>x===early.skin[p]),car.id)
      }
    }
    const suspension=model.root.getObjectByName('Sprung chassis')
    assert.equal(suspension.position.y,.442+v.heave)
    model.loose.clear()
    model.dispose?.()
  }
}))

test('stage sunlight keeps the live hinges and the full detail of the garage and timing car',()=>workshop(async()=>{
  const stage={left:-40,right:40},garage={left:-4,right:4}
  for(const car of [cars[0],battleCars[3],battleCars[7]]){
    const ext=await car.exterior(),v=make(car)
    const ghost=()=>silhouetteGeometry(ext.silhouette().panels,car.dynamics)
    const initial=ghost()
    ext.prepareStage()
    ext.prepareStage()
    const after=ghost()
    assert.deepEqual(initial.index.array,after.index.array)
    initial.dispose();after.dispose()
    for(let i=0;i<2;++i){
      if(i)shove(v,{closing:20,delta:15})
      ext.update(v.view)
      let total=0,sunlit=0
      ext.root.traverseVisible(mesh=>{
        if(!mesh.castShadow||!mesh.isMesh)return
        const g=mesh.geometry,{position}=g.attributes,full=g.drawRange
        const visible=Math.min(full.count,g.index?.count??position.count)
        total+=visible
        for(const light of [stage,garage]){
          mesh.onBeforeShadow({},mesh,{},light,g)
          const {start,count}=g.drawRange
          if(light===stage)sunlit+=Math.min(count,visible)
          else assert.equal(g.drawRange,full)
          if(start){
            assert.equal(start,visible)
            assert.ok(count%3===0&&count>0&&start+count<=g.index.count)
            assert.ok(g.index.array.subarray(start,start+count).every(x=>x<position.count))
            assert.ok(g.index.array.subarray(0,visible).every((x,j)=>x===j))
            if(g.userData.doors){
              const panel=new Uint8Array(position.count)
              for(const part of g.userData.doors)panel.fill(part.index+1,part.start,part.start+part.count)
              const ids=g.index.array
              for(let j=start;j<start+count;j+=3){
                assert.equal(panel[ids[j]],panel[ids[j+1]])
                assert.equal(panel[ids[j]],panel[ids[j+2]])
              }
            }
          }
          mesh.onAfterShadow({},mesh,{},light,g)
          assert.equal(g.drawRange,full)
        }
      })
      assert.ok(sunlit>0&&sunlit<total*.55,car.id+' '+sunlit+'/'+total)
    }
  }
}))

test('the strapped spare clears the folding number plate and stays on the boot floor after repeated blows',()=>workshop(async()=>{
  const q=new Vector3()
  for(const [index,z,lip,floor] of [[2,2.147,.671,.54],[4,1.99,.703,.497],[5,-1.812,.649,.54]]){
    const car=battleCars[index],v=make(car),ext=await car.exterior()
    const gear=ext.root.getObjectByName('Strapped spare'),sign=Math.sign(z)
    const plate=ext.root.getObjectByName('Rear registration').geometry.attributes.position
    for(let n=0;n<4;n++){
      strike(v,{x:-.26,y:.54,z,nx:.18,nz:-sign,closing:17,delta:11,along:3,material:'steel'})
      v.elapsed+=.3
      ext.update(v.view)
      assert.ok(gear.parent.visible&&gear.rotation.x*sign<0,car.id)
      gear.updateMatrix()
      let outer=-Infinity,bottom=Infinity
      for(const mesh of gear.children){
        const a=mesh.geometry.attributes.position
        for(let i=0;i<a.count;i++){
          q.fromBufferAttribute(a,i).applyMatrix4(gear.matrix)
          bottom=Math.min(bottom,q.y)
          if(q.y<lip)outer=Math.max(outer,q.z*sign)
        }
      }
      assert.ok(Math.abs(bottom-floor)<.011,car.id)
      if(sign>0)for(let i=0;i<plate.count;i++)assert.ok(outer<plate.getZ(i),car.id)
      else assert.ok(outer<1.79-v.condition.strikes[0].depth,car.id)
    }
    v.condition=freshCondition()
    ext.update(v.view)
    assert.ok(!gear.parent.visible&&gear.rotation.x===0&&gear.position.lengthSq()===0,car.id)
  }
}))

function rearShunt(model,v){
  shove(v,{x:-.26,y:.54,z:2.147,nx:.18,ny:0,nz:-1,closing:17,delta:11,along:3,material:'steel'})
  model.update(v.view)
}

test('both pickup recovery trays ride up the crushed bed as a rigid unit and reset for a rematch',()=>workshop(async()=>{
  const mount=new Vector3(0,.705,2.1)
  for(const car of battleCars.filter(c=>c.pickup)){
    let playerMount
    for(const kind of ['exterior','rival']){
      const model=await car[kind](),v=make(car)
      const tray=model.root.getObjectByName(car.raid?'Vulcan recovery tray':'Fierar service tray')
      model.update()
      assert.ok(tray&&tray.position.lengthSq()===0,car.id)
      rearShunt(model,v)
      tray.updateMatrix()
      const moved=mount.clone().applyMatrix4(tray.matrix)
      assert.ok(moved.y>.73&&moved.z<2.08&&tray.rotation.x<0,car.id)
      assert.ok(Math.abs(tray.matrix.determinant()-1)<1e-6,car.id)
      if(playerMount)assert.ok(moved.distanceTo(playerMount)<1e-5,car.id)
      playerMount=moved
      model.update()
      assert.ok(!tray.position.lengthSq()&&!tray.rotation.x,car.id)
      model.dispose?.()
    }
  }
}))

test('the Break reveals its secured spare behind the cage on both full and rival hatch loss',()=>workshop(async()=>{
  const car=battleCars.find(c=>c.estate)
  for(const kind of ['exterior','rival']){
    const model=await car[kind](),v=make(car)
    model.update()
    rearShunt(model,v)
    const bay=model.root.getObjectByName('Break luggage compartment')
    assert.ok(v.condition.missing&parts.boot)
    assert.ok(bay.visible)
    const spare=bay.getObjectByName('Secured spare wheel')
    assert.ok(spare.visible&&spare.position.y<.7)
    let last=-Infinity
    model.root.getObjectByName('Cage cross braces').traverse(mesh=>{
      const p=mesh.geometry?.attributes.position
      if(p)for(let i=0;i<p.count;i++)if(p.getY(i)<.85)last=Math.max(last,p.getZ(i))
    })
    assert.ok(Number.isFinite(last)&&last<spare.position.z-.3,kind)
    model.update()
    assert.ok(!bay.visible)
    model.dispose?.()
  }
}))

test('cockpit shares real exposed engine geometry, and guard spotlights stay behind with the bumper',()=>workshop(async()=>{
  const car=battleCars[0],v=make(car)
  const ext=await car.exterior(),cab=await car.cockpit()
  ext.prepareStage()
  cab.bindExterior(ext)
  const halos=new LensBloom(new Scene(),car)
  const camera={position:new Vector3(0,1.3,-4),layers:new Group().layers}
  const bay=cab.scene.getObjectByName('View into front compartment')
  assert.equal(bay.visible,false)
  shove(v,{x:0})
  ext.update(v.view)
  cab.update(v.view)
  assert.ok(bay.visible&&ext.frontBay.visible)
  assert.equal(bay.children[0].geometry,ext.frontBay.geometry)
  assert.equal(ext.root.getObjectByName('Bonnet skin').visible,false)
  halos.update(ext.root,camera,0,v.view,2)
  const front=halos.flares.filter(f=>f.source.z<0)
  assert.ok(front.slice(0,2).every(f=>f.glow.visible))
  assert.ok(front.slice(2).every(f=>!f.glow.visible))
  v.condition=freshCondition()
  ext.update(v.view)
  cab.update(v.view)
  halos.update(ext.root,camera,0,v.view,2)
  assert.ok(front.every(f=>f.glow.visible))
  assert.ok(!bay.visible&&!ext.frontBay.visible)
  halos.dispose()
}))

test('rival glass, cooling vapour, metal impacts and secondary scrape sparks share the player pools',()=>workshop(async()=>{
  const driver=make(),v=make(),car=battleCars[0]
  const model=await car.rival()
  const pack={view:{ext:{}},race:{entries:[{car,vehicle:driver},{car,vehicle:v}]},rivals:[model]}
  const fx=new CrashEffects(new Scene(),{}),root=new Group()
  v.u=24
  placeCar(model.root,v)
  placeCar(root,driver)
  shove(v)
  model.update(v.view)
  v.elapsed=.14
  model.loose.update(v)
  fx.update(driver,root,0,pack)
  assert.ok(fx.lenses.count&&fx.sparks.count&&fx.steam.visible)
  let secondary=false
  for(let i=18;i<90;i++){
    v.elapsed=i/30
    model.loose.update(v)
    fx.update(driver,root,0,pack)
    if(fx.sparks.count&&model.loose.scrapes.length)secondary=true
  }
  assert.ok(secondary)
  fx.update(driver,root)
  assert.ok(fx.batches.every(b=>!b.visible)&&!fx.steam.visible)
  fx.dispose()
  model.dispose()
}))
