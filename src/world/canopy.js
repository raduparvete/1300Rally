import {whole} from '../steps.js'
import {shadeCliffs} from './cliffLight.js'
import {shadeWindow} from './shadow.js'
import * as T from 'three'
import {treeProfile} from './branches.js'
import {sunVector} from '../climate.js'
import {coverAt} from '../surface.js'
import {evergreen} from './conifers.js'

const measured=[
  [.31,.164],[.28,.19],[.31,.196],[.065,.219],[.32,.306],[.17,.264],
  [.26,.31],[.05,.462],[.16,.155],[.054,.185],[.37,.136],[.19,.364],[.31,.212],[.49,.084]
]

// Soft skylight occlusion and long, low sun shadows outside the car's
// detailed moving shadow map. Each crown projects onto the local slope.
// Storing occlusion (not colour) keeps the gravel, grass and foliage in
// agreement without dimming the Dacia's moving pools of headlight.
export const bakeCanopy=whole(canopySteps)
export function* canopySteps(w,beds){
  const sun=sunVector(w.track)
  const dx=-sun[0]/sun[1],dz=-sun[2]/sun[1]
  const trees=[]
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
  function include(x,z){
    left=Math.min(left,x);top=Math.min(top,z)
    right=Math.max(right,x);bottom=Math.max(bottom,z)
  }
  for(const list of beds.values())for(const t of list){
    trees.push(t)
    include(t.x,t.z)
  }
  const sites=w.buildings||[]
  for(const p of sites)include(p.x,p.z)
  if(!trees.length&&!sites.length)return
  const pad=64
  left=Math.floor(left)-pad;top=Math.floor(top)-pad
  const scale=Math.min(w.track.layby?3:1.75,4096/Math.max(right-left+pad,bottom-top+pad))
  const width=Math.ceil((right-left+pad)*scale),height=Math.ceil((bottom-top+pad)*scale)
  const data=new Uint8Array(width*height*2)
  // Soft ellipses with a solid core. Transmittances multiply in the
  // overlapping parts of the canopy, keeping small gaps open to the sky.
  function pool(x,z,radius,u,v,level,channel,core){
    if(radius<=0)return
    const a=scale*u,b=scale*v,r=radius*scale
    const cx=(x-left)*scale-.5+a*.5,cy=(z-top)*scale-.5+b*.5
    const sx=Math.abs(a)*.5+r,sy=Math.abs(b)*.5+r
    const minX=Math.max(0,Math.ceil(cx-sx)),maxX=Math.min(width-1,Math.floor(cx+sx))
    const minY=Math.max(0,Math.ceil(cy-sy)),maxY=Math.min(height-1,Math.floor(cy+sy))
    const length2=a*a+b*b
    const invR2=1/(r*r)
    const stretch=length2?(invR2-1/(r+.5*Math.sqrt(length2))**2)/length2:0
    const xx=invR2-stretch*a*a,yy=invR2-stretch*b*b,xy=-2*stretch*a*b
    const gain=1/(1-core)
    for(let i=minY;i<=maxY;i++){
      const dz=i-cy,line=dz*xy,base=dz*dz*yy
      let k=2*(i*width+minX)+channel
      for(let j=minX;j<=maxX;j++,k+=2){
        const dx=j-cx,q=base+dx*(line+dx*xx)
        if(q>=1)continue
        const ramp=Math.min(1,(1-q)*gain)
        data[k]+=Math.round((255-data[k])*level*ramp*ramp*(3-2*ramp))
      }
    }
  }
  for(const t of trees){
    yield
    const {x,z,h,width,kind}=t
    const [foot,spread]=kind===15?[.025,.62]:w.trees?.[kind]?measured[kind]:treeProfile[kind===14?7:kind]
    const radius=width*spread
    const brush=h<4,pine=evergreen(kind)
    pool(x,z,1.66*radius+.39,0,0,brush?.48:pine?.38:.47,0,0)
    if(!brush)pool(x,z,1.08+radius*.42,0,0,.61,0,0)
    const lift=h*(pine?.88:.81)
    // A hillside rising towards the shadow shortens its projected length.
    const delta=w.ground(x+dx*lift,z+dz*lift)-t.y
    const reach=lift/Math.min(1.95,Math.max(.69,1+delta/lift))
    const u=dx*reach,v=dz*reach,base=foot*(pine?.88:.85)
    if(!brush)pool(x,z,.44,u*base,v*base,.44,1,.62)
    const a=x+base*u,b=z+base*v
    pool(a,b,radius*(pine?.99:1.16)+.29,u*(.87-base),v*(.87-base),pine?.79:.86,1,.23)
    if(pine)pool(x+.64*u,z+.64*v,.54*radius+.19,.37*u,.37*v,.59,1,.14)
  }
  for(const p of w.rockFeet||[]){
    const k=Math.min(1,p.top/42)
    pool(p.x,p.z,6+12*k,0,0,.135+.13*k,0,.07)
  }
  // Foundations and eaves hold a softer patch than trunks. Larger roofs
  // are also visible from the opposite side of a sunlit valley.
  for(const {x,z,r} of sites){
    pool(x,z,r+2.7,0,0,.81,0,.17)
    pool(x,z,r*.84,dx*r,dz*r,.95,1,.54)
  }
  const frame=new T.Vector4(left,top,scale/width,scale/height)
  const map=new T.DataTexture(data,width,height,T.RGFormat)
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  map.name='Canopy • indirect and direct light loss'
  function sample(x,z,channel=0){
    // Same texel centres and linear interpolation as on the ground.
    // Point sampling produces flashes on a moving bonnet.
    const u=(x-left)*scale-.5,v=(z-top)*scale-.5,i=Math.floor(u),j=Math.floor(v)
    if(i<0||j<0||i>=width-1||j>=height-1)return 0
    const k=2*(i+width*j)+channel,n=k+width*2,a=u-i,b=v-j
    return ((1-b)*((1-a)*data[k]+a*data[k+2])+b*((1-a)*data[n]+a*data[n+2]))/255
  }
  // The trunk sits in the shade of its own tree. Tops catch direct light.
  const hill=new T.Vector2()
  for(const tree of trees){
    const ao=sample(tree.x,tree.z)
    const near=sample(tree.x,tree.z,1)
    if(w.scarp?.shade(tree.x,tree.y+tree.h*.68,tree.z))tree.pigment.multiplyScalar(.72)
    if(w.solar){
      w.solar.sample(tree.x,tree.y+.69*tree.h,tree.z,hill)
      tree.pigment.multiplyScalar(1-.27*hill.x-.14*hill.y)
      tree.trunk.multiplyScalar(1-.17*hill.x-.19*hill.y)
    }
    tree.trunk.multiplyScalar(1.16-.46*ao)
    tree.pigment.multiplyScalar(tree.h<4?1.19-.39*ao-.26*near:1.11-.12*ao)
  }
  return {map,frame,sample}
}

// Average a car-sized footprint. Sample cast shade one metre above the
// road by following the sun back to the ground. On High and Medium the
// moving shadow camera already resolves individual branches and poles.
export function bodyLight(w){
  const [dx,dy,dz]=sunVector(w.track),hill=new T.Vector2()
  function footprint(x,z,c){
    const sample=w.canopy?.sample
    if(!sample)return 0
    return .28*sample(x,z,c)+.18*(sample(x+.94,z,c)+sample(x-.94,z,c)+sample(x,z+.94,c)+sample(x,z-.94,c))
  }
  return ({x,y,z},out,detailed=true)=>{
    w.solar?.sample(x,y+.91,z,hill)
    const soft=footprint(x,z,0)
    const cast=footprint(x-dx/dy,z-dz/dy,1)
    const indirect=Math.min(.91,.57*soft+.22*cast+.35*hill.y+.12*hill.x)
    const direct=1-(1-.95*hill.x)*(1-cast*(detailed?.09:.91))
    return out.set(indirect,direct,.66*indirect)
  }
}

// Under a roof the lamps take over from the sky. A car gets the pools that
// lie on the road below it: the lanterns in the town gates as in the street
// map, the bulkheads of the rock tunnel as in road.js. Daylight from both
// ends of the bore mixes in, so the car takes a paler amber than the rock.
export function lampsOver(w){
  const {track}=w
  return ({x,z},s,d,out)=>{
    const roof=coverAt(track,s)
    if(roof&&w.canopy?.lit)return out.set(1,.6,.27).multiplyScalar(.72*roof*w.canopy.sample(x,z,2))
    if(!roof||!w.gorge&&!track.tunnels)return out.setScalar(0)
    const bore=track.tunnels?.reduce((a,b)=>Math.abs(2*s-a.from-a.to)<Math.abs(2*s-b.from-b.to)?a:b)
    const [a,b]=bore?[bore.from,bore.to]:track.gallery,count=bore?Math.round((b-a)/26):6
    const space=(b-a)/count,here=(s-a)/space-.5
    let light=0
    for(let i=0;i<count;i++){
      const across=(d-(i%2?-2.95:2.95))*.287,along=(here-i)*space*.306
      light+=2**-(across*across+along*along)
    }
    return out.set(.58,.41,.27).multiplyScalar(roof*light)
  }
}

// Only affect the source with the corresponding obstruction. In
// particular, leave lamp emissives and the local reflection probe alone.
export function shadeBody(shader,light){
  shader.uniforms.bodyShade=light
  shader.fragmentShader='uniform vec3 bodyShade;\n'+shader.fragmentShader.replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    reflectedLight.indirectDiffuse*=1.-bodyShade.x*vec3(1.,.92,.8);
    reflectedLight.indirectSpecular*=1.-bodyShade.z;
    reflectedLight.directDiffuse*=1.-bodyShade.y;
    reflectedLight.directSpecular*=1.-bodyShade.y;
    #ifdef USE_CLEARCOAT
      clearcoatSpecularDirect*=1.-bodyShade.y;
      clearcoatSpecularIndirect*=1.-bodyShade.z;
    #endif
  `)
}

export function shadeCanopy(shader,w,gain=1){
  if(!w.canopy)return
  shadeWindow(shader,w)
  shader.uniforms.canopyCover={value:w.canopy.map}
  shader.uniforms.canopyFrame={value:w.canopy.frame}
  shader.fragmentShader=`
    uniform sampler2D canopyCover;
    uniform vec4 canopyFrame;
  `+shader.fragmentShader.replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    vec3 inWood=cameraPosition-vViewPosition*mat3(viewMatrix);
    vec2 forestUV=(inWood.xz-canopyFrame.xy)*canopyFrame.zw;
    vec4 canopyHere=texture2D(canopyCover,forestUV);
    vec2 loss=canopyHere.rg*${gain.toFixed(3)};
    float longShade=1.;
    #ifdef USE_SHADOWMAP
      longShade=smoothstep(29.,61.,length(vViewPosition));
      #ifdef STAGE_SHADOW
        longShade=1.-nearShade(vDirectionalShadowCoord[0])*(1.-longShade);
      #endif
    #endif
    reflectedLight.indirectDiffuse*=1.-loss.r*vec3(.67,.61,.52);
    reflectedLight.indirectSpecular*=1.-loss.r*.44;
    reflectedLight.directDiffuse*=1.-.86*loss.g*longShade;
    reflectedLight.directSpecular*=1.-.92*loss.g*longShade;
    ${w.canopy.lit?`// Pools of light under the street lamps.
    reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.60,.27)*canopyHere.b*.72;`:''}
  `)
  shadeCliffs(shader,w)
}
