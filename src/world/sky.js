import * as T from 'three'
import {reflectionLayer} from './probe.js'
import {sunVector} from '../climate.js'
import {parangRange} from './parangRange.js'
import {fagarasRange} from './vidraru/ranges.js'
import {climbRange} from './climb/range.js'

// How far to turn the photographed sky so that its sun stands where the light
// comes from, and how much lower it was in the photograph.
function sunTurn(track){
  const [x,y,z]=sunVector(track),turn=Math.atan2(-74,117)-Math.atan2(z,x)
  const wanted=Math.atan2(y,Math.hypot(x,z))*2/Math.PI,shown=.314
  return new T.Vector3(turn/(2*Math.PI),(shown/wanted-wanted)/(1-wanted),.36)
}

// A distant mountain panorama stays at infinity while the near hills and
// treeline parallax. Fade the base of the ridges into the stage's own haze.
export function makeSky(w) {
  const dusk=w.track.id==='berca',works=w.track.id==='brasov'
  const {winter}=w.track
  const plateau=w.survey&&!w.alpine&&!winter||dusk
  const map=plateau?new T.TextureLoader(w.loader).load(w.steppe||dusk||w.track.hillclimb?'/env/steppe-sky.webp':'/env/meadow-sky.webp')
    :w.survey?null:new T.TextureLoader(w.loader).load('/env/ridges.webp')
  if(map){
    map.wrapS=T.RepeatWrapping
    if(!plateau)map.colorSpace=T.SRGBColorSpace
  }
  if(plateau)w.skyMap=map
  // The clear sky of the photograph is turned to the sun of a hillclimb, and
  // takes its clouds from the other one.
  const climb=w.track.hillclimb&&w.survey
  const fleece=climb?new T.TextureLoader(w.loader).load('/env/meadow-sky.webp'):null
  if(fleece)fleece.wrapS=T.RepeatWrapping
  const mat=new T.ShaderMaterial({
    defines:w.survey||dusk?{OPEN_SKY:1}:{},
    uniforms:{
      landscape:{value:map},capture:{value:0},
      breeze:w.lampUniforms.rainClock,
      skyLight:{value:w.scene.environment},
      skySun:{value:new T.Vector3(...sunVector(w.track)).normalize()},
      cloudDeck:{value:new T.Vector4()},frontNoise:{value:null},
      opening:{value:0},
      haze:{value:w.scene.fog.color},
      ...climb?{fleece:{value:fleece},sunTurn:{value:sunTurn(w.track)}}:{},
      reflectedAir:{value:0},
      altitude:{value:w.alpine?.039:.078},
      climate:{value:w.alpine?.65:w.forest?.84:works?.45:.08},
      axis:{value:w.alpine?.19:.25},
      daylight:{value:w.alpine?0:w.forest||works?.5:1}
    },
    vertexShader:`
      varying vec3 eyeRay;
      void main(){
        eyeRay=position;
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=clip.xyww;
      }
    `,
    fragmentShader:`
      varying vec3 eyeRay;
      uniform sampler2D landscape, skyLight;
      uniform vec3 haze;
      uniform vec3 skySun;
      uniform float opening,reflectedAir;
      uniform float altitude,climate,axis,daylight,capture,breeze;
      #ifdef CLIMB
        uniform sampler2D fleece;
        uniform vec3 sunTurn;
      #endif
      #ifdef MOVING_FRONT
        uniform sampler2D frontNoise;
        uniform vec4 cloudDeck;
      #endif
      void main(){
        vec3 ray=normalize(eyeRay);
        float h=asin(ray.y)*.31831;
        float azimuth=atan(ray.z,ray.x)*.15915494;
        #ifdef OPEN_SKY
        #ifdef PLATEAU
        // The same solar disk is used for the 4K sky, lighting and direct
        // shadows. Upper-level cirrus drifts slowly through the afternoon.
        vec2 st=vec2(azimuth+.5+smoothstep(.124,.4,h)*.000076*breeze,max(0.,h*2.));
        #ifdef DUSK
          // Keep the solar disc over the oilfield in line with its long
          // shadows. Compress the sky towards this lower solar elevation.
          st.y+=.81*st.y*(1.-st.y);
        #endif
        #ifdef CLIMB
          st.x+=sunTurn.x;
          st.y*=sunTurn.y+(1.-sunTurn.y)*st.y;
        #endif
        // Make the texture footprint continuous across the atan seam.
        vec2 du=dFdx(st),dv=dFdy(st);
        du.x-=floor(du.x+.5);
        dv.x-=floor(dv.x+.5);
        vec3 layer=(exp2(textureGrad(landscape,st,du,dv).rgb*8.)-1.)*.125;
        vec3 washed=layer*vec3(.92,.983,1.08);
        #ifdef CLIMB
          // Small fair-weather clouds. In the second photograph they stand out
          // from the veil behind them by being less blue.
          vec2 cs=vec2(azimuth*2.+sunTurn.z+breeze*.00021,clamp(h*3.1+.05,.01,.97));
          vec2 cu=dFdx(cs),cv=dFdy(cs);
          cu.x-=floor(cu.x+.5);cv.x-=floor(cv.x+.5);
          vec3 fluff=(exp2(textureGrad(fleece,cs,cu,cv).rgb*8.)-1.)*.125;
          float white=dot(fluff,vec3(.3,.5,.2)),warmth=fluff.r/max(.02,fluff.b);
          float cover=smoothstep(.80,1.10,warmth)*smoothstep(.52,1.0,white);
          cover*=smoothstep(.03,.12,h)*(1.-smoothstep(.28,.42,h));
          float towardSun=max(0.,dot(ray,skySun));
          vec3 lit=mix(vec3(.80,.87,.97),vec3(1.5,1.46,1.38),smoothstep(.45,1.25,white))*(.80+.4*pow(towardSun,6.));
          washed=mix(washed,lit,cover*.9);
        #endif
        #ifdef DAWN
          // Re-light the broken cloud cover. A single analytic source
          // also appears in glass and in the wet-road reflection pass.
          float angle=length(ray-skySun);
          vec3 warm=vec3(1.,.479,.145);
          float clouds=clamp(dot(layer,vec3(.18,.54,.07)),0.,1.5);
          vec3 duskAir=mix(vec3(1.31,.619,.264),vec3(.081,.318,.709),smoothstep(.011,.14,h));
          washed=mix(duskAir,vec3(.785,.761,.806)*clouds,.39);
          washed+=warm*(.26+.54*clouds)*exp(-angle*1.82)*(1.-smoothstep(.058,.29,h));
          washed+=warm*(.52*exp(-angle*4.7)+1.4*exp(-angle*14.)+4.1*exp(-angle*48.));
          washed+=vec3(46.,34.,17.)*(1.-smoothstep(.0041,.0062,angle));
        #endif
        #ifdef DUSK
          float facing=max(0.,dot(ray,skySun));
          float amber=(1.-smoothstep(.035,.24,h))*(.33+.67*facing);
          washed=mix(washed,washed*vec3(1.48,1.04,.61),amber);
          washed+=vec3(.68,.32,.115)*pow(facing,14.);
        #endif
        vec3 cloudColor=mix(haze,washed,smoothstep(-.018,.046,h));
        #ifdef DAWN
          cloudColor=mix(cloudColor,haze,reflectedAir*(1.-smoothstep(.0,.48,h))*.97);
        #endif
        if(capture>.5)cloudColor=mix(vec3(.103,.087,.036),cloudColor,smoothstep(-.068,.022,ray.y));
        gl_FragColor=vec4(cloudColor,1.);
        #else
        // The glacial valley has its own skyline. Only sample above the
        // photographed horizon, with a slow drift in the upper cloud layer.
        float heading=azimuth+.25;
        vec2 st=vec2(fract(heading+.714+breeze*.000127),clamp(.596+h*.98,.581,.994));
        vec3 layer=texture2D(skyLight,st).rgb;
        #ifdef SNOW_CLOUD
          // Snow cloud has no edges, so look at the photographed sky softly.
          const vec2 blur=vec2(.021,.024);
          layer=.2*layer+.2*(texture2D(skyLight,st+blur*vec2(1.,.4)).rgb+texture2D(skyLight,st+blur*vec2(-.4,1.)).rgb
            +texture2D(skyLight,st-blur*vec2(1.,.4)).rgb+texture2D(skyLight,st+blur*vec2(.4,-1.)).rgb);
        #endif
        float cloudLuma=dot(layer,vec3(.24,.69,.07));
        #ifdef SNOW_CLOUD
          // An even deck of snow cloud. It thins a little round the low
          // sun, and the lit snow below brightens its lower edge.
          float sunward=max(0.,dot(ray,skySun));
          vec3 deck=mix(vec3(.66,.695,.76),vec3(.45,.49,.565),smoothstep(.02,.40,h));
          deck*=.70+.50*smoothstep(.22,1.2,cloudLuma);
          deck+=vec3(.55,.37,.22)*pow(sunward,9.)+vec3(.27,.165,.085)*pow(sunward,2.6)*(1.-smoothstep(.04,.27,h));
          vec3 cloudColor=mix(haze,deck,smoothstep(-.012,.088,h));
          if(capture>.5)cloudColor=mix(vec3(.40,.42,.46),cloudColor,smoothstep(-.05,.05,ray.y));
          gl_FragColor=vec4(cloudColor,1.);
        #else
        vec3 storm=mix(layer,vec3(cloudLuma)*vec3(.94,1.,1.05),.78);
        storm=pow(max(vec3(.016),storm*.76),vec3(1.43));
        vec3 cloudColor=mix(haze,storm,smoothstep(-.037,.067,h));
        if(capture>.5)cloudColor=mix(vec3(.034,.033,.024),cloudColor,smoothstep(-.04,.063,ray.y));
        gl_FragColor=vec4(cloudColor,1.);
        #endif
        #endif
        #else
        vec2 uv=vec2(azimuth+axis,.5+altitude+h*.71);
        vec3 c=texture2D(landscape,uv).rgb;
        float lum=dot(c,vec3(.2126,.7152,.0722));
        c=mix(c,vec3(.92,.97,1.)*lum,.86*climate);
        float vapor=smoothstep(.22,.62,lum)*climate;
        c=mix(c,vec3(.74,.795,.83),vapor*.76);
        float air=smoothstep(-.008,.076,h)*(.92-.38*climate);
        c=mix(haze,c,air);
        // The same photographed sky lights glass, water and paint. Use only
        // the cloud layer above the photographic horizon and blend at the ridge.
        float phi=azimuth+.25;
        vec2 skyUV=daylight>.9?vec2(fract(.71+phi),clamp(.541+h*.83,.553,.998)):
          daylight>.1?vec2(fract(.657+phi),clamp(.636+.72*h,.68,.998)):
          vec2(.37+.235*sin(phi*4.8),clamp(.57+1.6*h,.602,.998));
        vec3 clouds=texture2D(skyLight,skyUV).rgb;
        if(daylight>.9)clouds=clouds*vec3(.85,.96,1.08);
        else{
          float y=dot(clouds,vec3(.23,.64,.13));
          clouds=vec3(.71,.81,.9)*(.17+.37*pow(max(0.,y-.8),1.53));
        }
        float top=smoothstep(.062,.127,h)*.82;
        c=mix(c,min(clouds,vec3(3.)),top);
        #ifdef FOREST_SUN
        // The break between two rain bands moves through the valley.
        // The disk, paint highlights and shafts share a world direction.
        float angle=length(ray-skySun);
        float glow=exp(-angle*3.4);
        vec3 stormLight=vec3(.93,1.,1.04)*(.48+.48*lum);
        c=mix(c,stormLight,.35+.27*glow);
        float shine=.443*glow+1.62*exp(-angle*11.)+5.25*exp(-angle*45.);
        float sunDisc=1.-smoothstep(.0041,.0059,angle);
        vec3 gold=vec3(1.,.637,.31);
        c=mix(c,c*vec3(1.11,.985,.795),opening);
        c+=opening*(gold*shine+sunDisc*vec3(68.,49.,24.));
        #endif
        if(capture>.5)c=mix(vec3(.026,.023,.019),c,smoothstep(-.04,.08,ray.y));
        gl_FragColor=vec4(c,1.);
        #endif
        #ifdef MOVING_FRONT
          // Project two layers of wind-sheared stratus above the horizon.
          // Anchor the veil on the disc so it softens as shadows fade.
          vec2 offset=vec2(-.00123,-.00039)*cloudDeck.z;
          vec2 q=ray.xz*(.108/max(ray.y+.081,.098));
          vec4 billow=texture2D(frontNoise,q+offset);
          vec4 weave=texture2D(frontNoise,q*2.83+offset*2.19+.13*billow.g);
          float airMass=.79*billow.r+.21*weave.r;
          float flow=cloudDeck.x;
          float bank=smoothstep(.72,.93,airMass+flow*.71);
          float eclipse=smoothstep(.18,.95,flow)*exp(-6.*length(ray-skySun));
          float weight=max(eclipse,mix(flow*.68,1.,bank));
          float core=dot(ray,skySun);
          vec3 skyGrey=mix(haze,vec3(.69,.764,.832)*(.51+airMass),.85);
          skyGrey*=1.33-.56*flow-.19*cloudDeck.y+.23*(billow.b-.5);
          skyGrey+=vec3(.85,.839,.79)*pow(max(0.,core),11.)*(1.-.86*flow)*(.32+weave.r);
          float clear=smoothstep(.0,.087,ray.y);
          vec3 openColour=gl_FragColor.rgb;
          #if defined(FOREST_SUN) || (!defined(PLATEAU) && defined(OPEN_SKY))
            openColour=mix(openColour,vec3(.25,.462,.719)+.71*airMass,
                           .4*clear*cloudDeck.w*(1.-smoothstep(.85,1.,core)));
          #endif
          vec3 layerColour=mix(haze,skyGrey,clear);
          gl_FragColor.rgb=mix(openColour,layerColour,weight*smoothstep(-.05,.03,ray.y));
        #endif
        // Direct rendering needs the same highlight roll-off as the
        // High resolve. Intermediate captures stay scene-linear.
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    side:T.BackSide,depthWrite:false,depthTest:true,
  })
  if(plateau)mat.defines.PLATEAU=1
  if(climb)mat.defines.CLIMB=1
  if(winter)mat.defines.SNOW_CLOUD=1
  if(dusk)mat.defines.DUSK=1
  if(w.pass){
    mat.defines.DAWN=1
    w.hazeSky=amount=>{mat.uniforms.reflectedAir.value=amount}
  }
  if(works){
    mat.defines.FOREST_SUN=1
    mat.uniforms.opening.value=.39
  }
  if(w.forest&&!w.track.layby){
    mat.defines.FOREST_SUN=1
    w.updateSky=()=>{mat.uniforms.opening.value=w.climate.opening||0}
  }
  if(w.climate.dynamic){
    mat.defines.MOVING_FRONT=1
    w.frontNoise=mat.uniforms.frontNoise
    const open=w.updateSky
    w.updateSky=()=>{
      open?.()
      const {cloud,rain,drift}=w.climate
      mat.uniforms.cloudDeck.value.set(cloud,rain,drift,1-cloud)
    }
    w.updateSky()
  }
  const sky=new T.Mesh(new T.SphereGeometry(1,32,18),mat)
  sky.layers.enable(reflectionLayer)
  w.captureSky=enabled=>{mat.uniforms.capture.value=enabled?1:0}
  sky.frustumCulled=false;sky.renderOrder=900
  w.group.add(sky)
  if(w.pass&&w.survey?.ridges)parangRange(w,mat.uniforms)
  if(w.track.dam&&w.survey?.ridges)fagarasRange(w,mat.uniforms)
  if(w.track.hillclimb&&w.survey?.ridges)climbRange(w,mat.uniforms)
}
