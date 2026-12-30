import * as T from 'three'
import {sunVector} from '../../climate.js'
import {clamp,mix,smooth} from '../core.js'
import {within} from './town.js'

// How much sky and sun the houses take from the ground around them, baked
// once from the heights of their roofs. Red is the loss of sky, green the
// loss of sun beyond the shadow map, blue the pools of the street lamps and
// alpha the height of the walls around, so that shade lifts towards the eaves.
const box=[-1010,-1600,790,-330],pitch=1.6
export function* bakeStreets(w,solids=[],lamps=[]){
  const [x0,z0,x1,z1]=box,nx=Math.ceil((x1-x0)/pitch),nz=Math.ceil((z1-z0)/pitch)
  const roof=new Float32Array(nx*nz).fill(-1e4),data=new Uint8Array(nx*nz*4)
  // The lie of the land on a coarse grid is close enough for the horizon.
  const mesh=8,gx=Math.ceil((x1-x0)/mesh)+2,gz=Math.ceil((z1-z0)/mesh)+2,land=new Float32Array(gx*gz)
  for(let j=0;j<gz;j++,yield)for(let i=0;i<gx;i++)land[i+j*gx]=w.survey(x0+i*mesh,z0+j*mesh)
  const ground=(x,z)=>{
    const u=clamp((x-x0)/mesh,0,gx-1.001),v=clamp((z-z0)/mesh,0,gz-1.001),i=Math.floor(u),j=Math.floor(v),k=i+j*gx
    return mix(mix(land[k],land[k+1],u-i),mix(land[k+gx],land[k+gx+1],u-i),v-j)
  }
  const raise=(ring,x,z,r,top)=>{
    const i0=Math.max(0,Math.floor((x-r-x0)/pitch)),i1=Math.min(nx-1,Math.ceil((x+r-x0)/pitch))
    const j0=Math.max(0,Math.floor((z-r-z0)/pitch)),j1=Math.min(nz-1,Math.ceil((z+r-z0)/pitch))
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const px=x0+(i+.5)*pitch,pz=z0+(j+.5)*pitch
      if(!within(ring,px,pz))continue
      const y=typeof top==='function'?top(px,pz):top,k=i+j*nx
      if(y>roof[k])roof[k]=y
    }
  }
  for(const site of w.houses){
    yield
    raise(site.b.ring,site.b.x,site.b.z,site.b.r,site.eave+.4*(site.ridge-site.eave))
  }
  for(const o of solids)raise(o.ring,o.x,o.z,o.r,o.top)
  // Mark the streets that are seen up close.
  const near=new Uint8Array(nx*nz),reach=Math.ceil(105/pitch)
  for(let s=-60;s<=w.track.length+330;s+=24){
    yield
    const p=w.track.sample(s),ci=Math.round((p.x-x0)/pitch),cj=Math.round((p.z-z0)/pitch)
    for(let j=Math.max(0,cj-reach);j<=Math.min(nz-1,cj+reach);j++)for(let i=Math.max(0,ci-reach);i<=Math.min(nx-1,ci+reach);i++)
      if((i-ci)**2+(j-cj)**2<reach*reach)near[i+j*nx]=1
  }
  const sun=sunVector(w.track),flat=Math.hypot(sun[0],sun[2]),climb=sun[1]/flat,sx=sun[0]/flat,sz=sun[2]/flat
  // The roofs once more with a wide empty rim, so that a look in any
  // direction is a plain step through the grid. Ten rays go up to the sky.
  const rim=Math.ceil(64/pitch)+1,wide=nx+2*rim,high=new Float32Array(wide*(nz+2*rim)).fill(-1e4)
  for(let j=0;j<nz;j++)high.set(roof.subarray(j*nx,(j+1)*nx),rim+(j+rim)*wide)
  const steps=[],ends=[],far=[1.7,3.2,5.2,8,12,18,27,40],rays=10
  const look=(x,z,d)=>{steps.push(Math.round(x*d/pitch)+Math.round(z*d/pitch)*wide);ends.push(d)}
  for(let a=0;a<rays;a++){
    const t=a/rays*Math.PI*2+.2
    for(const d of far)look(Math.cos(t),Math.sin(t),d)
  }
  for(let d=2;d<64;d+=d<20?1.7:3.4)look(sx,sz,d)
  const step=Int32Array.from(steps),end=Float64Array.from(ends)
  for(let j=0;j<nz;j++,yield)for(let i=0;i<nx;i++){
    const k=i+j*nx,here=i+rim+(j+rim)*wide
    if(!near[k]){data[4*k]=34;data[4*k+3]=80;continue}
    const g=ground(x0+(i+.5)*pitch,z0+(j+.5)*pitch)+.4,inside=roof[k]>g
    let open=0,wall=0,shade=0,n=0
    for(let ray=0;ray<rays;ray++){
      let t=0
      for(const stop=n+far.length;n<stop;n++){
        const y=high[here+step[n]]-g
        if(y>0){t=Math.max(t,y/end[n]);if(end[n]<20)wall=Math.max(wall,y)}
      }
      open+=1/(1+t*t)
    }
    for(;n<step.length&&shade<1;n++){
      const y=high[here+step[n]]-g-end[n]*climb
      if(y>-.6)shade=Math.max(shade,smooth(-.6,1.4,y))
    }
    data[4*k]=Math.round(255*clamp(1-open/rays)*(inside?.7:1))
    data[4*k+1]=Math.round(255*shade)
    data[4*k+3]=Math.round(255*clamp(wall/25))
  }
  // Under a house the map has no meaning. Carry the values beside its walls
  // inwards, so that the filter at a wall stays clean.
  for(let pass=0;pass<2;pass++)for(let j=1;j<nz-1;j++,yield)for(let i=1;i<nx-1;i++){
    const k=i+j*nx
    if(!near[k]||roof[k]<-1e3)continue
    let n=0,sum=0,cast=0
    for(const m of [k-1,k+1,k-nx,k+nx])if(roof[m]<-1e3||pass){n++;sum+=data[4*m];cast+=data[4*m+1]}
    if(n){data[4*k]=sum/n;data[4*k+1]=cast/n}
  }
  for(const {x,z,power=1,reach:r=9} of lamps){
    const i0=Math.max(0,Math.floor((x-r-x0)/pitch)),i1=Math.min(nx-1,Math.ceil((x+r-x0)/pitch))
    const j0=Math.max(0,Math.floor((z-r-z0)/pitch)),j1=Math.min(nz-1,Math.ceil((z+r-z0)/pitch))
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const d=Math.hypot(x0+(i+.5)*pitch-x,z0+(j+.5)*pitch-z)
      if(d>=r)continue
      const k=4*(i+j*nx)+2,light=power*(1-d/r)**2/(1+.09*d*d)
      data[k]=Math.min(255,data[k]+Math.round(230*light))
    }
  }
  const map=new T.DataTexture(data,nx,nz,T.RGBAFormat)
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  map.name='Town • sky, sun and lamps in the streets'
  const frame=new T.Vector4(x0,z0,1/(nx*pitch),1/(nz*pitch))
  function sample(x,z,channel=0){
    const u=(x-x0)/pitch-.5,v=(z-z0)/pitch-.5,i=Math.floor(u),j=Math.floor(v)
    if(i<0||j<0||i>=nx-1||j>=nz-1)return 0
    const k=4*(i+j*nx)+channel,n=k+4*nx,a=u-i,b=v-j
    return ((1-b)*((1-a)*data[k]+a*data[k+4])+b*((1-a)*data[n]+a*data[n+4]))/255
  }
  w.canopy={map,frame,sample,lit:true}
  return w.canopy
}

// Warm light from the street lamps on whatever stands or lies below them.
export const lampLight=/*glsl*/`
  vec4 streetHere=vec4(0.);
  vec2 streetUV=(streetAt-streetFrame.xy)*streetFrame.zw;
  if(min(min(streetUV.x,streetUV.y),min(1.-streetUV.x,1.-streetUV.y))>0.)streetHere=texture2D(streetMap,streetUV);
`
export function streetUniforms(shader,w){
  if(!w.canopy)return false
  shader.uniforms.streetMap={value:w.canopy.map}
  shader.uniforms.streetFrame={value:w.canopy.frame}
  return true
}
