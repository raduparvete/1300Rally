import * as T from 'three'
import {receiveLamps} from '../lamps.js'
import {shadeCanopy} from '../canopy.js'
import {coverTexture} from '../highlands.js'
import {townMap} from '../sighisoara/town.js'
import {snowAt,newSnow} from '../../snow.js'
import {inTown} from '../sighisoara/relief.js'
import {mix,noise,smooth} from '../core.js'
import {winterScans,snowGLSL} from './snowLook.js'
import {FieldPrints,fieldGLSL} from './fieldPrints.js'

// How deep the snow lies on the ground that is drawn. The ground a wheel
// or a wall stands on stays below it. Beside the road it matches the snow
// that the tyres meet at the edge of the road mesh.
export function lyingSnow(w){
  const {track}=w,half=track.width/2,probe=newSnow()
  return (x,z)=>{
    const built=w.builtUp?.(x,z)??0
    const open=mix(.15+.06*(noise(x*.09,z*.083)-.5),.055,built)
    if(w.farFromRoad(x,z))return open
    const near=w.nearest(x,z),edge=near.d-half
    if(edge>9)return open
    const beside=snowAt(track,near.s,near.lateral,probe).level
    return mix(beside,open,smooth(2.6,8,edge))*smooth(1.1,2.25,edge)
  }
}

const ground=/*glsl*/`
  uniform sampler2D localLand,townPlan;
  uniform vec4 townFrame;
`
const colour=/*glsl*/`
  vec3 hill=cameraPosition-vViewPosition*mat3(viewMatrix);
  float away=length(vViewPosition);
  vec2 at=hill.xz,mid=at+vec2(0.,864.);
  vec4 broad=texture2D(grain,at*.0023+.31);
  vec4 patches=texture2D(grain,at*.013+broad.gb*.06);
  vec4 detail=texture2D(grain,at*.13);
  vec2 slopeXZ;
  // Walls of earth take their pattern from the side, or it would be drawn
  // out into streaks. Little snow stays on them.
  vec3 face=inverseTransformDirection(normalize(vNormal),viewMatrix);
  float steep=1.-smoothstep(.60,.80,face.y+.10*(detail.r-.5)+.08*(patches.g-.5));
  float turn=smoothstep(.4,.6,abs(face.x)/(abs(face.x)+abs(face.z)+1e-4));
  vec2 north=vec2(at.x,hill.y),east=vec2(at.y+37.,hill.y);
  #define onFace(k,o) mix(texture2D(grain,north*(k)+(o)),texture2D(grain,east*(k)+(o)),turn)
  vec3 tone=freshSnow(at+hill.y*vec2(.61,.53),away,slopeXZ);
  if(steep>0.){
    // Up close this grain is rubble. It repeats every few metres, though,
    // and across the valley that would show as rows of bricks. Larger and
    // bent shapes take over there, and more of the snow holds.
    float afar=smoothstep(30.,120.,away);
    vec2 bend=(broad.gb-.5)*1.3+(patches.rb-.5)*.22;
    vec4 rubble=mix(onFace(vec2(.11,.19),0.),onFace(vec2(.021,.016),bend),afar),crumbs=onFace(vec2(.47),0.);
    vec3 earth=mix(vec3(.150,.110,.076),vec3(.255,.205,.150),rubble.r)*(.62+.76*crumbs.g);
    earth=mix(earth,vec3(.25,.205,.13),.6*smoothstep(.52,.7,onFace(vec2(1.3,.23),0.).b));
    tone=mix(tone,earth,steep*mix(1.,.62,afar)*smoothstep(.36,.62,rubble.g*.62+crumbs.r*.42));
    slopeXZ+=steep*(crumbs.gb-.5)*.7;
  }
  // The plough throws dirty slush over the foot of the bank.
  float spatter=(1.-smoothstep(.9,3.1,vColor.g+1.3*(detail.g-.5)))*(.45+.55*smoothstep(.3,.7,detail.r));
  tone*=mix(vec3(1.),mix(vec3(.76,.68,.58),vec3(.73,.71,.70),smoothstep(.46,.6,texture2D(localLand,.5+mid/6400.).g)),.85*spatter);
  float inside=1.-smoothstep(2920.,3195.,max(abs(mid.x),abs(mid.y)));
  vec2 land=mix(vec2(smoothstep(.42,.62,broad.r+.2*patches.g),0.),texture2D(localLand,.5+mid/6400.).rg,inside);
  // Old strip fields. Some were ploughed in autumn, so dark ridges of soil
  // show through, and stubble stands in others.
  vec2 field=mat2(.93,.37,-.37,.93)*at+7.*(broad.gb-.5);
  vec2 plot=field/vec2(27.,190.);
  vec2 cell=floor(plot);
  float lot=texture2D(grain,(cell+.5)/512.).a;
  float arable=smoothstep(.34,.52,land.g)*(1.-smoothstep(.62,.8,land.g))*smoothstep(8.,30.,away);
  float furrow=.5+.5*sin(field.x*7.4);
  float ploughed=arable*step(.55,lot)*(.10+.17*furrow*(1.-smoothstep(20.,70.,away))+.14*smoothstep(.45,.7,patches.r));
  float stubble=arable*(1.-step(.55,lot))*.16*smoothstep(.4,.66,patches.g+.2*detail.r);
  // Dead grass stands clear of the snow on banks and along ditches.
  float tuft=smoothstep(.57,.80,.55*patches.b+.45*detail.g+.24*vColor.r+.06*(detail.r-.5));
  float grass=(1.-smoothstep(.2,.5,land.g))*tuft*(.32+.25*smoothstep(.2,.6,vColor.r));
  vec3 straw=mix(vec3(.23,.185,.115),vec3(.105,.084,.06),detail.b);
  tone=mix(tone,vec3(.085,.066,.052)*(.7+.6*detail.r),ploughed);
  tone=mix(tone,straw,max(stubble,grass*.62));
  // Leafless woods. From far away trunks and twigs close into a brown and
  // violet haze that still lets the snow on the floor through.
  float wood=smoothstep(.34,.86,land.r+.26*(patches.r-.5)+.14*(detail.g-.5));
  vec4 crowns=texture2D(grain,at*.031+.07*patches.gb);
  float stand=wood*smoothstep(150.,420.,away);
  vec3 twigs=mix(vec3(.098,.083,.082),vec3(.205,.178,.176),smoothstep(.3,.74,crowns.b*.6+crowns.g*.5));
  twigs*=.78+.5*crowns.r;
  tone=mix(tone,twigs,stand*(.70+.22*crowns.b));
  tone=mix(tone,tone*vec3(.70,.67,.66),wood*(1.-smoothstep(150.,420.,away))*smoothstep(.36,.7,detail.r+.3*detail.b));
  // Streets, yards and the strip under the eaves.
  vec2 plan=(at-townFrame.xy)*townFrame.zw;
  vec2 border=min(plan,1.-plan);
  float wetGround=0.;
  if(min(border.x,border.y)>0.){
    vec4 crumbs=texture2D(grain,at*.83);
    vec4 use=texture2D(townPlan,plan+((detail.gb-.5)*1.2+(crumbs.gb-.5)*.9)*townFrame.zw);
    float traffic=smoothstep(.35,.8,use.r),walk=smoothstep(.3,.8,use.g),wall=smoothstep(.12,.78,use.b);
    float close=1.-smoothstep(28.,150.,away);
    vec2 stoneUV=at*.5;
    float layer=use.a>.6?1.:use.a>.15?3.:0.;
    float dressed=smoothstep(.1,.3,use.a);
    vec3 paving=texture(scans,vec3(stoneUV,layer)).rgb*mix(.95,.68,dressed);
    vec4 bed=texture(reliefs,vec3(stoneUV,layer));
    float tops=mix(.5,bed.b,close);
    float worn=max(traffic*(mix(.20,.34,dressed)+.42*patches.g),max(walk*(.20+.3*patches.b),wall*(.16+.36*detail.g)));
    float reach=worn*.92+.95*(tops-.5)+.26*(detail.r-.5)+.42*(crumbs.r-.5)*close+.2*(patches.r-.5);
    float edge=mix(.23,.075,close),bare=smoothstep(.63-edge,.63+edge,reach);
    // Half-melted grey crumbs lie between the snow and the stones.
    float fringe=smoothstep(.36,.60,reach)*(1.-bare)*max(traffic,max(walk,wall));
    vec3 trodden=vec3(.47,.475,.50)*(.80+.34*detail.r)*(1.-.22*traffic);
    float used=max(traffic,max(walk*.8,wall*.62));
    tone=mix(tone,trodden,used*(.45+.4*detail.b));
    tone=mix(tone,vec3(.30,.297,.30)*(.7+.6*crumbs.b),fringe*.62);
    tone=mix(tone,paving,bare*close);
    tone=mix(tone,vec3(.19,.185,.182),bare*(1.-close)*.8);
    slopeXZ=mix(slopeXZ,(bed.xy-.5)*1.3*close,bare);
    wetGround=bare;
  }
  // Where a car has gone through the snow: trodden floor, leaning walls.
  if(fieldMarks>0.&&away<90.){
    vec3 rut=pressedField(at+.03*(detail.rb-.5));
    rut*=1.-.93*wetGround;
    float floorOf=smoothstep(.28,.62,rut.x);
    tone=mix(tone,tone*vec3(.62,.66,.72)*(.86+.28*detail.r),floorOf);
    tone*=1.-.62*min(1.,length(rut.yz)*1.2)*(1.-smoothstep(12.,60.,away));
    slopeXZ+=rut.yz*1.9*(1.-smoothstep(20.,80.,away));
  }
  diffuseColor.rgb*=tone*(.84+.17*vColor.b);
`
const relief=/*glsl*/`
  vec3 upright=inverseTransformDirection(normal,viewMatrix);
  upright.xz+=slopeXZ;
  normal=normalize(mat3(viewMatrix)*upright);
`
export function* snowGround(mat,w){
  const {track}=w,scans=winterScans(w)
  w.lying=lyingSnow(w)
  const plan=w.survey.town?yield* townMap(w.survey.town):null
  const map=new T.DataTexture(plan?plan.data:new Uint8Array(4),plan?.width??1,plan?.height??1)
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.generateMipmaps=true;map.needsUpdate=true;map.name='Town plan'
  const prints=w.fieldPrints=new FieldPrints(track)
  mat.addEventListener('dispose',()=>{map.dispose();scans.dispose();prints.dispose()})
  const own={
    localLand:{value:coverTexture(w)},townPlan:{value:map},
    townFrame:{value:new T.Vector4(...(plan?.frame??[1e6,1e6,1,1]))}
  }
  w.plan=own
  mat.onBeforeCompile=shader=>{
    receiveLamps(shader,w,1,true)
    shadeCanopy(shader,w)
    Object.assign(shader.uniforms,scans.uniforms,own,prints.uniforms)
    shader.fragmentShader=snowGLSL+fieldGLSL+ground+shader.fragmentShader
      .replace('#include <map_fragment>',colour)
      .replace('#include <color_fragment>','')
      .replace('#include <normal_fragment_maps>',relief)
  }
  mat.customProgramCacheKey=()=>'winter '+track.id
}
