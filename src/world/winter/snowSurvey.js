import {snowAt,bankHeight,newSnow} from '../../snow.js'
import {liaisonLength} from '../../liaison.js'
import {surfaceKind} from '../../surfaces.js'
import {clamp,mix,smooth} from '../core.js'

// The snow the tyres feel, sampled for the shader. Each page holds 250 m
// of road with a few rows to spare at both ends, so mipmaps never bleed
// from one page into the next. A second layer carries mud, the wheel tracks
// and the height of the lying snow.
export const lanes=48,reach=3.3,perMetre=4
const rows=1024,advance=1000,spare=12
const maps=new WeakMap()

export function snowSurvey(track){
  if(maps.has(track))return maps.get(track)
  const from=-liaisonLength-2,length=track.length+2*liaisonLength+4
  const pages=Math.ceil(length*perMetre/advance)
  const bytes=new Uint8Array(lanes*rows*4*pages*2),c=newSnow()
  for(let page=0;page<pages;page++)for(let row=0;row<rows;row++){
    const s=from+(page*advance+row-spare)/perMetre
    for(let i=0;i<lanes;i++){
      const d=(i/(lanes-1)*2-1)*reach
      snowAt(track,s,d,c)
      const k=4*(i+lanes*(row+rows*page)),m=k+4*lanes*rows*pages
      bytes[k]=Math.round(255*c.packed);bytes[k+1]=Math.round(255*c.loose)
      bytes[k+2]=Math.round(255*c.slush);bytes[k+3]=Math.round(255*c.ice)
      bytes[m]=Math.round(255*c.mud);bytes[m+1]=Math.round(255*clamp(c.wear))
      bytes[m+2]=Math.round(255*clamp(c.level/.32))
      bytes[m+3]=Math.round(255*clamp(bankHeight(track,s,d)/.5))
    }
  }
  const field={bytes,pages,rows,from}
  maps.set(track,field)
  return field
}
// The same filtering as snowGLSL below, for tests and offline tools.
export function readSnow(field,s,d,out={}){
  const at=(s-field.from)*perMetre,page=clamp(Math.floor(at/advance),0,field.pages-1)
  const v=clamp(at-page*advance+spare,0,rows-1.001),u=clamp((d/reach+1)/2)*(lanes-1)
  const i=Math.min(Math.floor(u),lanes-2),j=Math.floor(v)
  const get=(layer,c)=>{
    const k=4*(i+lanes*(j+rows*(page+layer*field.pages)))+c,n=k+4*lanes
    const b=field.bytes
    return mix(mix(b[k],b[k+4],u-i),mix(b[n],b[n+4],u-i),v-j)/255
  }
  out.packed=get(0,0);out.loose=get(0,1);out.slush=get(0,2);out.ice=get(0,3)
  out.mud=get(1,0);out.wear=get(1,1);out.level=get(1,2)*.32;out.bank=get(1,3)*.5
  return out
}
export const surveyGLSL=pages=>/*glsl*/`
  uniform highp sampler2DArray snowBeds;
  // The last result is the wear of the ground around, for spray and dirt.
  void snowBed(vec2 ground,out vec4 shares,out vec4 shape,out float around){
    float at=(ground.y+${(liaisonLength+2).toFixed(1)})*${perMetre.toFixed(1)};
    float page=clamp(floor(at/${advance.toFixed(1)}),0.,${(pages-1).toFixed(1)});
    vec2 uv=vec2((clamp(ground.x/${reach.toFixed(2)},-1.,1.)*.5+.5)*${(lanes-1).toFixed(1)}+.5,at-page*${advance.toFixed(1)}+${(spare+.5).toFixed(1)});
    vec2 unit=vec2(${(1/lanes).toFixed(8)},${(1/rows).toFixed(8)});
    vec2 across=vec2(dFdx(ground.x),dFdy(ground.x))*${((lanes-1)/(2*reach)).toFixed(5)};
    vec2 along=vec2(dFdx(ground.y),dFdy(ground.y))*${perMetre.toFixed(1)};
    vec2 du=vec2(across.x,along.x)*unit,dv=vec2(across.y,along.y)*unit;
    shares=textureGrad(snowBeds,vec3(uv*unit,page),du,dv);
    shape=textureGrad(snowBeds,vec3(uv*unit,page+${pages.toFixed(1)}),du,dv);
    around=textureLod(snowBeds,vec3(uv*unit,page+${pages.toFixed(1)}),max(2.4,.5*log2(max(1e-9,max(dot(across,across),dot(along,along)))))).g;
  }
`

// Which stones lie under the snow. Neighbouring streets meet over a car's
// length, so the change is a ragged edge and not a line.
const kinds={asphalt:0,setts:1,cobbles:2,gravel:3}
export function paving(track,s,out=[0,0,0,0]){
  out[0]=out[1]=out[2]=out[3]=0
  const a=kinds[surfaceKind(track,s-1.6)],b=kinds[surfaceKind(track,s+1.6)]
  if(a===b)out[a]=1
  else{
    const edge=track.sections.find(p=>p[0]>s-1.6&&p[0]<=s+1.6)?.[0]??s
    const t=smooth(-1.6,1.6,s-edge)
    out[a]+=1-t;out[b]+=t
  }
  return out
}
