import * as T from 'three'
import {random} from '../../noise.js'

// Falling snow in two moving windows of world space: single flakes round
// the camera and a wide, thin field of clumps behind them. Each flake sinks
// and sways on its own. The path it covers against the camera during one
// exposure is drawn, so at rest it is a soft dot and at speed a streak.
// The first flakes in the buffer are those that a snow bank throws up. They
// are there whether or not any snow falls from the sky.
const thrown=2100,thickest=60400
export class Snowfall{
  constructor(scene,climate,track,world){
    this.climate=climate
    // Under a changing sky keep enough flakes for the heaviest snow.
    this.falling=Math.round(thickest*(climate.dynamic?1:climate.snow))
    const n=thrown+this.falling,r=random(8161),drops=Float32Array.from({length:4*n},r)
    for(let i=0;i<n;i++)drops[4*i+3]=i<thrown?.07*drops[4*i+3]:.0702+.9298*drops[4*i+3]
    const g=new T.InstancedBufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3))
    g.setIndex([0,1,2,2,1,3])
    g.setAttribute('drop',new T.InstancedBufferAttribute(drops,4))
    // No snow falls under the arches and towers over the street.
    const roofs=[],spans=[]
    for(const {from,to,left,right} of track.passages||[]){
      const p=track.sample((from+to)/2)
      roofs.push(new T.Vector4(p.x,p.z,Math.sin(p.heading),-Math.cos(p.heading)))
      spans.push(new T.Vector3((to-from)/2+.1,Math.max(left,right)+.3,p.y+7))
    }
    this.scene=scene
    const covers=roofs.length,streets=world?.canopy
    this.flurry=0
    this.uniforms={
      roofs:{value:roofs},spans:{value:spans},
      time:{value:0},screen:{value:new T.Vector2()},wind:{value:climate.wind},transport:{value:0},
      shutter:{value:.0145},travel:{value:new T.Vector3()},pan:{value:new T.Vector3()},
      lamp:{value:new T.Matrix4()},head:{value:new T.Vector3(.55,.617,-2.035)},beams:{value:new T.Vector2(1,1)},lit:{value:1},
      sky:{value:new T.Color(climate.sky)},flurry:{value:0},
      streets:{value:streets?.map??null},streetFrame:{value:streets?.frame??new T.Vector4(0,0,0,0)},
      resolved:{value:null},manualDepth:{value:false}
    }
    const m=new T.ShaderMaterial({
      defines:{...covers?{ROOFS:covers}:{},...streets?{STREETS:1}:{}},
      uniforms:this.uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
      vertexShader:/*glsl*/`
        attribute vec4 drop;
        uniform vec2 screen,beams;
        uniform float time,wind,transport,shutter,lit,flurry;
        uniform vec3 travel,pan,head,sky;
        uniform mat4 lamp;
        #ifdef ROOFS
          uniform vec4 roofs[ROOFS];
          uniform vec3 spans[ROOFS];
        #endif
        #ifdef STREETS
          uniform sampler2D streets;
          uniform vec4 streetFrame;
        #endif
        varying vec2 at;
        varying vec4 tint;
        varying float depth;
        // The air rides up over the bonnet and the screen and takes the
        // flakes with it.
        vec3 slip(vec3 p){
          vec3 q=(lamp*vec4(p,1.)).xyz;
          float over=exp(-.9*q.x*q.x-.42*(q.z+1.25)*(q.z+1.25)-1.3*max(0.,q.y-.7));
          return p+vec3(0.,1.02*over*smoothstep(4.,18.,length(travel)),0.);
        }
        void main(){
          at=position.xy;
          float own=fract(drop.w*13.7+drop.x*5.3);
          float wide=step(.56,drop.w),burst=step(drop.w,.07);
          if(burst>.5&&flurry<.004){gl_Position=vec4(0.,0.,2.,1.);return;}
          vec3 span=mix(vec3(19.,10.,19.),vec3(74.,27.,74.),wide);
          span=mix(span,vec3(5.5,3.,7.5),burst);
          float size=mix(.0044+.0074*drop.z*drop.z,.013+.019*drop.z*drop.z,wide);
          float sink=.82+.8*own,t=time+own*41.;
          vec3 pace=vec3(1.1+own,2.3,.9+.8*own),phase=vec3(40.,30.,50.)*drop.yxz;
          float swing=.13+.22*own;
          vec3 fall=vec3(wind*(.75+.5*own),-sink,.31);
          vec3 sway=vec3(sin(t*pace.x+phase.x),.22*sin(t*pace.y+phase.y),cos(t*pace.z+phase.z))*swing;
          vec3 way=vec3(transport*(.75+.5*own),fall.yz*time);
          vec3 p=mod(drop.xyz*span+way+sway-cameraPosition,span)-span*.5+cameraPosition;
          #ifdef ROOFS
            for(int i=0;i<ROOFS;i++){
              vec2 o=p.xz-roofs[i].xy;
              if(abs(dot(o,roofs[i].zw))<spans[i].x&&abs(dot(o,vec2(-roofs[i].w,roofs[i].z)))<spans[i].y&&p.y<spans[i].z){
                gl_Position=vec4(0.,0.,2.,1.);return;
              }
            }
          #endif
          float d=distance(p,cameraPosition);
          vec3 drift=vec3(cos(t*pace.x+phase.x)*pace.x,.22*cos(t*pace.y+phase.y)*pace.y,-sin(t*pace.z+phase.z)*pace.z)*swing;
          vec3 run=(fall+drift-travel-cross(pan,p-cameraPosition))*.5*shutter;
          vec4 first=projectionMatrix*viewMatrix*vec4(slip(p-run),1.);
          vec4 last=projectionMatrix*viewMatrix*vec4(slip(p+run),1.);
          if(first.w<.16||last.w<.16){gl_Position=vec4(0.,0.,2.,1.);return;}
          vec2 path=(last.xy/last.w-first.xy/first.w)*.5*screen;
          float len=min(length(path),190.);
          vec2 along=len>.01?path/length(path):vec2(0.,1.);
          float real=screen.y*.5*projectionMatrix[1].y*size/d,thick=clamp(real,.72,6.5);
          vec4 clip=mix(first,last,.5);
          depth=clip.w;
          clip.xy+=(along*at.y*(len*.5+thick)+vec2(-along.y,along.x)*at.x*thick)*2.*clip.w/screen;
          gl_Position=clip;

          // Skylight from above and off the snow below. A flake is a grey
          // speck against the sky and a white one in front of a wall.
          vec3 light=sky*1.16;
          #ifdef STREETS
            vec2 here=(p.xz-streetFrame.xy)*streetFrame.zw;
            if(min(min(here.x,here.y),min(1.-here.x,1.-here.y))>0.){
              vec4 street=texture2D(streets,here);
              light*=1.-.42*street.r;
              light+=vec3(1.,.62,.30)*street.b*.85*(1.-smoothstep(2.5,7.,p.y-cameraPosition.y));
            }
          #endif
          vec3 q=(lamp*vec4(p,1.)).xyz;
          float z=head.z-q.z;
          float caught=smoothstep(.04,1.,z)*(1.-smoothstep(3.,19.,z))*lit;
          float edge=.2+.19*max(0.,z);
          caught*=mix(beams.x,beams.y,smoothstep(-edge,edge,q.x));
          caught*=1.-smoothstep(0.,1.,abs(q.y-head.y+.055)+abs(abs(q.x)-head.x)*.26);
          light+=vec3(1.05,.88,.62)*caught*1.15;
          float alpha=.92*min(1.,pow(real/.72,1.5))*mix(1.,.36+.64*thick/(thick+.5*len),.8);
          alpha*=mix(smoothstep(.45,1.5,d)*(1.-smoothstep(6.8,9.5,d)),smoothstep(5.5,10.,d)*(1.-smoothstep(27.,37.,d)),wide);
          alpha=mix(alpha,min(1.,1.6*flurry)*smoothstep(.45,1.1,d)*.95,burst);
          tint=vec4(light,alpha);
        }`,
      fragmentShader:/*glsl*/`
        uniform sampler2D resolved;
        uniform vec2 screen;
        uniform bool manualDepth;
        varying vec2 at;
        varying vec4 tint;
        varying float depth;
        void main(){
          if(manualDepth&&texture2D(resolved,gl_FragCoord.xy/screen).a+.03<depth)discard;
          float soft=1.-smoothstep(.22,1.,dot(at,at));
          gl_FragColor=vec4(tint.rgb,tint.a*soft);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    })
    m.forceSinglePass=true
    const mesh=this.mesh=new T.Mesh(g,m)
    mesh.name='Falling snow'
    mesh.frustumCulled=false;mesh.renderOrder=10
    scene.add(mesh)
  }
  // With a layer to go in, the flakes are drawn over the finished picture.
  // Averaged over several frames they would vanish.
  update(c,dt,quality,renderer,car,vehicle,lights=true,ray=null,tripod=false,rig=null,layer=null){
    const u=this.uniforms,home=layer??this.scene
    if(this.mesh.parent!==home){
      home.add(this.mesh)
      this.mesh.material.depthTest=!layer
      u.manualDepth.value=!!layer
    }
    this.clock=vehicle?.wiper?.clock??(this.clock??0)+dt
    u.time.value=this.clock+(ray?.time||0)
    const now=this.climate.dynamic&&vehicle?.climate?.plan?vehicle.climate:null
    this.mesh.geometry.instanceCount=thrown+
      Math.floor(this.falling*(quality==='high'?1:quality==='medium'?.62:.33)*(now?now.snow:1))
    // Add up a changing wind. Multiplied by the time instead, every gust
    // would move all the flakes at once.
    u.wind.value=now?now.wind:this.climate.wind
    u.transport.value=now?now.drift+(u.time.value-vehicle.elapsed)*this.climate.wind:u.time.value*this.climate.wind
    // A bank bursts into a cloud that takes a moment to clear.
    this.flurry=Math.max(this.flurry*Math.exp(-2.8*dt),Math.min(1,1.3*(vehicle?.plough||0)))
    u.flurry.value=this.flurry
    this.shutter??=u.shutter.value
    u.shutter.value=ray?.0015:this.shutter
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
      u.beams.value.set(rig.bulbsOn.value.x,rig.bulbsOn.value.y)
    }else{
      u.lamp.value.compose(car.position,car.quaternion,car.scale).invert()
      u.beams.value.set(1,1)
    }
    u.lit.value=lights?1:0
  }
  dispose(){
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
