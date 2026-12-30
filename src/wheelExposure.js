import * as T from 'three'
import {shutterTime} from './temporal.js'

// Unlike the road streaks, each rim has its own travel during an exposure.
// The tyre model stores speed at the contact patch in metres per second.
export function sweptAngle(tyreSpeed,radius,dt,strength){
  if(!Number.isFinite(tyreSpeed)||!(radius>0))return 0
  return Math.min(1.75,Math.abs(tyreSpeed)/radius*dt*shutterTime(tyreSpeed,dt,strength))
}

export class WheelExposure{
  constructor(){
    this.uniforms={wheelGeometry:{value:new T.Vector4()},hubMotion:{value:Array.from({length:4},()=>new T.Vector4())},
      hubShift:{value:Array.from({length:4},()=>new T.Vector2())},
      hubProjection:{value:new T.Matrix4()},rolling:{value:false}}
  }
  update(camera,car,vehicle,dt,strength){
    const u=this.uniforms
    u.rolling.value=false
    if(!car||!vehicle?.tyres||!(dt>0)||!strength)return
    const {track,wheelbase,wheelRadius,tyreWidth=.164,rearTyreWidth=tyreWidth}=vehicle.spec
    u.wheelGeometry.value.set(track*.5,wheelbase*.5,wheelRadius,Math.max(tyreWidth,rearTyreWidth)*.5)
    for(let i=0;i<4;i++){
      const t=vehicle.tyres[i]
      const delta=t.bare?0:sweptAngle(t.speed,wheelRadius,dt,strength)
      u.hubShift.value[i].set(t.inset||0,(i%2?-1:1)*(t.setback||0))
      const steer=vehicle.wheelSteer[i]
      u.hubMotion.value[i].set(wheelRadius+vehicle.wheelDrop[i],Math.sin(steer),Math.cos(steer),delta)
      if(delta>.013)u.rolling.value=true
    }
    if(u.rolling.value)u.hubProjection.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      .multiply(car.matrixWorld)
  }
}

// Reproject the circular arc from the steered wheel plane back into the
// current camera. Depth picks out the visible parts behind the arch lip and
// mudflaps, including when a parked rear wheel is sliding under handbrake.
export const wheelLight=/* glsl */`
  uniform bool rolling;
  uniform vec4 wheelGeometry;
  uniform vec4 hubMotion[4];
  uniform vec2 hubShift[4];
  uniform mat4 hubProjection;
  vec3 rimLight(vec3 centre,vec4 p){
    if(!rolling)return centre;
    vec3 loc=(eyeToBody*p).xyz;
    int index=(loc.z>0.?1:0)+(loc.x>0.?2:0);
    vec2 gap=abs(loc.xz)-wheelGeometry.xy+hubShift[index];
    float radius=wheelGeometry.z;
    if(loc.y>radius*2.37||abs(gap.x)>radius||abs(gap.y)>radius*1.1)return centre;
    vec4 hub=hubMotion[index];
    if(hub.w<.013)return centre;
    vec2 z=vec2(-hub.y,hub.z);
    vec2 local=gap*sign(loc.xz);
    vec2 spoke=vec2(loc.y-hub.x,dot(z,local));
    float outward=dot(vec2(hub.z,hub.y),local);
    float r=length(spoke);
    if(abs(outward)>wheelGeometry.w+.021||r>radius+.002)return centre;
    float pixels=hub.w*r/max(.0001,-p.z*2.*slope.y*texel.y);
    if(pixels<.76)return centre;
    // Rotate the radius, preserving the axial coordinate. One sine and
    // cosine per visible fragment suffice for the two halves of the arc.
    int n=pixels>34.?9:(pixels>9.?6:3);
    float a=hub.w/(2.*float(n)+1.);
    float c=cos(a),s=sin(a);
    mat2 stepAngle=mat2(c,s,-s,c);
    vec2 plus=spoke,minus=spoke;
    vec3 total=centre;
    float weight=1.;
    for(int k=0;k<9;k++){
      if(k>=n)break;
      plus=stepAngle*plus;
      minus=minus*stepAngle;
      for(int j=0;j<2;j++){
        vec2 shift=(j==0?plus:minus)-spoke;
        vec3 q=loc+vec3(z.x*shift.y,shift.x,z.y*shift.y);
        vec4 clip=hubProjection*vec4(q,1.);
        vec2 st=.5+.5*clip.xy/max(.01,clip.w);
        vec4 sample0=texture2D(radiance,st);
        float share=1.-smoothstep(.017,.068,abs(sample0.a-clip.w));
        if(min(st.x,st.y)<.0||max(st.x,st.y)>1.)share=0.;
        total+=sample0.rgb*share;
        weight+=share;
      }
    }
    return mix(centre,total/weight,smoothstep(.74,2.4,pixels));
  }
`
