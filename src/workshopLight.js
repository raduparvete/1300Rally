import * as T from 'three'
import {lightingMap} from './lightingMap.js'
import {loadScan} from './surfaceFiles.js'
import {WetMirror} from './world/wetMirror.js'

// Put the panoramic capture outside the turntable. Reproject rays from
// the moving camera onto a large shell instead of dragging the room with
// the camera. The distant edge of the concrete uses the very same rays.
const shell=`
  uniform sampler2D workshop;
  vec3 room(vec3 ray){
    vec3 eye=cameraPosition-vec3(0.,2.15,0.);
    eye*=min(1.,11./max(length(eye),.01));
    float b=dot(eye,ray);
    vec3 d=normalize(eye+ray*(sqrt(16.*16.-dot(eye,eye)+b*b)-b));
    vec2 uv=vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5);
    vec3 c=textureLod(workshop,uv,1.12).rgb;
    float l=dot(c,vec3(.2126,.7152,.0722));
    c=mix(c,vec3(l),.34)*vec3(.29,.344,.396);
    return c/(.955+c*1.92);
  }
`

function workshopShell(map){
  const sky=new T.Mesh(new T.SphereGeometry(5,32,20),new T.ShaderMaterial({
    uniforms:{workshop:{value:map}},depthWrite:false,side:T.BackSide,
    vertexShader:`
      varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position.z=gl_Position.w;
      }
    `,
    fragmentShader:shell+`
      varying vec3 direction;
      void main(){
        gl_FragColor=vec4(room(normalize(direction)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }))
  sky.frustumCulled=false
  sky.renderOrder=-10
  sky.name='Workshop walls'
  return sky
}

// The stage shadow filter is tuned for sharp sunlight. In the workshop
// the tall windows spread the penumbra according to the actual gap
// between the concrete and the part casting the shadow.
const windowShadow=`
  #include <shadowmap_pars_fragment>
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    float windowShade(sampler2D map,vec2 size,float strength,float bias,float radius,vec4 coord){
      vec3 p=coord.xyz/coord.w;
      if(any(lessThan(p,vec3(0.)))||any(greaterThan(p,vec3(1.))))return 1.;
      p.z+=bias;
      float angle=6.283*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      vec2 d=vec2(cos(angle),sin(angle));
      mat2 spin=mat2(-.73737,.67549,-.67549,-.73737);
      float count=0.,gap=0.;
      for(int i=0;i<8;i++){
        vec2 st=p.xy+d*(.0035*float(i));
        float delta=max(0.,p.z-textureLod(map,st,0.).r);
        gap+=delta;count+=step(.0001,delta);
        d=spin*d;
      }
      if(count<.5)return 1.;
      float spread=clamp(.346*gap/count,2./size.x,.043);
      float sum=0.;
      for(int i=0;i<24;i++){
        vec2 st=p.xy+d*(spread*sqrt((float(i)+.5)/24.));
        sum+=step(p.z,textureLod(map,st,0.).r);
        d=spin*d;
      }
      return mix(1.,sum/24.,strength*.87);
    }
    #define getShadow windowShade
  #endif
`
function turntable(photo,stain,normals,axles,hull,reflection){
  const floor=new T.MeshStandardMaterial({name:'Worn workshop floor',color:0x666766,fog:false,
    map:stain,normalMap:normals,normalScale:new T.Vector2(.29,.29),metalness:.09,roughness:.7})
  floor.onBeforeCompile=shader=>{
    shader.uniforms.axles={value:axles}
    shader.uniforms.hull={value:hull}
    Object.assign(shader.uniforms,reflection.uniforms)
    shader.uniforms.workshop={value:photo}
    shader.vertexShader='varying vec3 here;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      here=(modelMatrix*vec4(position,1.)).xyz;
      #include <begin_vertex>
    `)
    shader.fragmentShader=shell+`
      varying vec3 here;
      uniform vec2 axles;
      uniform vec4 hull;
      uniform sampler2D roadReflection;
      uniform mat4 roadMatrix;
      uniform float reflectionStrength;
    `+shader.fragmentShader
      .replace('#include <shadowmap_pars_fragment>',windowShadow)
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 bay=here.xz;
        vec2 second=mat2(.8,.6,-.6,.8)*bay;
        float oil=texture2D(map,.087*second+vec2(.34,.75)).g;
        float fleck=texture2D(map,second*.93).r;
        float aggregate=diffuseColor.g;
        float r=length(bay),aa=max(.001,fwidth(r));
        float band=1.-smoothstep(.021-aa,.021+aa,abs(r-2.758));
        float split=1.-smoothstep(.007-aa,.007+aa,abs(r-2.85));
        vec2 gaps=abs(fract(bay/3.2+.5)-.5)*3.2;
        float seam=1.-smoothstep(.006-aa,.006+aa,min(gaps.x,gaps.y));
        float concrete=(.023+.88*aggregate)*(.63+oil*3.4)*(.79+fleck*1.6);
        vec3 tone=vec3(.81,.89,.97)*concrete;
        float paint=smoothstep(.087,.245,oil+fleck*.55+aggregate);
        diffuseColor.rgb=mix(tone,vec3(.33,.29,.19),band*paint*.63);
        diffuseColor.rgb*=1.-.79*split-.5*seam*smoothstep(2.85,2.86,r);
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(.565+fleck*.56+aggregate*1.4-oil*.5,.34,.86);
      `)
      .replace('#include <opaque_fragment>',`
        vec2 side=abs(bay),tyre=side-axles;
        vec2 patchDistance=max(abs(tyre)-vec2(hull.w*.405,.079),0.)*vec2(23.,10.);
        vec2 skirt=max(abs(bay-vec2(0.,hull.z))-hull.xy*vec2(.69,.73),0.)*vec2(2.58,1.54);
        float contact=exp(-dot(patchDistance,patchDistance));
        float shade=exp(-dot(tyre,tyre)*15.9);
        float dark=exp(-dot(skirt,skirt));
        float occlusion=(1.-.79*dark)*(1.-.84*shade)*(1.-.98*contact);
        float spill=1.-smoothstep(2.,6.,r);
        // A broad, broken reflection on the oil-polished concrete. The
        // rougher areas scatter the colour of the body over a wider cone.
        if(reflectionStrength>0. && r<4.2){
          vec4 projected=roadMatrix*vec4(here,1.);
          vec2 uv=projected.xy/projected.w;
          vec3 n=normal*mat3(viewMatrix);
          float facing=max(.0,dot(n,normalize(cameraPosition-here)));
          vec2 offset=n.xz*(.059+.033*roughnessFactor);
          float cone=1.28+roughnessFactor*4.3;
          vec3 bounce=textureLod(roadReflection,uv+offset,cone).rgb;
          float sheen=(.017+.263*pow(1.-facing,3.))*(1.-.74*roughnessFactor);
          outgoingLight=mix(outgoingLight,min(bounce,vec3(1.7)),sheen*reflectionStrength*spill);
        }
        outgoingLight*=occlusion*(.46+.54*spill);
        outgoingLight=mix(outgoingLight,room(normalize(here-cameraPosition)),smoothstep(3.35,8.6,r));
        #include <opaque_fragment>
      `)
  }
  const mesh=new T.Mesh(new T.PlaneGeometry(19,19),floor)
  mesh.rotation.x=-Math.PI*.5
  mesh.receiveShadow=true
  return mesh
}

// A stationary inspection view needs a single small reflection. Reuse
// the oblique projection shared by reflected cars in rain, but clip at
// exactly floor level, and keep the reflection out of the paint probe.
function floorLight(scene,floor,mirror){
  const pose=new T.Matrix4(),lens=new T.Matrix4()
  let model,gate,open,doors=0
  mirror.plane.setComponents(0,1,0,0)
  mirror.eye.layers.set(0)
  return (renderer,camera,quality,car,panels,moving=false)=>{
    if(!floor.parent.visible||quality!=='high'){
      mirror.reset()
      return
    }
    camera.updateWorldMatrix(true,false)
    if(!moving&&mirror.uniforms.reflectionStrength.value&&model===car&&gate===panels.gate&&open===panels.open&&doors===(panels.swung||0)&&
      pose.equals(camera.matrixWorld)&&lens.equals(camera.projectionMatrix))return
    const strength=mirror.projectPlane(camera)
    mirror.reset()
    if(!strength)return
    const target=mirror.texture(renderer,'medium',0)
    const previous=renderer.getRenderTarget()
    const shadows=renderer.shadowMap.autoUpdate
    try{
      floor.visible=false
      renderer.shadowMap.autoUpdate=false
      renderer.setRenderTarget(target)
      renderer.clear()
      renderer.render(scene,mirror.eye)
      mirror.uniforms.roadMatrix.value.copy(mirror.project)
      mirror.uniforms.reflectionStrength.value=strength
      model=car;gate=panels.gate;open=panels.open;doors=panels.swung||0
      pose.copy(camera.matrixWorld);lens.copy(camera.projectionMatrix)
    }finally{
      floor.visible=true
      renderer.setRenderTarget(previous)
      renderer.shadowMap.autoUpdate=shadows
    }
  }
}

// A roof opening in the HDR contains a small, very intense sun. The key
// already casts its shadow. Keep the specular streak but take the direct
// light out of the diffuse probe and balance the warm masonry.
function daylight(photo){
  // Face the car toward the windows, leaving the darker side of the
  // workshop in the reflection on the right-hand doors at grazing angles.
  const {width,data:a}=photo.image
  const row=new Uint16Array(width*4)
  const rotate=Math.round(width*.38)*4
  for(let i=0;i<a.length;i+=row.length){
    row.set(a.subarray(i,i+row.length))
    a.set(row.subarray(rotate),i)
    a.set(row.subarray(0,rotate),i+row.length-rotate)
  }
  for(let i=0;i<a.length;i+=4){
    const l=T.DataUtils.fromHalfFloat(a[i+1])
    const scale=l>1.55?Math.pow(1.55/l,.825):1
    for(let k=0;k<3;k++){
      const v=T.DataUtils.fromHalfFloat(a[i+k])
      a[i+k]=T.DataUtils.toHalfFloat(Math.min(128,v*scale*(k===0?.81:k===2?1.27:1.02)))
    }
  }
  photo.mapping=T.EquirectangularReflectionMapping
  photo.wrapS=T.RepeatWrapping
  photo.generateMipmaps=true
  photo.minFilter=T.LinearMipmapLinearFilter
  photo.needsUpdate=true
}

export async function lightWorkshop(studio){
  const [photo,stain,normals]=await Promise.all([
    lightingMap('/env/workshop.hdr'),
    loadScan('/ground/concrete_layers_diff.ktx2'),
    loadScan('/ground/concrete_layers_nor_gl.ktx2')
  ])
  daylight(photo)
  stain.colorSpace=T.SRGBColorSpace
  for(const tex of [stain,normals]){
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.repeat.setScalar(19/4.2)
    tex.anisotropy=6
  }
  const {lift,footprint,hull}=studio.userData
  const room=new T.Group()
  const mirror=new WetMirror({})
  const floor=turntable(photo,stain,normals,footprint,hull,mirror)
  studio.userData.floorLight=floorLight(studio,floor,mirror)
  room.add(workshopShell(photo),floor)
  studio.add(room)
  studio.userData.room=room
  studio.userData.photo=photo
  studio.userData.neutral=studio.environment
  lift.visible=false
}
