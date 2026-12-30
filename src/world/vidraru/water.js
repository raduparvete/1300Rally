import * as T from 'three'
import {geometry,mix,noise} from '../core.js'
import {sunVector} from '../../climate.js'
import {weatherField} from '../highlands.js'
import {reflectionLayer} from '../probe.js'

// The full reservoir and the two rivers below it, as baked by
// tools/vidraru/land.mjs. Outlines © OpenStreetMap contributors, Open
// Database License 1.0.
export function readWater(bytes){
  const data=typeof bytes==='string'?JSON.parse(bytes):JSON.parse(new TextDecoder().decode(bytes))
  if(!data.credit?.includes('OpenStreetMap'))throw Error('Missing lake survey')
  return data
}

// Rivers as short lengths in a coarse grid. Width varies along the course.
const cell=32
export function riverBeds(water){
  const rivers=[water.arges,water.stan].map((rows,k)=>{
    let run=0
    return rows.map(([x,y,z],i)=>{
      if(i)run+=Math.hypot(x-rows[i-1][0],z-rows[i-1][2])
      return {x,y:y+.35,z,run,radius:(k?1.35:2.5)+(k?1:1.7)*noise(run*.031,k*9+2)}
    })
  })
  const grid=new Map()
  for(const rows of rivers)for(let i=0;i<rows.length-1;i++){
    const a=rows[i],b=rows[i+1]
    for(let u=Math.floor((Math.min(a.x,b.x)-16)/cell);u<=Math.floor((Math.max(a.x,b.x)+16)/cell);u++)
      for(let v=Math.floor((Math.min(a.z,b.z)-16)/cell);v<=Math.floor((Math.max(a.z,b.z)+16)/cell);v++){
        const k=u*65536+v
        if(!grid.has(k))grid.set(k,[])
        grid.get(k).push([a,b])
      }
  }
  // The river within 16 m of a point, or nothing.
  function nearest(x,z){
    const list=grid.get(Math.floor(x/cell)*65536+Math.floor(z/cell))
    if(!list)return null
    let best=16*16,found=null,f=0
    for(const part of list){
      const [a,b]=part,dx=b.x-a.x,dz=b.z-a.z
      const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)))
      const d=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2
      if(d<best){best=d;found=part;f=t}
    }
    if(!found)return null
    const [a,b]=found,l=Math.hypot(b.x-a.x,b.z-a.z)||1
    return {d:Math.sqrt(best),radius:mix(a.radius,b.radius,f),y:mix(a.y,b.y,f),
      flowX:(b.x-a.x)/l,flowZ:(b.z-a.z)/l,steep:Math.max(0,(a.y-b.y)/l),run:mix(a.run,b.run,f)}
  }
  return {rivers,nearest}
}

// What a car can fall into, and where nothing grows.
export function lakeAndRivers(w){
  const {beds,lakeSide}=w.valley,level=w.track.dam.water
  const lake={d:0,radius:9,y:level,flowX:0,flowZ:0,steep:0}
  const flooded=(x,z,over=0)=>lakeSide(x,z)&&w.ground(x,z)<level+over
  return {
    rows:[],
    nearest:(x,z)=>flooded(x,z)?lake:beds.nearest(x,z),
    clear(x,z,margin=0){
      if(flooded(x,z,.45+margin))return true
      const q=beds.nearest(x,z)
      return !!q&&q.d<q.radius+.7+margin
    }
  }
}

const side=577
// Heights with the tree tops on, for the reflection of the shore.
function skylineMap(w){
  const data=new Float32Array(side*side),{survey}=w,{land}=survey
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
    const x=(i-288)*16,z=(j-288)*16-864,h=w.valley.cleaned(x,z)
    const u=Math.min(639,Math.max(0,Math.floor(x/10+320))),v=Math.min(639,Math.max(0,Math.floor((z+864)/10+320)))
    data[j*side+i]=h+(h>w.track.dam.water+2&&land[2*(v*640+u)]>214?15:0)
  }
  const half=Uint16Array.from(data,v=>T.DataUtils.toHalfFloat(v))
  const map=new T.DataTexture(half,side,side,T.RedFormat,T.HalfFloatType)
  map.minFilter=map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

export function* makeLake(w){
  const {dam}=w.track,level=dam.water,{natural,lakeSide}=w.valley
  const size=64,pos=[],idx=[]
  for(let i=-48;i<48;i++){
    yield
    for(let j=-76;j<8;j++){
      let wet=false
      for(let a=0;a<=2&&!wet;a++)for(let b=0;b<=2&&!wet;b++){
        const x=(i+a/2)*size,z=(j+b/2)*size
        wet=lakeSide(x,z)&&natural(x,z)<level+.6
      }
      if(!wet)continue
      const k=pos.length/3
      for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]])pos.push((i+a)*size,level,(j+b)*size)
      idx.push(k,k+2,k+1,k,k+3,k+2)
    }
  }
  const mat=new T.ShaderMaterial({
    fog:true,
    uniforms:{
      ...T.UniformsUtils.clone(T.UniformsLib.fog),
      ripples:{value:weatherField(w)},heights:{value:skylineMap(w)},landscape:{value:w.skyMap||null},
      windTime:w.lampUniforms.rainClock,overcast:{value:0},rainfall:{value:0},
      sunRay:{value:new T.Vector3(...sunVector(w.track)).normalize()},
      dam:{value:new T.Vector3(dam.x,dam.z,dam.radius)}
    },
    vertexShader:`
      varying vec3 surface;
      #include <fog_pars_vertex>
      void main(){
        surface=position;
        vec4 mvPosition=viewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      varying vec3 surface;
      uniform sampler2D ripples,heights,landscape;
      uniform float windTime,overcast,rainfall;
      uniform vec3 sunRay,dam;
      #include <fog_pars_fragment>
      float field(vec2 p){return texture2D(ripples,p/256.).r;}
      float land(vec2 p){return textureLod(heights,(p+vec2(4608.,5472.)+8.)/9232.,0.).r;}
      vec3 skyAt(vec3 ray){
        float h=asin(clamp(ray.y,0.,1.))*.31831;
        vec2 st=vec2(atan(ray.z,ray.x)*.15915494+.5,h*2.);
        vec3 c=(exp2(textureLod(landscape,st,3.).rgb*8.)-1.)*.125*vec3(.92,.983,1.08);
        c=mix(c,vec3(.52,.575,.62),overcast*.82);
        return mix(fogColor,c,smoothstep(-.018,.046,h));
      }
      void main(){
        // The water ends inside the concrete.
        if(surface.z<dam.y+60.&&distance(surface.xz,dam.xy)<dam.z)discard;
        // The slope between the dam and the east bank faces the gorge.
        if(surface.z>dam.y&&surface.x<dam.x+dam.z+110.)discard;
        vec3 eye=cameraPosition-surface;
        float range=length(eye);
        vec3 view=eye/range;
        vec2 p=surface.xz,drift=windTime*vec2(-.42,.71);
        // Gusts run down the lake. Between them the water lies almost still.
        float gust=field(p*vec2(.0061,.0038)+drift*.011);
        gust=smoothstep(.30,.74,.66*gust+.34*field(p*vec2(.031,.012)+drift*.035));
        float rough=mix(.16,1.,gust)+rainfall;
        vec2 a=mat2(.86,.51,-.51,.86)*p,b=mat2(.39,.92,-.92,.39)*p;
        vec2 slope=vec2(0.);
        slope+=(vec2(field(a*vec2(.55,1.35)+drift*1.1),field(b*vec2(1.25,.6)-drift*.9))-.5)*.105;
        slope+=(vec2(field(b*vec2(2.4,4.1)+drift*2.3),field(a*vec2(4.3,2.2)+drift*2.7))-.5)*.10;
        slope+=(vec2(field(a*9.7-drift*3.1),field(b*8.9+drift*3.7))-.5)*.05;
        slope*=rough;
        vec3 n=normalize(vec3(slope.x,1.,slope.y));
        vec3 ray=reflect(-view,n);
        // Small waves too far off to see still tilt the mirror upwards.
        float unseen=smoothstep(30.,420.,range)*rough;
        ray.y=abs(ray.y)+.085*unseen;
        ray=normalize(ray);
        vec3 mirrored=skyAt(ray);
        // Follow the reflected ray until it meets the hills.
        float t=9.,last=0.,hit=-1.;
        for(int i=0;i<20;i++){
          vec3 q=surface+ray*t;
          float over=q.y-land(q.xz);
          if(over<0.){hit=mix(last,t,.5);break;}
          last=t;
          t+=max(9.+t*.12,over*.8);
          if(t>4200.||q.y>1100.)break;
        }
        if(hit>0.){
          vec3 q=surface+ray*hit;
          float here=land(q.xz);
          vec3 hill=normalize(vec3(land(q.xz-vec2(20.,0.))-land(q.xz+vec2(20.,0.)),40.,land(q.xz-vec2(0.,20.))-land(q.xz+vec2(0.,20.))));
          float lit=max(0.,dot(hill,sunRay))*(1.-.86*overcast);
          float crowns=field(q.xz*.11)*.6+field(q.xz*.031+q.y*.05)*.4;
          vec3 wood=mix(vec3(.024,.042,.016),vec3(.066,.094,.026),crowns);
          vec3 shore=mix(vec3(.17,.155,.125),wood,smoothstep(1.2,6.,q.y-surface.y));
          shore*=.42+1.55*lit;
          mirrored=mix(shore,fogColor,1.-exp(-pow(fogDensity*(hit+range),2.)));
        }
        float facing=clamp(dot(view,n),0.,1.);
        float fresnel=.02+.98*pow(1.-facing,5.);
        fresnel*=1.-.33*unseen;
        // Deep, clear mountain water over schist: green in the sun.
        float shade=1.-.55*overcast;
        vec3 body=mix(vec3(.007,.036,.031),vec3(.018,.082,.066),.35+.65*gust)*(.35+.9*sunRay.y*shade);
        float bed=surface.y-land(p);
        body=mix(vec3(.12,.135,.075)*shade,body,smoothstep(.3,5.5,bed));
        vec3 colour=mix(body,mirrored,fresnel);
        // Sun glitter from facets that face half way to the light.
        vec3 halfway=normalize(view+sunRay);
        float spark=pow(max(0.,dot(normalize(vec3(slope.x*2.1,1.,slope.y*2.1)),halfway)),420.);
        colour+=vec3(1.,.92,.78)*spark*(5.5*(1.-overcast)*shade);
        // A thin bright line where ripples lap at the stones.
        colour+=vec3(.16,.18,.17)*(1.-smoothstep(.05,.45,abs(bed-.18+.24*(field(p*.9+drift)-.5))))*(1.-smoothstep(60.,190.,range));
        gl_FragColor=vec4(colour,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  })
  mat.addEventListener('dispose',()=>mat.uniforms.heights.value.dispose())
  const g=geometry(pos,idx)
  const lake=new T.Mesh(g,mat)
  lake.name='Lacul Vidraru'
  lake.layers.enable(reflectionLayer)
  lake.onBeforeRender=()=>{
    mat.uniforms.overcast.value=Math.min(1,(w.climate.cloud||0)*.86+(w.climate.rain||0)*.2)
    mat.uniforms.rainfall.value=.6*(w.climate.rain||0)
  }
  w.put(lake,5200,true)
  yield
  rivers(w)
}

// Fast, shallow water between boulders at the bottom of the gorges.
function rivers(w){
  const mat=new T.ShaderMaterial({
    fog:true,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),ripples:{value:weatherField(w)},windTime:w.lampUniforms.rainClock},
    vertexShader:`
      attribute vec3 flow;
      varying vec3 way,surface;
      #include <fog_pars_vertex>
      void main(){
        way=flow;surface=position;
        vec4 mvPosition=viewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      varying vec3 way,surface;
      uniform sampler2D ripples;
      uniform float windTime;
      #include <fog_pars_fragment>
      float field(vec2 p){return texture2D(ripples,p/256.).r;}
      void main(){
        float run=way.y-windTime*(1.3+3.*way.z);
        float braid=field(vec2(way.x*2.3+field(vec2(way.x,way.y*.21))*2.,run*.62));
        float churn=field(vec2(way.x*6.1,run*1.7))*.6+field(vec2(way.x*13.,run*3.9))*.4;
        float edge=abs(way.x);
        float foam=smoothstep(.62-.9*way.z,.86,.55*braid+.45*churn+.12*edge);
        vec3 deep=mix(vec3(.022,.042,.033),vec3(.075,.085,.056),smoothstep(.45,1.,edge));
        vec3 colour=mix(deep+.05*churn,vec3(.55,.585,.58),foam*.8);
        gl_FragColor=vec4(colour,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  })
  for(const rows of w.valley.beds.rivers)for(let from=0;from<rows.length-1;from+=24){
    const pos=[],idx=[],flow=[],part=rows.slice(from,from+25)
    for(const [i,a] of part.entries()){
      const p=part[Math.max(0,i-1)],q=part[Math.min(part.length-1,i+1)],l=Math.hypot(q.x-p.x,q.z-p.z)||1
      const nx=-(q.z-p.z)/l,nz=(q.x-p.x)/l,steep=Math.max(0,(p.y-q.y)/l)
      for(let k=-2;k<=2;k++){
        const d=k/2*(a.radius+1.1)
        pos.push(a.x+nx*d,a.y,a.z+nz*d)
        flow.push(k/2,a.run,Math.min(.5,steep))
        if(i&&k>-2){const n=pos.length/3-1;idx.push(n-6,n-5,n-1,n-5,n,n-1)}
      }
    }
    const g=geometry(pos,idx)
    g.setAttribute('flow',new T.Float32BufferAttribute(flow,3))
    const mesh=new T.Mesh(g,mat)
    mat.side=T.DoubleSide
    mesh.name='Argeș'
    w.put(mesh,900)
  }
}
