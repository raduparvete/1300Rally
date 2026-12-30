import {assetBytes} from '../assetBytes.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {audience,personalSpace} from '../scatter.js'
import {scanMap} from '../surfaceFiles.js'
import {canvas} from './core.js'
import {receiveLamps} from './lamps.js'
import {waterLayer} from './wetMirror.js'
import {outfit,tailoredMesh} from './tailoring.js'
import {animatePerson,jointPalette} from './gestures.js'
import {crowdProps} from './terrace.js'

let library
export async function spectatorLibrary(){
  if(!library){
    library=new Uint8Array(await assetBytes('/people/profiles.bin','Missing spectator profiles'))
  }
  return library
}

function contacts(w,n){
  const map=canvas(64,64,ctx=>{
    const tint=ctx.createRadialGradient(32,32,1,32,32,32)
    tint.addColorStop(0,'rgba(9,7,5,.79)')
    tint.addColorStop(.36,'rgba(10,9,7,.42)')
    tint.addColorStop(1,'rgba(13,10,7,0)')
    ctx.fillStyle=tint
    ctx.fillRect(0,0,64,64)
  },false)
  const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
  const shadow=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI*.5),material,n*3)
  shadow.frustumCulled=false
  shadow.instanceMatrix.setUsage(T.DynamicDrawUsage)
  w.group.add(shadow)
  return shadow
}

// One joint palette animates all three cuts of the same outfit. Store the
// three ranges together so a shadow, a puddle and the driver can each use
// the appropriate cut without rebinding a skinned mesh during the frame.
export function crowdOutfit(style,profiles){
  const cuts=[0,1,2].map(n=>tailoredMesh(style,profiles,n))
  const geometry=mergeGeometries(cuts,true)
  for(const g of cuts)g.dispose()
  const [distant,medium,close]=geometry.groups
  geometry.clearGroups()
  geometry.drawRange=distant
  return {style,geometry,select(mesh){
    let eye,detail=distant
    mesh.onBeforeRender=(renderer,scene,camera)=>{
      geometry.drawRange=camera===eye?detail:distant
    }
    // Actors can share the same wardrobe in a single draw list. Leave
    // the reduced range ready for shadow maps and camera reflections.
    mesh.onAfterRender=()=>{geometry.drawRange=distant}
    return (camera,r2,quality)=>{
      eye=camera
      const near=r2<(detail===close?26*26:24*24)
      const mid=r2<(detail===distant?54*54:58*58)
      detail=near&&quality!=='low'?close:mid?medium:distant
      return near
    }
  }}
}

// A group shares its wardrobe with other viewing spots. A pose is always
// individual, even in the lower detail meshes in the mirror or far away.
export function* makeSpectators(w,profiles){
  const plan=w.course.crowd,ground=w.course.ground
  if(!plan.people.length)return
  const map=scanMap('/people/terrace.ktx2',w.loader)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const cloth=new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.846,vertexColors:true})
  cloth.onBeforeCompile=shader=>receiveLamps(shader,w,.85)
  cloth.customProgramCacheKey=()=> 'rally spectators'
  const wardrobe=new Map()
  const initial=audience(plan)
  const shade=contacts(w,plan.people.length)
  const props=crowdProps(w)
  const actors=[]
  for(const p of plan.people){
    yield
    const role=p.role==='wave'?'watch':p.role
    const index=role==='watch'?p.id%14:role==='camera'?p.group%6:p.id%3
    const key=role+index
    if(!wardrobe.has(key)){
      const style=outfit(p.seed,role,w.forest||w.alpine||w.track.winter,!!w.track.winter)
      // Construct each uniform only once while the stage is loading.
      // Avoid building thousands of skin weights as a fast car goes by.
      wardrobe.set(key,crowdOutfit(style,profiles))
    }
    const {style,geometry,select}=wardrobe.get(key)
    const kit={...style,stance:p.step,length:style.length*(.969+.062*(p.pace-4.29)/1.44)}
    const mesh=new T.SkinnedMesh(geometry,cloth)
    const rig=jointPalette()
    mesh.bindMode=T.DetachedBindMode
    mesh.bind(rig,new T.Matrix4())
    mesh.name='Roadside '+p.role
    mesh.boundingSphere=new T.Sphere(new T.Vector3(),1.44)
    mesh.matrixAutoUpdate=false
    mesh.castShadow=mesh.receiveShadow=true
    mesh.layers.enable(waterLayer)
    mesh.visible=false
    w.group.add(mesh)
    actors.push({p,mesh,rig,kit,prop:props(p),select:select(mesh)})
  }

  const up=new T.Vector3(0,1,0),normal=new T.Vector3(),mark=new T.Object3D()
  function footprint(x,z,r,d,yaw){
    mark.quaternion.setFromUnitVectors(up,normal)
    mark.rotateY(yaw)
    mark.position.set(x,ground(x,z)+.024,z)
    mark.scale.set(r,1,d)
    mark.updateMatrix()
    shade.setMatrixAt(shade.count++,mark.matrix)
  }
  w.moveCrowd=(camera,car,view,quality)=>{
    const active=view.audience||initial
    const t=view.rainClock??view.time??0
    const far=quality==='low'?98:quality==='medium'?136:172
    const eye=camera.position,v=car.position
    shade.count=0
    for(const {p,mesh,kit,rig,select,prop} of actors){
      const a=active[p.id]
      mesh.boundingSphere.center.set(a.x,a.y+.91,a.z)
      const r2=mesh.boundingSphere.center.distanceToSquared(eye)
      // The simulation enforces clearance at 120 Hz. Skip an overlapping
      // pose too if an editor jumps the car without stepping the clock.
      mesh.visible=r2<far*far&&(a.x-v.x)**2+(a.z-v.z)**2>(personalSpace-.26)**2
      if(!mesh.visible){
        prop?.(false,rig,a,t,view,eye)
        continue
      }
      const group=plan.groups[p.group],node=group.nodes[a.node]
      const near=select(camera,r2,quality)
      animatePerson(rig,p,a,kit,group,v,t,ground,near)
      prop?.(true,rig,a,t,view,eye)
      if(r2>63*63)continue
      normal.set(-node.sx,1,-node.sz).normalize()
      footprint(a.x,a.z,1.08,.81,a.yaw)
      if(near){
        for(const j of [8,14]){
          const m=rig.bones[j].matrixWorld.elements,x=m[12],z=m[14]
          if(m[13]-ground(x,z)<.164)footprint(x+m[8]*.047,z+m[10]*.047,.31,.565,a.yaw)
        }
      }
    }
    shade.visible=shade.count>0
    if(shade.visible)shade.instanceMatrix.needsUpdate=true
  }
  w.disposeCrowd=resources=>{
    for(const {rig} of actors)rig.dispose()
    for(const {geometry} of wardrobe.values())resources.add(geometry)
  }
}
