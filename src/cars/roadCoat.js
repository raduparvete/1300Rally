import * as T from 'three'
import {roadPattern} from './roadPattern.js'

// Share the texture, never the wheel history. Sample it in car space so
// that the same streak crosses the door seam, sill and wing. The livery
// shifts the grain, never the amount picked up in the simulation.
const channels=['dust','mud','grit','silt','damp','burst','nose','runoff','scour','snow']
export function coatUniforms(entry,axle=1.22){
  let seed=0
  for(const letter of String(entry?.number??'17'))seed=31*seed+letter.charCodeAt(0)
  const u={roadPattern:{value:roadPattern()},coatLayout:{value:new T.Vector3((seed%73)/73,(seed%181)/181,axle)}}
  for(const key of channels)u['coat_'+key]={value:new T.Vector4(0,0,0,0)}
  return u
}
export function loadCoat(u,film){
  const layers=film?.deposits
  for(const key of channels){
    const value=u['coat_'+key].value
    if(layers?.[key])value.fromArray(layers[key])
    else value.setScalar(0)
  }
}

// Keep the same compiled program and physical maps on detached parts.
// Only their small residue uniforms need freezing at the solver's release
// tick. A camera may first see the part several seconds after the impact.
export function shedCoat(mat,deposits){
  const copy=mat.clone(),u=coatUniforms()
  loadCoat(u,{deposits})
  const key=mat.customProgramCacheKey()
  copy.customProgramCacheKey=()=>key
  copy.onBeforeCompile=(shader,renderer)=>{
    mat.onBeforeCompile(shader,renderer)
    for(const k of channels)shader.uniforms['coat_'+k]=u['coat_'+k]
    // A tyre clear of the chassis no longer has a loaded footprint.
    if(shader.uniforms.contactPatch)shader.uniforms.contactPatch={value:new T.Vector3(1,0,0)}
  }
  return copy
}

// The driver's early 1300 uses a stretched near-field bonnet. Undo the
// same projection used for the lid dents, keeping the livery and residue
// aligned when the camera cuts from the windscreen to the chase car.
export function bonnetCoat(materials,entry,shape){
  const u=coatUniforms(entry,shape?.axle)
  for(const mat of materials){
    const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey()
    mat.customProgramCacheKey=()=>key+(shape?'-formed-bonnet':'-near-bonnet')
    mat.onBeforeCompile=(shader,r)=>{
      compile.call(mat,shader,r)
      const varyings='varying vec3 panelPosition,panelNormal;\n'
      shader.vertexShader=varyings+shader.vertexShader.replace('#include <begin_vertex>',`
        panelNormal=normal;
        panelPosition=position;
        ${shape?'':`
          float bonnetDepth=max(0.,(-position.z-1.02)/1.61);
          panelPosition=vec3(position.x-.34,.901-.131*bonnetDepth,-.833-1.153*bonnetDepth);
        `}
        #include <begin_vertex>
      `)
      shader.fragmentShader=varyings+shader.fragmentShader
      coatShader(shader,u)
    }
  }
  return film=>loadCoat(u,film)
}

// The solid layers replace the paint albedo and scatter light *before*
// the scene lights. Wet clay still has a sheen. Dry dust kills the
// clearcoat, including the live reflections added by the enamel shader.
const pigments=/* glsl */ `
  uniform sampler2D roadPattern;
  uniform vec3 coatLayout;
  uniform vec4 coat_dust,coat_mud,coat_grit,coat_silt,coat_damp,coat_burst,coat_nose;
  uniform vec4 coat_runoff,coat_scour,coat_snow;
  struct Sediment { vec3 colour; float amount; float wet; };
  Sediment pigment(vec4 supply,float damp,vec4 trace,vec4 flecks,float mist,float fan){
    float earth=clamp(trace.r*1.46+flecks.r*.54-.58,0.,1.);
    float clots=min(1.,trace.g+flecks.g*.72);
    float stones=min(1.,trace.a+.75*flecks.a);
    float drips=trace.b;
    float stipple=clots*.81+stones*.88;
    float fine=supply.x*mist*(.22+.94*earth+.31*stipple);
    float paste=supply.y*fan*(.055+.66*earth+1.34*stipple+drips*.71);
    float water=supply.z*(.67*fan+.33*mist)*(.085+.41*earth+.78*stipple+.8*drips);
    float chips=supply.w*fan*(.035+.13*earth+1.26*stones+.88*clots);
    // Drying leaves a ring of pale sediment at the edges of the runs.
    float tide=max(0.,1.-abs(earth-.52)*13.)*(1.-damp);
    water*=.83+.58*tide;
    vec3 dust=vec3(.445,.314,.181);
    vec3 clay=mix(vec3(.222,.137,.070),vec3(.076,.043,.021),damp);
    vec3 slurry=mix(vec3(.326,.268,.195),vec3(.123,.100,.071),damp);
    vec3 gravel=mix(vec3(.094,.069,.046),vec3(.43,.345,.216),smoothstep(.41,.69,flecks.r));
    float total=fine+paste+water+chips;
    vec3 colour=(dust*fine+clay*paste+slurry*water+gravel*chips)/max(.0001,total);
    colour*=.52+.78*earth+.32*flecks.r;
    return Sediment(colour,1.-exp(-total),damp);
  }
  // Powder freezes on as a fine frost, first in the lee of the wheels and at
  // the tail. Lumps only hold once that crust has closed over the paint.
  Sediment caked(Sediment base,vec3 p,vec2 at,float load,float grain){
    if(dot(coat_snow,vec4(1.))<.004||load<.004)return base;
    float pixel=max(length(dFdx(p)),length(dFdy(p)));
    // From far away the grains merge into a shade of the same strength.
    float soft=mix(.045,.19,smoothstep(.003,.024,pixel));
    float bar=.77-.47*load;
    float grit=texture2D(roadPattern,at*1.9+coatLayout.xy).r;
    float frost=smoothstep(bar-soft,bar+soft,grain*.62+grit*.38)*smoothstep(0.,.07,load);
    // Lumps the size of a fist, whatever the distance they are seen from.
    vec4 lump=textureLod(roadPattern,at*.47+coatLayout.yx,max(2.1,log2(max(1.,240.*pixel))+.4));
    float height=lump.r*.8+lump.g*.5-.51;
    #ifdef CLEAR_PANE
      // Glass only frosts over. Lumps slide off it.
      height*=.22;load*=.8;
    #endif
    float thick=load*1.36-.6-.6*(1.-smoothstep(.1,.46,load))+height*1.7+(grain-.58)*.6;
    float crust=smoothstep(-.05,.13,thick);
    float cover=clamp(max(crust,frost*(.5+.4*smoothstep(.08,.5,load))),0.,1.);
    // Light falls on the top of every lump and leaves its underside grey.
    float slope=dFdy(thick)/max(.0005,length(dFdy(p)));
    float relief=1.-crust*clamp(slope*.036,-.12,.3);
    vec3 white=vec3(.755,.775,.81)*(.84+.2*smoothstep(0.,.7,thick)+.05*grit)*relief;
    base.colour=mix(base.colour,white,cover/max(.0001,1.-(1.-base.amount)*(1.-cover)));
    base.amount=1.-(1.-base.amount)*(1.-cover);
    base.wet*=1.-.8*cover;
    return base;
  }
  Sediment bodyDirt(vec3 p,vec3 axis){
    vec3 n=abs(axis);
    n*=n;n*=n;
    n/=max(.001,n.x+n.y+n.z);
    float side=abs(p.x);
    float right=smoothstep(-.48,.48,p.x);
    float behind=smoothstep(.57,1.31,p.z);
    float rear=smoothstep(.81,1.94,p.z);
    float front=1.-smoothstep(-2.,-.75,p.z);
    vec2 axle=mix(vec2(1.,0.),vec2(.16,.84),behind);
    vec4 wheel=vec4(axle*(1.-right),axle*right);
    vec4 soil=vec4(dot(coat_dust,wheel),dot(coat_mud,wheel),dot(coat_silt,wheel),dot(coat_grit,wheel));
    float damp=dot(coat_damp,wheel);
    vec2 incoming=mix(coat_nose.xy,coat_nose.zw,right)*front;
    soil.xz+=incoming*1.46;
    // Unwrap the two flanks, ends and upward facing panels. The second
    // sample breaks up repetition and lifts the spray behind each axle.
    vec2 seed=coatLayout.xy;
    vec2 wall=p.zy+vec2(.33*right,0.);
    vec2 end=p.xy+vec2(.46*front,0.);
    vec4 mask=texture2D(roadPattern,wall*.683+seed)*n.x+
      texture2D(roadPattern,end*.683+seed)*n.z+
      texture2D(roadPattern,p.xz*.683+seed)*n.y;
    float offset=p.z+coatLayout.z*(1.-2.*behind);
    vec2 path=vec2(p.z*.73+p.x,p.y-.48*offset*n.x+.54*p.z*n.y);
    vec4 fine=texture2D(roadPattern,path*vec2(1.03,1.92)+seed.yx);
    float arch=1.-smoothstep(.28,.65,length(vec2(abs(p.z)-coatLayout.z,p.y-.31)));
    float wing=smoothstep(.44,.77,side);
    float rise=smoothstep(-.32,.42,offset);
    float scatter=.34*(mask.r-.46)+.119*(fine.r-.5);
    float h=p.y-scatter;
    float wake=rear*(.78+.22*wing);
    float low=1.-smoothstep(.21,.98,h);
    float back=1.-smoothstep(.69,1.46,h);
    // Break the coat along the existing drainage trails. Rain opens up
    // exposed upper panels first. Water from below scours sills and arches.
    // No clock here: these paths stay clean when the paint dries.
    float exposed=clamp(.65*(1.-low)+.35*n.y,0.,1.);
    float runs=dot(coat_runoff,wheel)*(.15+.54*exposed+.62*mask.b);
    float splash=dot(coat_scour,wheel)*(.58*low+.35*arch+.16*wing);
    float clump=clamp(mask.g+.61*fine.g+.42*mask.a,0.,1.);
    float cleared=smoothstep(.04,.94,runs+splash+(.46-mask.r)*.25*max(runs,splash));
    soil*=1.-cleared*(.92-.43*clump);
    float thrown=wing*(.69*arch+rise*(1.-smoothstep(.27,.78+.21*min(1.6,max(0.,offset)),h)));
    // Wheel fans belong to the coat, so even the finest flecks on the
    // lower doors, valances and sill can wash off a light-coloured car.
    float flecks=mask.g+.72*fine.g+.91*mask.a;
    float mist=.079+.68*low+.54*wake*back+.26*thrown+.18*n.y+.18*rear;
    float fan=.032+.38*low+.85*thrown+wake*(.18+.53*back)+.18*front*low;
    fan+=(.87*thrown+.38*low)*flecks;
    // Material thrown off the tread fans upwards, then breaks into
    // separate spatters higher on the door. Reveal the flecks in groups
    // with consecutive impacts instead of fading in the whole pattern.
    float reach=dot(coat_burst,wheel);
    float line=.39+.34*min(1.7,offset);
    float spread=.105+.18*max(0.,offset);
    float plume=rise*wing*(1.-smoothstep(spread*.34,spread,abs(h-line)));
    plume+=wake*(.45+.53*wing)*(1.-smoothstep(.88,1.43,h));
    float hit=smoothstep(.02,.23,reach-.69*mask.r+.24*fine.r);
    fan+=plume*reach*(.17+hit*(flecks+mask.b)*1.82);
    float bonnet=front*(.14+.43*wing+max(incoming.x,incoming.y)*.65);
    fan+=bonnet*(1.-smoothstep(.84,1.32,h));
    mist+=bonnet*.29;
    Sediment coat=pigment(soil,damp,mask,fine,mist,fan);
    float load=dot(coat_snow,wheel);
    // Dead air behind the tail draws the powder in up to the glass.
    float lee=wake*(.30+.52*back)+.42*thrown*(1.-.55*smoothstep(.62,.95,h))+.34*low*(.35+.65*wing);
    lee+=front*(.5*low+.26*bonnet)+.12*rear*n.y;
    vec2 at=n.x>max(n.y,n.z)?wall:n.z>n.y?end+vec2(.3,.1):p.xz+vec2(.7,.4);
    return caked(coat,p,at,load*lee*(1.-.6*n.y*(1.-rear)),mask.r*.6+fine.r*.4);
  }
  Sediment wheelDirt(vec3 p,vec4 wheel){
    vec4 soil=vec4(dot(coat_dust,wheel),dot(coat_mud,wheel),dot(coat_silt,wheel),dot(coat_grit,wheel));
    vec4 trace=texture2D(roadPattern,p.yz*1.7+coatLayout.xy);
    vec4 flecks=texture2D(roadPattern,vec2(p.x*4.+p.y,p.z*3.-p.y)+coatLayout.yx);
    float wall=smoothstep(.11,.226,length(p.yz));
    Sediment film=pigment(soil,dot(coat_damp,wheel),trace,flecks,.35+.19*wall,.42+.14*wall);
    film.colour*=1.-.6*wall;
    film.amount*=1.-smoothstep(.247,.29,length(p.yz))*.67;
    // It packs into the rim and stays off the turning tread.
    float dish=smoothstep(.05,.12,length(p.yz))*(1.-smoothstep(.2,.27,length(p.yz)));
    return caked(film,p,p.yz*2.1,dot(coat_snow,wheel)*(.10+.36*dish)*(1.-smoothstep(.262,.288,length(p.yz))),trace.r*.6+flecks.r*.4);
  }
  Sediment compactDirt(vec3 p,vec3 axis){
    if(abs(p.x)<.14&&length(p.yz)<.33)return wheelDirt(p,vec4(.25));
    return bodyDirt(p,axis);
  }
`

export function coatShader(shader,u,sample='bodyDirt(panelPosition,panelNormal)',weight='1.'){
  Object.assign(shader.uniforms,u)
  shader.fragmentShader=pigments+shader.fragmentShader
    .replace('#include <color_fragment>',`
      #include <color_fragment>
      Sediment dirtLayer=${sample};
      dirtLayer.amount*=${weight};
      diffuseColor.rgb=mix(diffuseColor.rgb,dirtLayer.colour,dirtLayer.amount);
    `)
    .replace('#include <lights_physical_fragment>',`
      roughnessFactor=mix(roughnessFactor,.91-.34*dirtLayer.wet,dirtLayer.amount);
      metalnessFactor*=1.-dirtLayer.amount;
      #include <lights_physical_fragment>
      #ifdef USE_CLEARCOAT
        material.clearcoat*=1.-dirtLayer.amount;
      #endif
    `)
}
