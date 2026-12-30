import {coverTexture,weatherField} from './highlands.js'
import {fieldShader} from './pasture.js'
import {receiveLamps} from './lamps.js'
import {shadeCanopy} from './canopy.js'

// The fir belt gives way to short grass, rust-coloured patches of heath and
// fans of exposed stone. Keep the change irregular across the spurs.
const shaderSource=fieldShader+/*glsl*/`
  uniform sampler2D needles,heath,schist,schistN,scree;
  vec3 ledge(sampler2D scan,vec3 p,vec3 weights) {
    return texture2D(scan,p.zy).rgb*weights.x+
           texture2D(scan,p.xz).rgb*weights.y+
           texture2D(scan,p.xy).rgb*weights.z;
  }
`
const paint=/*glsl*/`
  vec3 pPass=cameraPosition-vViewPosition*mat3(viewMatrix);
  vec3 nPass=normalize(vNormal*mat3(viewMatrix));
  float dPass=length(vViewPosition);
  vec2 slopeUV=pPass.xz;
  vec2 plot=texture2D(localLand,.5+(slopeUV+vec2(0.,864.))/6400.).rg;
  float stand=smoothstep(.62,.85,plot.r)*(1.-smoothstep(.325,.46,plot.g));
  float fold=pastureNoise(slopeUV*vec2(.016,.022));
  float root=pastureNoise(slopeUV*.093+fold);
  float chip=pastureNoise(slopeUV*.46+root);
  float grain=pastureNoise(slopeUV*3.12+chip);
  float openAir=smoothstep(12.,117.,pPass.y+35.-77.*fold);
  float forest=(1.-openAir)*mix(.69+.19*root,stand,smoothstep(65.,197.,dPass));
  vec2 mossUV=(slopeUV+pPass.y*vec2(.22,-.13))*.224;
  vec3 grass=texture2D(map,mossUV).rgb;
  vec3 pine=texture2D(needles,mat2(.76,.65,-.65,.76)*mossUV*1.27).rgb;
  vec3 straw=texture2D(heath,mossUV*.68+.21).rgb;
  float bleached=smoothstep(.45,.932,.36*chip+.3*fold+.39*root+.16*grain+.12*openAir-.29*forest);
  grass=mix(grass*vec3(.85,1.03,.72),straw*vec3(.78,.76,.49),bleached*.83);
  float bed=forest*smoothstep(.14,.842,.64*grain+.38*fold+.44*chip);
  vec3 moss=mix(grass,pine*vec3(.86,.81,.65),bed);
  vec3 weights=pow(abs(nPass),vec3(5.));
  weights/=dot(weights,vec3(1.));
  vec3 stratum=pPass*.162;
  stratum.y+=pPass.z*.057+pPass.x*.019;
  vec3 outcrop=ledge(schist,stratum,weights);
  float flake=meadowLum(outcrop)*.41+.38*chip+.19*grain+.29*root;
  float rock=smoothstep(.55,1.04,vColor.r+.74*(flake-.437)+.16*openAir-.26*forest);
  // Keep the wind-scoured gullies, yellow pasture and dark juniper patches
  // legible after the roadside grass and cliff textures reach their last mip.
  float farField=smoothstep(20.,134.,dPass);
  vec2 slope=mat2(.931,-.366,.366,.931)*slopeUV;
  vec2 warp=vec2(fold,root)*.098;
  vec2 ledges=vec2(slope.y-.17*slope.x,pPass.y-.23*slope.x);
  vec3 apron=texture2D(scree,ledges*vec2(.0097,.014)+warp).rgb;
  vec2 moorUV=(slope+vec2(.056,-.12)*pPass.y)*.013+warp;
  vec3 turf=texture2D(map,moorUV).rgb;
  float islands=smoothstep(.495,.757,.34*fold+.32*root+1.02*turf.g+.23*plot.r);
  float cold=smoothstep(.33,.86,.54*root+.31*fold+.13*grain+.44*turf.g);
  float striae=smoothstep(.066,.235,meadowLum(apron));
  float debris=smoothstep(.589,1.08,.72*vColor.r+.41*striae+.22*chip+.16*cold-.24*forest);
  vec3 sward=mix(vec3(.205,.172,.074),vec3(.087,.132,.047),cold);
  sward=mix(sward,vec3(.032,.059,.03),max(.69*islands,forest));
  sward*=clamp(.17+1.03*plot.g+2.32*turf.g+.28*chip,.43,1.52);
  // Exposed veins of pale stone and strips of greener turf below
  // them remain visible across the hollow from the opposite bend.
  vec2 beds=vec2(.030*pPass.y-.011*slope.y,.026*slope.x)+warp;
  float vein=texture2D(scree,beds+vec2(.19,.62)).g;
  float teeth=smoothstep(.15,.43,vein)*smoothstep(.41,.72,
    .3*root+.42*striae+.45*fold-.22*forest);
  sward+=vec3(.132,.126,.112)*teeth;
  sward*=mix(vec3(1.),vec3(.86,1.08,.87),smoothstep(.25,.68,.44*striae+.56*turf.g));
  moss=mix(moss,sward,farField*.88);
  rock=mix(rock,max(rock*.86,debris),farField);
  vec3 stone=mix(outcrop,apron,farField*.73);
  vec3 grassRock=mix(moss,stone*vec3(.71,.69,.66)*(.65+.38*root),rock);
  // Two worn lines in the pasture. Preserve fractional coverage when
  // the far wheel tracks merge into one line in the chase camera.
  float dist=abs(vColor.g+.17*(grain-.5)+.22*(chip-.5));
  float px=max(.05,.62*fwidth(vColor.g));
  float tire=abs(dist-.734);
  float tracks=(1.-smoothstep(.2-px,.2+px,tire))*min(1.,.51/px);
  float trackBed=(1.-smoothstep(.82-px,1.56+px,dist))*min(1.,1.4/px);
  float wear=smoothstep(2266.,2278.,-pPass.z)*(1.-smoothstep(2941.,3010.,-pPass.z));
  vec3 rut=vec3(.272,.216,.139)*(.49+.64*chip+.62*grain);
  grassRock=mix(grassRock,rut,wear*(.69*tracks+.23*trackBed));
  diffuseColor.rgb=grassRock*clamp(vColor.b,.44,1.3)*(.63+.45*chip+.27*grain);
`

export function shadePass(mat,w){
  mat.map=w.texture('/ground/aerial_grass_rock_diff.ktx2')
  mat.normalMap=w.texture('/ground/aerial_grass_rock_nor_gl.ktx2',true)
  mat.normalScale.setScalar(.76)
  const uniforms={
    needles:{value:w.texture('/ground/leaves_forest_ground_diff.ktx2')},
    heath:{value:w.texture('/ground/withered_grass_diff.ktx2')},
    schist:{value:w.texture('/ground/cliff_side_diff.ktx2')},
    schistN:{value:w.texture('/ground/cliff_side_nor_gl.ktx2',true)},
    scree:{value:w.texture('/ground/aerial_rocks_04_diff.ktx2')},
    heathNoise:{value:weatherField(w)},localLand:{value:coverTexture(w)}
  }
  mat.onBeforeCompile=shader=>{
    receiveLamps(shader,w,1,true)
    shadeCanopy(shader,w)
    Object.assign(shader.uniforms,uniforms)
    shader.fragmentShader=shaderSource+shader.fragmentShader
      .replace('#include <map_fragment>',paint)
      .replace('#include <color_fragment>','')
      .replace('#include <normal_fragment_maps>',`
        vec3 scan=mix(texture2D(normalMap,mossUV).xyz,ledge(schistN,stratum,weights),rock)*2.-1.;
        vec3 coarse=texture2D(normalMap,moorUV).xyz*2.-1.;
        scan.xy=mix(scan.xy,coarse.xy*.55,farField)*normalScale;
        normal=normalize(tbn*scan);
      `)
  }
}
