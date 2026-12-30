import * as T from 'three'
import {receiveLamps} from '../lamps.js'
import {shadeCanopy} from '../canopy.js'
import {weatherField} from '../highlands.js'
import {reflectionLayer} from '../probe.js'
import {babele,sphinx} from './sites.js'

// The Sphinx and Babele, sculpted by tools/hillclimbs/rocks.mjs.
const names=['sphinx','babele','pale'],places={sphinx,babele,pale:babele}
export function readRocks(data){
  const rocks={}
  let at=0
  for(const name of names){
    const [points,corners,posts]=new Uint32Array(data,at,3);at+=12
    const take=(type,n)=>{const list=new type(data,at,n);at+=n*type.BYTES_PER_ELEMENT;return list}
    rocks[name]={posts:take(Float32Array,posts*4),index:take(Uint32Array,corners),facing:take(Int8Array,points*4),points:take(Int16Array,points*3)}
    at+=points*6%4
  }
  if(at!==data.byteLength)throw Error('Missing rocks of the Bucegi')
  return rocks
}
export function rockShape({points,facing,index},site){
  const n=points.length/3,pos=new Float32Array(n*3),norm=new Float32Array(n*3),bed=new Float32Array(n*4)
  const [rx,rz]=site.right,[vx,vz]=site.viewer
  for(let i=0;i<n;i++){
    const u=points[3*i]/1000,v=points[3*i+1]/1000,t=points[3*i+2]/1000,[x,z]=site.place(u,t)
    pos.set([x,site.y+v,z],3*i)
    const a=facing[4*i]/127,b=facing[4*i+1]/127,c=facing[4*i+2]/127
    norm.set([a*rx+c*vx,b,a*rz+c*vz],3*i)
    bed.set([u,v,t,facing[4*i+3]/127],4*i)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(pos,3))
  g.setAttribute('normal',new T.BufferAttribute(norm,3))
  g.setAttribute('bed',new T.BufferAttribute(bed,4))
  g.setIndex(new T.BufferAttribute(n<65536?Uint16Array.from(index):index,1))
  g.computeBoundingSphere()
  return g
}

// Weathered sandstone and conglomerate in fine level beds: grey where rain
// and sun reach it, ochre in the shelter of the ledges, with pale and orange
// lichen on what faces the sky.
// "ledge" is the height below which feet keep the rock clean, "rim" the one
// above which orange lichen grows.
function sandstone(w,{limestone=false,ledge='.4',rim='20.'}={}){
  const mat=new T.MeshStandardMaterial({
    map:w.texture('/ground/rock_face_01_diff.ktx2'),normalMap:w.texture('/ground/rock_face_01_nor_gl.ktx2',true),
    normalScale:new T.Vector2(.9,.9),roughness:.97,envMapIntensity:.32})
  const field=weatherField(w)
  mat.onBeforeCompile=shader=>{
    receiveLamps(shader,w,1)
    shadeCanopy(shader,w,.8)
    shader.uniforms.crust={value:field}
    shader.vertexShader='attribute vec4 bed;varying vec4 vBed;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vBed=bed;`)
    shader.fragmentShader=`
      varying vec4 vBed;
      uniform sampler2D crust;
      float speckle(vec2 p){vec2 i=floor(p),f=fract(p);return textureLod(crust,(i+.5+f*f*(3.-2.*f))/256.,0.).r;}
      float lumOf(vec4 c){return dot(c.rgb,vec3(.3,.55,.15));}
      float speckle3(vec3 p,vec3 k){return speckle(p.zy)*k.x+speckle(p.xz)*k.y+speckle(p.xy)*k.z;}
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 rock=vBed.xyz;
      vec3 axis=normalize(vNormal*mat3(viewMatrix));
      vec3 k=pow(abs(axis),vec3(4.));k/=dot(k,vec3(1.));
      vec3 wall=(cameraPosition-vViewPosition*mat3(viewMatrix))*.43;
      // The scan gives the grain only: its brightness against its own average.
      vec3 wide=wall*.55+.3,near3=wall*2.1;
      float grain=lumOf(texture2D(map,wide.zy))*k.x+lumOf(texture2D(map,wide.xz))*k.y+lumOf(texture2D(map,wide.xy))*k.z;
      float fine=lumOf(texture2D(map,near3.zy))*k.x+lumOf(texture2D(map,near3.xz))*k.y+lumOf(texture2D(map,near3.xy))*k.z;
      float mean=lumOf(textureLod(map,wall.xy,9.));
      grain=clamp(grain/mean,.35,2.2);fine=clamp(fine/mean,.35,2.2);
      float away=length(vViewPosition),near=1.-smoothstep(18.,75.,away);
      float broad=speckle3(rock*.9,k),patchy=speckle3(rock*2.7+broad,k);
      // Beds that swell, thin out and start again.
      float level=rock.y+.06*rock.x+.55*speckle3(rock*.31+5.,k)+.12*(broad-.5);
      float show=smoothstep(.34,.72,speckle3(vec3(rock.x*.6,rock.y*1.6,rock.z*.6)+2.,k));
      float lines=mix(.5,speckle(vec2(level*8.,rock.x*.30+rock.z*.2))*.5+speckle(vec2(level*21.,rock.x*.7-rock.z*.4))*.5,.25+.75*show);
      // Single flecks close by, their average far off.
      float blur=smoothstep(.09,.30,fwidth(rock.x)+fwidth(rock.y)+fwidth(rock.z));
      float dots=.55*speckle3(rock*8.5+patchy*2.,k)+.45*speckle3(rock*21.,k);
      ${limestone?`
      vec3 stone=mix(vec3(.36,.335,.285),vec3(.52,.49,.43),smoothstep(.25,.75,.6*patchy+.4*broad))*pow(grain,.55)*pow(fine,.5);
      float rust=smoothstep(.55,.72,.45*patchy+.30*broad+.25*dots+.10*(1.-axis.y));
      stone=mix(stone,vec3(.40,.20,.075),rust*.5);
      stone*=1.-.55*smoothstep(.66,.74,speckle3(rock*7.,k))*(1.-blur);
      `:`
      vec3 stone=mix(vec3(.222,.208,.170),vec3(.318,.301,.250),smoothstep(.15,.85,.46*lines+.54*broad));
      stone*=mix(1.,.74,smoothstep(.62,.82,lines)*show)*pow(grain,.30)*mix(1.,pow(fine,.60),.35+.65*near);
      // Sheltered faces keep a warm crust.
      stone=mix(stone,stone*vec3(1.14,.98,.78),smoothstep(.40,.8,broad)*.6);
      float open=smoothstep(.50,.92,vBed.w);
      // Lichen in pale flecks, close together along some beds, and orange on
      // the rims of the caps.
      float colony=smoothstep(.34,.70,.55*speckle3(rock*.55+3.,k)+.45*speckle(vec2(level*3.1,rock.x*.4+rock.z*.3)))*open*(1.-.75*smoothstep(${ledge},${ledge}-.9,rock.y));
      float fleck=mix(smoothstep(.70-.30*colony,.76-.30*colony,dots),colony*.42,blur);
      stone=mix(stone,vec3(.56,.555,.50)*(.85+.3*patchy),fleck*colony*.86);
      float orange=smoothstep(.50,.74,.5*patchy+.3*broad+.2*dots)*open*smoothstep(${rim},${rim}+.8,rock.y);
      stone=mix(stone,vec3(.36,.19,.085)*(.7+.6*dots),orange*.52);
      `}
      stone*=mix(.55,1.,smoothstep(.08,.8,vBed.w));
      diffuseColor.rgb=stone;
    `)
    .replace('#include <normal_fragment_maps>',`
      vec2 nx=texture2D(normalMap,wide.zy).xy+texture2D(normalMap,near3.zy).xy-1.,ny=texture2D(normalMap,wide.xz).xy+texture2D(normalMap,near3.xz).xy-1.,nz=texture2D(normalMap,wide.xy).xy+texture2D(normalMap,near3.xy).xy-1.;
      vec3 bump=vec3(0.,nx.yx)*k.x+vec3(ny.x,0.,ny.y)*k.y+vec3(nz,0.)*k.z;
      ${limestone?'':'bump.y+=near*show*.8*(speckle(vec2(level*21.+.35,rock.x*.7-rock.z*.4))-speckle(vec2(level*21.-.35,rock.x*.7-rock.z*.4)));'}
      normal=normalize(normal+mat3(viewMatrix)*(bump-axis*dot(bump,axis))*normalScale.x);
    `)
    .replace('#include <aomap_fragment>',`
      reflectedLight.indirectDiffuse*=mix(.30,1.,vBed.w);
      reflectedLight.indirectSpecular*=vBed.w*vBed.w;
    `)
  }
  mat.customProgramCacheKey=()=>'bucegi-rock-'+limestone+ledge+rim
  return mat
}

export function* makeRocks(w){
  const {rocks}=w.survey,stone={sphinx:sandstone(w),babele:sandstone(w,{ledge:'-1.1',rim:'2.6'}),pale:sandstone(w,{limestone:true})}
  for(const name of names){
    const site=places[name],mesh=new T.Mesh(rockShape(rocks[name],site),stone[name])
    mesh.name=name==='sphinx'?'Sfinxul':'Babele'
    mesh.castShadow=mesh.receiveShadow=true
    mesh.layers.enable(reflectionLayer)
    w.put(mesh,name==='pale'?320:1500,name!=='pale')
    const {posts}=rocks[name]
    for(let i=0;i<posts.length;i+=4){
      const [x,z]=site.place(posts[i],posts[i+1])
      w.course.post({x,y:w.ground(x,z),z},posts[i+2],posts[i+3],'rock')
    }
    yield
  }
}
