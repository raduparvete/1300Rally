import * as T from 'three'
import {color,mix,point,random,smooth} from '../core.js'
import {roadHeight} from '../../surface.js'
import {receiveLamps} from '../lamps.js'
import {gustField} from '../slipstream.js'
import {belvederes,leafCover,terrace} from './sites.js'

// Beech leaves on and beside the road. They lie still until a car passes: the
// same field that bends the grass lifts and turns them, and lets them settle.
// Nothing is remembered between frames, so replays and photographs agree.
const tints=[0xc88430,0xb0641f,0xdaa93f,0x86521f,0x9c5a22,0xd0922f]

// A leaf of unit length, folded along its rib and curled at the tip.
function blade(){
  const rib=[[0,0,0],[.36,.02,0],[.72,.10,0],[1,.24,0]],side=[[.30,.12,.30],[.66,.20,.27]]
  const pos=[],idx=[]
  for(const [x,y,z] of [...rib,...side,...side.map(([x,y,z])=>[x,y,-z])])pos.push(x-.5,y,z)
  for(const [a,b,c] of [[0,4,1],[1,4,5],[1,5,2],[2,5,3],[0,1,6],[1,7,6],[1,2,7],[2,3,7]])idx.push(a,b,c)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals()
  return g
}
const spin=`
  mat3 turnLeaf(vec3 a,float t){
    float s=sin(t),c=cos(t),k=1.-c;
    return mat3(k*a.x*a.x+c,k*a.x*a.y+a.z*s,k*a.x*a.z-a.y*s,k*a.x*a.y-a.z*s,k*a.y*a.y+c,k*a.y*a.z+a.x*s,
      k*a.x*a.z+a.y*s,k*a.y*a.z-a.x*s,k*a.z*a.z+c);
  }
`
// The sun shines through a leaf and lights the side that is turned away.
const glow=shader=>{shader.fragmentShader=shader.fragmentShader
  .replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>')
  .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
    #if NUM_DIR_LIGHTS>0
      reflectedLight.directDiffuse+=max(0.,-dot(normal,directionalLights[0].direction))*.62*getShadowMask()
        *directionalLights[0].color*BRDF_Lambert(diffuseColor.rgb*vec3(1.12,.96,.62));
    #endif
  `)}
export function looseLeaves(w){
  const {track}=w,half=track.width/2,rand=random(90417),leaf=blade()
  const material=new T.MeshLambertMaterial({side:T.DoubleSide})
  material.onBeforeCompile=shader=>{
    receiveLamps(shader,w,.8)
    glow(shader)
    Object.assign(shader.uniforms,w.wake.uniforms)
    shader.vertexShader=gustField+spin+'attribute float loose;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        vec3 root=instanceMatrix[3].xyz;
        vec2 push=wakeCount>0?passingWind(root+vec3(0.,.3,0.)):vec2(0.);
        float gale=min(1.,length(push)*1.35)*loose;
        float idle=.10*max(0.,sin(windPhase*.9+root.x*.7+root.z*.43))*windForce*loose;
        mat3 tumble=turnLeaf(normalize(vec3(.6,.35,loose-.5)),gale*(3.+15.*fract(loose*7.3))+idle);
        objectNormal=tumble*objectNormal;
      `)
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        transformed=tumble*transformed;
      `)
      .replace('#include <project_vertex>',`
        // The wind acts in the world, not in the turned frame of the leaf.
        vec4 mvPosition=instanceMatrix*vec4(transformed,1.);
        mvPosition.xz+=push*gale*2.6;
        mvPosition.y+=gale*gale*(.35+1.5*fract(loose*3.7));
        mvPosition=modelViewMatrix*mvPosition;
        gl_Position=projectionMatrix*mvPosition;
      `)
  }
  // On the tarmac, on the gravel shoulder (as roadGrid lays it), on the paving
  // of a lay-by or on the ground beyond.
  const surface=(p,c,d,s)=>{
    const t=Math.abs(d)-half
    if(t<=0)return c.y+roadHeight(d,s,half,false,track)
    if(d<0)for(const b of belvederes)if(s>b.from-terrace.ends&&s<b.to+terrace.ends&&t<terrace.width(s,b))return c.y-.015-.012*t
    const ground=w.ground(c.x,c.z),lane=c.y+roadHeight(Math.sign(d)*half,s,half,false,track)-.028*t
    return Math.max(ground,mix(lane,ground-.17,smooth(.5,2.22,t)))
  }
  const length=36,matrix=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),size=new T.Vector3()
  for(let from=-90;from<track.length+90;from+=length){
    const list=[]
    for(let s=from;s<from+length;s+=.5){
      const p=track.sample(s),{wooded,thick}=leafCover(s)
      let n=thick*(9+21*wooded)
      for(n=Math.floor(n)+(rand()<n%1?1:0);n>0;n--){
        const kind=rand(),side=rand()<.5?-1:1
        const out=kind<.66?half+.30-rand()**2.1*1.7:kind<.90?half+.3+rand()*2.1:rand()*half
        const d=side*out,along=rand()*.5,c=point(p,d,0,along)
        const y=surface(p,c,d,s+along)+.016
        list.push({x:c.x,y,z:c.z,r:.038+.040*rand(),turn:rand()*6.28,tip:(rand()-.5)*.95,loose:out>half+.9?.3+.4*rand():.45+.55*rand(),tint:color(tints[Math.floor(rand()*tints.length)],.62+.6*rand())})
      }
    }
    if(!list.length)continue
    const g=leaf.clone(),mesh=new T.InstancedMesh(g,material,list.length)
    g.setAttribute('loose',new T.InstancedBufferAttribute(Float32Array.from(list,l=>l.loose),1))
    list.forEach((l,i)=>{
      matrix.compose(new T.Vector3(l.x,l.y,l.z),q.setFromEuler(e.set(l.tip,l.turn,l.tip*.6)),size.setScalar(l.r*1.5))
      mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,l.tint)
    })
    mesh.computeBoundingSphere();mesh.boundingSphere.radius+=4
    mesh.receiveShadow=true;mesh.name='Loose leaves'
    w.put(mesh,64,false,0)
  }
  falling(w,leaf)
}

// A few leaves come down from the crowns. They fill a box that travels with
// the eye, and each is always at the same place at the same time.
function falling(w,leaf){
  const count=150,rand=random(3391),g=leaf.clone(),material=new T.MeshLambertMaterial({side:T.DoubleSide})
  const mesh=new T.InstancedMesh(g,material,count),seed=new Float32Array(4*count),unit=new T.Matrix4()
  for(let i=0;i<count;i++){
    for(let j=0;j<4;j++)seed[4*i+j]=rand()
    mesh.setMatrixAt(i,unit);mesh.setColorAt(i,color(tints[Math.floor(rand()*tints.length)],mix(.7,1.25,rand())))
  }
  g.setAttribute('seed',new T.InstancedBufferAttribute(seed,4))
  material.onBeforeCompile=shader=>{
    receiveLamps(shader,w,.8)
    glow(shader)
    Object.assign(shader.uniforms,w.wake.uniforms,{fallClock:w.lampUniforms.rainClock})
    shader.vertexShader='uniform float fallClock;\nattribute vec4 seed;\n'+gustField+spin+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        mat3 tumble=turnLeaf(normalize(seed.xyz-.5),fallClock*(1.2+2.6*seed.w)+seed.x*40.);
        objectNormal=tumble*objectNormal;
      `)
      .replace('#include <project_vertex>',`
        vec3 box=vec3(52.,15.,52.);
        vec3 drift=vec3(windPhase*.55,-fallClock*(.62+.5*seed.w),windPhase*.21);
        vec3 spot=mod(seed.xyz*box+drift-cameraPosition,box)-box*.5;
        spot.y+=2.6;
        float sway=fallClock*(1.1+seed.y)+seed.z*30.;
        vec3 at=cameraPosition+spot+vec3(sin(sway),.12*cos(2.*sway),cos(sway*.8))*.34;
        if(wakeCount>0){vec2 push=passingWind(at);at+=vec3(push.x*1.9,length(push)*.7,push.y*1.9);}
        float away=length(at-cameraPosition),near=wakeCount>0?distance(at,wakeBody[0].xyz):9.;
        float grown=smoothstep(2.6,3.6,away)*(1.-smoothstep(19.,25.,length(spot.xz)))*smoothstep(2.3,3.1,near)
          *step(seed.w,mix(.16,1.,smoothstep(25.,110.,cameraPosition.y)));
        vec4 mvPosition=viewMatrix*vec4(at+transformed*tumbleInverse(tumble)*(.052+.03*seed.y)*grown,1.);
        gl_Position=projectionMatrix*mvPosition;
      `)
      // A row vector times the transpose turns the leaf the right way round.
      .replace('void main() {','mat3 tumbleInverse(mat3 m){return transpose(m);}\nvoid main() {')
  }
  mesh.frustumCulled=false;mesh.name='Falling leaves'
  w.group.add(mesh)
}
