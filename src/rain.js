import * as T from 'three'
import {random} from './noise.js'

// Instanced, tapered, subpixel raindrops in a moving window of world space.
// Project both ends of a short exposure. The same rain falls vertically at
// rest, stretches past the sides at speed and changes course with a gust.
export class Drizzle {
  constructor(scene,climate,showcase=false,track){
    this.showcase=showcase
    const n=this.count=Math.floor((showcase?29800:8700)*(climate.dynamic?1:.36+.64*climate.rain))
    this.profile=climate
    const r=random(3157)
    const g=new T.InstancedBufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,-1,1,0,1,1,0],3))
    g.setIndex([0,1,2,2,1,3])
    g.setAttribute('drop',new T.InstancedBufferAttribute(Float32Array.from({length:4*n},r),4))
    const span=new T.Vector4(0,0,0,-1),axis=new T.Vector2()
    this.track=track
    if(track?.gallery){
      const [a,b]=track.gallery,p=track.sample((a+b)*.5)
      span.set(p.x,p.z,p.y,(b-a)*.5+.24)
      axis.set(Math.sin(p.heading),-Math.cos(p.heading))
    }
    this.uniforms={
      spanGallery:{value:span},galleryAxis:{value:axis},
      time:{value:0},screen:{value:new T.Vector2()},
      wind:{value:climate.wind},transport:{value:0},shutter:{value:showcase?.015:.016},
      strength:{value:climate.rain},travel:{value:new T.Vector3()},pan:{value:new T.Vector3()},lightGain:{value:showcase?1.52:1.04},
      lamp:{value:new T.Matrix4()},lit:{value:1},head:{value:new T.Vector3(.55,.617,-2.035)},
      beams:{value:new T.Vector2(1,1)}
    }
    const m=new T.ShaderMaterial({
      uniforms:this.uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
      vertexShader:`
        attribute vec4 drop;
        uniform vec2 screen;
        uniform float time,wind,transport,strength,shutter,lit,lightGain;
        uniform vec3 travel,pan,head;
        uniform vec2 beams;
        uniform vec4 spanGallery;
        uniform vec2 galleryAxis;
        uniform mat4 lamp;
        varying vec2 uv0;
        varying vec4 tint;
        void main(){
          float t=time+drop.x*.74;
          vec3 fall=vec3(wind*(.78+drop.z*.27),-5.3-drop.w*4.9,.37);
          vec3 phase=vec3(1.7*sin(time*.78),0.,1.4*cos(time*.64));
          vec3 span=vec3(27.,13.,27.);
          vec3 shift=fall*t;
          shift.x=(transport+wind*drop.x*.74)*(.78+drop.z*.27);
          vec3 p=mod(drop.xyz*span+shift+phase-cameraPosition,span)-span*.5+cameraPosition;
          vec2 offset=p.xz-spanGallery.xy;
          float along=dot(offset,galleryAxis);
          float across=dot(offset,vec2(-galleryAxis.y,galleryAxis.x));
          // Leave rain visible past the colonnade and through the far portal.
          if(abs(along)<spanGallery.w&&abs(across)<6.08&&p.y<spanGallery.z+5.73+along*.045){
            gl_Position=vec4(0.,0.,2.,1.);return;
          }
          float d=distance(p,cameraPosition);
          vec3 velocity=fall-travel-cross(pan,p-cameraPosition)+vec3(1.32*cos(time*.78),0.,-.91*sin(time*.64));
          vec3 a=p-velocity*.5*shutter;
          vec3 b=p+velocity*.5*shutter;
          vec4 first=projectionMatrix*viewMatrix*vec4(a,1.);
          vec4 last=projectionMatrix*viewMatrix*vec4(b,1.);
          vec2 dir=(last.xy/max(.01,last.w)-first.xy/max(.01,first.w))*screen;
          vec2 crossSection=vec2(-dir.y,dir.x)/max(.1,length(dir));
          float width=clamp(screen.y*projectionMatrix[1].y*(.0007+drop.w*.0016)/max(.16,d),.67,3.8);
          vec4 clip=mix(first,last,position.y);
          clip.xy+=crossSection*position.x*width*1.78*clip.w/screen;
          gl_Position=first.w<.15||last.w<.15?vec4(0.,0.,2.,1.):clip;
          uv0=position.xy;
          vec3 point=(lamp*vec4(p,1.)).xyz;
          float z=head.z-point.z;
          float caught=smoothstep(.04,1.,z)*(1.-smoothstep(3.,16.,z))*lit;
          float penumbra=.2+.19*max(0.,z);
          caught*=mix(beams.x,beams.y,smoothstep(-penumbra,penumbra,point.x));
          caught*=1.-smoothstep(.0,1.,abs(point.y-head.y+.055)+abs(abs(point.x)-head.x)*.26);
          float alpha=(.069+.34*drop.w*drop.w)*(.33+.67*strength);
          alpha*=(1.-smoothstep(8.7,15.,d))*smoothstep(.32,1.43,d);
          alpha*=lightGain*(.33+min(.84,width*.45));
          tint=vec4(mix(vec3(.48,.53,.58),vec3(.99,.88,.62),caught),alpha);
        }`,
      fragmentShader:`
        varying vec2 uv0;
        varying vec4 tint;
        void main(){
          float profile=(1.-smoothstep(.04,1.,abs(uv0.x)))*smoothstep(0.,.32,uv0.y)
            *(1.-smoothstep(.78,1.,uv0.y));
          gl_FragColor=vec4(tint.rgb,tint.a*profile);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    })
    m.forceSinglePass=true
    const mesh=this.mesh=new T.Mesh(g,m)
    mesh.frustumCulled=false;mesh.renderOrder=10
    scene.add(mesh)
  }
  update(c,dt,quality,renderer,car,vehicle,lights=true,ray=null,tripod=false,rig=null){
    const u=this.uniforms
    this.mesh.geometry.instanceCount=Math.floor(this.count*(quality==='high'?1:quality==='medium'?.67:.35))
    this.clock=vehicle?.wiper?.clock??(this.clock??0)+dt
    this.shutter??=u.shutter.value
    u.time.value=this.clock+(ray?.time||0)
    const conditions=vehicle?.climate
    u.transport.value=u.time.value*u.wind.value
    if(this.profile.dynamic&&conditions?.plan){
      const {rain,wind,drift}=conditions
      u.strength.value=rain
      u.wind.value=wind
      // Wind is a velocity. Integrate it before wrapping the rain volume
      // or even a tiny gust will teleport every drop several seconds in.
      u.transport.value=drift+(u.time.value-vehicle.elapsed)*this.profile.wind
      this.mesh.geometry.instanceCount=Math.floor(this.mesh.geometry.instanceCount*Math.sqrt(rain))
      this.mesh.visible=rain>.00001
    }
    u.shutter.value=ray ? .0015 : this.shutter
    if(this.track?.tunnels&&vehicle)this.shelter(c.position,vehicle.s)
    renderer.getDrawingBufferSize(u.screen.value)
    u.travel.value.set(vehicle?.v||0,0,-(vehicle?.u||0)).applyQuaternion(car.quaternion)
    u.pan.value.set(0,0,0)
    if(tripod){
      const arm=u.pan.value.subVectors(car.position,c.position)
      arm.y+=.786
      const square=Math.max(1,arm.lengthSq())
      arm.cross(u.travel.value).multiplyScalar(1/square)
      u.travel.value.set(0,0,0)
    }
    if(rig){
      u.lamp.value.copy(rig.lampFrame.value)
      u.head.value.copy(rig.headPosition.value)
      const live=rig.bulbsOn.value
      u.beams.value.set(live.x,live.y)
    }else{
      u.lamp.value.compose(car.position,car.quaternion,car.scale).invert()
      u.beams.value.set(1,1)
    }
    u.lit.value=lights?1:0
  }
  // Two tunnels, both longer than the volume of rain around the camera. Lay
  // the dry box over the part of the nearest one that the camera can see.
  shelter(eye,near){
    const {track}=this,{spanGallery:{value:span},galleryAxis:{value:axis}}=this.uniforms
    let s=near,best=Infinity
    for(let i=-60;i<=60;i+=2){
      const p=track.sample(near+i),d=(p.x-eye.x)**2+(p.z-eye.z)**2
      if(d<best){best=d;s=near+i}
    }
    span.w=-1
    for(const {from,to} of track.tunnels){
      const a=Math.max(from,s-19),b=Math.min(to,s+19)
      if(b<=a)continue
      const p=track.sample((a+b)*.5)
      span.set(p.x,p.z,p.y,(b-a)*.5+.24)
      axis.set(Math.sin(p.heading),-Math.cos(p.heading))
    }
  }
  dispose(){
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
