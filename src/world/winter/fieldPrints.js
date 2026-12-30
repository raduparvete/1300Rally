import * as T from 'three'
import {stagePoint} from '../../stages.js'

// Tracks in the snow beyond the ploughed bank. The road keeps its own, tied
// to the distance along it. Out here a sheet of 51 metres repeats over the
// country, and each mark carries the number of the tile it belongs to, so an
// old mark never shows up again in the next field.
export const size=1024,cells=20
const reach=.155
const tileOf=(i,j)=>1+((i*13+j*47)%255+255)%255

export class FieldPrints{
  constructor(track){
    this.track=track
    const data=this.data=new Uint8Array(size*size*4)
    const map=this.map=new T.DataTexture(data,size,size)
    map.minFilter=map.magFilter=T.NearestFilter
    map.needsUpdate=true
    map.name='Tracks in the snow'
    // Until the first upload, and after a clear, the whole sheet is sent.
    this.whole=true
    map.onUpdate=()=>{this.whole=false}
    this.uniforms={fieldInk:{value:map},fieldMarks:{value:0}}
    this.last=[null,null,null,null]
    this.time=0
  }
  clear(){
    this.last.fill(null)
    if(!this.uniforms.fieldMarks.value)return
    this.data.fill(0)
    this.uniforms.fieldMarks.value=0
    this.map.clearUpdateRanges()
    this.whole=true
    this.map.needsUpdate=true
  }
  update(view){
    if(view.time<this.time-.02||this.run&&view.history!==this.run&&view.time<1)this.clear()
    this.time=view.time;this.run=view.history
    const edge=this.track.width/2+1.7
    for(let i=0;i<4;i++){
      const t=view.tyres[i],from=this.last[i]
      if(view.excursion||t.station==null||t.bare||t.normal<.07||!(Math.abs(t.across)>edge)){
        this.last[i]=null
        continue
      }
      const p=stagePoint(this.track,t.station,t.across)
      const length=from?Math.hypot(p.x-from.x,p.z-from.z):0
      if(from&&length<.03)continue
      this.last[i]={x:p.x,z:p.z}
      if(!from||length>4)continue
      const steps=Math.ceil(length*cells)
      for(let k=1;k<=steps;k++)this.press(from.x+(p.x-from.x)*k/steps,from.z+(p.z-from.z)*k/steps)
    }
  }
  press(x,z){
    const {data,map}=this,cx=x*cells-.5,cz=z*cells-.5,r=reach*cells
    for(let j=Math.ceil(cz-r);j<=cz+r;j++){
      let first=-1,count=0
      for(let i=Math.ceil(cx-r);i<=cx+r;i++){
        const deep=Math.min(1,(1-Math.hypot(i-cx,j-cz)/r)*2.1)
        if(deep<=0)continue
        const n=((j&size-1)*size+(i&size-1))*4,tile=tileOf(i>>10,j>>10)
        const old=data[n+1]===tile?data[n]:0
        if(data[n+1]!==tile||deep*255>old){data[n]=Math.max(old,Math.round(deep*255));data[n+1]=tile;data[n+3]=255}
        // One upload for each row, or two where the sheet starts again.
        if(first>=0&&n===first+count){count+=4;continue}
        if(first>=0&&!this.whole)map.addUpdateRange(first,count)
        first=n;count=4
      }
      if(first>=0&&!this.whole)map.addUpdateRange(first,count)
    }
    this.uniforms.fieldMarks.value=1
    map.needsUpdate=true
  }
  // How far the snow is pressed down here, from 0 to 1.
  at(x,z){
    const i=Math.floor(x*cells),j=Math.floor(z*cells),n=((j&size-1)*size+(i&size-1))*4
    return this.data[n+1]===tileOf(i>>10,j>>10)?this.data[n]/255:0
  }
  dispose(){this.map.dispose()}
}

export const fieldGLSL=/*glsl*/`
  uniform highp sampler2D fieldInk;
  uniform float fieldMarks;
  float markAt(ivec2 c){
    vec2 ink=texelFetch(fieldInk,c&${size-1},0).rg;
    ivec2 tile=c>>10;
    int name=1+((tile.x*13+tile.y*47)%255+255)%255;
    return abs(ink.g*255.-float(name))<.5?ink.r:0.;
  }
  // Depth of the print and which way its walls lean.
  vec3 pressedField(vec2 at){
    vec2 p=at*${cells}.-.5;
    ivec2 c=ivec2(floor(p));
    vec2 f=fract(p);
    float a=markAt(c),b=markAt(c+ivec2(1,0)),d=markAt(c+ivec2(0,1)),e=markAt(c+ivec2(1,1));
    return vec3(mix(mix(a,b,f.x),mix(d,e,f.x),f.y),mix(b-a,e-d,f.y),mix(d-a,e-b,f.x));
  }
`
