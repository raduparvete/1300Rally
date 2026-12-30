import * as T from 'three'
import {parts} from './battle/breakage.js'
import {canvas} from './world/core.js'
import {BeaconGlow} from './beaconGlow.js'

// Forward scattering by spray. Integrate the fall-off along the part of the
// view ray inside a short, widening beam. The source stays on the sprung body.
function beam([x,y,z]){
  const m=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{head:{value:new T.Vector3(Math.abs(x),y,z)},bulbs:{value:new T.Vector2(1,1)},illumination:{value:0},driver:{value:new T.Vector3()}},
    vertexShader:`
      varying vec3 local;
      void main(){
        local=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec3 local;
      uniform vec3 driver,head;
      uniform float illumination;uniform vec2 bulbs;
      void main(){
        vec3 ray=normalize(local-driver);
        float scatter=0.;
        for(int i=0;i<12;i++){
          vec3 p=local+ray*(.14+.291*float(i));
          float z=head.z-p.z;
          vec2 delta=vec2(abs(p.x)-head.x,p.y-head.y+.057*z);
          vec2 extent=vec2(.34,.21)+max(0.,z)*vec2(.28,.11);
          vec2 q=delta/extent;
          float soft=exp2(-2.51*dot(q,q));
          float k=smoothstep(0.,.24,z)*(1.-smoothstep(.3,3.75,z));
          scatter+=dot(bulbs,vec2(1.-smoothstep(-.34,.34,p.x),smoothstep(-.34,.34,p.x)))*soft*k/(1.+z*z*.36);
        }
        float opacity=illumination*scatter*.049;
        gl_FragColor=vec4(.9,.76,.49,opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
  const g=new T.BoxGeometry(3.58,1.61,4.15).translate(0,y-.108,z-1.947)
  return new T.Mesh(g,m)
}

export class LensBloom{
  constructor(scene,car){
    this.flares=[]
    const soft=this.map=canvas(128,128,c=>{
      const g=c.createRadialGradient(64,64,0,64,64,64)
      for(const [x,a] of [[0,1],[.061,.86],[.14,.54],[.25,.24],[.53,.054],[1,0]])g.addColorStop(x,'rgba(255,255,255,'+a+')')
      c.fillStyle=g;c.fillRect(0,0,128,128)
    },false)
    const make=hex=>new T.SpriteMaterial({map:soft,color:hex,opacity:.38,depthWrite:false,
      transparent:true,blending:T.AdditiveBlending})
    this.front=make(car.lampGlow?.colour??0xffe6ae)
    this.strength=car.lampGlow?.strength??1
    this.stop=make(0xff180a)
    this.rear=make(0xff2211)
    this.group=new T.Group()
    this.shaft=beam(car.headlights?.[0]||[.53,.61,-2.012])
    this.shaft.layers.set(3)
    this.group.add(this.shaft)
    for(const [x,y,z] of car.headlights||[]){
      const glow=new T.Sprite(this.front)
      glow.scale.set(1.08,.75,1)
      // The low spotlights and the Raid's long-range bank leave with
      // their bracket. The 1410's inboard pair stays in the grille.
      const onGuard=car.battle&&(y<.56||car.dynamics.raid&&z< -2.2)
      this.flares.push({glow,source:new T.Vector3(x,y,z),onGuard})
      this.group.add(glow)
    }
    for(const s of [-1,1]){
      for(const stop of [false,true]){
        const glow=new T.Sprite(stop?this.stop:this.rear)
        glow.scale.set(stop?.52:.41,stop?.397:.32,1)
        const [x,y,z]=car.rearLights?.[stop?'stop':'tail']||[.589,.599,2.178]
        this.flares.push({glow,source:new T.Vector3(s*x,y,z)})
        this.group.add(glow)
      }
    }
    if(car.livery?.beacons)this.beacons=new BeaconGlow(this.group,soft,car.livery)
    scene.add(this.group)
  }
  update(car,camera,wetness,view,mode,active=true){
    const group=this.group
    group.visible=mode===2||mode===3
    if(!group.visible)return
    camera.layers.enable(3)
    group.position.copy(car.position)
    group.quaternion.copy(car.quaternion)
    // Pivot about the same point as the shell under suspension travel.
    group.translateY(.442+(view.heave||0))
    group.rotateX(view.pitch||0)
    group.rotateZ(-(view.roll||0))
    group.translateY(-.442)
    group.updateMatrixWorld(true)
    const u=this.shaft.material.uniforms
    const eye=group.worldToLocal(u.driver.value.copy(camera.position))
    const broken=view.condition?.lamps||0
    u.bulbs.value.set(broken&1?0:1,broken&2?0:1)
    for(const {glow,source,onGuard} of this.flares){
      // Move the additive plane forward on the actual line of sight.
      // A fixed Z offset separates its centre from the lamp at an angle.
      glow.visible=!(broken&((source.x<0?1:2)*(source.z<0?1:4)))&&
        !(onGuard&&view.condition?.missing&parts.front)
      glow.position.copy(eye).sub(source).setLength(.087).add(source)
    }
    this.beacons?.update(eye,view,wetness)
    const facing=-eye.z/Math.max(.05,eye.length())
    this.shaft.visible=active&&(broken&3)!==3&&facing>.04&&wetness>.02
    u.illumination.value=.32*wetness*Math.min(1,facing*1.4)
    this.front.opacity=active?Math.max(0,facing)*(.22+.28*wetness)*this.strength:0
    this.rear.opacity=active?.265*Math.max(0,-facing):0
    this.stop.opacity=Math.min(1,(view.brake||0)*2.7)*.81*Math.max(0,-facing)
  }
  dispose(){
    this.beacons?.dispose()
    this.map.dispose();this.rear.dispose();this.front.dispose();this.stop.dispose()
    this.shaft.geometry.dispose();this.shaft.material.dispose();this.group.removeFromParent()
  }
}
