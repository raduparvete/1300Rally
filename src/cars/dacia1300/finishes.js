import {coatShader,coatUniforms,loadCoat} from '../roadCoat.js'
import {shadeBody} from '../../world/canopy.js'
import {softSun} from '../../world/shadow.js'
import * as T from 'three'
import {linkageFor,glf} from './linkage.js'
import {glassUniforms,loadScreen,dirtMask} from './screenSoil.js'
import {noise,random} from '../../noise.js'

// Red and green hold the micro-normal of the beads, blue is their coverage.
// Alpha is a separate, tiling multiscale deposit mask for grit and road film.
let commonPattern
function enamelDetail(){
  if(commonPattern)return commonPattern
  const n=512,pixels=new Uint8Array(n*n*4),r=random(1777)
  const index=(x,y)=>4*((x&(n-1))+n*(y&(n-1)))
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    let dirt=0
    for(let i=8;i<=256;i*=2){
      dirt+=noise(x*i/n,y*i/n,i-1)*(.18-i*.0005)
    }
    const a=index(x,y)
    pixels[a]=pixels[a+1]=128
    pixels[a+3]=Math.min(255,(dirt+.14*r())*255)
  }
  for(let i=0;i<5300;i++){
    const u=r()*n,v=r()*n
    const radius=.56+2.99*r()**5
    const h=radius*(1+r()**4*1.6)
    for(let y=Math.floor(v-h);y<=v+h;y++)for(let x=Math.floor(u-radius);x<=u+radius;x++){
      const dx=(x-u)/radius,dy=(y-v)/h
      const rr=dx*dx+dy*dy
      if(rr>=1)continue
      const a=index(x,y)
      pixels[a]=128+121*dx
      pixels[a+1]=128+104*dy
      pixels[a+2]=Math.min(255,450*(1-rr))
    }
  }
  const map=new T.DataTexture(pixels,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.needsUpdate=true
  commonPattern=map
  return map
}

const varyings=`
  varying vec3 panelPosition;
  varying vec3 panelNormal;
`
const uniforms=link=>{const {pivotY,bladeStart,bladeEnd,lead,rest,swing}=link;return `
  uniform samplerCube forestProbe;
  uniform sampler2D finishPattern;
  uniform float localLight,wetFilm,soil,roofShade;
  uniform vec3 overhead;
  uniform vec4 rubberPass;
  #ifdef CLEAR_PANE
    ${dirtMask(link)}
    uniform float rearView;
    // Time since either blade last passed this point. Use the same
    // developed pane coordinates and linkage offset as the front blades.
    float passage(vec2 pt,float pivot){
      vec2 d=pt-vec2(pivot,${pivotY});
      float r=sqrt(max(.0,dot(d,d)-${lead*lead}));
      if(r<=${bladeStart}||r>=${bladeEnd})return 40.;
      float theta=atan(d.y,d.x)-atan(${lead},r);
      if(theta<${glf(rest)}||theta>${glf(rest+2*swing)})return 40.;
      float t=acos(clamp(1.-(theta-${glf(rest)})/${swing},-1.,1.))*.15915494;
      float phase=fract(rubberPass.x);
      float elapsed=rubberPass.y,period=rubberPass.z;
      // The motor parks at whole turns. The pause between cycles counts
      // toward the return of water on the unwiped part of the glass.
      if(phase<t)return elapsed+t*period;
      return (phase-(phase>=1.-t?1.-t:t))*period;
    }
  #endif
`}

const surface=({pivots,outside})=>/* glsl */ `
  #ifdef CLEAR_PANE
  if(rearView>.5){
    // Inside the car the backlight is mostly transmissive. A bead bends
    // the transmitted ray into the sky below its centre, into the road
    // at its crown. Keep the pattern glued to the moving hatch itself.
    vec3 n=abs(panelNormal);
    vec2 knot=n.x>n.z?panelPosition.zy:panelPosition.xy;
    knot.y*=length(n.yz)/max(.61,n.z);
    vec4 drops=texture2D(finishPattern,knot*1.65);
    vec4 runs=texture2D(finishPattern,knot*vec2(.83,.64));
    float rain=wetFilm*(.67+.33*min(1.,rubberPass.w));
    float bead=rain*min(1.,drops.b+runs.b*.62);
    vec2 bend=(drops.xy-.502)*drops.b+(runs.xy-.502)*runs.b*.68;
    vec3 outside=normalize(-normalize(vViewPosition)+vec3(bend*vec2(1.7,-2.5),0.))*mat3(viewMatrix);
    vec3 transmitted=localLight>.01?textureCube(forestProbe,outside,.31).rgb:
      mix(vec3(.02),vec3(.39,.46,.51),smoothstep(-.18,.32,outside.y));
    float glint=smoothstep(.04,.31,-bend.y);
    float dirt=soil*smoothstep(.47,.74,drops.a*.3+runs.a*.7);
    vec2 rimUV=min(paneUV,1.-paneUV);
    float seal=1.-smoothstep(.0,.052,min(rimUV.x*2.7,rimUV.y));
    vec3 base=vec3(.014,.019,.023)+vec3(.058,.041,.027)*dirt;
    vec3 lens=transmitted*.83+vec3(.25,.28,.31)*glint;
    outgoingLight=mix(base,lens,bead)*(1.-.7*seal);
    diffuseColor.a=min(.95,.165+.19*dirt+.17*seal+.76*bead);
  }else
  #endif
  if(localLight>.01){
    vec3 loc=panelPosition;
    vec3 blend=abs(normalize(panelNormal));
    vec2 knot=blend.y>max(blend.x,blend.z)?loc.xz:blend.z>blend.x?loc.xy:loc.zy;
    vec4 print=texture2D(finishPattern,knot*1.65);
    vec4 coarseDirt=texture2D(finishPattern,knot*.47);
    vec3 viewDir=normalize(vViewPosition);
    float incidence=clamp(dot(viewDir,normal),0.,1.);
    float fresnel=pow(1.-incidence,3.54);
    vec3 ray=reflect(-viewDir,normal)*mat3(viewMatrix);
    // A spring or river can leave beads on the washed flank in dry weather.
    float moisture=max(wetFilm,dirtLayer.wet*(1.-smoothstep(.59,1.15,loc.y)));
    #ifdef CLEAR_PANE
      float front=step(loc.z,-.24)*smoothstep(SCREEN_LEAN,blend.z);
      float swept=0.;
      float residue=0.;
      if(front>.5){
        vec2 plane=${outside};
        float last=min(passage(plane,${pivots[0]}),passage(plane,${pivots[1]}));
        swept=exp(-last*(.11+rubberPass.w*.88));
        if(glassSoil.x>.001)residue=screenSoil(plane).x;
        moisture=max(moisture,glassSoil.w);
        moisture*=1.-swept*.939;
      }
    #endif
    vec2 ripple=moisture*((print.xy-.502)*print.b*.83+(coarseDirt.xy-.502)*coarseDirt.b*.19);
    ray.xy+=ripple;
    vec3 sky=textureCube(forestProbe,ray,PROBE_BLUR).rgb;
    float micro=texture2D(finishPattern,knot*3.48).a;
    float grime=coarseDirt.a*.47+print.a*.31+micro*.22;
    float dust=soil*clamp(4.5*(grime-.41),0.,1.);
    float water=moisture*(print.b*.78+coarseDirt.b*.32);
    float highlight=water*smoothstep(-.02,.34,ripple.y);
    #ifdef CLEAR_PANE
      vec2 uv=panelPosition.xy*vec2(8.7,1.08);
      float streak=texture2D(finishPattern,uv).a-.5;
      float rearPane=smoothstep(.75,1.04,loc.z)*smoothstep(.41,.69,blend.z);
      float strength=mix(.26,.162,rearPane)+.49*sqrt(fresnel);
      float mist=moisture*(.044+.043*front)*smoothstep(.42,1.5,loc.y);
      vec3 reflection=(sky+mist)*vec3(.86,.95,1.04);
      #ifdef FLIP_SIDED
        outgoingLight=vec3(.016,.017,.019);
        diffuseColor.a=.26;
      #else
        vec3 tinted=vec3(.007,.011,.014);
        vec3 haze=vec3(.019,.017,.014)*dust;
        float scatter=.92+.29*grime+streak*.32*wetFilm;
        float glassGrain=texture2D(finishPattern,knot*4.74).a-.52;
        float film=(front+.09)*moisture*(.024+.048*glassGrain+.017*streak);
        float drizzle=smoothstep(.54,.77,streak+.48+glassGrain*.41);
        film+=.006*drizzle*moisture+.004*swept*wetFilm;
        float horizon=smoothstep(-.19,.67,ray.y);
        float weathering=.48+.31*grime+.28*glassGrain+.12*drizzle;
        reflection+=vec3(.143,.186,.234)*weathering*horizon*rearPane;
        outgoingLight=mix(tinted,reflection*scatter,strength)+haze+vec3(highlight*.27+film);
        float seal=(1.-smoothstep(.0,.062,min(min(paneUV.x,1.-paneUV.x),min(paneUV.y,1.-paneUV.y))));
        outgoingLight*=1.-.39*seal;
        diffuseColor.a=clamp(.48+.42*fresnel+.096*moisture+water*.21-.186*rearPane-.047*swept,.32,.97);
        float silt=residue*(.16+.68*smoothstep(.43,.64,grime));
        outgoingLight=mix(outgoingLight,mix(vec3(.132,.082,.046),vec3(.46,.49,.54),glassSnow),silt);
        diffuseColor.a=mix(diffuseColor.a,.99,silt);
        // Keep the windscreen under blade control. Only the lower side
        // windows and the unwashed backlight collect the wake.
        float stain=dirtLayer.amount*(1.-front)*(.29+.29*rearPane+.19*seal);
        outgoingLight=mix(outgoingLight,dirtLayer.colour*(.56+.31*horizon),stain);
        diffuseColor.a=mix(diffuseColor.a,.99,stain);
      #endif
    #else
      outgoingLight*=1.-.7*roofShade;
      #ifndef METAL_TRIM
        // Lamps under a roof hang above the car, so its flanks catch less.
        // At half the strength on the road, a white car still reads as white.
        outgoingLight+=diffuseColor.rgb*overhead*(.3+.25*dot(normal,viewMatrix[1].xyz));
      #endif
      float side=smoothstep(.47,.807,abs(loc.x));
      float cover=dirtLayer.amount;
      float reflectivity=(.058+.25*fresnel+.076*water)*(1.-cover*.83);
      #ifdef METAL_TRIM
        // Chrome on the wraparound rear bumper picks up the ground, sky
        // and the shadow from the lip of the boot immediately above it.
        float bumper=smoothstep(1.97,2.1,loc.z)*(1.-smoothstep(.48,.57,loc.y));
        float shelf=smoothstep(.03,.96,blend.y)*bumper;
        float recess=1.-smoothstep(2.081,2.237,loc.z+.019*side);
        vec3 silver=sky*mix(vec3(.82,.84,.83),vec3(.51,.68,.94),smoothstep(.0,.54,ray.y));
        vec3 nickel=outgoingLight*.30+silver*(.66+.23*fresnel);
        vec3 tint=vec3(.58,.68,.82)*(.96+.15*grime);
        nickel*=mix(vec3(1.),tint,shelf)*(1.-.78*recess*shelf);
        nickel+=vec3(.004,.006,.009)*smoothstep(.2,.8,ray.y);
        vec3 polished=mix(outgoingLight*.61+sky*(.49+.21*fresnel),nickel,bumper);
        outgoingLight=mix(polished,outgoingLight,cover);
      #else
        float age=.95-.11*wetFilm+.09*grime;
        float skyMask=.77+.34*smoothstep(.004,.39,dot(sky,vec3(.26,.64,.1)));
        #ifdef SOLID_ENAMEL
          // A neutral lacquer over a saturated non-metallic pigment. Keep
          // the local reflection sharp and let grazing angles carry the sky.
          reflectivity=(.027+.34*fresnel+.066*water)*(1.-cover*.83);
        #endif
        outgoingLight=outgoingLight*age*skyMask+sky*reflectivity;
      #endif
      outgoingLight+=vec3(highlight*(.12+.11*fresnel)*(1.-.68*cover));
    #endif
  }
  #ifdef HEATED_PANE
  // Thirteen heating wires and their two feeds, printed on the rear window.
  // Each covers its true share of a pixel, so from afar they fade away.
  vec2 px=max(fwidth(paneUV),vec2(1e-5));
  if(panelPosition.z>.9&&abs(panelNormal.x)<.66){
    vec2 mid=vec2(abs(abs(paneUV.x-.5)-.488),abs(fract((paneUV.y-.1143)/.0657+.5)-.5)*.0657);
    vec2 wide=vec2(.002,.0011);
    vec2 cover=clamp((min(wide,mid+px*.5)-max(-wide,mid-px*.5))/px,0.,1.);
    vec2 within=step(abs(paneUV-vec2(.5,.5086)),vec2(.488,.3965));
    float wire=max(cover.y*within.x*within.y,cover.x*within.y);
    outgoingLight=mix(outgoingLight,vec3(.034,.017,.012),wire*.9);
    diffuseColor.a=mix(diffuseColor.a,1.,wire*.9);
  }
  #endif
`

// The show car stays dry in the studio. The stage and title use the same
// paint and glass with a live local probe and a separate road-film amount.
export function finishKit(m,entry,halfBase){
  const coat=coatUniforms(entry,halfBase)
  const bodyShade={value:new T.Vector3()},link=linkageFor(m.family)
  const u={
    ...glassUniforms(),
    forestProbe:{value:null},finishPattern:{value:enamelDetail()},
    rubberPass:{value:new T.Vector4(0,30,1,1)},
    localLight:{value:0},wetFilm:{value:0},soil:{value:0},roofShade:{value:0},overhead:{value:new T.Vector3()},rearView:{value:0}
  }
  for(const mat of [m.deck,m.ends,...(m.back?[m.back]:[]),...(m.skirt?[m.skirt]:[]),...(m.estate?[m.hatch]:[]),...(m.battleGate?[m.battleGate]:[]),...(m.band?[m.band]:[]),
    m.ivory,m.arch,...m.side,m.bumper,m.chrome,m.windows,m.plate,m.rearPlate]){
    const plate=mat===m.plate||mat===m.rearPlate
    mat.userData.roadCoat=true
    const pane=mat===m.windows
    const trim=mat===m.chrome||mat===m.bumper
    const oldCompile=mat.onBeforeCompile
    const oldKey=mat.customProgramCacheKey()
    const classic=m.classic&&!pane&&!trim
    mat.customProgramCacheKey=()=>oldKey+(plate?'roadPlate':pane?m.family==='logan'?'flatWindow':'wetWindow':trim?'wetTrim':classic?'solidEnamel':'wetEnamel')
    mat.onBeforeCompile=(shader,renderer)=>{
      oldCompile.call(mat,shader,renderer)
      softSun(shader)
      shadeBody(shader,bodyShade)
      Object.assign(shader.uniforms,u)
      shader.vertexShader=varyings+shader.vertexShader.replace('#include <begin_vertex>',`
        panelPosition=position;panelNormal=normal;
        #include <begin_vertex>
      `)
      coatShader(shader,coat,undefined,plate?'.46':'1.')
      if(plate){
        shader.fragmentShader=varyings+shader.fragmentShader
        return
      }
      const mode=(pane?'#define CLEAR_PANE\n#define SCREEN_LEAN '+(m.family==='logan'?'.26,.42\n#define HEATED_PANE':'.42,.74')+'\n':trim?'#define METAL_TRIM\n':classic?'#define SOLID_ENAMEL\n':'')+
        '#define PROBE_BLUR '+(pane?'.22':trim?'.43':classic?'.69':'1.42')+'\n'
      shader.fragmentShader=mode+varyings+uniforms(link)+shader.fragmentShader
        .replace('#include <opaque_fragment>',surface(link)+'\n#include <opaque_fragment>')
    }
  }
  function setFinish(probe=null,wetness=0,soil=0,lamps=true,roof=0,shade=null,glow=null){
    if(shade)bodyShade.value.copy(shade)
    else bodyShade.value.setScalar(0)
    if(glow)u.overhead.value.copy(glow)
    else u.overhead.value.setScalar(0)
    for(const lens of [m.head,m.beam,m.spot,m.position,m.fog]){
      const optics=lens?.userData.optics
      if(!optics)continue
      optics.lampProbe.value=probe
      optics.lampLocal.value=probe?1:0
      optics.lampWet.value=wetness
    }
    u.forestProbe.value=probe
    u.localLight.value=probe?1:0
    u.wetFilm.value=wetness
    u.soil.value=m.classic?Math.max(0,soil-.18):soil
    u.roofShade.value=roof
    const lit=lamps?1:0
    m.head.emissiveIntensity=lit*(probe?4.05:2.4)
    m.spot.emissiveIntensity=lit*(probe?3.68:1.67)
    m.beam.emissiveIntensity=lit*(probe?4.8:2.8)
    if(m.position)m.position.emissiveIntensity=lit*(probe?.62:.35)
    if(m.fog)m.fog.emissiveIntensity=0
    m.tail.userData.lit=lit*(probe?.95:.11)
  }
  setFinish.contact=view=>{
    const {sweep=0,parkedFor=30,period=1,rain=1,speed=0,film,cover=0,rearCabin=false}=view
    loadScreen(u,view,link)
    u.rearView.value=rearCabin?1:0
    u.rubberPass.value.set(sweep,parkedFor,period,Math.min(1.45,rain*(1-cover)*(1+speed*.01)))
    loadCoat(coat,film)
  }
  setFinish.coat=coat
  return setFinish
}
