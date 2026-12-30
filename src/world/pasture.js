import {weatherField,coverTexture} from './highlands.js'
import {receiveLamps} from './lamps.js'
import {shadeCanopy} from './canopy.js'
import {smooth,noise} from './core.js'

// July reflectance is a good separator here. Near-infrared response by
// itself would treat dense, newly cut grass and dark spruce alike.
export function standAt(survey,x,z){
  const u=Math.floor(x/10+320),v=Math.floor((z+864)/10+320)
  if(u<0||u>=640||v<0||v>=640)return noise(x*.002,z*.003)
  const k=2*(u+v*640)
  const leaf=survey.land[k]/255,light=survey.land[k+1]/255
  return smooth(.67,.84,leaf)*(1-smooth(.34,.47,light))
}

// Narrow fields run along the slope. A separate set of coordinates follows
// the scythe passes, so the colour change at a boundary also changes the lay
// of the grass. The measured cover further out supplies the real clearings.
export const fieldShader=/*glsl*/`
  uniform sampler2D heathNoise,localLand;
  float pastureNoise(vec2 p){
    vec2 k=floor(p),f=fract(p);
    return texture2D(heathNoise,(k+.5+f*f*(3.-2.*f))/256.).r;
  }
  float meadowLum(vec3 c){return dot(c,vec3(.25,.62,.13));}
`
const pasture=fieldShader+/*glsl*/`
  uniform sampler2D pastureDetail,cutHay,hayN,laneBase,laneDetail;
  varying vec4 vYard;
`
// Terrain and standing grass share parcel colours, pattern and light.
// Keep the field boundaries stationary in the camera's moving footprint.
export const fieldCrop=/*glsl*/`
  vec3 hill=cameraPosition-vViewPosition*mat3(viewMatrix);
  float away=length(vViewPosition);
  vec2 ground=hill.xz;
  float basin=pastureNoise(ground*.004+17.1);
  float big=pastureNoise(ground*.018+basin*.87);
  float hedge=pastureNoise(ground*.081+1.31*big);
  float clump=pastureNoise(ground*.55+hedge*1.6);
  float tuft=pastureNoise(ground*2.88+clump*.9);
  vec2 mid=ground+vec2(basin,big)*4.+vec2(0.,864.);
  vec2 field=mat2(.91,.42,-.42,.91)*mid;
  field+=vec2(.21*hill.y+18.*basin+.8*hedge,big*4.);
  vec2 plot=field/vec2(32.,107.);
  plot.y+=.4*pastureNoise(vec2(floor(plot.x),1.3));
  vec2 number=floor(plot);
  vec2 edge=abs(fract(plot)-.5);
  float speck=texture2D(heathNoise,(number+.5)/256.).r;
  float mow=texture2D(heathNoise,(number.yx+53.5)/256.).r;
  float headland=1.-smoothstep(.45,.504,max(edge.x,edge.y));
  // Satellite vegetation and light response are sampled in the exact
  // orientation of the elevation survey.
  float inside=1.-smoothstep(2920.,3195.,max(abs(mid.x),abs(mid.y)));
  vec2 land=texture2D(localLand,.5+mid/6400.).rg;
  float dominant=smoothstep(.67,.84,land.r)*(1.-smoothstep(.34,.47,land.g));
  float trees=mix(smoothstep(.27,.58,basin),dominant,inside)*smoothstep(79.,198.,away);
  float young=smoothstep(.5,.8,land.r);
  float sunDried=smoothstep(.29,.72,land.g-.08*young);
  float mown=smoothstep(.28,.74,speck+.26*big+.14*clump-.17*young-.12);
  float harvest=smoothstep(.32,.83,mix(.56*mown+.27*basin+.38*hedge-.13,
       .82*sunDried+.33*big-.06,smoothstep(78.,260.,away)));
  harvest=mix(.43,harvest,.29+.65*headland);
  float rangeFade=1.-smoothstep(85.,420.,away);
  float stems=sin((field.x+(mow-.5)*field.y*.29+.08*hedge)*2.12);
  float stubble=pow(max(0.,stems),6.)-pow(max(0.,-stems),4.);
  float blades=clamp(.61+.29*hedge+.31*clump+.23*tuft,.61,1.49);
  float groundTone=.71+.49*big+.21*sunDried;
  vec3 newGrass=mix(vec3(.052,.073,.018),vec3(.127,.154,.034),clump+.18*young);
  vec3 oldGrass=mix(vec3(.112,.097,.022),vec3(.266,.193,.068),.61*hedge+.48*big);
  vec3 cropColor=mix(newGrass,oldGrass,harvest);
  cropColor*=mix(.89,1.13,mow)*(.98+.142*stubble*harvest*rangeFade);
  cropColor*=blades*groundTone;
  vec3 forest=mix(vec3(.024,.038,.019),vec3(.061,.076,.026),big);
  forest*=.23+.72*hedge+.46*tuft+.53*clump;
  vec3 grass=mix(cropColor,forest,trees);
`
const color=fieldCrop+/*glsl*/`
  vec2 twist=mat2(.66,.75,-.75,.66)*ground;
  vec2 local=ground/2.63+vec2(hedge,clump)*.04;
  vec2 hayUV=twist/3.89+vec2(clump,hedge)*.052;
  vec3 lush=texture2D(map,local).rgb;
  vec3 hay=texture2D(cutHay,hayUV).rgb;
  vec3 crop=texture2D(pastureDetail,vMapUv*1.35).rgb;
  float detail=clamp(.38*meadowLum(lush)*5.8+.51*meadowLum(hay)*3.2+.63*meadowLum(crop)*7.,.34,2.4);
  grass*=mix(1.,detail,rangeFade*.69);
  float pebbles=smoothstep(.38,.93,vColor.r+.27*hedge-.12);
  grass=mix(grass,vec3(.115,.101,.079)*blades*detail,pebbles);
  // Two worn strips lead through each gate. The brighter centre and
  // disconnected outer fringe share a single, gently eroded gravel bed.
  float drift=.16*(tuft-.5)+.19*(clump-.5);
  float distanceAcross=abs(vYard.x+drift);
  float wheel=1.-smoothstep(.085,.42,abs(distanceAcross-.71));
  float yard=vYard.z*.91;
  float dirt=clamp(max(yard,vYard.y*(.55+.47*wheel))+.29*(tuft-.49)+.39*(clump-.48),0.,1.);
  float erosion=smoothstep(.15,.83,dirt)*smoothstep(.09,.49,max(vYard.y,vYard.z));
  vec2 lane=hill.xz*.431+clump*.017;
  vec3 stone=texture2D(laneBase,lane).rgb*vec3(1.11,1.09,1.04);
  stone*=.86+wheel*.31+.17*hedge;
  diffuseColor.rgb*=mix(grass,stone,erosion)*vColor.b*vYard.w;
`
const air=/*glsl*/`
  // Soft shafts of sunlight cross the far woods above the hollow.
  float cloud=pastureNoise((hill.xz+rainClock*vec2(.94,.65))*.0021);
  float shadow=smoothstep(.13,.74,.72*cloud+.39*basin);
  outgoingLight*=mix(.62,1.08,shadow);
  #include <opaque_fragment>
`

export function shadePastures(mat,w){
  mat.map=w.texture('/ground/leafy_grass_diff.ktx2')
  mat.normalMap=w.texture('/ground/leafy_grass_nor_gl.ktx2',true)
  mat.normalScale.set(.66,.66)
  const uniforms={
    pastureDetail:{value:w.texture('/ground/grass_ground_diff.ktx2')},
    cutHay:{value:w.texture('/ground/withered_grass_diff.ktx2')},
    hayN:{value:w.texture('/ground/withered_grass_nor_gl.ktx2',true)},
    laneBase:{value:w.texture('/ground/grass_path_3_diff.ktx2')},
    laneDetail:{value:w.texture('/ground/grass_path_3_nor_gl.ktx2',true)},
    heathNoise:{value:weatherField(w)},localLand:{value:coverTexture(w)}
  }
  mat.onBeforeCompile=shader=>{
    receiveLamps(shader,w,1,true)
    shadeCanopy(shader,w)
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader='attribute vec4 yard; varying vec4 vYard;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n vYard=yard;')
    shader.fragmentShader=pasture+shader.fragmentShader
      .replace('#include <map_fragment>',color)
      .replace('#include <color_fragment>','')
      .replace('#include <normal_fragment_maps>',`
        vec3 bladeNormal=mix(texture2D(normalMap,local).xyz,texture2D(hayN,hayUV).xyz,harvest)*2.-1.;
        bladeNormal=mix(bladeNormal,texture2D(laneDetail,lane).xyz*2.-1.,erosion);
        bladeNormal.xy*=normalScale;
        normal=normalize(tbn*bladeNormal);
      `)
      .replace('#include <opaque_fragment>',air)
  }
  mat.customProgramCacheKey=()=>'gilau-fields'
}
