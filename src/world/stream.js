import * as T from 'three'
import {bridgeDeck} from '../bridge.js'
import {bindParts,tagged} from './propMotion.js'
import {Instances,geometry,point,noise,random,clamp,color} from './core.js'
import {looseMesh,rockMaterial} from './stone.js'
import {weatherField} from './highlands.js'
import {receiveLamps} from './lamps.js'
import {reflectionLayer} from './probe.js'
import {shadeCanopy} from './canopy.js'

// The stream is a loft of the same cross sections used to carve the bed.
// Scroll small detail along the channel, anchoring white water to shallows
// and steeper reaches. The three colour channels store depth, grade and eddy.
export function runningWater(w){
  const pos=[],col=[],idx=[],uv=[]
  const impacts=Array.from({length:10},()=>new T.Vector4())
  const count={value:0}
  const obstacle=new T.Vector4(),flow=new T.Vector4(),axis=new T.Vector3()
  w.disturbStream=(fall,now)=>{
    count.value=0;flow.w=0
    if(fall?.waterLoad){
      const {x,z}=fall.location,stream=w.creek.nearest(x,z)
      if(stream){
        axis.set(0,0,-1).applyQuaternion(fall.rotation)
        const extent=Math.max(.2,Math.hypot(axis.x,axis.z))
        obstacle.set(x,z,axis.x/extent,axis.z/extent)
        flow.set(stream.flowX,stream.flowZ,extent,clamp(fall.waterLoad*5))
      }
    }
    const hits=fall?.splashes
    if(!hits)return
    for(let i=hits.length-1;i>=0&&count.value<impacts.length;i--){
      const e=hits[i],t=now-e.at
      if(t<0||t>2.32)continue
      impacts[count.value++].set(e.x+t*e.flowX*.78,e.z+t*e.flowZ*.78,t,e.strength)
    }
  }
  const rows=w.creek.rows
  const wakes=rows.map(()=>[])
  if(w.stones)scatter(w,rows,wakes)
  const material=new T.MeshStandardMaterial({roughness:.23,metalness:.025,
    side:T.DoubleSide,vertexColors:true,envMapIntensity:.46})
  material.onBeforeCompile=shader=>{
    receiveLamps(shader,w,.29)
    shadeCanopy(shader,w,.71)
    shader.uniforms.spills={value:impacts}
    shader.uniforms.obstacle={value:obstacle}
    shader.uniforms.channel={value:flow}
    shader.uniforms.spillCount=count
    shader.uniforms.riverField={value:weatherField(w)}
    Object.assign(shader.uniforms,w.shallows?.uniforms||{
      roadReflection:{value:null},roadMatrix:{value:new T.Matrix4()},reflectionStrength:{value:0}
    })
    const spill=`
      varying vec3 riverPosition;
      uniform vec4 obstacle;
      uniform vec4 channel;
      uniform vec4 spills[10];
      uniform int spillCount;
      float riverHull(vec2 p){
        vec2 delta=p-obstacle.xy;
        vec2 q=abs(vec2(dot(delta,obstacle.zw),dot(delta,vec2(-obstacle.w,obstacle.z))));
        vec2 d=q-vec2(1.37*channel.z+.13,.45);
        return length(max(d,vec2(0.)))+min(max(d.x,d.y),0.)-.37;
      }
    `
    shader.vertexShader=spill+shader.vertexShader.replace('#include <project_vertex>',`
      if(channel.w>0.){
        float gap=riverHull(transformed.xz);
        transformed.y+=.089*channel.w*(1.-smoothstep(.0,.51,abs(gap)));
      }
      for(int i=0;i<10;i++){
        if(i>=spillCount)break;
        vec4 h=spills[i];
        float radial=distance(transformed.xz,h.xy);
        float pulse=1.-smoothstep(0.,.57,abs(radial-1.79*h.z));
        transformed.y+=.039*pulse*h.w*(1.-smoothstep(.18,1.43,h.z));
      }
      riverPosition=transformed;
      #include <project_vertex>
    `)
    shader.fragmentShader=spill+`
      uniform sampler2D roadReflection;
      uniform mat4 roadMatrix;
      uniform float reflectionStrength;
      uniform sampler2D riverField;
      float riverNoise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        return texture2D(riverField,(i+.5+f*f*(3.-2.*f))/256.).r;
      }
    `+shader.fragmentShader
      .replace('#include <color_fragment>',`
        float grade=clamp(vColor.g*6.7,.035,1.);
        float deep=smoothstep(.04,.44,vColor.r);
        float wake=clamp(vColor.b,0.,1.);
        vec2 along=vUv*vec2(1.71,.98);
        float rapid=riverNoise(along*1.17);
        float curl=riverNoise(along*vec2(.65,1.42)+rapid*.38);
        // Keep the main current flowing downstream while a second set of
        // small waves travels more slowly at the shallows.
        float time=rainClock*1.43;
        vec2 flow=vec2(along.x+rapid*.44,along.y-time);
        float swell=riverNoise(flow*vec2(1.5,2.4));
        vec2 veil=flow+vec2(.21*swell+.37*curl,.18*rapid);
        float riffle=riverNoise(veil*vec2(12.6,6.1));
        float lace=riverNoise((veil+vec2(.05*riffle,time*.3))*vec2(26.1,14.));
        float whorl=.51*riffle+.32*lace+.38*swell;
        float line=smoothstep(.39,.87,whorl*rapid+.45*curl);
        float bubbles=smoothstep(.47,.99,whorl+.23*line+.13*grade);
        float edge=(1.-deep)*(.32+.68*curl);
        float churn=clamp(.19*grade+.81*wake+.24*edge,0.,1.);
        float foam=(.016*line+churn)*bubbles;
        foam*=.41+.36*lace+.19*line;
        float lather=0.;
        if(spillCount>0||channel.w>0.){
          vec2 pos=riverPosition.xz;
          float froth=0.;
          if(channel.w>0.){
            float eddy=.3*(riffle-.5)+.19*(swell-.5);
            float contact=riverHull(pos)+eddy;
            float forward=riverHull(pos-channel.xy*.48)+eddy;
            float behind=riverHull(pos-channel.xy*1.41)+eddy;
            froth=channel.w*((1.-smoothstep(.0,.41,abs(contact)))*1.23+
              (1.-smoothstep(.04,.55,forward))*.46+(1.-smoothstep(.0,.62,behind))*.31);
          }
          for(int i=0;i<10;i++){
            if(i>=spillCount)break;
            vec4 h=spills[i];
            float d=distance(h.xy,pos)+.27*(riffle-.5)+.19*(swell-.5);
            float fade=(1.-smoothstep(.31,2.32,h.z))*h.w;
            float radius=.07+1.79*h.z;
            float wave=(1.-smoothstep(.07,.24+.19*h.z,abs(d-radius)))*.68;
            float bore=1.-smoothstep(.03,.94+1.23*h.z,d);
            froth+=fade*(wave*.67+bore*(1.-smoothstep(.47,1.96,h.z)));
          }
          froth=min(1.,froth);
          lather=froth*smoothstep(.22,.86,.54*lace+.71*riffle+.14*swell);
          foam+=lather;
          churn=min(1.,churn+froth);
        }
        vec3 current=mix(vec3(.073,.064,.043),vec3(.012,.029,.026),deep);
        diffuseColor.rgb*=mix(current*(.8+.38*riffle),vec3(.54,.56,.52),min(1.,foam));
      `).replace('#include <normal_fragment_maps>',`
        vec3 surfaceBump=vec3(riffle-.5,lace-.5,swell-.5);
        normal=normalize(normal+surfaceBump*(.065+.45*churn));
      `).replace('#include <opaque_fragment>',`
        outgoingLight+=vec3(.078,.106,.114)*lather;
        if(reflectionStrength>.0){
          // Reproject the reflected ray into the nearby tree line. Displace
          // only by the ripple normals, since the looking glass already
          // accounts for the grade and bank of the forestry road.
          vec3 here=cameraPosition-vViewPosition*mat3(viewMatrix);
          vec3 direction=normalize(here-cameraPosition);
          vec3 up=vec3(0.,1.,0.);
          vec3 actual=inverseTransformDirection(normal,viewMatrix);
          vec3 reflected=reflect(direction,normalize(mix(up,actual,.66)));
          vec4 projected=roadMatrix*vec4(here+13.8*reflected,1.);
          vec2 uv=projected.xy/max(.02,projected.w);
          float inside=1.-smoothstep(.41,.5,max(abs(uv.x-.5),abs(uv.y-.5)));
          inside*=step(.02,projected.w);
          vec3 branches=textureLod(roadReflection,clamp(uv,.002,.998),.94+churn).rgb;
          float grazing=pow(max(0.,1.-abs(dot(direction,actual))),4.);
          float coat=(.087+.68*grazing)*(1.-churn*.78)*max(0.,1.-foam);
          outgoingLight=mix(outgoingLight,branches,coat*inside*reflectionStrength);
        }
        #include <opaque_fragment>
      `)
  }
  material.defines={USE_UV:1}
  const cross=24
  // Bound each reach independently. A long gorge needs only the nearest bends.
  const interval=w.gorge?174:rows.length
  for(let i=0;i<rows.length;i++){
    const p=rows[i]
    for(let j=0;j<=cross;j++){
      const lateral=(j/cross*2-1)*(p.radius+.89)
      const x=p.x+p.dx*lateral,z=p.z+p.dz*lateral
      const chop=noise(x*1.63,z*1.37)
      let shoal=clamp((noise(x*.51,z*.57)-.57)*2.4)*.26
      let swell=0
      for(const {offset,length,w} of wakes[i]){
        const ds=(p.length-length)/w
        const reach=clamp((4.1-ds)*.227)*clamp(ds+1.6)
        const effect=reach*clamp(1-Math.abs(lateral-offset)/(w*(1.46+.15*ds)))
        shoal+=effect*(.9+.3*chop)
        swell+=effect*(.13-.046*ds)
      }
      shoal=clamp(shoal)
      const y=p.y+(chop-.5)*(.047+.097*shoal+.49*p.steep)+swell
      pos.push(x,y,z)
      col.push(Math.max(0,y-w.ground(x,z)),p.steep,shoal)
      uv.push(lateral,p.length)
      if(i&&j){
        const q=pos.length/3-1
        idx.push(q-1,q-cross-2,q,q,q-cross-2,q-cross-1)
      }
    }
    if((i%interval===0&&i>0)||i===rows.length-1){
      const geo=geometry(pos,idx,col,uv)
      const river=new T.Mesh(geo,material)
      river.name=w.gorge?'Bicaz • river':'Păltiniș • stream'
      river.receiveShadow=true
      w.put(river,w.gorge?324:145)
      pos.splice(0,pos.length-(cross+1)*3)
      col.splice(0,col.length-(cross+1)*3)
      uv.splice(0,uv.length-(cross+1)*2)
      idx.length=0
    }
  }
  // Reuse the road's view of the canopy. The river is hidden in that
  // pass so it cannot sample the texture while the GPU writes it.
}
function scatter(w,rows,wakes){
  const rock=rockMaterial(w,3)
  // Place rocks in the stream itself. Only the rest of the stage uses
  // the normal water exclusion zone for loose stones and ground cover.
  const bank={...w,creek:null}
  const pieces=[4,6,8].map(i=>new Instances(bank,looseMesh(w.stones[i]),rock,76,42,true))
  const r=random(408)
  for(let i=0;i<rows.length;i++){
    const p=rows[i]
    for(let j=0;j<4;j++){
      const cross=(r()-.5)*1.95
      const d=(j===1?cross:Math.sign(cross)*(.73+r()*.55))*p.radius
      const size=.09+Math.pow(r(),2.03)*(j===1?1.18:j===2?.35:.81)
      const x=p.x+p.dx*d,z=p.z+p.dz*d
      const y=w.ground(x,z)
      if(y>p.y+1.57||w.nearest(x,z).d<trackEdge(w)+size)continue
      const shade=color(0xcbc8af,.46+.6*r())
      const piece=pieces[Math.floor(r()*3)],rx=r()*.12,yaw=r()*6.28,h=size*(.58+r()*.48)
      piece.add(x,y-.07*size,z,rx,yaw,0,size,h,size*(.6+r()*.77),shade)
      if(y+h>p.y-.09&&y<p.y+.24){
        // A pocket of raised water on the upstream side and a narrowing,
        // turbulent wake downstream. Store it in stream coordinates.
        for(let k=Math.max(0,i-1);k<Math.min(rows.length,i+5);k++)
          wakes[k].push({offset:d,length:p.length,w:.06+size*.87})
      }
    }
  }
  for(const p of pieces)p.finish()
}
const trackEdge=w=>w.track.width*.5+1.19

// Old single-span forestry bridge with concrete kerbs, capped posts,
// flanged steel stringers, battered paint and narrow striped hazard boards.
export function makeCrossing(w){
  const {track,details:m}=w
  const [a,b]=track.bridge
  const d=trackEdge(w),r=random(3159)
  bridgeDeck(w,d+.21,track.width*.5+.478,.158,.57)
  const moving={}
  const pos=[],col=[],uv=[],idx=[]
  const P=(s,x,y)=>point(track.sample(s),x,y)
  const box=(s,x,y,dx,dy,dz,c)=>m.box(P(s,x,y),dx,dy,dz,track.sample(s).heading,c)
  function face(A,B,C,D,tint,top=.9,base=.67){
    const corners=[A,B,C,D].map(a=>P(...a))
    const q=pos.length/3,h=2+r()*1.76,u=r(),v=r()
    const across=corners[0].distanceTo(corners[1])/h,rise=corners[0].distanceTo(corners[3])/h
    for(let i=0;i<4;i++){
      const p=corners[i],c=color(tint,(i>1?top:base)*(.84+.31*r()))
      pos.push(p.x,p.y,p.z);col.push(c.r,c.g,c.b)
      uv.push(u+(i===1||i===2?across:0),v+(i>1?rise:0))
    }
    idx.push(q,q+1,q+2,q,q+2,q+3)
  }
  function concrete(s,t,l,u,bottom,top,c=0xfff4df){
    const section=[[s,l],[t,l],[t,u],[s,u]]
    for(let i=0;i<4;i++){
      const A=section[i],B=section[(i+1)%4]
      face([...A,bottom],[...B,bottom],[...B,top],[...A,top],c,1.04,.59)
    }
    face(...section.map(p=>[...p,top]),c,1.08,1.06)
    face(...section.map(p=>[...p,bottom]),c,.49,.43)
  }
  const width=track.width*.5
  concrete(a-1,b+1,-d-.21,d+.21,-.57,-.077)
  for(const s of [a-1.11,b+1.11]){
    concrete(s-1.5,s+1.5,-d-.48,d+.48,-7,-.32,0xcac1ab)
    for(const side of [-1,1]){
      const x=side*d
      w.course?.box(P(s,x,-.38),.58,.76,1.53,track.sample(s).heading,'concrete')
      concrete(s-.38,s+.38,x-.29,x+.29,-.38,1.08,0xfffcf2)
      concrete(s-.45,s+.45,x-.32,x+.32,1.078,1.153,0xb7b8ae)
      const station=s+(s<a?-.395:.395)
      const h=track.sample(s).heading
      // Reflectors sit flush against the approach end of each parapet.
      box(station,x,.627,.452,.831,.026,0xf6e9db)
      for(let j=0;j<3;j++){
        const k=.257+j*.245,rear=station+(s<a?-.019:.019)
        const start=P(rear,x-.217*side,k),c=P(rear,x+.217*side,k+.186)
        const lift=new T.Vector3(0,.114,0)
        m.face(start,c,c.clone().add(lift),start.clone().add(lift),0xaf2415)
      }
      m.box(P(s,x,1.249),.145,.192,.085,h,0x382e27)
      box(s-.047,x,1.249,.121,.137,.025,side>0?0xe43712:0xf7edd7)
    }
  }
  for(const side of [-1,1]){
    const x=side*d
    for(let i=0;i<10;i++){
      const start=a-1+i*2
      concrete(start,start+1.986,side*(width+.49),side*(d+.183),-.12,.158,i%3?0xfff5ec:0xe1e2d3)
      for(let j=0;j<2;j++){
        const t=start+j
        const c=j?0x363936:0xd9d3be
        face([t,side*(width+.478),-.029],[t+.986,side*(width+.478),-.029],
          [t+.986,side*(width+.478),.153],[t,side*(width+.478),.153],c,1.36,.98)
      }
      if(i){
        const p=start
        const base=pos.length
        const post=w.course?.box(P(p,x,.158),.17,.166,.92,track.sample(p).heading,'concrete',74,11900)
        if(post)post.railFace=2
        concrete(p-.083,p+.083,x-.085,x+.085,.158,1.014)
        tagged(moving,post,base,pos.length)
        m.active=post
        box(p,x,1.046,.202,.064,.21,0x696454)
        box(p,x,.178,.24,.046,.251,0x656352)
        if(i%2===0)box(p,x-side*.096,.835,.035,.126,.069,side>0?0xda3421:0xefdecf)
      }
      const first=start+(i?.083:.27),last=start+2-(i===9?.27:.083)
      m.active=w.course?.panel(P(first,x,.224),P(last,x,.224),.85,52,7300,'steel')
      if(m.active)m.active.railFace=3
      for(let j=1;j<=6;j++){
        const p=start+j*.292
        box(p,x,.634,.026,.813,.031,r()<.25?0x795432:0x565947)
      }
      for(const y of [.271,.785,1.043]){
        m.beam(P(first,x,y),P(last,x,y),y>1?.132:.071,y>1?.081:.054,y>1?0x843d2d:0x745244)
        m.beam(P(first,x,y+.035),P(last,x,y+.035),.076,.016,0xa37e59)
      }
      m.active=null
    }
    for(const j of [1.32,d-.66]){
      const u=side*j
      m.beam(P(a,u,-.8),P(b,u,-.8),.079,.77,0x474036)
      for(const y of [-.57,-1.16])m.beam(P(a,u,y),P(b,u,y),.34,.086,0x5b4b3b)
    }
  }
  const material=new T.MeshStandardMaterial({map:w.texture('/ground/concrete_layers_diff.ktx2'),
    normalMap:w.texture('/ground/concrete_layers_nor_gl.ktx2',true),
    vertexColors:true,side:T.DoubleSide,roughness:.72,envMapIntensity:.35})
  material.onBeforeCompile=shader=>receiveLamps(shader,w,1.34)
  const bridge=new T.Mesh(geometry(pos,idx,col,uv),material)
  bindParts(bridge,moving)
  bridge.name='Păltiniș • bridge'
  bridge.castShadow=bridge.receiveShadow=true
  bridge.layers.enable(reflectionLayer)
  w.put(bridge,172)
  runningWater(w)
}
