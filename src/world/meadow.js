import * as T from 'three'
import {shadeCanopy} from './canopy.js'
import {geometry,clamp,smooth,random,color,noise,point,TAU} from './core.js'
import {noVerge} from '../surface.js'
import {plantBatch} from './plantVisibility.js'
import {receiveLamps} from './lamps.js'
import {fieldCrop,fieldShader} from './pasture.js'
import {coverTexture,weatherField} from './highlands.js'
import {gustField} from './slipstream.js'

// Each tuft uses two shallow, bowed strips. The lower vertices touch the
// ground along both axes. Wind acts on the tips, with a stiffer base.
function clump(mirror=false){
  const pos=[],uv=[],col=[],idx=[]
  for(let orientation=0;orientation<(mirror?1:2);orientation++){
    for(let i=0;i<3;i+=mirror?2:1){
      const side=i-1,depth=(1-side*side)*.19
      const x=orientation?depth:side,z=orientation?side:depth
      const k=pos.length/3
      pos.push(x,0,z,x+side*.046,1,z-.066)
      uv.push(.5+.496*side,.003,.5+.496*side,.997)
      col.push(.39,.42,.45,1.08,1.06,1.04)
      if(i)idx.push(k-2,k-1,k,k,k-1,k+1)
    }
  }
  return geometry(pos,idx,col,uv)
}

function vergeMaterial(w,field=false){
  const map=w.texture('/ground/verge.ktx2')
  map.anisotropy=4
  const mat=new T.MeshLambertMaterial({
    map,vertexColors:true,side:T.DoubleSide,alphaTest:.16,alphaToCoverage:true,
  })
  mat.onBeforeCompile=shader=>{
    receiveLamps(shader,w,1.16)
    shadeCanopy(shader,w,.87)
    Object.assign(shader.uniforms,w.wake.uniforms,{
      vergeTime:w.lampUniforms.rainClock,
      leafChance:{value:field?.032:w.forest||w.poiana?.35:w.pass?.041:w.alpine?.064:.18}
    })
    shader.vertexShader=`
      ${gustField}
      uniform float vergeTime,leafChance;
      uniform vec4 shadowSun;
      varying vec3 bankNormal;
      varying float leafy,leafLight,strip;
    `+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec2 bed=instanceMatrix[3].xz;
      float cell=fract(52.982*fract(dot(bed,vec2(.12737,.06528))));
      float zone=fract(8.42*cell+dot(bed,vec2(.172,.027)));
      float v0=step(.49,zone)+step(.77,zone);
      float row=mix(v0,3.,step(1.-leafChance,cell));
      leafy=step(2.9,row);
      // The two directions have different silhouettes.
      float colIndex=floor(4.*fract(cell*5.13+float(gl_VertexID/6)*.41));
      vMapUv=.25*(vec2(colIndex,3.-row)+vMapUv);
    `).replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 hillUp=normalize(cross(instanceMatrix[2].xyz,instanceMatrix[0].xyz));
      bankNormal=mat3(viewMatrix)*hillUp;
      vec3 eye=normalize(plantView.xyz-instanceMatrix[3].xyz);
      // Seen face-on from above, the two strips read as black crosses.
      // Let the surface take over, keeping the roots planted on the bank.
      float top=abs(dot(eye,hillUp));
      float fromAbove=smoothstep(.22,.82,top);
      strip=(1.-fromAbove)*(1.-.38*smoothstep(.35,.8,top));
      float scatter=max(0.,dot(-eye,shadowSun.xyz));
      leafLight=position.y*position.y*scatter*scatter*shadowSun.w;
      float wind=vergeTime*1.71+windPhase*.19+dot(bed,vec2(.71,.34));
      float gust=.71*sin(wind)+.29*sin(2.72*wind+position.x*2.7+zone*3.);
      vec2 drift=normalize(instanceMatrix[0].xz+vec2(.0001));
      vec2 rightward=vec2(drift.x,drift.y);
      transformed.xz+=rightward*position.y*(.032+windForce*.021)*gust;
      transformed.y*=(1.-leafy*.24)*(1.-.78*fromAbove);
      if(position.y>.01 && wakeCount>0){
        vec2 bow=passingWind(instanceMatrix[3].xyz)*(.84+.23*zone);
        float lean=dot(bow,bow);
        transformed.xz+=windLocal(bow)*position.y*length(instanceMatrix[1].xyz);
        transformed.y*=1.-.65*lean;
      }
    `)
    shader.fragmentShader='varying vec3 bankNormal; varying float leafy,leafLight,strip;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        float laneDistance=length(vViewPosition);
        // Keep fine stalks visible through the mip chain. The masks have
        // padded colour beyond their silhouettes to avoid dark outlines.
        diffuseColor.a*=strip*(1.+${field?'1.31':'.91'}*smoothstep(3.,29.,laneDistance));
        diffuseColor.rgb*=mix(vec3(1.),vec3(.76,1.,.79),leafy);
      `)
      .replace('#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        vec3 up=(viewMatrix*vec4(0.,1.,0.,0.)).xyz;
        normal=normalize(mix(${field?'bankNormal':'up'},normal,${field?'.088':'.23'}));
      `)
      .replace('#include <opaque_fragment>',`
        outgoingLight+=diffuseColor.rgb*vec3(.056,.067,.039);
        outgoingLight+=reflectedLight.directDiffuse*leafLight*vec3(.92,.784,.405);
        #include <opaque_fragment>
      `)
    if(field&&w.steppe){
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
        // The cut stems are pale straw even at the root. The leafy texture
        // supplies detail rather than tinting the entire field brown.
        float stem=dot(diffuseColor.rgb,vec3(.25,.62,.13));
        diffuseColor.rgb=vColor.rgb*(.186+1.01*stem);
      `)
    }else if(field&&w.survey){
      shader.uniforms.heathNoise={value:weatherField(w)}
      shader.uniforms.localLand={value:coverTexture(w)}
      shader.fragmentShader=fieldShader+shader.fragmentShader
        .replace('#include <color_fragment>',`
          ${fieldCrop}
          float silk=clamp(.61+1.56*meadowLum(diffuseColor.rgb),.65,1.81);
          diffuseColor.rgb=grass*silk*mix(vec3(1.),vColor.rgb,.64);
        `)
    }
  }
  mat.customProgramCacheKey=()=>field?(w.steppe?'stubble':'standing-hay'):'roadside-meadow'
  return mat
}

// Broad swathes of long hay break up the bare parcel surface. Work in a
// strip following the road, checking the other side of a bend before
// placing a tuft. The crop has a separate, much wider spread than the verge.
export function* hayFields(w){
  const {track}=w,r=random(165193)
  const blades=plantBatch(w,clump(),vergeMaterial(w,true),185,56)
  const sap=color(0xe4edbd),straw=color(0xffefd6),dull=color(0xbbbf9f)
  const half=track.width*.5
  for(let s=-86;s<track.length+106;s+=1.34){
    yield
    const p=track.sample(s)
    for(const side of [-1,1]){
      for(let j=0;j<57;j++){
        const k=(j+r())/57,d=half+4.87+k*(63+61*k)
        const q=point(p,d*side,0,(r()-.5)*(3.57+6*k))
        const {x,z}=q
        const swath=noise(.051*x+.019*z,.022*z+.009*x)
        const clump=noise(x*.202,z*.235)
        const dry=noise(x*.037-57.2,.027*z)
        const harvest=smooth(.19,.62,swath*.69+clump*.31)
        if(r()>.17+.78*harvest-.12*k)continue
        if(k>.39&&Math.abs(p.curvature)>.012&&side*p.curvature>0)continue
        if(w.hamlet.clear(x,z,1.1)||w.nearest(x,z).d<half+4.44)continue
        const h=w.ground(x,z)
        const ht=(.28+.37*harvest+.17*clump+.23*r())*(.73+.43*k)
        const width=(.66+.76*r()+.76*k)*(.78+.36*harvest)
        const tint=sap.clone().lerp(straw,clamp(.65*dry+.46*clump+r()*.33-.12))
        tint.lerp(dull,.11+.53*(1-harvest))
        tint.multiplyScalar(.96+.29*r())
        blades.add(x,h-.087*ht,z,0,r()*TAU,0,width,ht,width,tint,1)
      }
    }
  }
  blades.finish(clump(true))
}

export function* vergePlants(w) {
  const {track,forest,alpine}=w,r=random(track.length+8423)
  const half=track.width*.5
  const blades=plantBatch(w,clump(),vergeMaterial(w),107,35)
  const green=color(w.steppe?0xb7af60:w.lush?0x7faf4c:forest?0x98b662:alpine?0xa9b962:w.poiana?0xa3ab5e:0xa1b964)
  const dry=color(w.steppe?0xffd791:w.lush?0xb7bd5a:forest?0xe1b160:alpine?0xecbd69:w.poiana?0xefc97e:0xffd48c)
  const shadow=color(w.lush?0x536e3c:forest?0x697749:0x9a8b61)
  const spacing=w.lush?.166:forest?.255:alpine?.204:.239
  for(let s=track.circuit?0:-52;s<track.length+(track.circuit?0:62);s+=spacing){
    yield
    const p=track.sample(s)
    for(const side of [-1,1]){
      const group=noise(s*.039,side)
      const bare=noise(s*.012,side*76)
      for(let k=0;k<8;k++){
        const verge=(k+r())/8
        // Erratic gravel edge, short cut strip and deeper undisturbed sward.
        const margin=.44+.26*noise(s*.37,7.23*side)+.18*(bare-.45)
        const d=half+margin+verge*verge*(forest?6.6:alpine?10.3:8.7)
        if(track.gallery&&s>track.gallery[0]-1&&s<track.gallery[1]+1&&d<6.56)continue
        if(d<7.2&&noVerge(track,s))continue
        const q=point(p,side*d,0,(r()-.5)*1.3)
        const patch=noise(q.x*.62,q.z*.62)*.56+group*.44
        const probability=.07+1.79*(patch-.08)+.61*(bare-.49)-verge*.16
        if(r()>clamp(probability,.11,1))continue
        if(track.circuit&&w.plots.apron(q.x,q.z)>.58+.25*patch)continue
        const h=w.ground(q.x,q.z)
        const rise=w.ground(q.x+.52,q.z)-h,run=w.ground(q.x,q.z+.52)-h
        const slope=Math.hypot(rise,run)
        if(slope>(w.dam?.38:w.lush?.72:.54))continue
        const ledge=1-smooth(.24,.57,slope)*.68
        const size=.49+.47*noise(q.x*.32,q.z*.32)+.49*r()
        const short=smooth(.41,1.36,d-half)
        const height=(.22+patch*.47+.23*r()**2)*size*(.51+short*.63)*ledge*(w.steppe?.81:forest?.88:1)
        // Keep the entire crossed card, including the bowed tip and wind
        // travel, on the shoulder. The inner tufts can be taller than wide.
        const width=Math.min(height*(.73+r()*.68),track.circuit?.80*(d-half):Infinity)
        const warm=clamp(noise(q.x*.21,q.z*.21)*1.43+r()*.49-(w.steppe?.254:w.lush?.98:forest?.73:.51))
        const c=green.clone().lerp(dry,warm).lerp(shadow,.54*verge*bare)
        c.multiplyScalar((.76+r()*.61)*(.91+.25*patch))
        blades.add(q.x,h-height*.076-.009,q.z,0,r()*TAU,0,width,height,width,c,1)
      }
    }
  }
  blades.finish(clump(true))
}

// Harvested rows past the edge of the road. Use oblique clumps of stubble
// so the driving line doesn't look like a continuous hedge on the plateau.
export function* stubble(w){
  const r=random(319247),grass=plantBatch(w,clump(),vergeMaterial(w,true),163,63)
  for(let s=-48;s<w.track.length+64;s+=1.02){
    yield
    const p=w.track.sample(s)
    for(const side of [-1,1]){
      const arid=noise(.021*s,side*27)
      for(let d=6.9;d<53;d+=.89+.027*d){
        const q=point(p,(d+(.89+.019*d)*(1.56*r()-.78))*side,0,1.66*r()-.83)
        const {x,z}=q
        if(w.vines?.inside(x,z)&&r()>.13)continue
        if(Math.abs(p.curvature)>.008&&w.nearest(x,z).d<6.12)continue
        const swathe=noise(x*.098,z*.072)
        if(r()*.72>swathe+.17)continue
        const y=w.ground(x,z)
        if(y<w.waterLevel+.79)continue
        const broad=.79+.84*r()+.022*d
        const height=(.226+.394*r())*(.63+.62*swathe)*(.74+.7*arid)
        const tint=color(arid>.57?0xefca7a:swathe>.42?0xc0ad57:0xd9bf78,.73+r()*.62)
        grass.add(x,y-.035,z,0,.51+r()*2.49,0,broad,height,broad,tint,1)
      }
    }
  }
  grass.finish(clump(true))
}
