import * as T from 'three'
import {sunVector} from '../climate.js'
import {parts} from '../parts.js'
import {inset,sectionOf} from '../hubs.js'
import {wheelPose} from '../wheelDebris.js'

const freeBudget=4,panelBudget=8
const rotor={position:new T.Vector3(),quaternion:new T.Quaternion()}
const distances=new Float64Array(freeBudget),axis=new T.Vector3()
const relevance=new Float64Array(panelBudget),local=new T.Quaternion()
const across=new T.Vector3(1,0,0),sections=new WeakMap()

// Fit the thickness to the bent profile once, in the steel's own frame.
// In particular the Break's rear glass slopes across most of the width
// of the hatch. An axle-aligned slab leaves a dark rectangle in mid-air.
function fitSection(points){
  if(sections.has(points))return sections.get(points)
  let cost=Infinity
  const centre=new T.Vector3(),extent=new T.Vector3(),tilt=new T.Quaternion()
  for(let i=-9;i<=9;i++){
    const theta=i*Math.PI/36,s=Math.sin(theta),c=Math.cos(theta)
    let l=Infinity,b=Infinity,f=Infinity,r=-Infinity,t=-Infinity,h=-Infinity
    for(const p of points){
      const y=c*p.y+s*p.z,z=c*p.z-s*p.y
      l=Math.min(l,p.x);r=Math.max(r,p.x)
      b=Math.min(b,y);t=Math.max(t,y)
      f=Math.min(f,z);h=Math.max(h,z)
    }
    const area=(h-f)*(t-b)
    if(area>=cost)continue
    cost=area
    tilt.setFromAxisAngle(across,theta)
    centre.set(l+r,b+t,f+h).multiplyScalar(.5).applyQuaternion(tilt)
    extent.set(r-l,t-b,h-f).multiplyScalar(.5)
  }
  const section={centre,extent,tilt}
  sections.set(points,section)
  return section
}

// Axle coordinates remain tangent to the road through a jump. Bodywork and
// hubs travel independently above that plane. Reuse this pose for the lamps
// so pools of light, occlusion and visible steel agree, including in replays.
const work=new T.Matrix4(),angles=new T.Euler()
export function shadowPose(root,view,axles,body,heights,insets,setbacks){
  body.compose(root.position,root.quaternion,root.scale)
  axles.copy(body).invert()
  body.multiply(work.makeTranslation(0,.442+(view.heave||0),0))
    .multiply(work.makeRotationFromEuler(angles.set(view.pitch||0,0,-(view.roll||0))))
    .multiply(work.makeTranslation(0,-.442,0)).invert()
  const missing=view.condition?.missing||0
  for(let i=0;i<4;i++){
    const corner=view.condition?.corners?.[i]
    insets?.setComponent(i,inset(corner))
    setbacks?.setComponent(i,corner?.setback||0)
    heights.setComponent(i,missing&parts.wheels[i]?100:view.wheelDrop?.[i]||0)
  }
}

// The shade of the cabin ends at its roof, not at the lamps standing on it.
export function shadowShape(spec,box,shape,cabin,tyres){
  const centre=box?(box.w+box.z)*.5:0
  shape.set(spec.halfWidth,spec.halfLength,centre,box?box.roof??box.y-.14:1.43)
  cabin.set(spec.pickup?-.4:spec.estate?.45:.11,
    spec.pickup?.63:spec.estate?1.32:spec.rearEngine?.88:.99)
  tyres.set(spec.track/2,spec.wheelbase/2,1/((sectionOf(spec,true)+sectionOf(spec,false))*.25+.106),.76/spec.wheelRadius)
}

export function shadowUniforms(track){
  const sun=new T.Vector3(...sunVector(track||{})).normalize()
  const u={
    axleFrame:{value:new T.Matrix4()},contactDims:{value:new T.Vector4(.656,1.22,5.1,2.31)},
    shadowDims:{value:new T.Vector4(.816,2.15,.09,1.43)},shadowCabin:{value:new T.Vector2(.11,.99)},
    hubInset:{value:new T.Vector4()},hubSetback:{value:new T.Vector4()},
    hubHeight:{value:new T.Vector4()},shadowSun:{value:new T.Vector4(sun.x,sun.y,sun.z,.4)},
    rollerCount:{value:0},
    rollerHub:{value:Array.from({length:freeBudget},()=>new T.Vector4())},
    rollerAxis:{value:Array.from({length:freeBudget},()=>new T.Vector4())},
    sheetCount:{value:0},
    sheetPivot:{value:Array.from({length:panelBudget},()=>new T.Vector4())},
    sheetRotation:{value:Array.from({length:panelBudget},()=>new T.Vector4())},
    sheetExtent:{value:Array.from({length:panelBudget},()=>new T.Vector3())}
  }
  if(track?.circuit){
    const slots=f=>({value:Array.from({length:5},f)})
    u.rivalFrame=slots(()=>new T.Matrix4().makeTranslation(0,100,0))
    u.rivalBody=slots(()=>new T.Matrix4().makeTranslation(0,100,0))
    u.rivalHubs=slots(()=>new T.Vector4())
    u.rivalInset=slots(()=>new T.Vector4())
    u.rivalSetback=slots(()=>new T.Vector4())
    u.rivalShape=slots(()=>new T.Vector4())
    u.rivalCabin=slots(()=>new T.Vector2())
    u.rivalContact=slots(()=>new T.Vector4())
    u.rivalGlow=slots(()=>new T.Vector3())
  }
  return u
}

// Keep the nearest wheels and kegs, including ones left behind by a car that
// has since been knocked out. A shutter sample only offsets the player's
// pose, just as in the actual loose assembly. No per-frame allocations.
export function shadeLoose(u,player,field,eye,shutter=0,projected){
  let count=0,sheets=0
  for(let i=0;i<(field?.length||1);i++){
    const v=i?field[i].vehicle:player,dt=i?0:shutter
    const panels=!i&&projected||v.condition?.panels
    if(panels)for(const b of panels){
      const d=eye.distanceToSquared(b.x)
      if(d>=72*72||v.elapsed+dt<b.at)continue
      // Prioritise a nearby bonnet over a thin rub rail in a big pileup.
      const half=b.corners[7]
      const score=(.04+half.x*half.y+half.y*half.z+half.z*half.x)/(1+d)
      let slot=sheets
      if(sheets===panelBudget){
        slot=0
        for(let j=1;j<sheets;j++)if(relevance[j]<relevance[slot])slot=j
        if(score<=relevance[slot])continue
      }else sheets++
      relevance[slot]=score
      const {centre,extent,tilt}=fitSection(b.contacts||b.corners)
      axis.copy(centre).applyQuaternion(b.q).add(b.x)
      local.copy(b.q).multiply(tilt).conjugate()
      u.sheetPivot.value[slot].set(axis.x,axis.y,axis.z,Math.min(1,(72*72-d)/2080))
      u.sheetRotation.value[slot].set(local.x,local.y,local.z,local.w)
      u.sheetExtent.value[slot].copy(extent)
    }
    const shed=v.condition?.shed,loose=v.kegs?.loose
    const wheels=shed?.length||0,total=wheels+(loose?.length||0)
    for(let n=0;n<total;n++){
      const w=n<wheels?shed[n]:loose[n-wheels]
      const d=eye.distanceToSquared(w.x)
      if(d>72*72||v.elapsed+dt<w.at)continue
      let slot=count
      if(count===freeBudget){
        slot=0
        for(let j=1;j<count;j++)if(distances[j]>distances[slot])slot=j
        if(d>=distances[slot])continue
      }else count++
      distances[slot]=d
      if(w.cargo){
        // The keg's cylinder axis is local Y. The solver's broad-phase
        // radius includes the ends, so use the rim dimensions for shade.
        const rim=w.corners[7]
        axis.set(0,1,0).applyQuaternion(w.q)
        u.rollerHub.value[slot].set(w.x.x,w.x.y,w.x.z,rim.x)
        u.rollerAxis.value[slot].set(axis.x,axis.y,axis.z,rim.y)
      }else{
        wheelPose(w,rotor,dt)
        const p=rotor.position
        axis.set(1,0,0).applyQuaternion(rotor.quaternion)
        u.rollerHub.value[slot].set(p.x,p.y,p.z,w.radius)
        u.rollerAxis.value[slot].set(axis.x,axis.y,axis.z,w.half)
      }
    }
  }
  u.rollerCount.value=count
  u.sheetCount.value=sheets
}

// Only the road and terrain receive the near-field layer. Medium and High
// render the real meshes in the sun atlas. The driver cameras hide their own
// exterior, and Low skips that atlas, so project the hull along the same sun
// ray there. The three pairs of parallel edges are the exact projection of
// an oriented box. No flat decals across bank changes or extra shadow pass.
export function vehicleShadows(circuit){
  return /* glsl */ `
uniform mat4 axleFrame;
uniform vec4 shadowDims,contactDims,hubHeight,hubInset,hubSetback,shadowSun;
uniform vec2 shadowCabin;
uniform int rollerCount;
uniform vec4 rollerHub[${freeBudget}],rollerAxis[${freeBudget}];
uniform int sheetCount;
uniform vec4 sheetPivot[${panelBudget}],sheetRotation[${panelBudget}];
uniform vec3 sheetExtent[${panelBudget}];
${circuit?`
uniform mat4 rivalFrame[5],rivalBody[5];
uniform vec4 rivalShape[5],rivalContact[5],rivalHubs[5];
uniform vec4 rivalInset[5],rivalSetback[5];
uniform vec2 rivalCabin[5];
uniform vec3 rivalGlow[5];`:''}

float hullEdge(vec3 p,vec3 halfSize,vec3 sun){
  vec3 ray=abs(sun);
  vec3 extent=ray.yzx*halfSize.zxy+ray.zxy*halfSize.yzx;
  vec3 edge=(abs(cross(p,sun))-extent)*inversesqrt(max(vec3(.00001),1.-ray*ray));
  return max(max(edge.x,edge.y),edge.z);
}

float groundShadow(vec3 p,vec3 axle,vec4 shape,vec2 cabin,vec4 tyres,vec4 hubs,vec4 insets,vec4 setbacks,mat4 pose,float fallback){
  vec2 d=abs(p.xz-vec2(0.,shape.z))-shape.xy*vec2(.81,.856);
  float edge=length(max(d,0.))+min(max(d.x,d.y),0.);
  float lift=max(0.,-p.y-.055);
  float spread=.39+.46*lift;
  float floorShade=(1.-smoothstep(-.55*spread,1.39*spread,edge))/(1.+lift*(.745+.47*lift));
  floorShade*=1.-smoothstep(.15,.83,p.y);

  // The wheel order in the 120 Hz solver is FL, RL, FR, RR. Measure
  // clearance at the receiving fragment, including banks and shoulders.
  int corner=(axle.x<0.?0:2)+(axle.z<0.?0:1);
  float gap=abs(axle.y-hubs[corner]);
  vec2 patchDistance=(abs(axle.xz)-tyres.xy+vec2(insets[corner],-sign(axle.z)*setbacks[corner]))*tyres.zw;
  float patchShade=exp2(-2.2*dot(patchDistance,patchDistance))*(1.-smoothstep(.025,.192,gap));
  float ambient=min(.964,.777*floorShade+.61*patchShade);
  if(fallback<=0.)return ambient;
  vec3 sun=mat3(pose)*shadowSun.xyz;
  if(dot(p-vec3(0.,.61,shape.z),sun)>shape.y+.24)return ambient;
  float sill=hullEdge(p-vec3(0.,.573,shape.z),vec3(shape.x*.967,.307,shape.y*.956),sun);
  float roof=hullEdge(p-vec3(0.,(.79+shape.w)*.5,cabin.x),
    vec3(shape.x*.835,(shape.w-.79)*.5,cabin.y),sun);
  float blur=.083+.069*lift;
  float sunShade=(1.-smoothstep(-blur,blur,min(sill,roof)))*fallback;
  return 1.-(1.-ambient)*(1.-sunShade);
}

// Contact follows the signed distance from the rounded tread or sidewall.
// In Low, project the circular faces and the width of the tyre onto a
// plane perpendicular to the sunlight for a rolling, tilting silhouette.
float wheelShade(vec3 p,float radius,vec4 axis,float sunlight){
  float z=dot(p,axis.xyz);
  vec2 edge=vec2(length(p-z*axis.xyz)-radius,abs(z)-axis.w)+.018;
  float gap=max(length(max(edge,0.))-.018,0.);
  float shade=.86*exp2(-14.*gap);
  #ifndef USE_SHADOWMAP
    vec3 ray=shadowSun.xyz;
    float depth=-dot(p,ray);
    if(depth>-.28){
      float axial=dot(ray,axis.xyz);
      vec3 side=cross(ray,axis.xyz);
      float run=length(side);
      float dist;
      if(run<.001)dist=length(p+depth*ray)-radius;
      else{
        side/=run;
        float u=dot(p,side);
        float v=abs(dot(p,cross(side,ray)))-axis.w*run;
        float cap=abs(axial)*sqrt(max(0.,radius*radius-u*u));
        dist=max(abs(u)-radius,v-cap);
      }
      float blur=.044+.032*max(depth,0.);
      float sunShade=sunlight*(1.-smoothstep(-blur,blur,dist))*(1.-smoothstep(3.,4.,depth));
      shade+=sunShade*(1.-shade);
    }
  #endif
  return shade;
}

vec3 toSheet(vec4 q,vec3 d){
  return d+2.*cross(q.xyz,cross(q.xyz,d)+q.w*d);
}

float sheetShade(vec3 d,vec4 q,vec3 size,float sunlight){
  vec3 p=toSheet(q,d);
  vec3 outside=max(abs(p)-size*.91+.026,0.);
  float gap=max(length(outside)-.026,0.);
  float shade=.68*exp2(-12.2*gap);
  #ifndef USE_SHADOWMAP
    vec3 ray=toSheet(q,shadowSun.xyz);
    float depth=-dot(p,ray);
    float blur=.045+.055*max(depth,0.);
    float edge=hullEdge(p,size*.968,ray);
    float occlusion=(1.-smoothstep(-blur,blur,edge))*(1.-smoothstep(3.,4.,depth));
    shade+=(1.-shade)*sunlight*occlusion*smoothstep(-.4,.02,depth);
  #endif
  return shade;
}

vec3 onGround(vec3 colour,vec3 point,vec3 paint,float wetness,vec3 direct){
  vec4 world=vec4(point,1.);
  vec3 axle=(axleFrame*world).xyz;
  // Analytic silhouettes can only block the direct sun left on this
  // surface. Keep their contact patches in the shade of trees and ridges.
  float light=dot(direct,vec3(.3,.6,.1))/max(.002,dot(paint,vec3(.3,.6,.1)));
  float sunlight=shadowSun.w*smoothstep(.016,.271,light);
  #ifdef USE_SHADOWMAP
    float fallback=sunlight*(1.-carOcclusion);
  #else
    float fallback=sunlight;
  #endif
  if(dot(axle,axle)<576.){
    vec3 p=(lampFrame*world).xyz;
    colour*=1.-groundShadow(p,axle,shadowDims,shadowCabin,contactDims,hubHeight,hubInset,hubSetback,lampFrame,fallback);
  }
  for(int i=0;i<rollerCount;i++){
    vec4 hub=rollerHub[i];
    vec3 d=point-hub.xyz;
    if(dot(d,d)<18.)colour*=1.-wheelShade(d,hub.w,rollerAxis[i],sunlight);
  }
  float panelShade=0.;
  for(int i=0;i<sheetCount;i++){
    vec4 pivot=sheetPivot[i];
    vec3 d=point-pivot.xyz;
    if(dot(d,d)<20.)panelShade=max(panelShade,pivot.w*sheetShade(d,sheetRotation[i],sheetExtent[i],sunlight));
  }
  colour*=1.-panelShade;
  ${circuit?`
  for(int i=0;i<5;i++){
    vec3 q=(rivalFrame[i]*world).xyz;
    if(dot(q,q)>576.)continue;
    vec3 lamps=rivalGlow[i];
    vec4 shape=rivalShape[i];
    vec3 p=(rivalBody[i]*world).xyz;
    #ifdef USE_SHADOWMAP
      float fill=0.;
    #else
      float fill=sunlight;
    #endif
    colour*=1.-lamps.z*groundShadow(p,q,shape,rivalCabin[i],rivalContact[i],rivalHubs[i],rivalInset[i],rivalSetback[i],rivalBody[i],fill);
    if(abs(p.x)>4.||abs(p.z)>10.||abs(p.y)>1.55)continue;
    vec2 l=vec2(abs(p.x)-.62,(p.z+4.42)*.35);
    float head=exp2(-dot(l,l))*smoothstep(1.7,2.4,-p.z);
    vec2 t=vec2(abs(p.x)-.56,p.z-shape.y-.36);
    float tail=exp2(-3.2*t.x*t.x-1.6*t.y*t.y);
    colour+=(head*lamps.x*vec3(.11,.086,.055)+tail*lamps.y*vec3(.55,.024,.004))
      *(paint+vec3(.035+.14*wetness))*(1.-smoothstep(.44,1.55,abs(p.y)));
  }`:''}
  return colour;
}
`
}
