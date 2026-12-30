import * as T from 'three'
import {clamp,mix,smooth,noise,geometry,point,random} from './core.js'
import {outcrops,rim,toe} from './bicaz.js'
import {receiveLamps} from './lamps.js'
import {reflectionLayer} from './probe.js'
import {waterLayer} from './wetMirror.js'
import {shadeCanopy} from './canopy.js'
import {weatherField} from './highlands.js'
import {industrialRanges} from './industrialRanges.js'

// The two limestone surveys are at different physical scales. Use the
// broken beds for the large faults and the denser vertical cracks on the
// near rock. Water tracks run down the face, independent of the bedding.
export function limestone(w){
  const mat=new T.MeshStandardMaterial({
    vertexColors:true,side:T.DoubleSide,roughness:.89,metalness:0,
    map:w.texture('/ground/marble_cliff_06_diff.ktx2'),
    normalMap:w.texture('/ground/marble_cliff_06_nor_gl.ktx2',true),
    normalScale:new T.Vector2(.94,.94)
  })
  const strata={
    cracks:{value:w.texture('/ground/marble_cliff_01_diff.ktx2')},
    seams:{value:w.texture('/ground/marble_cliff_01_nor_gl.ktx2',true)},
    lichen:{value:w.texture('/ground/mossy_rock_diff.ktx2')},
    stonePatch:{value:weatherField(w)}
  }
  mat.onBeforeCompile=shader=>{
    receiveLamps(shader,w,1.2)
    shadeCanopy(shader,w,.57)
    Object.assign(shader.uniforms,strata)
    shader.fragmentShader=`
      uniform sampler2D cracks,seams,lichen,stonePatch;
      float strat(vec2 p){
        vec2 i=floor(p),f=fract(p);
        return texture2D(stonePatch,(i+.5+f*f*(3.-2.*f))/256.).r;
      }
    `+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec2 m=vMapUv;
        float f=strat(m*vec2(1.43,.93));
        float calcium=strat(m*vec2(4.3,.76));
        vec2 alternate=mat2(.997,.073,-.073,.997)*m*1.89+vec2(.31, .76);
        float fine=smoothstep(.12,.87,f+.22*calcium-.12);
        vec3 base=mix(texture2D(map,m).rgb,texture2D(cracks,alternate).rgb,fine);
        float luma=dot(base,vec3(.27,.58,.15));
        float oxide=smoothstep(.51,.91,strat(m*vec2(1.32,2.38)+.47)+.12*calcium);
        float trickle=strat(m*vec2(18.,.65)+vec2(.09*f,0.));
        float streak=.48*trickle+.52*calcium;
        vec3 limestone=mix(vec3(luma)*vec3(.94,.962,1.),base,.092+.67*oxide);
        vec3 organic=texture2D(lichen,vec2(-1.48,1.51)*m+.3).rgb;
        float growth=smoothstep(.62,.95,streak+.17*(1.-f));
        limestone=mix(limestone,organic*vec3(.58,.68,.44),.76*growth);
        float damp=smoothstep(.44,.9,.61*streak+.39*strat(m*vec2(.58,2.67)));
        diffuseColor.rgb*=limestone*(1.12-.69*damp);
      `)
      .replace('#include <normal_fragment_maps>',`
        vec3 nRock=mix(texture2D(normalMap,vNormalMapUv).xyz,texture2D(seams,alternate).xyz,fine)*2.-1.;
        nRock.xy*=normalScale;
        normal=normalize(tbn*nRock);
      `)
  }
  return mat
}

const fracture=h=>1-2*Math.abs(.5-h)
// Spaced down the wall to concentrate the silhouette budget where the
// driver can see the undercut. Upper faces have larger projecting blocks.
const profile=[-3.68,-1.62,-.52,.07,.63,1.08,1.94,2.76,3.54,4.14,4.83,5.96,7.44,9.1,10.8,13.55,16.3,18.64,21.4,25.9,30.1,35.9,41.9,47.8,54,62,70,78,87,97,111,126,150]

export function* makeKarst(w){
  const mat=limestone(w),track=w.track
  const rng=random(2474)
  const ledges=w.ledges=[]
  const feet=w.rockFeet=[]
  for(const face of outcrops){
    const [start,end,side,horizontal,height,rake]=face
    const n=Math.ceil((end-start)/(horizontal<9?.77:1.43))
    const last=profile.findIndex(p=>p>=height*1.245)
    const stride=last+4
    const cols=[],raw=[],uv=[],ix=[],tint=[]
    const tone=.74+.48*rng(),u0=10*rng(),v0=10*rng()
    const near=horizontal<12,mask=side<0
    for(let i=0;i<=n;i++){
      yield
      const s=mix(start,end,i/n)
      const p=track.sample(s)
      const footing=toe(s,face)
      const top=rim(s,face)
      const k0=raw.length/3
      const angle=Math.sin(.039*s)*.14+side*.173
      const fretted=.82+.48*noise(.061*s,.87)
      const lip=1.77*noise(.097*s,-9.6)-.74
      const bottom=w.ground(p.x+side*footing*Math.cos(p.heading),p.z+side*footing*Math.sin(p.heading))
      const base=clamp(bottom-p.y,-6,9)
      const overlap=smooth(2,11,top)
      let back=null
      for(let j=0;j<stride;j++){
        const cap=j>last
        const part=Math.min(1,Math.max(0,profile[Math.min(j,last)]/profile[last]))
        const h=j<4?profile[j]:top*part
        const elev=base+h
        const u=s+.247*elev*side
        const wave=fracture(noise(u*.092,elev*.041+v0))
        const blade=fracture(noise(u*.267,elev*.086+v0))
        const band=elev+.18*s+.51*wave
        const bed=fracture(noise(s*.038,band*.299))
        const fold=noise(.0395*s,.083*elev)
        const fine=(noise(.66*elev,.68*s)-.5)
        const notch=smooth(.52,.92,bed)*.94+.23*blade
        const power=clamp((elev+3)*.07)
        let offset=footing+(.43*notch+.46*blade-.27)*fretted+fine*.17+.31*(fold-.5)
        offset+=rake*Math.max(0,h-4.1)*(.51+1.07*fold)
        offset+=power*overlap*(wave*2.35+blade*1.35+.75*bed-2.27)*clamp(h*.14,.12,3.7)
        offset-=smooth(2.42,5.33,h)*(1-smooth(5.52,10,h))*lip
        offset=Math.max(h>3.6?3.4:4.39,offset)
        const cr=Math.abs(p.curvature)
        // Prevent large outward displacements folding back through the
        // inside of a tight bend or across a neighbouring hairpin.
        if(cr>.017&&side*p.curvature>0)offset=Math.min(offset,Math.max(footing+.2,.88/cr))
        let rise=elev+Math.min(1,Math.max(0,h*.24))*(.45*(bed-.5)+.39*fine+1.58*(wave-.5))
        if(cap){
          const q=j-last
          offset=back.offset+[0,1.86,5.6,8.2][q]
          rise=back.rise-(q===3?top+12:q*.89)
        }
        const drift=cap?back.drift:clamp(h*.091,.22,1)*(.75*(blade-.5)+.15*fine)
        const m=point(p,side*offset,0,drift)
        m.y=p.y+rise
        if(j===last)back={offset,rise,drift}
        if(j===5){
          cols[i]=m
          if(i%5===0)feet.push({x:m.x,z:m.z,top})
        }
        if(cap&&j===last+1&&top>12&&rng()<.35){
          const q=w.nearest(m.x,m.z)
          if(q.d>8&&m.y>q.y+6)ledges.push({x:m.x,z:m.z,y:m.y-1.6,h:3.3+rng()*8.6})
        }
        raw.push(m.x,m.y,m.z)
        const damp=clamp(smooth(-.3,4.5,h)*.47+.53)
        const ao=(.75+.42*wave-.21*notch+.28*fold)*tone*damp
        const mineral=noise(s*.094,elev*.04)*.22
        tint.push(ao*(.88+mineral),ao*.989,ao*(1.09-mineral))
        uv.push(u0+(.123*s+angle*rise*.095),v0+(.123*m.y-.032*s+.11*wave))
        if(i&&j){
          const a=k0+j,b=a-stride
          if(mask)ix.push(b-1,a-1,a,b-1,a,b)
          else ix.push(b-1,a,a-1,b-1,b,a)
        }
      }
    }
    // Thicken the cheeks at the free ends. End faces share the limestone
    // but retain a distinct normal along the cut.
    for(const i of [0,n]){
      const head=raw.length/3
      const p=track.sample(i===0?start:end)
      for(let j=0;j<stride;j++){
        const a=3*(i*stride+j)
        const x=raw[a],y=raw[a+1],z=raw[a+2]
        const d=(x-p.x)*Math.cos(p.heading)+(z-p.z)*Math.sin(p.heading)
        raw.push(x,y,z)
        uv.push(u0+d*.123,v0+y*.123)
        tint.push(tint[a],tint[a+1],tint[a+2])
      }
      const foot=head+stride-1
      for(let j=1;j<stride-1;j++){
        if((i===0)===mask)ix.push(foot,head+j-1,head+j)
        else ix.push(foot,head+j,head+j-1)
      }
    }
    const mesh=new T.Mesh(geometry(raw,ix,tint,uv),mat)
    mesh.name='Hășmaș • limestone '+start
    mesh.castShadow=mesh.receiveShadow=mesh.userData.rockShadow=mesh.userData.obstacle=true
    mesh.layers.enable(reflectionLayer)
    mesh.layers.enable(waterLayer)
    industrialRanges(mesh)
    w.put(mesh,812,false,290)
    if(w.course){
      for(let i=2;i<=n+1;i+=2){
        const a=cols[i-2],b=cols[Math.min(n,i)],delta=b.clone().sub(a)
        const p=a.clone().lerp(b,.5)
        p.y=Math.min(a.y,b.y)-4.5
        w.course.box(p,.65+Math.hypot(delta.x,delta.z),.43,Math.max(8,height*.84),Math.atan2(delta.z,delta.x),'rock')
      }
    }
  }
}
