import {whole} from '../steps.js'
import {sunflowerPlot} from './sunflowers.js'
import {gustField} from './slipstream.js'
import {keptOpen} from './paddocks.js'
import * as T from 'three'
import {compiled,upload} from '../warmUp.js'
import {reflectionLayer} from './probe.js'
import {random,clamp,noise,color,point,smooth,TAU} from './core.js'
import {branchAtlas,treeProfile,treeShape} from './branches.js'
import {evergreen} from './conifers.js'
import {canopySteps} from './canopy.js'
import {receiveLamps} from './lamps.js'
import {sunVector} from '../climate.js'
import {towerExclusion,treeLineSteps} from './copse.js'
import {treeCard,orientCard} from './treeCards.js'
import {standAt} from './pasture.js'
import {alpinePine,treeline} from './krummholz.js'
import {winterStand} from './sighisoara/trees.js'
import {snowOnSpruce,snowOnBark,twigCover,farCover} from './winter/snowyTrees.js'

const V=T.Vector3
const storageCell=48
const cells=(x,z)=>Math.floor(x/storageCell)*65536+Math.floor(z/storageCell)
// Sorting and uploading the forest costs much more than updating its eye.
// Always have the next detailed specimen available before its fade begins.
export const batchTravel=.8
const slope=.064,offset=.32,minReach=.59
export const detailReach=height=>clamp(height*slope+offset,minReach,1)
const reachGLSL=`clamp(h*${slope}+${offset},${minReach},1.)`
export const shrubRange=128

// A small library of trees is baked into a mipmapped atlas at load. Only
// trees near the camera use individual limbs. Both levels share dimensions,
// crown, trunk and colours, including the bare part below the canopy.
async function bake(renderer,models,target,bark,foliage,needles,winter){
  const scene=new T.Scene()
  const camera=new T.OrthographicCamera(-4,4,target.height/(target.width*.25),0,.1,8)
  camera.position.z=3
  const leaf=new T.MeshBasicMaterial({map:foliage,vertexColors:true,side:T.DoubleSide,alphaTest:.32,toneMapped:false})
  const layers=needles.map(map=>new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:.48,toneMapped:false}))
  const stem=new T.MeshBasicMaterial({map:bark,vertexColors:true,side:T.DoubleSide,toneMapped:false})
  if(winter){
    // Bare twigs are thinner than a texel. Blend them over the limbs.
    leaf.transparent=true;leaf.alphaTest=.01;leaf.depthWrite=false
    stem.onBeforeCompile=snowOnBark
    for(const material of layers)material.onBeforeCompile=snowOnSpruce
  }
  for(const [i,shape] of models.entries()){
    if(!shape)continue
    // Rotate in tree space before fitting the silhouette to the atlas.
    for(let view=0;view<4;view++){
      const projection=new T.Group()
      projection.position.set(-3.5+i%2*4+view,Math.floor(i/2)+.094,0)
      projection.scale.set(1/shape.aspect,1/1.42,1)
      for(const [buffer,surface] of [[shape.wood,stem],[shape.crown,shape.layered?layers[shape.atlas]:leaf]]){
        const o=new T.Mesh(buffer,surface)
        o.rotation.y=view*TAU/4
        projection.add(o)
      }
      scene.add(projection)
    }
  }
  renderer.setRenderTarget(target)
  const started=renderer.compile(scene,camera)
  renderer.setRenderTarget(null)
  await compiled(renderer,started)
  await upload(renderer,[bark,foliage,...needles])
  const old=renderer.getRenderTarget()
  const col=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
  try{
    renderer.setRenderTarget(target)
    renderer.setClearColor(0,0)
    renderer.clear()
    renderer.render(scene,camera)
  }finally{
    renderer.setRenderTarget(old)
    renderer.setClearColor(col,alpha)
    leaf.dispose();stem.dispose()
    for(const material of layers)material.dispose()
  }
}

export function treeMaterials(w,atlas,twigs,bark,needles,env){
  const crown=new T.MeshLambertMaterial({
    map:twigs,side:T.DoubleSide,vertexColors:true,transparent:true,forceSinglePass:true
  })
  const trunk=new T.MeshLambertMaterial({map:bark,vertexColors:true,transparent:true})
  const far=new T.MeshBasicMaterial({map:atlas.texture,side:T.DoubleSide,transparent:true,
    forceSinglePass:true,depthWrite:false,alphaTest:.31})
  // Do not write a wall of depth in front of the branches during a blend.
  // A cheap silhouette pass after the close trees supplies depth for fog,
  // glass, exposure, temporal reprojection and the rest of the scenery.
  const silhouette=new T.MeshDepthMaterial({map:atlas.texture,side:T.DoubleSide,
    transparent:true,forceSinglePass:true,colorWrite:false,alphaTest:.31})
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,
    map:atlas.texture,side:T.DoubleSide,alphaTest:.31})
  // Shadow casters and distant trees face the light and the eye respectively.
  // Align with gravity, including on steeply banked roads.
  const {winter}=w.track,orient=shader=>orientCard(shader,atlas,measured(w))
  depth.onBeforeCompile=orient
  silhouette.onBeforeCompile=shader=>{
    orient(shader)
    Object.assign(shader.uniforms,env)
    shader.vertexShader=`
      uniform int overlapCount;
      uniform vec3 eye;
      uniform float threshold,forestRange;
      varying float strength;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float reach=distance(instanceMatrix[3].xz,eye.xz);
      float h=instanceMatrix[1].y;
      float zone=threshold*${reachGLSL};
      if(gl_InstanceID>=overlapCount||reach<.69*zone){
        gl_Position=vec4(0.,0.,2.,1.);
        return;
      }
      int species=int(cell.y)*2+(int(cell.x)/4);
      float limit=(species==7||species>=14)?${shrubRange.toFixed(1)}:forestRange;
      strength=smoothstep(.57*zone,.9226*zone,reach)*(1.-smoothstep(.79*limit,limit,reach));
    `)
    shader.fragmentShader='varying float strength;\n'+shader.fragmentShader
      .replace('#include <alphatest_fragment>',`
        diffuseColor.a*=strength;
        #include <alphatest_fragment>
      `)
  }
  // Against the brightest sky one form of a tree is solid before the other
  // starts to fade, or the sky would shine through both of them.
  const solid=!!w.poiana
  function surface(shader,distant,leaves,outer=false,part=''){
    const skip=outer?'gl_InstanceID<overlapCount':distant?'lod<=0.':'lod>=1.'
    if(distant){
      orient(shader)
      shader.vertexShader='varying vec4 support;\n'+shader.vertexShader
        .replace('vMapUv=(vec2(card.x',`
          // The stem is often narrower than the last mip's coverage.
          float scaleX=instanceMatrix[0].x;
          support.xyz=vec3(card.x*scaleX,card.y,instanceMatrix[1].y);
          vMapUv=(vec2(card.x`)
      shader.fragmentShader='varying vec4 support;\n'+shader.fragmentShader
    }
    Object.assign(shader.uniforms,env,leaves?w.wake.uniforms:null)
    const prelude=`
      ${leaves?gustField:''}
      varying float lod;
      ${outer?'uniform int overlapCount;':''}
      uniform vec3 eye;
      uniform float threshold;
      uniform float forestRange;
      uniform float windTime;
      uniform vec3 skyFill;
      uniform vec3 canopySun;
      uniform float sunStrength;
    `
    const sway=leaves?`
      float wind=windTime+dot(instanceMatrix[3].xz,vec2(.43,.64));
      float gust=(sin(wind)*.005+sin(wind*2.7+position.z*19.)*.0015)*(.84+.09*windForce);
      transformed.x+=gust*position.y*position.y;
      transformed.z+=gust*.58*position.y;
      if(wakeCount>0){
        vec3 limb=(instanceMatrix*vec4(position,1.)).xyz;
        float compliance=smoothstep(.04,.57,position.y)+.41*smoothstep(.03,.24,length(position.xz));
        float give=min(.24,h*.135)*compliance;
        transformed.xz+=windLocal(passingWind(limb))*give;
      }
    `:''
    // Wrap the key light around the canopy. Backlit clusters transmit
    // warm sunlight along their edges. The deeply shaded interior stays cool.
    const azimuth=distant?`
      vec2 lateral=right.xz;
      vec2 front=vec2(-lateral.y,lateral.x);
      vec2 radial=lateral*card.x*2.35+front*.68;
    `:`
      vec2 leafPos=(mat3(instanceMatrix)*vec3(position.x,0.,position.z)).xz;
      vec2 radial=leafPos*inversesqrt(dot(leafPos,leafPos)+.0001);
    `
    const light=leaves||distant?`
      ${azimuth}
      float height=clamp(position.y,0.,1.);
      float key=clamp(.24+dot(radial,canopySun.xz)*.78+.38*height,0.,1.);
      float transmission=smoothstep(.04,.91,dot(rootToEye.xz/max(.01,reach),canopySun.xz));
      float rim=transmission*(.18+.82*height);
      float intensity=.35+.83*height;
      vec3 silver=vec3(.82,.92,1.04)*(.48+.197*height);
      vec3 soft=vec3(1.,.817,.487)*intensity*(.103+1.16*key+.51*rim);
      float soilLight=mix(.41,1.,smoothstep(.0,.56,height));
      float shrubs=1.-smoothstep(2.6,6.8,h);
      vColor.rgb*=skyFill*mix(vec3(.94),silver+soft,sunStrength)
        *mix(.86+.14*height,soilLight,shrubs);
    `:''
    shader.vertexShader=prelude+shader.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec3 rootToEye=instanceMatrix[3].xyz-eye;
        float reach=length(rootToEye.xz);
        float h=${distant?'instanceMatrix[1].y':'length(instanceMatrix[1].xyz)'};
        float zone=threshold*${reachGLSL};
        lod=clamp((reach/zone-.57)/.43,0.,1.);
        // A tree's whole batch entry shares a root and height. Collapse
        // the unused representation before rasterising it. A zero-weight
        // card can cover most of the view as we pass under a large spruce.
        // Depth and reflection cameras still need their own silhouettes.
        if(${skip}){
          gl_Position=vec4(0.,0.,2.,1.);
          return;
        }
        ${distant?`
          int species=int(cell.y)*2+(int(cell.x)/4);
          float limit=(species==7||species>=14)?${shrubRange.toFixed(1)}:forestRange;
          // Keep the coverage independent from the near/detail transition.
          support.w=1.-smoothstep(limit*.79,limit,reach);
        `:''}
        ${sway}
        ${light}
      `)
    shader.fragmentShader='varying float lod; uniform float clearDepth;\n'+shader.fragmentShader
      .replace('#include <alphatest_fragment>',`
        // Blend the fringe, retaining depth writes for the rest. A fixed
        // screen-door pattern shimmers as the car passes each tree line.
        ${distant?'diffuseColor.rgb/=max(.19,diffuseColor.a);':''}
        float foliage=${winter?(distant?farCover:twigCover):`smoothstep(${distant?'.116,.697':'.194,.71'},diffuseColor.a)`};
        float contribution=${solid?(distant?'smoothstep(.0,.42,lod)*support.w':'1.-smoothstep(.42,1.,lod)'):distant?'smoothstep(.0,.82,lod)*support.w':'1.-smoothstep(.18,1.,lod)'};
        ${distant?`
          // Integrate the trunk width across the pixel. Keep the silhouetted
          // top of the stem joined to the crown even at grazing angles.
          float footprint=max(.001,fwidth(support.x));
          float diameter=clamp(support.z*.023,.062,.61);
          float base=1.-smoothstep(.20,.49,support.y);
          float width=diameter*mix(.53,1.1,base);
          float trunkCover=(1.-smoothstep(.21,1.02,abs(support.x)/footprint))
            *smoothstep(-.037,.005,support.y)*base
            *smoothstep(.085,.35,footprint)*smoothstep(3.,5.,support.z);
          trunkCover*=clamp((width+.14)/footprint,.518,.91);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.042,.033,.019),
            (1.-smoothstep(.12,.67,foliage))*smoothstep(.015,.14,trunkCover));
          foliage=max(foliage,trunkCover);
        `:''}
        ${part==='core'?'if(foliage<.55)discard;foliage=1.;':part==='fringe'?'if(foliage>=.55)discard;foliage*=1.8;':''}
        diffuseColor.a=foliage*contribution;
        // Only the moving chase lens gets branch clearance. Keep the
        // tree in the world, in its shadow and in reflections.
        if(clearDepth>0.){
          float z=1./max(.0001,gl_FragCoord.w);
          diffuseColor.a*=smoothstep(clearDepth-.95,clearDepth+.54,z);
        }
        if(foliage<.066||diffuseColor.a<.012)discard;
      `)
    if(leaves){
      // Use the shadow cast by the actual scene on nearby branch layers.
      // Both sides transmit diffuse light through a needle. Using the
      // projection planes as leaf normals would reveal each flat strip.
      shader.fragmentShader='uniform float sunStrength;\n'+shader.fragmentShader
        .replace('#include <shadowmap_pars_fragment>',`
          #include <shadowmap_pars_fragment>
          #include <shadowmask_pars_fragment>
        `).replace('#include <opaque_fragment>',`
          float block=(1.-getShadowMask())*(1.-lod)*(.16+.48*sunStrength);
          outgoingLight=diffuseColor.rgb*(1.-block*vec3(1.09,1.,.87));
          #include <opaque_fragment>
        `)
    }
    if(!distant)receiveLamps(shader,w,leaves?.93:1.04)
  }
  trunk.onBeforeCompile=s=>{surface(s,false,false);if(winter)snowOnBark(s)}
  // Under a bright sky the soft edges have to wait for the leaves of every
  // other kind of tree. "fringe" holds them back for a pass of their own.
  const split=!!w.poiana
  crown.onBeforeCompile=s=>surface(s,false,true,false,split?'core':'')
  const softened=mat=>{
    const soft=mat.clone()
    soft.depthWrite=false
    soft.onBeforeCompile=s=>surface(s,false,true,false,'fringe')
    soft.customProgramCacheKey=()=>'canopy-sway-fringe'
    return soft
  }
  const layers=needles.map(map=>{
    const mat=crown.clone()
    mat.map=map
    mat.onBeforeCompile=winter?s=>{surface(s,false,true);snowOnSpruce(s)}:crown.onBeforeCompile
    mat.customProgramCacheKey=()=>winter?'canopy-sway-snow':split?'canopy-sway-core':'canopy-sway'
    return mat
  })
  far.onBeforeCompile=s=>surface(s,true,false)
  const outer=far.clone()
  outer.depthWrite=true
  outer.onBeforeCompile=s=>surface(s,true,false,true)
  const dress=winter?'-snow':'',handover=solid?'-solid':''
  outer.customProgramCacheKey=()=>'canopy-depth-colour-'+atlas.height+dress+handover
  trunk.customProgramCacheKey=()=>'conifer-wood'+dress+handover
  crown.customProgramCacheKey=()=>winter?'bare-twigs':split?'canopy-sway-core':'canopy-sway'
  far.customProgramCacheKey=()=>'canopy-distance-'+atlas.height+dress+handover
  depth.customProgramCacheKey=()=>'canopy-shadow-'+atlas.height+dress
  silhouette.customProgramCacheKey=()=>'canopy-depth-'+atlas.height+dress
  return {crown,layers,trunk,far,outer,depth,silhouette,soft:split?softened:null}
}

// The two scanned stands come with measured outlines for their cards.
const measured=w=>!w.track.winter&&w.trees?.length>=14
// Only a few trees hold on to the rock walls of the gorge.
function steepRock(w,x,z){
  const slope=Math.hypot(w.ground(x+2,z)-w.ground(x-2,z),w.ground(x,z+2)-w.ground(x,z-2))/4
  return clamp((slope-1.5)*1.3,0,.94)
}
export function treeLocations(w,specimens=w.trees){
  const {forest,alpine,track,gorge,lush,steppe,poiana}=w
  const r=random(579+track.length),beds=new Map(),occupied=new Map()
  const mixed=w.trees?.length>=14
  const atTower=track.circuit&&towerExclusion(w)
  const half=track.width*.5
  // No tree grows on the Bucegi plateau.
  if(w.bucegi)return beds
  const grid=(x,z)=>Math.floor(x/3)*65536+Math.floor(z/3)
  function reserve(x,z,spacing){
    const k=grid(x,z)
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const other=occupied.get(k+65536*i+j)
      if(!other)continue
      if(other.some(o=>(x-o.x)**2+(z-o.z)**2<spacing**2))return false
    }
    if(!occupied.has(k))occupied.set(k,[])
    occupied.get(k).push({x,z})
    return true
  }
  function plant(q,kind,h,width,pigment){
    const {x,z}=q
    if(steppe&&w.bales?.some(b=>(b.x-x)**2+(b.z-z)**2<(h>4?9:2.27)))return
    if(w.cascade?.clear(x,z,1.86))return
    if(w.hamlet?.clear(x,z,h>4?1.67:.7))return
    if(track.clearView?.(x,z)||w.creek?.clear(x,z)||w.plots?.clear(x,z,.81))return
    for(const sign of w.sightLines){
      const a=sign.heading,dx=x-sign.x,dz=z-sign.z
      const forward=dx*Math.sin(a)-dz*Math.cos(a)
      if(forward>1.3||forward< -11)continue
      const side=dx*Math.cos(a)+dz*Math.sin(a)
      if(Math.abs(side)<sign.width*.5+Math.min(1.7,width*.53))return
    }
    // The hill over a tunnel is not part of the drivable ground.
    const buried=w.valley?.above(x,z)
    const y=(q.perch??buried??w.ground(x,z))-(lush?Math.min(.54,.048+.025*h):.014)
    const a=TAU*r()
    const lean=(r()-.47)*(evergreen(kind)?.087:.19)
    let depth=width*(.79+.41*r())
    const shade=(.73+.54*r())*(kind===7?1.18:1)
    // On the far side of a bend this point may be nearer to another
    // portion of the road. Check the entire alignment after the random
    // draws so a clipped sapling cannot move the rest of the forest.
    const near=w.nearest(x,z)
    if(w.valley?.kept(x,z,h,y))return
    if(atTower&&h>4&&atTower(x,z))return
    if(w.hamlet&&(keptOpen(x,z,near,h)||w.hamlet.rails?.clear(x,z,h>4?1.38:.48)))return
    if(steppe){
      if(sunflowerPlot(near.s,near.lateral)||w.vines?.inside(x,z,h>4?2.45:.73))return
      if(h>4){
        const {s,lateral}=near
        const cables=s<730?-7.04:s>837&&s<1510||s>2490?7.04:0
        if(cables&&Math.abs(lateral-cables)<5.4)return
      }
    }
    if(w.control&&w.control.extent(near)<(h>4?1.52:.26))return
    if(gorge&&q.perch===undefined){
      if(near.s>317&&near.s<414&&near.d<10)return
      if(near.s>1070&&near.s<2900){
        const stream=(near.s<1958)=== (near.lateral>0)
        if(near.d<(stream?9.32:6.25))return
      }
    }
    const strip=kind===7||kind===14?1.06:h<6?1.58:2.17
    if(near.d<half+strip&&!track.layby&&buried===undefined)return
    if(w.dam&&h>2&&buried===undefined&&q.perch===undefined&&steepRock(w,x,z)>r())return
    // Let high branches span a lane. A tree growing out of a deep cutting
    // can bring the lowest boughs right down to windscreen height.
    const specimen=kind===15?w.pine:specimens?.[kind]
    if(specimen&&!track.layby){
      // Trees may overhang the clearing, but only above the ridge of
      // the cabin. Fit low spreading boughs to the remaining ground.
      if(w.plots&&h>2){
        for(const cabin of w.plots.sites){
          if(cabin.kind!=='cabin'||Math.abs(cabin.s-near.s)>43)continue
          const dx=x-cabin.x,dz=z-cabin.z
          const top=cabin.y+8.81-y
          if(top<specimen.foot*h||y+h<cabin.y)continue
          const across=Math.abs(dx*cabin.u+dz*cabin.v)-6.21
          const along=Math.abs(dx*cabin.v-dz*cabin.u)-5.29
          const margin=Math.hypot(Math.max(0,across),Math.max(0,along))-.22-Math.abs(lean)*Math.min(top,h)
          const scale=Math.min(1,margin/(Math.max(width,depth)*specimen.aspect*.5))
          if(scale<.38)return
          width*=scale;depth*=scale
        }
      }
      const top=near.y-y+3.68
      if(Math.min(specimen.foot,.178)*h<top){
        const margin=near.d-half-.26-Math.abs(lean)*clamp(top,0,h)
        const reach=Math.max(width,depth)*specimen.aspect*.5
        const scale=Math.min(1,margin/reach)
        if(scale<.42)return
        width*=scale;depth*=scale
        if(specimen.foot<.141)h*=Math.sqrt(scale)
      }
    }
    const key=cells(x,z)
    if(!beds.has(key))beds.set(key,[])
    const silver=kind===4||kind===12
    const trunk=color(evergreen(kind)?0xead8cc:silver?0xfff9f4:0xf9dfc5,shade*(silver?1.7:1.04))
    if(kind!==7&&kind<14&&q.perch===undefined&&h>2.65&&near.d<100){
      w.course?.post({x,y,z},clamp(.013*h,.062,.36),h*.81,'tree')
    }
    if(q.perch===undefined&&near.d<48){
      const base=y+(specimen?.foot??treeProfile[kind]?.[0]??.054)*h
      const spread=specimen?.aspect??(kind===7||kind===14?1.48:.59)
      // Width has already been trimmed for road, cabin and cable clearance.
      const reach=.42*Math.sqrt(width*depth)*spread
      if(base<y+2.6&&reach>.17)w.course?.brush?.(x,z,base,y+h,reach,true)
    }
    beds.get(key).push({x,y,z,kind,h,width,depth,lean,a,pigment,trunk})
  }
  // Scatter in world space with a minimum separation. This avoids the rows
  // produced by repeating a fixed cross section around each road sample.
  const extent=alpine?140:forest?99:poiana?128:186
  // Keep the woodland plots on the original valley axes. A change to
  // either access road must not move trees elsewhere along the stage.
  function strip(s){
    if(track.layby||track.circuit||s>=0&&s<=track.length)return track.sample(s)
    const p=track.sample(clamp(s,0,track.length)),ds=s-p.s
    p.x+=Math.sin(p.heading)*ds;p.z-=Math.cos(p.heading)*ds
    return p
  }
  if(!alpine){
    for(let s=track.circuit?0:-133;s<track.length+(track.circuit?0:163);s+=1.83){
      const p=strip(s)
      for(const side of [-1,1]){
        const count=forest?16:poiana?15:lush||w.pass?13:steppe?2:7
        for(let i=0;i<count;i++){
          const frac=(i+r())/count
          const d=half+(forest?2.16:w.pass?2.63:poiana?2.9:4)+frac*extent
          const q=point(p,d*side,0,(r()-.5)*(7+frac*21))
          const {x,z}=q
          const ridge=noise(.016*x,.018*z)
          const stand=noise(.064*x,.052*z)
          const breakUp=noise(s*.009+side*4,5.23+frac)
          if(w.pass){
            // Fir gullies reach higher than the wind-scoured spurs. Leave
            // intermittent gaps low down for sunlight across the tarmac.
            const line=67+89*ridge+28*(stand-.5)
            const exposure=smooth(line-55,line,w.ground(x,z))
            const clearing=smooth(.19,.62,breakUp+.23*ridge+.12*stand)
            if(r()>(1-exposure)*(.36+.48*stand+.28*ridge)*clearing)continue
          }else if(forest){
            const thinning=(.32+.36*stand+.47*ridge)*(.68+.46*breakUp)
            if(r()>thinning||(breakUp<.235&&d<26))continue
          }else{
            const natural=w.survey?standAt(w.survey,x,z):0
            if(poiana){
              // Closed forest where the map has forest, single trees in the gardens.
              if(r()>.10*stand+.96*smooth(.46,.74,natural+.16*(stand-.5)))continue
            }else{
              if(steppe){
                const breaks=noise(.009*x,.025*z)
                if(breaks<.65||stand<.63||w.ground(x,z)<w.waterLevel+1.4)continue
              }
              const grove=clamp(2.66*ridge+.66*stand-1.19)*(.56+.63*frac)
              if(r()>Math.min(1,.84*grove+.89*natural+(w.dam?.34:lush?.23:0)))continue
            }
          }
          if(w.buildings.some(a=>(q.x-a.x)**2+(q.z-a.z)**2<(a.r+1.6)**2))continue
          if(d<34||d>52&&Math.abs(p.curvature)>.017){
            const distance=s<0||s>track.length?
              Math.hypot(d,Math.max(0,-100-s,s-track.length-110)):w.nearest(x,z).d
            if(distance<half+(forest?2.21:lush||w.pass||poiana?2.56:4.71))continue
          }
          if(!reserve(x,z,forest?2.41:poiana?2.7:w.pass?2.92:gorge?3.58:lush?3.2:4.12))continue
          if(mixed&&!track.layby){
            // Dense stands of tall spruce away from roads. On the plateau
            // the small, open-grown trees cluster around farm gates and the
            // slopes switch to conifers above the divided hayfields.
            const open=!forest&&!poiana&&frac<.23
            const standAge=noise(x*.021+.36,z*.018)
            const village=open&&w.hamlet?.near(x,z)
            const belt=poiana?.02+.46*ridge*ridge+.24*smooth(70,235,w.ground(x,z))+.12*(stand-.5):w.pass?.834+.2*ridge:steppe?0:gorge?.62+.48*ridge-.34*(1.-frac):lush?.17+.62*ridge-.16*(1.-frac):forest?.588+.41*stand-.254*breakUp-.105*(1.-frac):
              village?.11:open?.25+.33*stand:.54+.34*ridge
            const p=r(),q0=r()
            const evergreen=p<belt
            const kind=evergreen?
              (q0<.19?0:q0<.33?1:q0<.42?2:q0<.52?3:q0<.723?8:q0<.914?9:q0<.986?10:13):
              (q0<.116?4:q0<(village?.41:.636)?6:q0<(village?.87:.76)?11:12)
            const age=clamp(.48*r()+.32*standAge+.18*stand+.07*ridge)
            const tall=((forest?12.4:poiana?12.9:w.pass?11.2:gorge?10.3:lush?14.2:7.8)+(forest||poiana?17:15.8)*age)*
              (w.pass?1-.56*smooth(51,123,w.ground(x,z)):1)
            const h=evergreen?(kind===3?3.2+age*10:kind===9?tall*(.41+.56*r()):tall):
              kind===11?3.3+6.6*age:(village?4.7:poiana?9.2:6.4)+(forest?13:poiana?15.4:10.73)*age
            const width=h*(evergreen?.79+.47*r():kind===4?.94+.62*r():.77+.434*r())
            const tone=.61*noise(x*.031,z*.037)+.39*r()
            const strength=(.668+.714*r())*(forest||poiana?(evergreen?.88:1.37):evergreen?.956:1.29)
            const tint=evergreen?(kind===13?0x8a673d:tone>.62?0x6a764a:tone>.43?0x5d714f:0x53695d):
              lush?(tone>.78?0xb7bd59:tone>.59?0x90a642:tone>.395?0x759441:0x577838):
              steppe?(tone>.7?0xc1bd71:tone>.53?0xa4a456:0x899448):
              forest||poiana?(tone>.72?0xca4e12:tone>.535?0xd79727:tone>.41?0xb5a332:0x768a43):
              (tone>.78?0xb47027:tone>.59?0xb79740:tone>.395?0x929340:0x658047)
            plant(q,kind,h,width,color(tint,strength))
            continue
          }
          const pine=forest?r()<.76+.47*stand-.13*breakUp:r()<clamp(stand*1.35-.48)
          const kind=pine?(r()<.16?3:r()<(track.layby?.46:.29)?2:r()<.46?1:0):r()>.32?4:6
          const age=clamp(.39*r()+.46*ridge+.23*stand)
          const h=pine?(kind===3?4+age*10:10.8+20*age):(forest?5+age*13:4+age*12.4)
          const width=h*(pine?.79+.47*r():forest?.71+.53*r():.88+.77*r())
          const tone=.59*noise(x*.031,z*.037)+.41*r()
          const shade=(.63+.59*r())*(forest?1:pine?.86:1.09)
          const pigment=pine?color(stand>.47?0x637b68:0x697851,shade)
            :color(tone>.77?0xb47228:tone>.57?0xbc9636:tone>.4?0x9c9b42:0x788844,shade)
          plant(q,kind,h,width,pigment)
        }
      }
    }
  }
  // Hazel, rowan and naturally reseeded firs. Leave openings beside signs
  // and at the edge of settlements, with scatter on the banks beyond them.
  for(let s=track.circuit?0:-48;s<track.length+(track.circuit?0:70);s+=alpine?3.5:1.24){
    const p=strip(s)
    for(const side of [-1,1]){
      const group=noise(.065*s+side*42,.31)
      if(r()>(alpine?.52:forest||poiana?1.25:lush?1.49:steppe?.245:.84)*group)continue
      const count=1+Math.floor(r()*(forest?4:lush?3:2))
      for(let j=0;j<count;j++){
        const d=half+1.41+r()**1.21*(forest?9:alpine?6:8)
        const q=point(p,d*side,0,(r()-.5)*5.7)
        if((s<10&&s>-10||s>track.length-8&&s<track.length+5)&&d<half+5.9)continue
        if(side>0&&s>33&&s<71&&d<half+4.4)continue
        if(w.buildings.some(a=>(q.x-a.x)**2+(q.z-a.z)**2<(a.r+.6)**2))continue
        const smallFir=!alpine&&r()<(forest?.38:lush?.31:steppe?0:.095)&&d>half+3
        const h=w.pass&&q.y>106?.29+r()*.86:alpine?.22+.74*r():smallFir?1.29+r()*5.28:.67+3.1*group*r()
        const width=h*(smallFir?1.42:.93+.69*r())
        const season=noise(q.x*.07,q.z*.07)*.74+.26*r()
        const warm=lush?(season>.73?0x9dae49:season>.58?0x85a035:season>.29?0x6a8a32:0x517833):(forest||poiana)&&!track.layby?
          (season>.71?0xd85617:season>.584?0xe49734:season>.455?0xa9a731:season>.32?0x93a24a:0x638433):
          (season>.77?0xd09131:season>.61?0xc0ad42:season>.37?0x96a242:0x758731)
        const bush=mixed&&noise(q.x*1.05,q.z*1.73)>.57?14:7
        const shade=alpine||!mixed?1.44:smallFir?1.01:bush===14?1.32:forest?.798:.602
        const pigment=color(smallFir?0x758960:alpine?0x838356:warm,(.78+.74*r())*shade)
        plant(q,smallFir?(h<2.8?5:3):bush,h,width,pigment)
      }
    }
  }
  if(track.circuit){
    // Break up the strip between the short verge and mature trees. An
    // independent scatter stream keeps existing trunks and impacts stable.
    const scrub=random(846233+track.length)
    for(let s=0;s<track.length;s+=1.67){
      const p=track.sample(s)
      for(const side of [-1,1]){
        const centre=half+4.6+scrub()**1.25*31
        const patch=point(p,side*centre)
        const density=noise(patch.x*.047,patch.z*.063)
        if(scrub()>1.32*density-.11)continue
        for(let i=0;i<2+4*density;i++){
          const q=point(p,(centre+scrub()*5-2.5)*side,0,9*scrub()-4.5)
          if(w.plots.apron(q.x,q.z)>.41||w.nearest(q.x,q.z).d<half+2.3)continue
          if(!reserve(q.x,q.z,1.66))continue
          const mature=scrub()>.82
          const h=(mature?1.31:.38)+density*scrub()*(mature?1.25:1.04)
          const kind=mixed&&scrub()<.55?14:7
          const tint=w.gravel?(density>.63?0x829346:0xb1a45c):(mature?0x667847:0x788c35)
          plant(q,kind,h,h*(1.12+.86*scrub()),color(tint,(kind===14?1.17:.66)*(.76+.57*scrub())))
        }
      }
    }
  }
  if(w.dam){
    // Birch, hazel and young spruce in the seams of the rock around the dam.
    // All are small trees, because bushes are drawn up to 128 m only.
    // A stream of their own leaves the forest beside the road as it was.
    const scrub=random(51877),{x,z,water}=track.dam
    for(let i=0;i<24000;i++){
      const a=scrub()*Math.PI*2,d=150+330*Math.sqrt(scrub()),u=x+d*Math.sin(a),v=z+d*Math.cos(a)
      const chance=scrub(),size=scrub(),tone=scrub(),species=scrub()
      // They follow the gullies, where some soil stays.
      const seam=noise((u-v)*.043,(u+v)*.011+4.)*.68+.32*noise(u*.12,v*.12),hold=smooth(.40,.66,seam)
      if(chance>hold)continue
      const y=w.ground(u,v)
      if(w.valley.lakeSide(u,v)&&y<water+2.4||w.valley.beds.nearest(u,v)||w.nearest(u,v).d<14)continue
      const slope=Math.hypot(w.ground(u+3,v)-w.ground(u-3,v),w.ground(u,v+3)-w.ground(u,v-3))/6
      if(slope<.62||slope>2.6)continue
      if(chance>hold*(1.15-.32*slope)||!reserve(u,v,1.9))continue
      const pine=species<.24,h=pine?1.8+6.2*size**1.7:1.5+5.1*size**1.6
      plant({x:u,z:v},pine?(species<.13?3:5):species<.74?11:4,h,h*(pine?1.02:1.02+.6*tone),
        color(pine?0x566a48:tone>.7?0x9aa54a:tone>.36?0x71893c:0x556f34,(pine?.9:.78)*(.74+.6*scrub())))
    }
    // The rock under the terrace is overgrown wherever a root finds hold.
    const spur=random(7741)
    for(let i=0;i<26000;i++){
      const u=52+134*spur(),v=-436+92*spur(),chance=spur(),size=spur(),tone=spur(),species=spur(),y=w.ground(u,v)
      const seam=noise((u-v)*.06,(u+v)*.02+9.)*.7+.3*noise(u*.17,v*.17)
      if(chance>smooth(.24,.52,seam)||w.nearest(u,v).d<9||w.valley.beds.nearest(u,v))continue
      const slope=Math.hypot(w.ground(u+3,v)-w.ground(u-3,v),w.ground(u,v+3)-w.ground(u,v-3))/6
      if(slope<.5||slope>4||!reserve(u,v,1.8))continue
      const pine=species<.2,h=pine?2+9*size**1.8:1.7+8*size**1.7
      plant({x:u,z:v,perch:y},pine?3:species<.7?11:4,h,h*(pine?1.02:1.05+.6*tone),
        color(pine?0x566a48:tone>.7?0x9aa54a:tone>.36?0x71893c:0x556f34,(pine?.9:.82)*(.74+.6*spur())))
    }
  }
  if(gorge){
    // Scrub crowns and spruce colonies on the broken banks. Species and
    // heights cluster in little clearings either side of the waterline.
    const add=(x,z,slope,young)=>{
      const h=young?1.16+4.4*r()**1.4:6.4+12.3*r()
      const spruce=r()<(young?.19:slope>.74?.87:.42)
      const kind=spruce?(young?3:r()<.46?1:8):young?(r()<.28?14:7):r()<.43?6:11
      if(!reserve(x,z,young?1.64:3.26))return
      plant({x,z},kind,h,h*(spruce?.67+.44*r():.84+.73*r()),
        color(spruce?0x526848:young?(r()<.5?0x728839:0x8cad3b):0x7f9e48,.66+.74*r()))
    }
    let i=0
    for(const a of w.creek.rows){
      if(i++%2)continue
      const g=noise(a.length*.044,.51)
      for(const k of [-1,1]){
        if(r()>.3+.77*g)continue
        const reach=k*(a.radius+.44+r()**1.84*8.46)
        add(a.x+reach*a.dx,a.z+reach*a.dz,g,Math.abs(reach)<a.radius+2.25||r()<.38)
      }
    }
    for(let s=68;s<track.length-50;s+=1.17){
      const p=track.sample(s)
      for(const k of [-1,1]){
        if(s>1050&&s<2900&&k===(s<1958?1:-1))continue
        const d=half+1.87+r()**1.23*19.76
        const q=point(p,d*k)
        const h=w.ground(q.x,q.z)
        const slope=Math.hypot(w.ground(q.x+1,q.z)-h,w.ground(q.x,q.z+1)-h)
        if(slope<2.1&&noise(s*.045,d*.16)>.23)add(q.x,q.z,slope,d<7.2||r()<.51)
      }
    }
  }
  if(steppe&&mixed){
    // Narrow cottage gardens run back from the road. Leave a patch of open
    // yard around each porch, then two or three irregular rows of fruit trees.
    const garden=random(289512)
    for(const house of w.buildings){
      const {s,lateral}=w.nearest(house.x,house.z)
      const plot=track.sample(s),side=Math.sign(lateral)
      const reach=Math.abs(lateral),interval=4.26+garden()
      const family=garden()<.54?6:11
      for(let row=0;row<5;row++){
        for(let i=-3;i<=3;i++){
          if(row<2&&Math.abs(i)<2||garden()<.27)continue
          const d=reach+(row-.6)*interval+(garden()-.5)*1.25
          const q=point(plot,d*side,0,i*interval+garden()*1.7)
          const {x,z}=q
          if(w.nearest(x,z).d<9.56||w.ground(x,z)<w.waterLevel+1.3)continue
          if(w.buildings.some(a=>(x-a.x)**2+(z-a.z)**2<(a.r+1.9)**2))continue
          if(!reserve(x,z,3.38))continue
          const h=3.81+garden()*2.57+(row===4?2:0)
          const kind=garden()<.14?12:family
          plant(q,kind,h,h*(.92+.48*garden()),
            color(kind===12?0x89a050:garden()<.57?0x687a32:0x91a640,.83+garden()*.52))
        }
      }
    }
  }
  for(const p of w.ledges||[]){
    if(!reserve(p.x,p.z,2.4))continue
    plant({x:p.x,z:p.z,perch:p.y},r()>.5?9:1,p.h,p.h*(.62+.23*r()),color(0x536e45,.7+.81*r()))
  }
  if(alpine&&mixed)treeline(w,plant,reserve)
  if(forest&&mixed&&!track.layby){
    // Beyond the finish the road runs out into a bowl. Slender spruce
    // occupy the ridge directly opposite the clearing. Their silhouettes
    // and trunks break up the sunlight above the timing gantry.
    const end=track.sample(track.length)
    for(let i=0;i<1480;i++){
      const s=track.length+112+r()*99
      const d=(r()-.5)*122
      const q=point(end,d,0,s-track.length)
      if(!reserve(q.x,q.z,2.4))continue
      const h=16+14*noise(.089*d,.047*s)+r()*11
      const kind=r()<.39?8:r()<.28?10:r()<.7?1:0
      plant(q,kind,h,h*(.46+.38*r()),color(0x62775c,.46+.32*r()))
    }
  }
  if(track.layby){
    // Windthrow at the bend leaves a bank of young trees catching the
    // morning light between the dark spruce trunks above the lay-by.
    for(let i=0;i<305;i++){
      const x=4.26+Math.pow(r(),1.38)*27,z=.31+r()*39-2*x*.26
      if(w.nearest(x,z).d<half+1.18||!reserve(x,z,1.35))continue
      const h=12+15*r(),kind=Math.floor(3*r())
      plant({x,z},kind,h,h*(.78+r()*.45),color(0x687450,.78+.53*r()))
    }
    for(let i=0;i<89;i++){
      const x=4.54+Math.pow(r(),1.32)*9.2,z=-2+15.2*r()
      if(w.nearest(x,z).d<half+.97||!reserve(x,z,.78))continue
      const h=.55+2.86*r()**1.7,fir=r()<.24
      const tint=fir?0x66764e:r()<.31?0xc68833:r()<.52?0xbaac4d:0x819333
      plant({x,z},fir?5:mixed?14:7,h,h*(1.12+.55*r()),color(tint,.81+1.39*r()))
    }
  }
  return beds
}

// Only the nearby part of the stage is submitted. The same allocation is
// used for every frame, from a launch to the end of a full rally.
export function treeCapacity(beds){
  let count=0
  for(const band of beds.values())count+=band.length
  return Math.max(1,count)
}
export const forestBeds=whole(forestSteps)
export function* forestSteps(w){
  if(w.track.winter)return w.woodland=yield* winterStand(w)
  if(w.alpine&&w.trees?.[9])w.pine=alpinePine(w.trees[9])
  const mountain=w.pine?[1,3,7,9,10,13]:[7]
  const models=Array.from({length:Math.max(w.trees?.length||0,8)},(_,i)=>{
    if(w.alpine&&!mountain.includes(i))return null
    return w.trees?.[i]??treeShape(i)
  })
  // The generated hazel is not in the scanned stand. Include its spread
  // when fitting the low branches to the edge of a circuit.
  if(w.trees?.length===14)models.push({...treeShape(7),foot:treeProfile[7][0]})
  if(w.pine)models.push(w.pine)
  yield
  const beds=treeLocations(w,w.track.circuit?models:w.trees)
  w.woodland={beds,models,cell:storageCell}
  yield
  return w.woodland
}

export function* makeWoodland(w){
  const {beds,models}=yield* forestSteps(w),{winter}=w.track
  // The winter town brings its own map of sky and sun.
  if(!winter)w.canopy=yield* canopySteps(w,beds)
  const bark=w.texture('/ground/fir_tree_01_bark_diff.ktx2')
  const needles=[]
  if(w.trees&&!winter)needles.push(w.texture('/ground/canopy.ktx2'))
  if(w.trees?.length>6)needles.push(w.texture('/ground/stand.ktx2'))
  for(const map of needles)map.anisotropy=1
  const twigs=winter?w.woodland.twigs():branchAtlas()
  const tile=w.alpine?160:256
  const atlas=new T.WebGLRenderTarget(8*tile,(models.length>8?16:8)*tile,{
    minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true,
    colorSpace:T.SRGBColorSpace,depthBuffer:true,samples:winter?4:0
  })
  const env={overlapCount:{value:0},clearDepth:{value:0},eye:{value:new V()},threshold:{value:40},windTime:{value:0},forestRange:{value:1270},
    skyFill:{value:new T.Color(1,1,1).multiplyScalar(w.climate.leaf)},
    canopySun:{value:new V(...sunVector(w.track)).normalize()},
    sunStrength:{value:Math.min(1,w.climate.sun*.24)}}
  const mats=treeMaterials(w,atlas,twigs,bark,needles,env)
  const plateau=w.survey&&!w.alpine||w.track.circuit
  if(plateau&&!w.steppe){
    // The forest of Tâmpa shows from lay-bys more than two kilometres away.
    const horizon=w.poiana?{...env,forestRange:{value:3000}}:env
    const distant=mats.far.clone()
    distant.depthWrite=true
    // A car leaving a circuit can drive towards the hillside. There is
    // no detailed replacement for these permanent cards at close range.
    distant.onBeforeCompile=shader=>{
      mats.far.onBeforeCompile(shader)
      if(w.track.circuit)shader.uniforms.threshold={value:.01}
      if(w.poiana)shader.uniforms.forestRange=horizon.forestRange
    }
    distant.customProgramCacheKey=mats.far.customProgramCacheKey
    yield* treeLineSteps(w,models,distant,horizon)
  }
  w.prepareWoodland=renderer=>bake(renderer,models,atlas,bark,twigs,needles,winter)
  w.disposeWoodland=()=>{atlas.dispose();mats.depth.dispose();w.canopy?.map.dispose()}
  const objects=[]
  function batch(g,m,n){
    const o=new T.InstancedMesh(g,m,n)
    o.count=0;o.frustumCulled=false
    o.matrixAutoUpdate=false
    o.instanceMatrix.setUsage(T.DynamicDrawUsage)
    o.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3*n),3)
    o.instanceColor.setUsage(T.DynamicDrawUsage)
    o.boundingSphere=new T.Sphere(new V(),1)
    objects.push(o)
    w.group.add(o)
    return o
  }
  const fringes=[]
  const detailed=models.map((shape,i)=>{
    if(!shape)return
    const n=i===7||i===14?283:228
    const trunk=batch(shape.wood,mats.trunk,n)
    trunk.receiveShadow=true
    const crown=batch(shape.crown,shape.layered?mats.layers[shape.atlas]:mats.crown,n)
    crown.receiveShadow=true
    trunk.renderOrder=-7
    // Resolve the understorey in front of tall overlapping boughs.
    const short=i===14||i===7||i===5||i===15
    crown.renderOrder=short?-5.8:(i===3||i===11)?-5.9:-6
    if(mats.soft){
      // The same trees again, sharing their places and tints.
      const soft=new T.InstancedMesh(shape.crown,mats.soft(crown.material),1)
      soft.instanceMatrix=crown.instanceMatrix;soft.instanceColor=crown.instanceColor;soft.boundingSphere=crown.boundingSphere
      soft.count=0;soft.matrixAutoUpdate=false;soft.frustumCulled=false
      soft.receiveShadow=true;soft.renderOrder=-5.5;soft.name='Soft edges of the crowns'
      fringes.push([crown,soft])
      w.group.add(soft)
      w.mirrorDetail?.register(soft,null)
    }
    // Inside the two small mirrors the sorted tree cards take over
    // right up to the verge, without also drawing the detailed needles.
    w.mirrorDetail?.register(trunk,null)
    w.mirrorDetail?.register(crown,null)
    if(w.track.layby){
      trunk.layers.enable(reflectionLayer)
      crown.layers.enable(reflectionLayer)
    }
    return {trunk,crown}
  })
  // Back-to-front compositing must never drop the nearest crowns. Reserve
  // a slot per tree, then upload only the visible subset each frame.
  const limit=treeCapacity(beds)
  const quad=treeCard(measured(w))
  const cell=new T.InstancedBufferAttribute(new Float32Array(limit*2),2)
  cell.setUsage(T.DynamicDrawUsage)
  quad.setAttribute('cell',cell)
  const far=batch(quad,mats.outer,limit)
  far.layers.enable(reflectionLayer)
  let savedThreshold,savedClearance
  w.captureTrees=enabled=>{
    // Clearance between the chase lens and the car belongs to the main
    // view. Applying it at the puddle eye cuts out the nearest hedge as
    // soon as the outside wheels reach the verge.
    if(enabled){
      savedThreshold=env.threshold.value
      savedClearance=env.clearDepth.value
      if(!w.track.layby)env.threshold.value=.01
      env.clearDepth.value=0
    }else{
      env.threshold.value=savedThreshold
      env.clearDepth.value=savedClearance
    }
  }
  // Share the *attributes*, but keep a separate object and geometry ID for
  // the shadow pass. Three can otherwise reuse last frame's upload on the
  // first colour pass after the shadow map stops refreshing.
  const maskShape=treeCard(measured(w))
  maskShape.setAttribute('cell',cell)
  const mask=new T.InstancedMesh(maskShape,mats.silhouette,1)
  mask.instanceMatrix=far.instanceMatrix
  mask.boundingSphere=far.boundingSphere
  mask.count=0;mask.matrixAutoUpdate=false;mask.frustumCulled=false
  mask.castShadow=true;mask.customDepthMaterial=mats.depth
  mask.renderOrder=-5
  mask.name='Crown depth and sunlight'
  // The colour depth shader rejects every instance beyond the overlap.
  // Keep the entire stand in the light's separate onBeforeShadow pass.
  let standCount
  mask.onBeforeRender=()=>{
    standCount=mask.count
    mask.count=Math.min(standCount,env.overlapCount.value)
  }
  mask.onAfterRender=()=>{mask.count=standCount}
  w.group.add(mask)
  w.mirrorDetail?.register(mask,null)
  const transition=new T.InstancedMesh(quad,mats.far,1)
  transition.instanceMatrix=far.instanceMatrix
  transition.instanceColor=far.instanceColor
  transition.boundingSphere=far.boundingSphere
  transition.count=0;transition.matrixAutoUpdate=false;transition.frustumCulled=false
  transition.layers.enable(reflectionLayer)
  transition.renderOrder=-8
  transition.name='Crown transitions'
  w.group.add(transition)
  // Draw the far silhouettes behind the detailed foliage. These three
  // layers precede glass, mist and rain in the transparent queue.
  far.renderOrder=-8.5
  const transform=new T.Object3D()
  const lastUpload=new V()
  // Blended edges need the colour of the canopy BEHIND the tree. Writing
  // the depth of a near leaf against clear sky first leaves a white outline
  // around it. Sort in 1/16 m bins to avoid reshuffling adjacent stems. This
  // also works in rear-view and reflection cameras facing other directions.
  const density=16
  const bands=new Array(1280*density)
  let lastQuality
  function show(mesh,paint){
    mesh.setMatrixAt(mesh.count,transform.matrix)
    mesh.setColorAt(mesh.count++,paint)
  }
  function fill(camera,range,threshold){
    const pos=camera.position
    lastUpload.copy(pos)
    env.threshold.value=threshold
    env.forestRange.value=range
    range+=batchTravel
    for(const o of objects){o.count=0;o.boundingSphere.center.copy(pos)}
    const startX=Math.floor((pos.x-range)/storageCell),endX=Math.floor((pos.x+range)/storageCell)
    const startZ=Math.floor((pos.z-range)/storageCell),endZ=Math.floor((pos.z+range)/storageCell)
    bands.fill(null,0,Math.floor(range*density)+1)
    for(let i=startX;i<=endX;i++)for(let j=startZ;j<=endZ;j++){
      const list=beds.get(i*65536+j)
      if(!list)continue
      for(const t of list){
        const dist=(t.x-pos.x)**2+(t.z-pos.z)**2
        if(dist>range*range||(t.kind===7||t.kind>=14)&&dist>(shrubRange+batchTravel)**2)continue
        const band=Math.floor(Math.sqrt(dist)*density)
        t.next=bands[band]
        bands[band]=t
      }
    }
    function write(distance){
      for(let t=bands[distance];t;t=t.next){
        const zone=threshold*detailReach(t.h)+batchTravel
        if(distance<=zone*density){
          const {trunk,crown}=detailed[t.kind]
          if(trunk.count<trunk.instanceMatrix.count){
            transform.position.set(t.x,t.y,t.z)
            transform.rotation.set(0,t.a,t.lean,'YXZ')
            transform.scale.set(t.width,t.h,t.depth)
            transform.updateMatrix()
            show(trunk,t.trunk)
            show(crown,t.pigment)
          }
        }
        const shape=models[t.kind]
        const scale=t.width*shape.aspect
        const lean=-Math.sin(t.lean)*t.h
        transform.matrix.set(scale,0,lean*Math.cos(t.a),t.x, 0,t.h,0,t.y, 0,0,-lean*Math.sin(t.a),t.z, 0,0,0,1)
        const view=Math.round(4*t.a/TAU)%4
        cell.setXY(far.count,t.kind%2*4+view,Math.floor(t.kind/2))
        show(far,t.pigment)
      }
    }
    // Put the transition range first. Two passes can now share one
    // upload, with a single per-instance cutoff for the far pass.
    const overlap=Math.ceil((threshold+batchTravel)*density)
    for(let distance=overlap;distance>=0;distance--)write(distance)
    transition.count=env.overlapCount.value=far.count
    transition.visible=transition.count>0
    for(let distance=Math.floor(range*density);distance>overlap;distance--)write(distance)
    function changed(a,n){
      a.clearUpdateRanges()
      a.addUpdateRange(0,n*a.itemSize)
      a.needsUpdate=true
    }
    changed(cell,far.count)
    mask.count=far.count
    mask.visible=far.count>0
    for(const o of objects){
      o.visible=o.count>0
      if(!o.visible)continue
      changed(o.instanceMatrix,o.count)
      changed(o.instanceColor,o.count)
    }
    for(const [crown,soft] of fringes){soft.count=crown.count;soft.visible=crown.visible}
  }
  w.updateWoodland=(dt,camera,quality,clock,clearDepth=0)=>{
    env.clearDepth.value=clearDepth
    env.windTime.value=clock===undefined?env.windTime.value+dt*1.46:clock*1.3+w.wake.uniforms.windPhase.value*.078
    env.skyFill.value.setScalar(w.climate.leaf)
    env.sunStrength.value=Math.min(1,w.climate.sun*.24)
    const high=quality==='high',low=quality==='low'
    env.eye.value.copy(camera.position)
    if(lastQuality===quality&&lastUpload.distanceToSquared(camera.position)<batchTravel**2)return
    lastQuality=quality
    fill(camera,(w.forest?(w.track.layby?212:344):w.alpine?442:w.lush?865:plateau?1270:415)*(low?.76:1),low?21:w.track.layby?60:high?44:32)
  }
}
