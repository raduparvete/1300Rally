import {weatherField,coverTexture} from '../highlands.js'
import {receiveLamps} from '../lamps.js'
import {shadeCanopy} from '../canopy.js'
import {fieldShader} from '../pasture.js'

// Beech and spruce floor over dark schist. The rock shows wherever the slope
// is too steep to hold soil: in the road cuts and on the walls of the gorge.
// Around the lake a strip of bare stones marks the reach of the water.
const slopes=fieldShader+/*glsl*/`
  uniform sampler2D litterMap,mossMap,cragMap,cragN;
  uniform float lakeLevel;
  uniform vec3 damCircle;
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
  float distant=smoothstep(70.,240.,viewDistance);
  vec2 root=(ground+vec2(.39,.21)*pHill.y)*.36;
  vec3 grass=texture2D(map,root).rgb;
  vec3 litter=texture2D(litterMap,mat2(.93,.367,-.367,.93)*root*.9).rgb;
  vec3 moss=texture2D(mossMap,root*.6+31.).rgb;
  // Last year's beech leaves under the trees, ferns and grass in the gaps.
  float leaves=smoothstep(.36,.76,.42*whorl+.38*ridge+.3*chip-.1);
  vec3 floorTint=mix(grass*vec3(.66,.84,.5),litter*vec3(.98,.78,.6),leaves*(.45+.45*woods));
  floorTint=mix(floorTint,moss*vec3(.5,.66,.32),.55*smoothstep(.45,.9,.6*fern+.4*whorl));
  vec3 blendG=pow(abs(nHill),vec3(5.));
  blendG/=dot(blendG,vec3(1.));
  // Schist splits along beds that plunge towards the valley.
  vec3 strataG=mat3(.80,.52,.30,-.58,.80,.16,-.16,-.30,.94)*pHill*vec3(.118,.16,.118);
  // Two sizes of the scan take turns, so that its seams never line up into
  // terraces on a wall a hundred metres high.
  vec3 broadG=mat3(.81,.52,.27,-.58,.77,.26,-.07,-.37,.93)*pHill*.043+vec3(.37,.11,.71);
  float swap=smoothstep(.36,.64,pastureNoise(vec2(pHill.x+pHill.z,1.3*pHill.y)*.083+19.)*.72+.28*fern);
  swap=mix(swap,.35+.5*swap,distant);
  vec3 rawStone=mix(onWall(cragMap,strataG,blendG),onWall(cragMap,broadG,blendG),swap);
  // From across the valley the lines of the scan would repeat.
  rawStone=mix(rawStone,texture2D(cragMap,pHill.zy*.009+pHill.x*.004,3.).rgb,.6*distant);
  float greys=meadowLum(rawStone);
  // Two sizes of bed, bent and broken so that no line runs far.
  float dip=.74*pHill.y+.61*pHill.x+.37*pHill.z+15.*ridge+3.*fern,run=.6*pHill.y+pHill.x-pHill.z;
  float bed=.6*pastureNoise(vec2(dip*.34,run*.13+2.*whorl))+.4*pastureNoise(vec2(dip*1.3,run*.71+3.*fern));
  float rust=smoothstep(.62,.93,pastureNoise(vec2(.23*(pHill.x+pHill.z),.41*pHill.y)+7.));
  vec3 schist=mix(rawStone,vec3(greys)*vec3(.95,.98,1.01),.84)*(.98+.50*bed);
  schist=mix(schist,schist*vec3(1.24,.97,.74),.42*rust)*vec3(1.09,1.,.88);
  float rock=smoothstep(mix(.46,.92,woods),mix(1.02,1.62,woods),vColor.r+.52*(ridge-.5)+.42*(fern-.5)+.18*(chip-.5));
  // Moss keeps to the ledges, and water darkens the seams.
  float ledge=smoothstep(.46,.86,.6*pastureNoise(vec2(pHill.x+pHill.z,2.2*pHill.y)*.31)+.4*fern)*(1.-smoothstep(1.5,2.7,vColor.r));
  float seep=smoothstep(.64,.9,pastureNoise(vec2((pHill.x-pHill.z)*.34,pHill.y*.035)));
  schist=mix(schist,moss*vec3(.52,.64,.34),.66*ledge)*(1.-.30*seep)*mix(1.24,1.,distant);
  // Little light reaches the ground under a closed canopy.
  floorTint*=1.-.34*woods*(1.-.5*distant);
  vec3 albedo=mix(floorTint,schist,rock);
  // Far slopes are covered by crowns.
  vec3 crowns=mix(vec3(.030,.052,.020),vec3(.070,.096,.028),.55*ridge+.45*fern);
  crowns=mix(vec3(.125,.142,.052),crowns,woods);
  float bare=smoothstep(1.55,2.3,vColor.r+.35*whorl);
  albedo=mix(albedo,mix(crowns,schist*(.8+.24*ridge),bare),distant*(.5+.45*woods));
  float shore=pHill.y-lakeLevel;
  // Only on the reservoir side. The gorge below the dam lies far lower.
  float byLake=smoothstep(-3.,-1.,shore)*step(damCircle.z,distance(ground,damCircle.xy))*smoothstep(.3,.8,vColor.g);
  float strand=byLake*(1.-smoothstep(1.3,2.6,shore+1.1*(ridge-.5)+.5*(chip-.5)));
  vec3 stones=mix(vec3(greys),rawStone,.4)*vec3(1.08,1.02,.90)*(.86+.4*chip);
  stones*=mix(.52,1.,smoothstep(.02,.4,shore));
  albedo=mix(albedo,stones,strand);
  float light=clamp(.34+.67*vColor.b,.38,1.3)*(.72+.32*fern+.2*chip);
  diffuseColor.rgb=albedo*light;
`
export function shadeSlopes(mat,w){
  const {dam}=w.track
  mat.map=w.texture('/ground/leafy_grass_diff.ktx2')
  mat.normalMap=w.texture('/ground/leaves_forest_ground_nor_gl.ktx2',true)
  mat.normalScale.set(.82,.82)
  const uniforms={
    litterMap:{value:w.texture('/ground/forest_leaves_02_diff.ktx2')},
    mossMap:{value:w.texture('/ground/mossy_rock_diff.ktx2')},
    cragMap:{value:w.texture('/ground/cliff_side_diff.ktx2')},
    cragN:{value:w.texture('/ground/cliff_side_nor_gl.ktx2',true)},
    heathNoise:{value:weatherField(w)},localLand:{value:coverTexture(w)},
    lakeLevel:{value:dam.water},damCircle:{value:[dam.x,dam.z,dam.radius]}
  }
  mat.onBeforeCompile=shader=>{
    receiveLamps(shader,w,1,true)
    shadeCanopy(shader,w,.62)
    Object.assign(shader.uniforms,uniforms)
    shader.fragmentShader=slopes+shader.fragmentShader
      .replace('#include <map_fragment>',colour)
      .replace('#include <color_fragment>','')
      .replace('#include <normal_fragment_maps>',`
        vec3 scan=mix(texture2D(normalMap,root).xyz,mix(onWall(cragN,strataG,blendG),onWall(cragN,broadG,blendG),swap),rock)*2.-1.;
        scan.xy*=normalScale;
        normal=normalize(tbn*scan);
      `)
  }
}
