import * as T from 'three'
import {random} from '../noise.js'

// A small, mipmapped scalar field drives slow mist, cloud shadows, large
// outcrops and individual patches of snow in the gullies.
export function weatherField(w) {
  if(w.cloudField)return w.cloudField
  const rng=random(9145),data=new Uint8Array(256*256)
  for(let i=0;i<data.length;i++)data[i]=Math.floor(rng()*256)
  const texture=new T.DataTexture(data,256,256,T.RedFormat)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.generateMipmaps=true
  texture.needsUpdate=true
  return w.cloudField=texture
}

const terrain=/*glsl*/`
  uniform sampler2D bedrock,bedrockNormal,veins,cover,cirques;
  uniform sampler2D crevices,crevicesN,terraces,heath,heathN;
  uniform vec3 atmosphericLight;
  float hillNoise(vec2 p){
    vec2 i=floor(p),f=fract(p);
    vec2 samplePoint=i+f*f*(3.-2.*f)+.5;
    // The central 256 texels repeat, with padding
    // around the seams. Take derivatives before wrapping the sample.
    vec2 uv=(mod(samplePoint,256.)+192.)/640.;
    return textureGrad(cover,uv,dFdx(samplePoint)/640.,dFdy(samplePoint)/640.).b;
  }
  float folds(vec2 p){
    mat2 twist=mat2(1.62,1.31,-1.31,1.62);
    float h=.51*hillNoise(p);
    p=twist*p+17.1;
    h+=.26*hillNoise(p);
    p=twist*p+14.2;
    h+=.15*hillNoise(p);
    p=twist*p-12.4;
    return h+.08*hillNoise(p);
  }
  float greyHill(vec3 c){return dot(c,vec3(.29,.57,.14));}
`
const alpineColor=/*glsl*/`
  vec3 hill=cameraPosition-vViewPosition*mat3(viewMatrix);
  float away=length(vViewPosition);
  vec3 nHill=inverseTransformDirection(normalize(vNormal),viewMatrix);
  vec3 blend=pow(abs(nHill),vec3(3.6));
  blend/=max(.001,dot(blend,vec3(1.)));
  vec2 groundUV=vMapUv;
  vec2 skew=hill.xz+hill.y*vec2(.33,-.18);
  float mass=folds(skew*.011);
  float cut=folds(vec2(hill.z+hill.x*.63,hill.y*.36+hill.x*.18)*.051+mass*2.7);
  float striation=folds(vec2(hill.z*.13-hill.x*.035,hill.y*.053)+vec2(.31,1.5)*cut);
  float fall=clamp(vColor.r,0.,1.5);
  vec2 macroUV=mat2(.78,-.63,.63,.78)*groundUV*.23;
  vec3 macroTint=texture2D(map,macroUV).rgb;
  vec3 turf=texture2D(map,groundUV).rgb;
  float tuft=greyHill(macroTint);
  float ledge=folds(skew*.189+cut*1.72);
  float nearGrain=1.-smoothstep(80.,290.,away);
  float micro=nearGrain*(turf.g+macroTint.r-.29);
  float granite=fall+.55*cut+.4*striation+.32*ledge+.27*micro;
  float crest=smoothstep(220.,500.,hill.y);
  float stone=smoothstep(1.05,1.54,granite+.28*crest+.19*(mass-.5));
  // Red is vegetation index, green is compressed surface reflectance.
  // Keep the new road cut and lay-bys independent of the survey.
  vec2 terrainST=vec2(hill.x,hill.z+864.);
  vec3 ridgeBake=texture2D(cirques,.5+terrainST/6144.).rgb;
  float channel=clamp((ridgeBake.b-.53*ridgeBake.g)*2.12,0.,1.);
  float shelter=1.-clamp((ridgeBake.r-.66*ridgeBake.g)*2.94,0.,1.);
  float relief=(1.-smoothstep(2880.,3066.,max(abs(terrainST.x),abs(terrainST.y))))
               *smoothstep(98.,231.,away);
  // The roadside material has already reached its smallest mip level
  // across the valley. Project a second, much larger system of fissures
  // along the tilted rock beds. Its coordinates stay fixed as we turn.
  vec3 wall=hill*vec3(.00482,.00533,.00462);
  wall.y+=.31*wall.x-.19*wall.z;
  wall.xz+=vec2(mass,cut)*.065;
  wall.y+=mass*.116+striation*.041;
  vec3 planes=texture2D(crevices,wall.zy).rgb*blend.x
    +texture2D(crevices,wall.xz).rgb*blend.y+texture2D(crevices,wall.xy).rgb*blend.z;
  vec2 lowSlope=mat2(.878,-.478,.478,.878)*hill.xz*.0067+hill.y*vec2(.0023,-.0017);
  lowSlope+=vec2(mass,cut)*.094;
  vec3 moor=texture2D(heath,lowSlope).rgb;
  vec2 ribs=vec2(hill.z*.0093+hill.x*.0034,hill.x*.0031-hill.y*.0107);
  vec3 fault=texture2D(terraces,ribs+vec2(.09,.17)*mass+.041*cut).rgb;
  float sharpRock=greyHill(planes);
  float ledgeRock=greyHill(fault);
  float macroScale=smoothstep(12.,102.,away);
  float rawMineral=clamp(smoothstep(.04,.137,moor.b)*.72+.56*smoothstep(.02,.16,fault.b),0.,1.);
  float border=1.-smoothstep(2780.,3195.,max(abs(terrainST.x),abs(terrainST.y)));
  vec2 land=texture2D(cover,.5+(terrainST+(vec2(mass,cut)-.5)*12.)/6400.).rg;
  float geological=smoothstep(45.,264.,away)*border;
  float gravel=1.-smoothstep(.26,.65,land.r+.14*striation+.18*micro);
  stone=mix(stone,max(stone*.61,gravel),geological);
  stone=clamp(stone+macroScale*(rawMineral-.38)*.93,0.,1.);
  float wetWall=clamp(-vColor.g,0.,1.);
  stone=mix(stone,1.,wetWall);
  // Patchwork of oxidised grasses, blueberry scrub and cool granite.
  float yellow=smoothstep(.33,.64,.65*mass+.25*cut+.1*vColor.g+.17*micro);
  vec3 dry=mix(vec3(.067,.097,.034),vec3(.262,.193,.079),yellow);
  float lower=1.-smoothstep(-133.,58.,hill.y+(cut-.5)*95.);
  dry=mix(dry,vec3(.028,.057,.044)*(.54+ledge),lower);
  float blades=clamp(.24+3.3*greyHill(turf)+1.2*tuft,.34,1.87);
  vec3 grass=dry*blades*(.54+.92*striation);
  vec3 shelf=hill*vec3(.125,.138,.119);
  shelf.y+=.21*shelf.z-.14*shelf.x+.18*cut;
  shelf+=vec3(cut*.39,ledge*.29+mass*.45,cut*.42);
  vec3 layers=texture2D(bedrock,shelf.zy).rgb*blend.x
    +texture2D(bedrock,shelf.xz).rgb*blend.y+texture2D(bedrock,shelf.xy).rgb*blend.z;
  vec3 fineStone=texture2D(veins,vec2(shelf.z+shelf.x*.82,shelf.y)*1.31).rgb;
  vec3 rockBase=vec3(greyHill(layers)*.81+greyHill(fineStone)*.38);
  float iron=smoothstep(.27,.65,striation*.54+cut*.46);
  vec3 schist=mix(vec3(.56,.64,.69),vec3(1.16,1.09,.94),iron);
  float seam=smoothstep(.07,.46,striation+micro*.28);
  rockBase*=schist*(.29+1.36*cut)*(.39+.61*seam);
  vec3 albedo=mix(grass,rockBase,stone);
  float thicket=smoothstep(.57,.87,land.r)*(1.-smoothstep(.24,.56,land.g));
  float aspect=smoothstep(.23,.83,land.g);
  vec3 hillside=mix(vec3(.054,.085,.025),vec3(.254,.239,.083),aspect);
  hillside=mix(hillside,vec3(.024,.047,.024),thicket);
  vec3 crag=mix(vec3(.043,.047,.051),vec3(.318,.306,.287),pow(land.g,3.18));
  vec3 scree=mix(hillside,crag,stone);
  float gullies=clamp(.17+1.12*striation+.6*ledge+.98*micro,.33,1.83);
  float sparkle=.74+smoothstep(.17,.79,cut)*.5;
  albedo=mix(albedo,(scree*.87+albedo*.18)*gullies*sparkle,geological);
  // Water and frost break the light along the same channels as the
  // eroded surface. Ledges catch light, the steepest cuts hold wet rock.
  albedo*=1.+relief*(.19-.53*channel-.24*shelter);
  float chip=clamp(.05+.76*sharpRock/.209+.24*ledgeRock/.119,.21,2.52);
  float undergrowth=clamp(.13+.74*greyHill(moor)/.092+.18*ledgeRock/.119,.24,2.59);
  vec3 sunGrass=moor*vec3(.92,1.27,1.);
  vec3 slates=mix(vec3(greyHill(fault)),fault,.22)*vec3(.948,.967,1.);
  vec3 erosion=mix(sunGrass,slates,stone);
  albedo=mix(albedo,albedo*mix(undergrowth,chip,stone),macroScale*.83);
  albedo=mix(albedo,erosion*(.62+sharpRock*1.94),macroScale*.34);
  // Old snow survives in hanging hollows below the passes, with a ragged
  // edge following the line of drainage, rather than a level white band.
  float limit=351.+(cut-.5)*217.+(striation-.5)*134.+(ledge-.5)*111.
    -relief*(channel*82.+shelter*68.);
  float settled=1.-smoothstep(.41,.99,fall-(mass-.47)*.34);
  float cornice=(.14-sharpRock)*134.+(.12-ledgeRock)*69.;
  float snow=smoothstep(-13.,54.,hill.y-limit+74.*nHill.z+cornice)*settled;
  snow*=mix(1.,.34+.66*gravel,geological);
  float tarn=geological*(1.-smoothstep(.05,.21,land.r))*(1.-smoothstep(.28,.61,land.g));
  albedo=mix(albedo,vec3(.036,.108,.125),tarn);
  albedo=mix(albedo,vec3(.64,.73,.81)*(.83+.32*ledge),snow);
  albedo*=1.-wetWall*.43;
  diffuseColor.rgb*=albedo*vColor.b;
`
const detail=/*glsl*/`
  vec2 nx=texture2D(bedrockNormal,shelf.zy).xy*2.-1.;
  vec2 ny=texture2D(bedrockNormal,shelf.xz).xy*2.-1.;
  vec2 nz=texture2D(bedrockNormal,shelf.xy).xy*2.-1.;
  vec3 rockN=vec3(0.,nx.y,nx.x)*blend.x+vec3(ny.x,0.,ny.y)*blend.y+vec3(nz,0.)*blend.z;
  rockN=normal+mat3(viewMatrix)*(rockN-nHill*dot(rockN,nHill))*.88;
  vec3 grassN=texture2D(normalMap,groundUV).xyz*2.-1.;
  normal=normalize(mix(tbn*grassN,rockN,stone));
  vec2 ax=texture2D(crevicesN,wall.zy).xy*2.-1.;
  vec2 ay=texture2D(crevicesN,wall.xz).xy*2.-1.;
  vec2 az=texture2D(crevicesN,wall.xy).xy*2.-1.;
  vec3 teeth=vec3(0.,ax.y,ax.x)*blend.x+vec3(ay.x,0.,ay.y)*blend.y+vec3(az,0.)*blend.z;
  vec2 tufts=texture2D(heathN,lowSlope).xy*2.-1.;
  vec3 roughSlope=mix(vec3(tufts.x,0.,tufts.y),teeth,stone);
  vec3 bumps=roughSlope-nHill*dot(roughSlope,nHill);
  normal=normalize(normal+mat3(viewMatrix)*bumps*macroScale*(1.-.81*snow)*1.18);
`
const altitudeFog=/*glsl*/`
  vec2 cloudWind=vec2(1.84,.85)*rainClock;
  float cloud=folds((hill.xz+cloudWind+hill.y*vec2(.44,.81))*.0024);
  float fogLevel=263.+(cloud-.5)*410.;
  vec2 belt=vec2(hill.z+hill.x*.43-cloudWind.x,hill.y*3.1)*.0042;
  float mist=folds(belt+cloud*1.2);
  float blanket=smoothstep(-108.,150.,hill.y-fogLevel+(mist-.54)*320.);
  float valley=1.-smoothstep(-325.,-75.,hill.y+(mist-.45)*167.);
  float atmosphere=1.-exp2(-away*(.00034+.000285*blanket+.00047*valley));
  float floorHaze=smoothstep(2840.,3510.,away);
  float skylight=smoothstep(.18,.63,cloud);
  outgoingLight*=mix(.55,1.39,skylight);
  // The Three shadow camera covers the playable road. Farther up, bake
  // nine visibility rays per 3 m cell to pick out the scree in grazing light.
  float transmission=.22+1.52*ridgeBake.g;
  outgoingLight*=mix(1.,transmission,relief);
  vec3 vapour=atmosphericLight*(vec3(.67,.75,.83)+.18*blanket+.11*(mist-.45));
  float scattered=smoothstep(16.,380.,away);
  outgoingLight=mix(outgoingLight,vapour,atmosphere*(.13+.87*scattered)*.794);
  outgoingLight=mix(outgoingLight,atmosphericLight,floorHaze);
  #include <opaque_fragment>
`

export function coverTexture(w){
  if(!w.cover){
    // The alpine material also samples a noise lattice. Packing it
    // beside the two survey channels frees a sampler for shadow depth.
    let bytes=w.survey.land,format=T.RGFormat
    if(w.alpine){
      const noise=weatherField(w).image.data
      bytes=new Uint8Array(640*640*4)
      format=T.RGBAFormat
      for(let y=0,k=0;y<640;y++)for(let x=0;x<640;x++,k++){
        bytes[4*k]=w.survey.land[2*k]
        bytes[4*k+1]=w.survey.land[2*k+1]
        bytes[4*k+2]=noise[((y-192)&255)*256+((x-192)&255)]
        bytes[4*k+3]=255
      }
    }
    const tex=w.cover=new T.DataTexture(bytes,640,640,format)
    tex.generateMipmaps=true
    tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
    tex.needsUpdate=true
  }
  return w.cover
}
// Register every image before the stage loader resolves. A material can
// compile much later, as the camera first rounds a bend or changes view.
export function highlandMaterials(w){
  const crag=w.texture('/topography/balea-cirques.webp',true)
  crag.flipY=false
  return {
    cirques:{value:crag},
    crevices:{value:w.texture('/ground/marble_cliff_02_diff.ktx2')},
    crevicesN:{value:w.texture('/ground/marble_cliff_02_nor_gl.ktx2',true)},
    terraces:{value:w.texture('/ground/aerial_rocks_02_diff.ktx2')},
    heath:{value:w.texture('/ground/aerial_rocks_04_diff.ktx2')},
    heathN:{value:w.texture('/ground/aerial_rocks_04_nor_gl.ktx2',true)},
    veins:{value:w.texture('/ground/rock_face_diff.ktx2')},
  }
}
export function shadeHighlands(shader,w,textures){
  Object.assign(shader.uniforms,textures,{
    cover:{value:coverTexture(w)},
    atmosphericLight:{value:w.scene.fog.color}
  })
  shader.fragmentShader=terrain+shader.fragmentShader
    .replace('#include <map_fragment>',alpineColor)
    .replace('#include <color_fragment>','')
    .replace('#include <normal_fragment_maps>',detail)
    .replace('#include <opaque_fragment>',altitudeFog)
    .replace('#include <fog_fragment>','')
}
