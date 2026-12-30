import {waterLayer} from '../world/wetMirror.js'
import {exitHold,exitFade} from '../parts.js'
import {Vector3} from 'three'
import {placeCar} from '../photography.js'
import {clamp} from '../stages.js'
import {shadowPose,shadowShape} from '../world/vehicleShadows.js'
import {Tailpipe} from '../tailpipe.js'

// The selected car always uses the same full-detail exterior and cabin as
// the garage. One compact mesh set per *other* entrant survives rematches.
export class Pack{
  constructor(){
    this.shade=new Vector3()
    this.models=new Map()
    this.rivals=[]
    this.tailpipes=Array.from({length:5},()=>new Tailpipe())
  }
  async prepare(race){
    // On wet asphalt the driver also needs a compact body for the puddle
    // camera. Reuse an opponent model from the pool when switching cars.
    const climate=race.player.vehicle.climate
    const first=climate.dynamic||climate.wetness>0?0:1
    for(const {car} of race.entries.slice(first)){
      if(this.models.has(car))continue
      const model=await car.rival()
      model.root.traverse(m=>{if(m.isMesh)m.layers.enable(waterLayer)})
      this.models.set(car,model)
    }
  }
  bind(view,race){
    this.detach()
    this.race=race
    this.view=view
    view.pack=this
    view.ext.loose?.clear()
    if(view.world.shallows){
      this.wetCar=this.models.get(race.player.car)
      const {root}=this.wetCar
      // The same body can already have been in a wet solo shot. Never
      // draw its chrome or underbody on top of the mirror representation.
      view.ext.root.traverse(o=>{if(o.isMesh)o.layers.disable(waterLayer)})
      root.traverse(o=>{if(o.isMesh)o.layers.disable(0)})
      view.scene.add(root)
    }
    this.rivals=race.entries.slice(1).map((e,i)=>{
      const model=this.models.get(e.car)
      const lamps=view.world.lamps
      shadowShape(e.car.dynamics,model.root.userData.shutterBounds,lamps.rivalShape.value[i],
        lamps.rivalCabin.value[i],lamps.rivalContact.value[i])
      view.scene.add(model.root)
      if(model.loose){
        model.loose.clear()
        view.scene.add(model.loose)
      }
      return model
    })
    view.frame=0
    view.chaseHeading=null
    view.spray.clear()
    view.world.paths?.clear()
  }
  update(view,dt){
    const lamps=view.world.lamps
    view.world.paths.field(this.race)
    for(let i=0;i<5;i++){
      const e=this.race.entries[i+1],v=e.vehicle
      const model=this.rivals[i],root=model.root
      placeCar(root,v)
      const metres=root.position.distanceTo(view.cam.position)
      const limit=view.quality==='low'?145:224
      const edge=clamp((metres-limit+28)/28,0,1)
      const gone=e.outAt===null?0:clamp((this.race.time-e.outAt-exitHold)/exitFade,0,1)
      const out=Math.max(gone,edge*edge*(3-2*edge))
      root.visible=out<1
      if(!root.visible){
        lamps.rivalFrame.value[i].makeTranslation(0,100,0)
      }else{
        const state=v.view
        shadowPose(root,state,lamps.rivalFrame.value[i],lamps.rivalBody.value[i],lamps.rivalHubs.value[i],
          lamps.rivalInset.value[i],lamps.rivalSetback.value[i])
        lamps.rivalGlow.value[i].set(v.lights?1:0,v.brake>.05?1:v.lights?.12:0,1).multiplyScalar(1-out)
        state.exitFade=out
        state.pipe=this.tailpipe(i,e)
        const shade=view.world.lightAt?.(root.position,this.shade,view.quality!=='low')
        model.setFinish?.(null,v.climate.wetness,.21+.86*state.film.rear,v.lights,state.cover,view.world.shadowCentre,shade)
        model.update(state,false,metres)
      }
      model.loose?.update(v,view.world.ground)
    }
  }
  // Replays can hand a drawing slot to another entrant between frames.
  tailpipe(i,e){
    const pipe=this.tailpipes[i]
    if(pipe.seat!==e.index){pipe.clear();pipe.seat=e.index}
    return pipe.step(e.vehicle,e.car.sound)
  }
  // Every rival still on the road, for the smoke and flames.
  pipes(){
    const list=[]
    for(let i=0;i<this.rivals.length;i++){
      const {root,outlet}=this.rivals[i],e=this.race.entries[i+1]
      if(root.visible&&e.outAt===null)list.push({root,outlet,pipe:this.tailpipes[i],vehicle:e.vehicle})
    }
    return list
  }
  // The actual car still casts its own shadow. Only the small road
  // reflection uses the lighter model, with the same suspension and damage.
  reflection(car,show){
    if(!this.wetCar)return car
    const {root}=this.wetCar
    root.visible=car.visible&&show
    if(root.visible){
      const v=this.race.player.vehicle,state=v.view
      state.pipe=this.view.tailpipe?.pose
      root.position.copy(car.position)
      root.quaternion.copy(car.quaternion)
      this.wetCar.setFinish(null,v.climate.wetness,.21+.86*state.film.rear,v.lights,state.cover,this.view.world.shadowCentre,this.view.bodyShade)
      this.wetCar.update(state,false,0)
    }
    return root
  }
  detach(){
    if(!this.view)return
    for(const frame of this.view.world.lamps.rivalFrame?.value||[])frame.makeTranslation(0,100,0)
    for(const model of this.rivals){
      model.root.removeFromParent()
      model.loose?.removeFromParent()
      model.loose?.clear()
    }
    if(this.wetCar){
      this.wetCar.root.removeFromParent()
      this.wetCar.root.traverse(o=>{if(o.isMesh)o.layers.enable(0)})
      this.wetCar=null
    }
    this.view.ext.loose?.clear()
    this.view.pack=null
    this.view=null
    this.rivals=[]
    this.race=null
  }
  dispose(){
    this.detach()
    for(const model of this.models.values())model.dispose()
    this.models.clear()
  }
}
