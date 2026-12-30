import * as T from 'three'
import {classic} from './linkage.js'
import {glassUniforms,loadScreen,dirtMask,insideSoil} from './screenSoil.js'
import {setSunDisc,softSun} from '../../world/shadow.js'

// The cabin and mountain need different near planes. Transfer the terrain's
// light-space coordinates to the interior to keep shadows moving across the dash.
const projectors=`
  varying vec3 vTrimPoint;
  uniform mat4 cabToSun;
  uniform sampler2D cabShadow;
  uniform vec3 exposureTrim;
  uniform vec4 cabSource;
  float cabTap(vec2 uv,float z) {
    return step(z-.00009,textureLod(cabShadow,uv,0.).r);
  }
  float roadShade(vec3 point){
    if(exposureTrim.x<=0.)return 1.;
    vec4 p=cabToSun*vec4(point,1.);
    vec3 screen=p.xyz/p.w;
    vec2 uv=screen.xy;
    float l=cabTap(uv,screen.z)*.24;
    vec2 offset=vec2(.00067,.00028);
    for(int i=0;i<4;i++){
      l+=cabTap(uv+offset,screen.z)*.19;
      offset=vec2(-offset.y,offset.x);
    }
    return mix(1.,l,exposureTrim.x);
  }
  float scatterAngle(vec3 point){
    return clamp(dot(cabSource.xyz,normalize(point-cameraPosition)),0.,1.);
  }
`

// Only the glass and the beads scatter the low sun. Shadows from a tree,
// gallery roof or bridge extinguish this over the actual contact patch.
export function glazing(material,link=classic){
  const u=glassUniforms()
  material.userData.glassLight=true
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,u)
    shader.vertexShader='varying vec3 vTrimPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      vTrimPoint=(modelMatrix*vec4(transformed,1.)).xyz;
      #include <project_vertex>
    `)
    shader.fragmentShader='#include <packing>\n'+projectors+dirtMask(link)+insideSoil(link)+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        float facing=scatterAngle(vTrimPoint);
        float flare=cabSource.w*roadShade(vTrimPoint)*
          (.23*pow(facing,14.)+.47*pow(facing,69.)+.36*pow(facing,248.));
        float dirt=smoothstep(.058,.184,diffuseColor.a);
        outgoingLight=mix(outgoingLight,vec3(1.,.616,.264),min(1.,flare*2.35));
        diffuseColor.a+=flare*(.088+.38*dirt);
        if(glassSoil.x>.001){
          vec4 coat=soilOnPane(vMapUv);
          coat.rgb*=.71+.38*roadShade(vTrimPoint)+flare*.34;
          float alpha=coat.a+diffuseColor.a*(1.-coat.a);
          outgoingLight=mix(outgoingLight,coat.rgb,coat.a/max(.001,alpha));
          diffuseColor.a=alpha;
        }
        #include <opaque_fragment>
      `)
  }
  if(link!==classic)material.customProgramCacheKey=()=>'own-screen'
  return view=>loadScreen(u,view,link)
}

export function dropletLight(material){
  material.userData.glassLight=true
  material.fragmentShader='#include <packing>\n'+projectors+material.fragmentShader
}

export function exposure(scene,cabin,origin=[-.34,1.245,.04]){
  const u={cabToSun:{value:new T.Matrix4()},cabShadow:{value:null},
    cabSource:{value:new T.Vector4()},cabToWorld:{value:new T.Matrix3()},
    cabProbe:{value:null},cabReflect:{value:0},
    exposureTrim:{value:new T.Vector3(0,0,1)}}
  const applied=new Set()
  cabin.traverse(o=>{
    if(!o.isMesh)return
    const m=o.material
    if(m.userData.glassLight&&!applied.has(m)){
      applied.add(m)
      const compile=m.onBeforeCompile
      m.onBeforeCompile=(shader,renderer)=>{
        compile.call(m,shader,renderer)
        Object.assign(shader.uniforms,u)
      }
    }
    if(!m.isMeshStandardMaterial)return
    o.castShadow=!m.transparent
    o.receiveShadow=true
    if(applied.has(m))return
    applied.add(m)
    m.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,u)
      softSun(shader)
      shader.vertexShader='varying vec3 vTrimPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        vTrimPoint=(modelMatrix*vec4(transformed,1.)).xyz;
        #include <project_vertex>
      `)
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+projectors+`
        #ifdef USE_CLEARCOAT
        uniform mat3 cabToWorld;
        uniform samplerCube cabProbe;
        uniform float cabReflect;
        #endif
      `)
        .replace('#include <lights_fragment_end>',`
          #include <lights_fragment_end>
          float cabLight=roadShade(vTrimPoint);
          reflectedLight.directDiffuse*=cabLight;
          reflectedLight.directSpecular*=cabLight;
          // The roof cuts off the upper hemisphere under the fascia.
          float skyAccess=smoothstep(-.431,-.126,vTrimPoint.y);
          float atDoor=smoothstep(.57,.74,abs(vTrimPoint.x-.34));
          float trimOcclusion=mix(.65,1.,skyAccess)*(1.-.19*atDoor);
          trimOcclusion*=mix(1.,.71+.29*cabLight,exposureTrim.y);
          reflectedLight.indirectDiffuse*=trimOcclusion;
          reflectedLight.indirectSpecular*=trimOcclusion;
        `).replace('#include <opaque_fragment>',`
          // Faint cold lift in the deep black parts of the padded rail.
          float floorOcclusion=smoothstep(-.63,-.18,vTrimPoint.y);
          outgoingLight*=mix(.48+.23*exposureTrim.z,1.,floorOcclusion);
          outgoingLight+=vec3(.0019,.0024,.003)*exposureTrim.z;
          #ifdef USE_CLEARCOAT
            vec3 incident=normalize(vViewPosition);
            vec3 reflected=reflect(-incident,normal)*mat3(viewMatrix);
            float glancing=pow(1.-clamp(dot(incident,normal),0.,1.),3.8);
            // Glossy surfaces only see the moving panorama through the glass.
            vec3 ray=cabToWorld*reflected;
            vec3 surroundings=textureCube(cabProbe,ray,.64).rgb;
            float aperture=smoothstep(-.31,-.082,reflected.y)*(1.-smoothstep(.2,.48,reflected.y));
            aperture*=1.-.85*smoothstep(.76,.97,reflected.z);
            float bright=dot(surroundings,vec3(.22,.71,.07));
            outgoingLight*=1.-cabReflect*.202*(1.-aperture*bright);
            outgoingLight+=cabReflect*aperture*surroundings*(.186+.57*glancing);
            outgoingLight+=cabSource.w*cabLight*vec3(1.71,.89,.26)*glancing*.72*
              pow(max(.0,dot(reflected,cabSource.xyz)),7.);
          #endif
          #include <opaque_fragment>
        `)
    }
  })
  const sky=new T.HemisphereLight(0xfff9ef,0x7b7066,1.18)
  const sunlight=new T.DirectionalLight(0xffefd7,2.45)
  const fill=new T.DirectionalLight(0xe4eeff,.86)
  sunlight.target.position.set(.325,-.24,-.568)
  sunlight.castShadow=true
  sunlight.shadow.mapSize.setScalar(1024)
  sunlight.shadow.normalBias=.0017
  sunlight.shadow.bias=-.0002
  Object.assign(sunlight.shadow.camera,{near:.05,far:5,left:-1.19,right:1.19,bottom:-1.19,top:1.19})
  setSunDisc(sunlight,.011)
  sunlight.shadow.camera.updateProjectionMatrix()
  fill.position.set(-1.78,1.19,1.1)
  scene.add(sky,sunlight,sunlight.target,fill)
  const cabToCar=new T.Matrix4().makeTranslation(...origin)
  function lightCabin(direction,direct,colour,ambient,stage){
    const climate=stage?.climate
    sunlight.position.copy(direction).normalize().multiplyScalar(2.6).add(sunlight.target.position)
    sunlight.color.copy(colour)
    sunlight.intensity=direct
    sky.intensity=ambient
    sky.color.set(climate?.sky??0xfff9ef)
    sky.groundColor.set(climate?.ground??0x7b7066)
    fill.color.set(climate?.sky??0xe4eeff)
    fill.intensity=climate?.39*ambient:.49
    scene.environmentIntensity=climate?.24*ambient+.13*climate.environment:.48
    const shadow=stage?.shadow
    u.cabShadow.value=shadow?.map?.depthTexture??null
    const source=u.cabSource.value
    source.set(direction.x,direction.y,direction.z,0).normalize()
    source.w=(climate?.opening||0)*Math.min(1,direct*.37)
    u.cabProbe.value=stage?.reflection??null
    u.cabReflect.value=u.cabProbe.value?1:0
    if(stage?.car)u.cabToWorld.value.setFromMatrix4(stage.car.matrixWorld)
    u.exposureTrim.value.set(u.cabShadow.value?1:0,climate?1:0,climate?Math.min(1,ambient):.67)
    if(u.cabShadow.value)u.cabToSun.value.multiplyMatrices(shadow.matrix,stage.car.matrixWorld).multiply(cabToCar)
  }
  lightCabin(new T.Vector3(-2,4,-2.7),2.45,sunlight.color,1.18)
  return lightCabin
}
