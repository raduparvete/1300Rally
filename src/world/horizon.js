import {whole} from '../steps.js'
import * as T from 'three'
import {sunVector} from '../climate.js'
import {smooth} from '../surface.js'

// In a frame aligned with the sun the highest obstacle on a ray is
// the previous sample minus the fall of the light, or the ground itself.
// One forward sweep bakes a horizon for an entire valley. The result is a
// *height*, so a car, treetop, or strip of mist can rise out of shadow.
export const bakeHorizon=whole(horizonSteps)
export function* horizonSteps(w){
  if(w.track.layby)return
  const {track,ground}=w
  const [x,y,z]=sunVector(track),length=Math.hypot(x,z),dx=x/length,dz=z/length
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
  const approach=track.circuit?0:180
  for(let m=-approach;m<=track.length+approach;m+=12){
    const p=track.sample(m),u=-dz*p.x+dx*p.z,v=-dx*p.x-dz*p.z
    left=Math.min(left,u);right=Math.max(right,u)
    top=Math.min(top,v);bottom=Math.max(bottom,v)
  }
  const pad=w.survey?320:track.circuit?240:140
  left-=pad;right+=pad;bottom+=pad
  top-=w.survey?1110:pad+100
  // Bound memory independently of the shape of the stage. Detail within
  // a few metres of the tyres is resolved by the tracking shadow atlas.
  const step=Math.max(2.4,(right-left)/2048,(bottom-top)/2048)
  const width=Math.ceil((right-left)/step),height=Math.ceil((bottom-top)/step)
  const data=new Uint8Array(width*height*4),terrain=new Float32Array(width*height)
  let min=Infinity,max=-Infinity
  for(let j=0,k=0;j<height;j++){
    yield
    const across=left+.5*step,along=top+(j+.5)*step
    let px=-dz*across-dx*along,pz=dx*across-dz*along
    for(let i=0;i<width;i++,k++,px-=dz*step,pz+=dx*step){
      const h=ground(px,pz)
      min=Math.min(min,h);max=Math.max(max,h)
      terrain[k]=h
    }
  }
  min=Math.floor(min)-1
  const range=Math.ceil(max)-min+1,unit=65535/range
  const peak=new Float32Array(width).fill(min),reach=new Float32Array(width)
  const drop=y/length*step,rad=Math.round(21/step),row=rad*width
  function rise(delta){
    const a=Math.max(0,delta)/(step*rad)
    return a/(1+a)
  }
  for(let j=0,k=0;j<height;j++,yield)for(let i=0;i<width;i++,k++){
    const h=terrain[k],over=peak[i]-drop
    if(over>h){
      peak[i]=over
      reach[i]+=step
    }else{
      peak[i]=h
      reach[i]=0
    }
    const value=Math.round((peak[i]-min)*unit)
    // Bilinear interpolation commutes with the linear RG decode. B gives
    // softer edges to distant blockers. A estimates the lost hemisphere.
    data[k*4]=value>>8
    data[k*4+1]=value&255
    data[k*4+2]=Math.min(255,Math.round(reach[i]*.32))
    if(i<rad||j<rad||i>=width-rad||j>=height-rad)continue
    const blocked=rise(terrain[k-rad]-h)+rise(terrain[k+rad]-h)+rise(terrain[k-row]-h)+rise(terrain[k+row]-h)
    data[k*4+3]=Math.min(255,Math.round(blocked*139))
  }
  const map=new T.DataTexture(data,width,height,T.RGBAFormat)
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  map.name='Solar horizon • '+track.name
  const frame=new T.Vector4(left,top,1/(step*width),1/(step*height))
  const ray=new T.Vector4(dx,dz,min,range)
  const channel=(k,c)=>c?data[k+c]/255:(256*data[k]+data[k+1])/unit+min
  function sample(px,py,pz,out){
    const u=(-dz*px+dx*pz-left)*frame.z,v=(-dx*px-dz*pz-top)*frame.w
    const s=u*width-.5,t=v*height-.5,i=Math.floor(s),j=Math.floor(t)
    if(i<0||j<0||i>=width-1||j>=height-1)return out.set(0,0)
    const edge=smooth(0,.044,Math.min(u,v,1-u,1-v))
    const a=s-i,b=t-j,k=4*(i+width*j),n=k+width*4
    function at(c){
      return (1-b)*((1-a)*channel(k,c)+a*channel(k+4,c))+b*((1-a)*channel(n,c)+a*channel(n+4,c))
    }
    return out.set(smooth(.39,1.35+6*at(2),at(0)-py)*edge,at(3)*edge)
  }
  return {map,sample,uniforms:{sunHills:{value:map},solarFrame:{value:frame},solarRay:{value:ray}}}
}

export const solarGLSL=/*glsl*/`
  uniform sampler2D sunHills;
  uniform vec4 solarFrame,solarRay;
  vec2 ridgeAt(vec3 p,out float clearance){
    vec2 uv=vec2(dot(p.xz,vec2(-solarRay.y,solarRay.x)),-dot(p.xz,solarRay.xy));
    uv=(uv-solarFrame.xy)*solarFrame.zw;
    vec2 border=min(uv,1.-uv);
    float edge=smoothstep(.0,.044,min(border.x,border.y));
    vec4 h=textureLod(sunHills,uv,0.);
    float height=solarRay.z+dot(h.rg,vec2(256./257.,1./257.))*solarRay.w;
    clearance=p.y-height;
    return edge*vec2(smoothstep(.39,1.35+6.*h.b,-clearance),h.a);
  }
  vec2 ridgeAt(vec3 p){
    float clearance;
    return ridgeAt(p,clearance);
  }
`

// The wet gravel material already binds sixteen textures. Its vertices
// never move, so store the two horizon samples directly on the road.
export function bakeRoadShade(geometry,solar){
  if(!solar)return
  const p=geometry.attributes.position,shade=new T.Vector2()
  const bytes=new Uint8Array(2*p.count)
  for(let i=0;i<p.count;i++){
    solar.sample(p.getX(i),p.getY(i),p.getZ(i),shade)
    bytes[2*i]=Math.round(255*shade.x)
    bytes[2*i+1]=Math.round(255*shade.y)
  }
  geometry.setAttribute('roadShade',new T.BufferAttribute(bytes,2,true))
}

// Other receivers, including moving parts, use the same height field
// from their vertex shader without spending a fragment texture unit.
export function shadeHorizon(shader,w){
  if(!w.solar||!shader.fragmentShader.includes('#include <lights_fragment_end>')||
    !shader.vertexShader.includes('#include <project_vertex>'))return
  const baked=shader.defines?.ROAD_SHADE
  if(!baked)Object.assign(shader.uniforms,w.solar.uniforms)
  const varying='varying vec2 valleyShade;\n'
  const source=baked?'attribute vec2 roadShade;\n':solarGLSL
  shader.vertexShader=source+varying+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    valleyShade=${baked?'roadShade':'ridgeAt(cameraPosition+mvPosition.xyz*mat3(viewMatrix))'};
  `)
  shader.fragmentShader=varying+shader.fragmentShader.replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    reflectedLight.directDiffuse*=1.-.94*valleyShade.x;
    reflectedLight.directSpecular*=1.-.98*valleyShade.x;
    reflectedLight.indirectDiffuse*=1.-valleyShade.y*vec3(.39,.34,.27);
    reflectedLight.indirectSpecular*=1.-.37*valleyShade.y;
  `)
}
