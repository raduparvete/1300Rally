import * as T from 'three'
import {createWorld} from './world/index.js'
import {crownLibrary} from './world/conifers.js'
import {RoadsideProbe,reflectionLayer} from './world/probe.js'
import {weatherProfiles,sunVector} from './climate.js'
import {setSunDisc} from './world/shadow.js'
import {Drizzle} from './rain.js'
import {LensBloom} from './lenses.js'
import {warmUp} from './warmUp.js'

// Short paved liaison at the Păltiniș forestry turn-off. This is a separate
// piece of road so a player can leave a race and go straight to the garage.
export function layby(){
  const track={
    id:'santa',layby:true,name:'Păltiniș • liaison',surface:'asphalt',
    length:63,width:6.42,potholes:[],notes:[],
    clearView(x,z){return x< -1.6&&z< -1.82&&x> -11&&z> -13.1},
    sample(s){
      const offset=Math.min(s+4.4,0)
      const curve=Math.max(-.94,offset*.049)
      const start=offset-curve/.049
      const x=(1-Math.cos(curve))/.049+start*Math.sin(curve)
      const z=4.4+Math.sin(-curve)/.049-start*Math.cos(curve)-Math.max(0,s+4.4)
      const t=Math.max(0,-offset)
      return {x,z,y:.00057*t*t,heading:curve,curvature:s< -4.4?.049:0,bank:0,slope:-.00114*t}
    }
  }
  return track
}

const conditions={...weatherProfiles.santa,lamps:2.62,wind:2.38,
  sun:.94,sunColor:0xe5e8ed,sky:0xd8e5ee,ground:0x8e7962,bounce:.88,environment:.21,fog:0x848682,density:.0061,leaf:.69,rain:1}

export class TitleScene {
  constructor(direct){
    this.direct=direct
    this.camera=new T.PerspectiveCamera(24,1,.075,445)
    this.offset=this.target=0
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
    this.clock=this.gap=0
    window.addEventListener('pointermove',e=>{
      if(!this.reduced)this.target=(e.clientX/innerWidth-.5)*.24
    })
  }
  async prepare(r,environment){
    const scene=this.scene=new T.Scene()
    scene.environment=environment
    scene.environmentIntensity=conditions.environment
    scene.fog=new T.FogExp2(conditions.fog,conditions.density)
    scene.background=scene.fog.color
    const sun=this.sun=new T.DirectionalLight(conditions.sunColor,conditions.sun)
    const track=layby()
    sun.position.set(...sunVector(track))
    sun.castShadow=true
    Object.assign(sun.shadow.camera,{near:1,far:100,left:-15,right:15,top:15,bottom:-15})
    sun.shadow.mapSize.set(1536,1536)
    sun.shadow.normalBias=.014
    sun.shadow.bias=-.000063
    setSunDisc(sun,.024)
    sun.shadow.camera.updateProjectionMatrix()
    const fill=new T.HemisphereLight(conditions.sky,conditions.ground,conditions.bounce)
    for(const light of [sun,fill])light.layers.enable(reflectionLayer)
    scene.add(sun,sun.target,fill)
    this.world=await createWorld(scene,track,conditions,{trees:await crownLibrary()})
    this.rain=new Drizzle(scene,conditions,true)
    this.probe=new RoadsideProbe(256)
    await this.world.ready
    await this.world.prepare(r)
  }
  async show(r,exterior,car,environment,optics,quality){
    this.ready??=this.prepare(r,environment)
    this.exterior=exterior
    this.optics=optics
    this.quality=quality
    if(car!==this.car){
      this.halos?.dispose()
      this.halos=new LensBloom(this.scene,car)
      this.car=car
    }
    const model=this.model=exterior.root
    this.scene.add(model)
    model.visible=true
    model.position.set(.03,.001,0)
    model.rotation.set(0,.01,0)
    this.offset=this.target=0
    this.dirty=true
    await this.ready
    this.world.fitLighting(this.car,this.model)
    const plan=optics?.plan
    await warmUp(r,[{scene:this.scene,camera:this.camera}],!!optics&&quality!=='low'||this.direct.samples!=null,
      optics&&quality!=='low'?plan.samples:this.direct.samples??0)
  }
  draw(renderer,aspect,dt){
    this.gap+=dt
    if(!this.dirty&&!this.photo&&(this.reduced||this.gap<.029))return
    this.photo=false
    const elapsed=Math.min(this.gap,.083)
    this.gap=0
    this.clock+=elapsed
    this.offset+=(this.target-this.offset)*(1-Math.exp(-4.2*elapsed))
    const cam=this.camera, a=.502+this.offset, dist=9.46
    const vertical=aspect<=1.05
    const frameWidth=Math.max(vertical?Math.max(4.88,5.32*aspect):aspect<1.38?7.12:6.68,3.59*aspect)
    const shift=vertical?.036:aspect<1.38?.195:.178
    // In portrait the two driving modes fill the lower half, so the car moves up.
    const down=vertical?Math.max(-.012,.12-.164*aspect)-(this.raised?.15:0):-.026
    cam.position.set(-Math.sin(a)*dist,.791,-Math.cos(a)*dist)
    cam.lookAt(0,.731,0)
    cam.fov=T.MathUtils.radToDeg(2*Math.atan(frameWidth/(2*dist*aspect)))
    cam.setViewOffset(aspect,1,-aspect*shift,-down,aspect,1)
    cam.updateMatrixWorld()
    const pose={steer:.145,heave:this.car?.dynamics.rideLift||0,time:this.clock*.33}
    this.world.update(0,elapsed,cam,this.quality,this.model,pose,3,true)
    const probe=this.probe.capture(renderer,this.scene,this.world,this.model.position,this.quality,this.dirty)
    this.exterior.setFinish?.(probe,1,.86,true)
    this.exterior.update(pose)
    this.rain.update(cam,elapsed,this.quality,renderer,this.model,null,true,null,false,this.world.lamps)
    this.halos.update(this.model,cam,conditions.wetness,pose,3,true)
    this.world.reflect(renderer,cam,0,this.quality,this.model)
    renderer.shadowMap.autoUpdate=this.dirty
    if(this.optics&&this.quality!=='low'){
      this.optics.draw(renderer,this.scene,cam,this.sun,conditions,{mode:3,focus:9.06,reset:this.dirty})
    }else this.direct.draw(renderer,this.scene,cam)
    renderer.shadowMap.autoUpdate=true
    this.dirty=false
  }
}
