import * as T from 'three'
import {Instances,clamp,color,mix,noise,point,random,smooth,TAU} from '../core.js'
import {plantBatch} from '../plantVisibility.js'
import {receiveLamps} from '../lamps.js'
import {shadeCanopy} from '../canopy.js'
import {fieldShader} from '../pasture.js'
import {weatherField} from '../highlands.js'
import {gustField} from '../slipstream.js'
import {worn} from './sites.js'

// The plateau is grazed and windswept. Its grass is a low, dense mat, a hand
// high at most, with stiffer tussocks of matgrass in it. Every tuft is a
// small rosette whose blades lean outward from one root. From the driver's
// seat it is a round cushion and never a strip of card.
function bed(seed,tufts,reach,wide,rows){
  const r=random(seed),pos=[],uv=[],cell=[],idx=[]
  for(let i=0;i<tufts;i++){
    const a=TAU*(i*.618+.1*r()),d=reach*Math.sqrt((i+r())/tufts),x=Math.sin(a)*d,z=Math.cos(a)*d
    const first=r()*TAU,size=wide*(.72+.5*r()),h=(.66+.5*r())*(1-.25*(d/reach)**2),row=rows[Math.floor(rows.length*r())],tone=.84+.34*r()
    for(let n=0;n<3;n++){
      const turn=first+n*TAU/3+(r()-.5)*.5,half=size*(.40+.16*r()),ox=Math.sin(turn),oz=Math.cos(turn),k=pos.length/3
      const cx=oz*half,cz=-ox*half,foot=size*.10,out=size*(.24+.20*r()),high=h*(.82+.3*r())
      const pick=[Math.floor(r()*4),row,tone*(.92+.16*r())],flip=r()<.5
      pos.push(x+ox*foot-cx,-.05,z+oz*foot-cz,x+ox*foot+cx,-.05,z+oz*foot+cz,x+ox*out-cx*1.15,high,z+oz*out-cz*1.15,x+ox*out+cx*1.15,high,z+oz*out+cz*1.15)
      for(const [u,v] of [[.02,.0],[.98,.0],[.02,.86],[.98,.86]]){uv.push(flip?1-u:u,v);cell.push(...pick)}
      idx.push(k,k+1,k+2,k+2,k+1,k+3)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('cell',new T.Float32BufferAttribute(cell,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(pos.map((v,i)=>i%3===1?1:0),3))
  g.setIndex(idx)
  return g
}

function sward(w){
  const map=w.texture('/ground/verge.ktx2')
  map.anisotropy=4
  const m=new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.2,alphaToCoverage:true})
  m.onBeforeCompile=shader=>{
    receiveLamps(shader,w,1.1)
    shadeCanopy(shader,w,.87)
    Object.assign(shader.uniforms,w.wake.uniforms,{heathNoise:{value:weatherField(w)}})
    shader.vertexShader=fieldShader.replace(',localLand','')+`
      ${gustField}
      attribute vec3 cell;
      uniform vec4 shadowSun;
      varying vec3 tone;
      varying float shine,flat01,rise;
    `+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vMapUv=.25*(vec2(cell.x,3.-cell.y)+vMapUv);
    `).replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 anchor=instanceMatrix[3].xyz;
      // The same patches of moist and bleached grass as on the ground below.
      vec2 field=(instanceMatrix*vec4(position.x,0.,position.z,1.)).xz;
      float broad=pastureNoise(field*.0125+3.7);
      float fold=pastureNoise(field*.047+broad*1.4);
      float tuft=pastureNoise(field*.33+fold*1.7);
      float dry=smoothstep(.40,.78,.36*broad+.34*fold+.22*tuft+.16*(cell.z-.5)-.02);
      tone=mix(vec3(.118,.150,.052),vec3(.300,.258,.128),dry*.86)*(.74+.42*tuft)*cell.z;
      rise=position.y;
      if(position.y>.01){
        float tall=length(instanceMatrix[1].xyz);
        float k=1.3*windPhase+dot(field,vec2(.71,.34));
        vec2 bend=vec2(.22,.07)*(.45+.55*sin(k)+.25*sin(k*2.7+position.x*9.))*min(1.7,.42+.21*windForce);
        if(wakeCount>0)bend+=passingWind(anchor)*.8;
        transformed.xz+=windLocal(bend)*tall*position.y;
        transformed.y*=1.-.4*dot(bend,bend);
      }
      vec3 eye=normalize(anchor-plantView.xyz);
      // From straight above, only the ground shows.
      flat01=1.-smoothstep(.55,.9,abs(eye.y));
      float through=max(0.,dot(eye,shadowSun.xyz));
      shine=position.y*through*through*shadowSun.w;
    `)
    shader.fragmentShader='varying vec3 tone; varying float shine,flat01,rise;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        float lum=dot(diffuseColor.rgb,vec3(.25,.62,.13));
        diffuseColor.a*=flat01*(1.+1.1*smoothstep(4.,34.,length(vViewPosition)));
        diffuseColor.rgb=tone*mix(1.,clamp(lum*6.2,.55,1.9),.72)*mix(.80,1.26,smoothstep(0.,.8,rise));
      `)
      .replace('#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
      `)
      .replace('#include <opaque_fragment>',`
        outgoingLight+=reflectedLight.directDiffuse*shine*vec3(.95,.80,.36);
        #include <opaque_fragment>
      `)
  }
  m.customProgramCacheKey=()=>'plateau-turf'
  return m
}

// Low flowers of the high pastures: a few in every bed, each a small disc.
function heads(){
  const r=random(43),pos=[],col=[],idx=[]
  for(let i=0;i<9;i++){
    const a=TAU*r(),d=.7*Math.sqrt(r()),x=Math.sin(a)*d,z=Math.cos(a)*d,h=.5+.5*r(),k=pos.length/3,s=.009+.007*r()
    pos.push(x,h+.06,z);col.push(.85,.62,.2)
    for(let j=0;j<6;j++){const q=j/6*TAU;pos.push(x+Math.sin(q)*s,h+.03*(j%2),z+Math.cos(q)*s);col.push(1,1,1)}
    for(let j=0;j<6;j++)idx.push(k,k+1+j,k+1+(j+1)%6)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3))
  g.setIndex(idx);g.computeVertexNormals()
  return g
}

// The noise of the ground shader, read on this side: where frost has opened
// the turf and stones lie bare. See plateau.js.
export function openGround(w){
  const {data}=weatherField(w).image
  const field=(x,z)=>{
    const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,a=u*u*(3-2*u),b=v*v*(3-2*v),at=(p,q)=>data[(q&255)*256+(p&255)]
    return (mix(at(i,j),at(i+1,j),a)*(1-b)+mix(at(i,j+1),at(i+1,j+1),a)*b)/255
  }
  return (x,z,h)=>{
    const broad=field(x*.0125+3.7,z*.0125+3.7),fold=field(x*.047+broad*1.4,z*.047+broad*1.4)
    const tuft=field(x*.33+fold*1.7,z*.33+fold*1.7),speck=field(x*2.1+tuft,z*2.1+tuft)
    return smooth(.57,.72,.30*fold+.27*tuft+.25*speck+.20*broad+.13*smooth(60,310,h))
  }
}

export function* plateauTurf(w){
  const {track}=w,r=random(58123),half=track.width*.5,bare=openGround(w)
  const low=plantBatch(w,bed(11,11,.62,.22,[0,0,0,1]),sward(w),62,24)
  const stiff=plantBatch(w,bed(29,3,.12,.30,[1,2,2]),sward(w),74,30)
  const bloom=plantBatch(w,heads(),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),24,24)
  const petals=[0xf4dc5a,0xf2f0e6,0xe9c23f,0xa58ad0,0xf0c9d6].map(c=>color(c))
  // How far out from the edge of the road, and how far apart along it.
  const rows=[[.42,.6],[1,.66],[1.7,.74],[2.5,.84],[3.5,.96],[4.6,1.06],[5.8,1.18],[7.1,1.32],[8.6,1.5],[10.4,1.72],[12.5,2],[15,2.4],[18,2.9],[21.6,3.6]]
  for(let s=-58;s<track.length+70;s+=6){
    yield
    for(const side of [-1,1])for(const [out,step] of rows)for(let a=s;a<s+6;a+=step){
      const p=track.sample(a),d=half+out+(r()-.5)*step*.9+.22*noise(a*.31,side*9)
      if(d<half+.3)continue
      const q=point(p,side*d,0,(r()-.5)*step),open=w.trails.bare(q.x,q.z)
      if(open>.90)continue
      const patch=.55*noise(q.x*.33,q.z*.33)+.45*noise(q.x*.071,q.z*.071)
      // Frost scars and the gritty edge of the road stay thin.
      const h=w.ground(q.x,q.z),stony=bare(q.x,q.z,h)
      if(patch<.06+.17*r()+.30*open+.09*(1-smooth(.3,1.4,d-half))+.55*stony*(.55+.45*r()))continue
      const slope=Math.hypot(w.ground(q.x+.5,q.z)-w.ground(q.x-.5,q.z),w.ground(q.x,q.z+.5)-w.ground(q.x,q.z-.5))
      if(slope>.8||w.nearest(q.x,q.z).d<half+.3)continue
      const high=clamp((h-90)/220),tall=mix(.17,.115,high)*(.60+.72*patch)*(.78+.44*r())*(1-.35*stony)*(1-.4*smooth(.4,.8,slope))
      const wide=(.86+.4*r())*(1+.25*smooth(6,16,d-half))
      low.add(q.x,h-.012,q.z,0,r()*TAU,0,wide,tall,wide,color(0xffffff,.84+.32*r()),.45)
      if(r()<.05+.34*smooth(.48,.68,patch)){
        const e=.8+.9*r(),x=q.x+(r()-.5)*.8,z=q.z+(r()-.5)*.8
        stiff.add(x,w.ground(x,z)-.02,z,0,r()*TAU,0,e,(.17+.17*r())*(1-.35*high),e,color(0xf4ecca,.80+.34*r()),.2)
      }
      if(r()<.06&&d<half+9)bloom.add(q.x,h,q.z,0,r()*TAU,0,1,tall*.8,1,petals[Math.floor(noise(q.x*.02,q.z*.02)*3.2+r()*1.7)%5],.4)
    }
  }
  low.finish(null);stiff.finish(null);bloom.finish(null)
  yield
  yield* looseStones(w,bare)
}

// Chips and cobbles of pale conglomerate, split flat by the frost.
function chip(seed){
  const base=new T.IcosahedronGeometry(1,1),r=random(seed),at=base.attributes.position,moved=new Map()
  const cuts=Array.from({length:7},()=>{const a=r()*TAU,y=(r()-.5)*1.7,q=Math.sqrt(Math.max(0,1-y*y*.3));return [Math.sin(a)*q,y,Math.cos(a)*q,.60+.28*r()]})
  for(let i=0;i<at.count;i++){
    let x=at.getX(i),y=at.getY(i),z=at.getZ(i)
    const key=[x,y,z].map(v=>v.toFixed(3)).join()
    if(!moved.has(key)){
      for(const [a,b,c,d] of cuts){const l=Math.hypot(a,b,c),over=(x*a+y*b+z*c)/l-d;if(over>0){x-=a/l*over;y-=b/l*over;z-=c/l*over}}
      const k=.90+.2*r();moved.set(key,[x*k,y*k*.62,z*k])
    }
    at.setXYZ(i,...moved.get(key))
  }
  base.computeVertexNormals()
  return base
}
function* looseStones(w,bare){
  const {track}=w,r=random(7741),half=track.width*.5,field=weatherField(w)
  const stone=()=>{
    const mat=new T.MeshLambertMaterial({color:0xffffff})
    mat.onBeforeCompile=shader=>{
      receiveLamps(shader,w,1)
      shadeCanopy(shader,w,.85)
      shader.uniforms.crust={value:field}
      shader.vertexShader='varying vec3 onStone;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        onStone=mat3(instanceMatrix)*position+fract(instanceMatrix[3].xyz*.37)*50.;`)
      shader.fragmentShader='varying vec3 onStone;uniform sampler2D crust;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float grain=.5*texture2D(crust,(onStone.xz+onStone.y*.7)*.16).r+.5*texture2D(crust,(onStone.xy-onStone.z*.6)*.43).r;
        diffuseColor.rgb*=.62+.76*grain;`)
    }
    mat.customProgramCacheKey=()=>'plateau-stones'
    return mat
  }
  // Every shape of one size shares a material and with it one distance.
  const several=(seeds,range,size,cast)=>{
    const first=plantBatch(w,chip(seeds[0]),stone(),range,size,{cast})
    return [first,...seeds.slice(1).map(k=>new Instances(w,chip(k),first.m,range,size,cast))]
  }
  const small=several([61,62,63],34,24,false),large=several([64,65],95,48,true)
  const tones=[0xa9a394,0x9c9484,0xb7b2a6,0x8d8678,0xa3937a].map(c=>color(c))
  const lay=(x,z,size,set)=>{
    if(w.nearest(x,z).d<half+.28+size||w.valley?.kept(x,z,0))return
    const flat=.7+.5*r()
    set[Math.floor(r()*set.length)].add(x,w.ground(x,z)+size*.12*flat,z,(r()-.5)*.5,r()*TAU,(r()-.5)*.5,size*(.8+.5*r()),size*flat,size*(.7+.4*r()),tones[Math.floor(r()*tones.length)].clone().multiplyScalar(.82+.36*r()),.3)
  }
  // How stony a place is: worn ground and frost scars full of chips, the
  // turf with a stone here and there, banks with what has rolled down.
  const place=(x,z,share)=>{
    const h=w.ground(x,z),open=w.trails.bare(x,z),slope=Math.hypot(w.ground(x+.6,z)-h,w.ground(x,z+.6)-h)/.6
    const stony=Math.max(.72*open,bare(x,z,h),.62*smooth(.38,.8,slope)),drift=noise(x*.41,z*.43)
    if(r()>share*(.05+1.25*stony*drift))return
    lay(x,z,.018+.05*r()**2.2,small)
    if(r()<.5)lay(x+(r()-.5)*.5,z+(r()-.5)*.5,.014+.03*r(),small)
    if(r()<.085*(.4+stony))lay(x+(r()-.5)*.8,z+(r()-.5)*.8,.07+.15*r()**2,large)
  }
  for(let s=-58;s<track.length+70;s+=6){
    yield
    for(const side of [-1,1])for(const [out,n] of [[1,15],[2.4,14],[4.4,13],[7,11],[10.5,9],[15,7]])for(let i=0;i<n;i++){
      const q=point(track.sample(s+6*r()),side*(half+out*(.62+.8*r())),0)
      place(q.x,q.z,1)
    }
  }
  for(const [x,z,reach] of worn){
    yield
    for(let i=0;i<reach*reach*2.6;i++){const a=TAU*r(),d=reach*Math.sqrt(r());place(x+Math.sin(a)*d,z+Math.cos(a)*d,.8)}
  }
  for(const b of [...small,...large])b.finish(null)
}
