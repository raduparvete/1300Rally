import * as T from 'three'
import {clamp,geometry,point,random,smooth} from '../core.js'
import {masonry,paleMasonry,stoneBatch} from '../masonry.js'
import {receiveLamps} from '../lamps.js'
import {weatherField} from '../highlands.js'
import {sunVector} from '../../climate.js'
import {reflectionLayer} from '../probe.js'
import {crestOver,terrace} from './sites.js'

// Barajul Vidraru: a double-curved arch of concrete, 166 m high and 305 m
// along the crest, 6 m thick at the top and 25 m at the bottom. Modelled
// from its published size and the mapped line of the crest.
const damHeight=166
const walkways=[37,75,113]
const face=h=>3+9.6*smooth(52,damHeight,h)-2.1*Math.sin(Math.PI*clamp(h/92))
const back=h=>-3-9.4*Math.pow(clamp(h/damHeight),.85)

function concreteFace(w){
  const mat=new T.MeshStandardMaterial({
    side:T.DoubleSide,vertexColors:true,roughness:.93,
    map:w.texture('/ground/concrete_layers_diff.ktx2'),
    normalMap:w.texture('/ground/concrete_layers_nor_gl.ktx2',true),normalScale:new T.Vector2(.5,.5)
  })
  mat.onBeforeCompile=shader=>{
    receiveLamps(shader,w,1.1)
    // Baked sun and open sky, each on its own kind of light.
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','').replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      reflectedLight.directDiffuse*=vColor.r;
      reflectedLight.directSpecular*=vColor.r;
      reflectedLight.indirectDiffuse*=1.7*vColor.g;
    `)
    shader.uniforms.grime={value:weatherField(w)}
    shader.fragmentShader=`uniform sampler2D grime;
      float dirt(vec2 p){return texture2D(grime,p/256.).r;}
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      // Metres along the crest and metres below it.
      vec2 spot=vMapUv/.17;
      vec3 close=texture2D(map,vMapUv).rgb,wide=texture2D(map,vMapUv*.23+.37).rgb;
      vec3 stone=mix(close,wide,.55);
      float grey=dot(stone,vec3(.3,.59,.11));
      stone=mix(stone,vec3(grey),.62)*vec3(1.05,1.03,.975);
      // Blocks 13.6 m wide were poured in lifts of 2 m.
      float block=floor(spot.x/13.6),lift=floor(spot.y/2.05);
      float batch_=fract(sin(block*12.9898+lift*78.233)*43758.5453),tower=fract(sin(block*39.425)*24634.6345);
      stone*=.86+.09*batch_+.13*tower+.34*(dirt(spot*vec2(.055,.04))-.5);
      float px=fwidth(spot.x)*.75+.004,py=fwidth(spot.y)*.75+.004;
      float seam=(.5-abs(fract(spot.x/13.6)-.5))*13.6,course=(.5-abs(fract(spot.y/2.05)-.5))*2.05;
      stone*=1.-.55*(1.-smoothstep(.035,.035+px,seam))*min(1.,.12/px);
      stone*=1.-.27*(1.-smoothstep(.014,.014+py,course))*min(1.,.05/py);
      // Water runs down from the crest and from every walkway.
      float since=spot.y;
      ${walkways.map(h=>`if(spot.y>${h}.)since=min(since,spot.y-${h}.);`).join('\n      ')}
      float run=.55*dirt(vec2(spot.x*.83,spot.y*.028)+7.)+.45*dirt(vec2(spot.x*2.9,spot.y*.07)+31.);
      float leak=.5+.5*dirt(vec2(spot.x*.21,since*.01)+90.);
      float stain=smoothstep(.40,.80,run)*(.25+.75*exp(-since/(9.+22.*leak)));
      stone*=1.-.52*stain;
      stone=mix(stone,vec3(.60,.59,.55),.38*smoothstep(.66,.88,dirt(vec2(spot.x*1.31,spot.y*.05)+140.))*exp(-since/30.));
      // Moss low down, where the gorge stays damp.
      stone=mix(stone,vec3(.085,.10,.052),.5*smoothstep(95.,165.,spot.y+34.*(dirt(spot*.12)-.5)));
      diffuseColor.rgb*=stone*1.18;
    `)
  }
  return mat
}

// 0 in the shadow of the valley walls or of the dam itself, 1 in the sun.
function sunOn(w){
  const [x,y,z]=sunVector(w.track),l=Math.hypot(x,y,z),{dam}=w.track,crest=dam.water+4.5
  return p=>{
    let open=1
    for(let t=5;t<620;t*=1.14){
      const u=p.x+x/l*t,v=p.z+z/l*t,h=p.y+y/l*t
      open=Math.min(open,clamp(.5+(h-w.ground(u,v))/(2+t*.012)))
      if(h<crest&&t>12){
        const r=Math.hypot(u-dam.x,v-dam.z)-dam.radius
        if(v<dam.z+40&&r>-3)open=Math.min(open,clamp(.5+(h-crest)/2))
      }
      if(open<=0||h>420)break
    }
    return open
  }
}

function* shell(w){
  const {track}=w,{dam}=track,from=dam.from-3,to=dam.to+3
  const columns=Math.ceil((to-from)/2.4),P=(s,d,y)=>point(track.sample(s),d,y),lit=sunOn(w)
  for(const [side,offset] of [[1,face],[-1,back]]){
    const pos=[],idx=[],col=[],uv=[],rows=side>0?58:4
    for(let i=0;i<=columns;i++){
      if(i%8===0)yield
      const s=from+(to-from)*i/columns
      // Go down until the face is inside the rock.
      let deep=9
      if(side>0)for(;deep<damHeight+12;deep+=3){const q=P(s,offset(deep),-deep);if(w.ground(q.x,q.z)>q.y+2.5)break}
      deep=Math.min(deep,damHeight+4)
      for(let j=0;j<=rows;j++){
        const h=.72+(deep-.72)*j/rows,p=P(s,offset(h),-h)
        const sun=side>0?lit(p):1,sky=1-.42*smooth(0,damHeight,h)
        pos.push(p.x,p.y,p.z);uv.push(s*.17,h*.17)
        col.push(sun,sky,1)
        if(i&&j){const v=pos.length/3-1,b=v-rows-1;idx.push(b-1,b,v,b-1,v,v-1)}
      }
    }
    const mesh=new T.Mesh(geometry(pos,idx,col,uv),concreteFace(w))
    mesh.name='Vidraru • arch dam'
    mesh.castShadow=mesh.receiveShadow=mesh.userData.obstacle=true
    mesh.layers.enable(reflectionLayer)
    w.put(mesh,4200,true)
  }
}

// Inspection walkways, spillway openings and the ledge below them.
function* fittings(w){
  const {track}=w,{dam}=track,m=w.details
  const steel=new T.MeshLambertMaterial({color:0x3b3e3c})
  const batch=stoneBatch(w,'Vidraru • walkways',37)
  for(const h of walkways){
    yield
    const rails=[]
    let last=null
    for(let s=dam.from;s<dam.to-2;s+=2.4){
      const d=face(h),q=point(track.sample(s),d+1,-h)
      const buried=w.ground(q.x,q.z)>q.y-.5
      if(!buried){
        const e=s+2.4
        batch.block([[s,d-.4,-h-.32],[s,d-.4,-h],[s,d+1.05,-h],[s,d+1.05,-h-.22]],[[e,d-.4,-h-.32],[e,d-.4,-h],[e,d+1.05,-h],[e,d+1.05,-h-.22]],.62,2.6,0xcfcabd)
        const a=point(track.sample(s),d+1,-h+1.02)
        if(last){rails.push([last,a]);rails.push([last.clone().setY(last.y-.5),a.clone().setY(a.y-.5)])}
        rails.push([a,point(track.sample(s),d+1,-h)])
        last=a
      }else last=null
    }
    // Thin rails far below the road share one light mesh.
    const pos=[],idx=[]
    for(const [a,b] of rails){
      const k=pos.length/3,up=Math.abs(a.y-b.y)>.6?new T.Vector3(.04,0,.04):new T.Vector3(0,.045,0)
      for(const p of [a,b,b.clone().add(up),a.clone().add(up)])pos.push(p.x,p.y,p.z)
      idx.push(k,k+1,k+2,k,k+2,k+3)
    }
    if(!pos.length)continue
    const mesh=new T.Mesh(geometry(pos,idx),steel)
    steel.side=T.DoubleSide
    w.put(mesh,420)
  }
  batch.finish(masonry(w),1500,false)
  yield
  const flood=stoneBatch(w,'Vidraru • spillway',38)
  spillway(w,flood)
  flood.finish(paleMasonry(w),1700,false)
  yield
  mast(w,m)
}

// Three openings side by side under the crest take the water of a flood. The
// piers between them are wedges, and the sill throws the water clear.
function spillway(w,batch){
  const from=2784.5,wide=6.3,pier=1.15,sill=-7.6,lintel=-1.75,reach=2.7
  const wall=(s,h)=>face(-h)+.04
  for(let i=0;i<3;i++){
    const a=from+i*(wide+pier),n=3
    for(let k=0;k<n;k++){
      const u=a+wide*k/n,v=a+wide*(k+1)/n,d=wall(u,sill)
      // Steel gates in deep shade behind, and the smooth slope in front.
      batch.quad([u,d,sill],[v,d,sill],[v,d,lintel-1.3],[u,d,lintel-1.3],[.11,.11,.03,.03],3,0x8d8f89)
      batch.quad([u,d,lintel-1.3],[v,d,lintel-1.3],[v,d,lintel],[u,d,lintel],.02,3,0x8d8f89)
      batch.quad([u,d,sill+1.9],[v,d,sill+1.9],[v,d+reach,sill],[u,d+reach,sill],[.16,.16,.9,.9],2.7,0xcfcdc6)
    }
  }
  const a=from-pier,b=from+3*(wide+pier),n=12
  for(let k=0;k<n;k++){
    const u=a+(b-a)*k/n,v=a+(b-a)*(k+1)/n,d=wall(u,sill)
    batch.block([[u,d-.4,sill-1.9],[u,d+reach+.15,sill-.55],[u,d+reach+.15,sill],[u,d-.4,sill+.02]],
      [[v,d-.4,sill-1.9],[v,d+reach+.15,sill-.55],[v,d+reach+.15,sill],[v,d-.4,sill+.02]],.92,2.7,0xd9d3c5)
  }
  for(let i=0;i<=3;i++){
    const u=from-pier+i*(wide+pier),v=u+pier,d=wall(u,sill)
    const cut=s=>[[s,d-.3,sill],[s,d+reach+.05,sill],[s,d+.34,lintel],[s,d-.3,lintel]]
    batch.block(cut(u),cut(v),.86,2.5,0xd9d7d0)
  }
}

// The red and white radio mast at the far end of the terrace on the rock.
function mast(w,m){
  const {dam}=w.track
  const [x,z]=[115.1,-375.7],y=dam.water+crestOver+terrace.top-.1,height=44,bays=15
  const leg=(k,h)=>{
    const r=1.7-1.32*(h/height)**.8,a=Math.PI*(.25+.5*k)
    return new T.Vector3(x+r*Math.cos(a)*1.414,y+h,z+r*Math.sin(a)*1.414)
  }
  for(const k of [0,1,2,3]){const p=leg(k,0);m.box(p.clone().setY(y+.35),.9,1.3,.9,.4,0xb9b4a6)}
  for(let i=0;i<bays;i++){
    const a=height*i/bays,b=height*(i+1)/bays,hex=Math.floor(i/3)%2?0xd9d8d2:0xa8301e,thin=.13-.05*i/bays
    for(let k=0;k<4;k++){
      const n=(k+1)%4
      m.beam(leg(k,a),leg(k,b),thin,thin,hex)
      m.beam(leg(k,a),leg(n,b),.055,.055,hex)
      m.beam(leg(n,a),leg(k,b),.055,.055,hex)
      m.beam(leg(k,b),leg(n,b),.06,.06,hex)
    }
  }
  for(const [h,a,r] of [[27,.6,.62],[33,2.4,.5],[38,4.4,.42]]){
    const c=new T.Vector3(x+1.25*Math.cos(a),y+h,z+1.25*Math.sin(a))
    m.box(c,r*2,r*2,.32,a,0xd8d9d6)
  }
  m.beam(new T.Vector3(x,y+height-.4,z),new T.Vector3(x,y+height+4.6,z),.07,.07,0xd4d3cd)
  w.course?.post({x,z,y},2.2,8,'steel')
  w.mast={x,y,z}
}

export function* makeDam(w){
  yield* shell(w)
  yield* fittings(w)
}
