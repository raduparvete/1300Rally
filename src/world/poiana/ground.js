import {mix,noise,smooth} from '../core.js'
import {weatherField,coverTexture} from '../highlands.js'
import {receiveLamps} from '../lamps.js'
import {shadeCanopy} from '../canopy.js'
import {fieldShader} from '../pasture.js'
import {climbGround} from '../climb/ground.js'
import {blackTower,clearedOnTampa,crag,crest,fine,hides,nearTower,pads,pavings,sightLines} from './sites.js'
import {drawPlan,planFrame,planTexture} from './plan.js'

export {fine}
// Soft forest soil over limestone and conglomerate. The survey is smooth, so
// the folds and hummocks of a wooded slope are added here, and kept out of
// the town, where people levelled the ground.
export function cityGround(args){
  const {survey,track}=args,plan=drawPlan(survey.town,pavings(track)),sights=sightLines(track)
  const relief=(x,z,h,steep)=>{
    const broad=noise(x*.017+.3*z*.01,z*.016)-.5,hump=noise(x*.071,z*.066)-.5,small=noise(x*.21,z*.19)-.5
    const town=plan.paved(x,z),knoll=1-smooth(4,17,Math.hypot(x-blackTower.middle[0],z-blackTower.middle[1]))
    return (1-town)*((2.6*broad+1.1*hump)*smooth(.05,.35,steep)+.28*small)+knoll*(2.1*(noise(x*.33,z*.37)-.5)+1.3*(noise(x*.83,z*.79)-.5))*(1-smooth(0,.6,town))
  }
  const ground=climbGround(args,{relief,pads,crest,
    cut:s=>.72+.55*smooth(.45,.8,noise(s*.013,9.7)),
    fill:s=>.6+.22*noise(s*.019,4.1),
    kept:(x,z,h=0,y)=>plan.taken(x,z)||nearTower(x,z,h)||clearedOnTampa(x,z,y+h)||h>.8&&hides(sights,x,z,y+h,.22*h)
  })
  return {...ground,plan}
}

// Beech leaves in October, grass that has turned, and grey rock in the cuts.
// Far slopes carry the crowns of the forest, and the streets of the town are
// drawn from its plan.
const declarations=fieldShader+/*glsl*/`
  uniform sampler2D litterMap,mossMap,cragMap,cragN,townPlan;
  uniform vec4 planFrame,cragLine;
  uniform float cragWide;
  vec3 onWall(sampler2D stone,vec3 p,vec3 blend){
    return texture2D(stone,p.zy).rgb*blend.x+
      texture2D(stone,p.xz).rgb*blend.y+texture2D(stone,p.xy).rgb*blend.z;
  }
`
const colour=/*glsl*/`
  vec3 pHill=cameraPosition-vViewPosition*mat3(viewMatrix);
  vec3 nHill=normalize(vNormal*mat3(viewMatrix));
  float viewDistance=length(vViewPosition);
  vec2 ground=pHill.xz;
  float whorl=pastureNoise(ground*.021+37.);
  float ridge=pastureNoise(.067*ground+whorl);
  float fern=pastureNoise(.52*ground+.8*ridge);
  float chip=pastureNoise(4.1*ground+fern*.6);
  vec2 gps=ground+vec2(0.,864.);
  vec2 sat=texture2D(localLand,.5+gps/6400.).rg;
  float woods=smoothstep(.6,.86,sat.r)*(1.-smoothstep(.34,.55,sat.g));
  float distant=smoothstep(70.,260.,viewDistance);
  vec2 onPlan=(ground-planFrame.xy)*planFrame.zw;
  vec4 plan=texture2D(townPlan,onPlan)*step(0.,onPlan.x)*step(onPlan.x,1.)*step(0.,onPlan.y)*step(onPlan.y,1.);
  vec2 root=(ground+vec2(.39,.21)*pHill.y)*.36;
  vec3 grass=texture2D(map,root).rgb;
  vec3 litter=texture2D(litterMap,mat2(.93,.367,-.367,.93)*root*.9).rgb;
  vec3 broadLitter=texture2D(litterMap,mat2(.36,.93,-.93,.36)*root*.31+.4).rgb;
  vec3 moss=texture2D(mossMap,root*.6+31.).rgb;
  litter=mix(litter,broadLitter,.35);
  // Fresh leaves lie golden on top of the brown ones.
  float fresh=smoothstep(.40,.82,.5*fern+.35*whorl+.25*chip);
  vec3 leaves=litter*mix(vec3(1.10,.74,.46),vec3(1.86,1.16,.44),fresh);
  float cover=clamp(.30+.75*woods+.55*(ridge-.5)+.5*(whorl-.5)+.35*(chip-.5),0.,1.);
  vec3 turf=mix(grass*vec3(.66,.84,.40),grass*vec3(1.04,1.,.56),smoothstep(.38,.82,.6*whorl+.4*fern));
  vec3 floorTint=mix(turf,leaves,smoothstep(.34,.72,cover));
  floorTint=mix(floorTint,moss*vec3(.50,.62,.30),.42*smoothstep(.55,.92,.6*fern+.4*whorl)*woods);
  vec3 blendG=pow(abs(nHill),vec3(5.));
  blendG/=dot(blendG,vec3(1.));
  vec3 strataG=mat3(.94,.22,.10,-.20,.96,.08,-.08,-.10,.98)*pHill*vec3(.118,.17,.118);
  vec3 broadG=mat3(.81,.52,.27,-.58,.77,.26,-.07,-.37,.93)*pHill*.043+vec3(.37,.11,.71);
  float swap=smoothstep(.36,.64,pastureNoise(vec2(pHill.x+pHill.z,1.3*pHill.y)*.083+19.)*.72+.28*fern);
  vec3 rawStone=mix(onWall(cragMap,strataG,blendG),onWall(cragMap,broadG,blendG),swap);
  float greys=meadowLum(rawStone);
  vec3 lime=mix(rawStone,vec3(greys)*vec3(1.03,1.,.93),.72)*(1.18+.34*(fern-.5));
  float rock=smoothstep(.92,1.42,vColor.r+.52*(ridge-.5)+.42*(fern-.5)+.18*(chip-.5));
  // The bare summit of Tâmpa, seen from the whole town.
  vec2 fromCrag=ground-cragLine.xy,cragRun=cragLine.zw-cragLine.xy;
  float cragT=clamp(dot(fromCrag,cragRun)/dot(cragRun,cragRun),0.,1.);
  float bareTop=1.-smoothstep(.55,1.1,length(fromCrag-cragRun*cragT)/cragWide+.7*(ridge-.5)+.5*(fern-.5));
  rock=max(rock,bareTop);
  lime=mix(lime,lime*vec3(1.5,1.46,1.36),bareTop);
  float ledge=smoothstep(.40,.80,.6*pastureNoise(vec2(pHill.x+pHill.z,2.2*pHill.y)*.31)+.4*fern)*(1.-smoothstep(1.7,2.9,vColor.r));
  lime=mix(lime,mix(moss*vec3(.52,.62,.34),leaves,step(.55,chip)),.62*ledge);
  floorTint*=1.-.24*woods*(1.-.5*distant);
  vec3 albedo=mix(floorTint,lime,rock);
  // Far slopes: beech in every stage of turning, with spruce in the folds.
  float stand=pastureNoise(ground*.013+4.),tree=pastureNoise(ground*.17+ridge),dot_=pastureNoise(ground*.46+9.);
  vec3 crowns=mix(vec3(.118,.040,.012),vec3(.185,.094,.022),smoothstep(.25,.62,tree));
  crowns=mix(crowns,vec3(.082,.080,.020),smoothstep(.50,.80,.55*stand+.45*dot_));
  crowns=mix(crowns,vec3(.020,.034,.017),smoothstep(.56,.70,.62*whorl+.38*tree));
  crowns*=.62+.72*dot_;
  vec3 fieldFar=mix(vec3(.078,.092,.031),vec3(.122,.112,.045),ridge);
  albedo=mix(albedo,mix(fieldFar,crowns,woods),distant*(.45+.55*woods)*(1.-.8*rock));
  // Streets, yards and the strips along the houses.
  float mottled=.82+.30*fern+.16*chip;
  vec3 yard=mix(vec3(.150,.136,.112),turf,.30+.45*step(.5,fern))*mottled;
  // Grey setts and slabs in the old town, with grass only in the odd corner.
  float setts=smoothstep(.70,.95,plan.g+.12*(ridge-.5));
  yard=mix(yard,vec3(.186,.180,.168)*(.90+.10*fern+.10*chip+.08*(ridge-.5)),setts);
  albedo=mix(albedo,yard,max(clamp(plan.g*1.15,0.,.86),.97*setts));
  // Crisp kerbs close by. Far off the drawing is averaged, so it fades.
  float street=mix(smoothstep(.36,.60,plan.r+.05*(chip-.5)),clamp(plan.r*1.3-.12,0.,1.),smoothstep(90.,240.,viewDistance));
  albedo=mix(albedo,vec3(.098,.097,.095)*mottled,.97*street);
  albedo=mix(albedo,vec3(.10,.09,.075),plan.b*.8);
  float light=clamp(.40+.62*vColor.b,.42,1.3)*(.76+.28*fern+.18*chip);
  diffuseColor.rgb=albedo*light;
`
export function shadeAutumn(mat,w){
  mat.map=w.texture('/ground/leafy_grass_diff.ktx2')
  mat.normalMap=w.texture('/ground/leaves_forest_ground_nor_gl.ktx2',true)
  mat.normalScale.set(.82,.82)
  const uniforms={
    litterMap:{value:w.texture('/ground/forest_leaves_02_diff.ktx2')},
    mossMap:{value:w.texture('/ground/mossy_rock_diff.ktx2')},
    cragMap:{value:w.texture('/ground/cliff_side_diff.ktx2')},
    cragN:{value:w.texture('/ground/cliff_side_nor_gl.ktx2',true)},
    heathNoise:{value:weatherField(w)},localLand:{value:coverTexture(w)},
    townPlan:{value:planTexture(w.valley.plan)},planFrame:{value:planFrame},
    cragLine:{value:[...crag.a,...crag.b]},cragWide:{value:crag.wide}
  }
  mat.onBeforeCompile=shader=>{
    receiveLamps(shader,w,1,true)
    shadeCanopy(shader,w,.62)
    Object.assign(shader.uniforms,uniforms)
    shader.fragmentShader=declarations+shader.fragmentShader
      .replace('#include <map_fragment>',colour)
      .replace('#include <color_fragment>','')
      .replace('#include <normal_fragment_maps>',`
        vec3 scan=mix(texture2D(normalMap,root).xyz,mix(onWall(cragN,strataG,blendG),onWall(cragN,broadG,blendG),swap),rock)*2.-1.;
        scan.xy*=normalScale*(1.-.8*max(plan.r,plan.b));
        normal=normalize(tbn*scan);
      `)
  }
  mat.customProgramCacheKey=()=>'autumn hills'
}
