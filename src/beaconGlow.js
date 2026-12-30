import * as T from 'three'
import {beaconBeam,beaconOn} from './beacon.js'
import {lampCentres} from './cars/militie/lampPlaces.js'

// What the eye sees of the blue lamps from outside the car: a flare as each
// beam sweeps past, and in fog or spray the beam itself, turning in the air.
const reach=3.4
function sweep(){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{viewer:{value:new T.Vector3()},aim:{value:new T.Vector2(1,0)},density:{value:0}},
    vertexShader:`
      varying vec3 local;
      void main(){
        local=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec3 local;
      uniform vec3 viewer;
      uniform vec2 aim;
      uniform float density;
      void main(){
        // From the near side of the sphere to where the ray leaves it.
        vec3 ray=normalize(local-viewer);
        float chord=-2.*dot(local,ray);
        if(chord<=0.)discard;
        float sum=0.;
        for(int i=0;i<14;i++){
          vec3 p=local+ray*chord*(float(i)+.5)/14.;
          float r=length(p.xz)+.02,on=max(0.,dot(p.xz,aim)/r),tilt=p.y/r;
          sum+=(pow(on,46.)+.03)*exp2(-13.*tilt*tilt)/(.05+r*r)*smoothstep(${reach.toFixed(1)},1.2,length(p));
        }
        gl_FragColor=vec4(.05,.25,1.,min(.8,density*sum*chord/14.));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
}

export class BeaconGlow{
  constructor(group,map,livery){
    this.ball=new T.SphereGeometry(reach,24,16)
    this.lamps=lampCentres(livery).map(at=>{
      const spark=new T.Sprite(new T.SpriteMaterial({map,color:0x2c62ff,opacity:0,depthWrite:false,transparent:true,blending:T.AdditiveBlending}))
      const haze=new T.Mesh(this.ball,sweep())
      haze.position.set(...at)
      haze.layers.set(3)
      group.add(spark,haze)
      return {at:new T.Vector3(...at),spark,haze}
    })
  }
  update(eye,view,wetness){
    const on=beaconOn(view)
    this.lamps.forEach(({at,spark,haze},i)=>{
      spark.visible=on
      const u=haze.material.uniforms,away=u.viewer.value.copy(eye).sub(at).length()
      haze.visible=on&&wetness>.02&&away>reach+.1
      if(!on)return
      const [x,z]=beaconBeam(view.rainClock,i),flat=Math.hypot(u.viewer.value.x,u.viewer.value.z)||1
      const flash=Math.max(0,(x*u.viewer.value.x+z*u.viewer.value.z)/flat)**22
      spark.position.copy(u.viewer.value).setLength(.12).add(at)
      spark.scale.setScalar(.55+1.5*flash)
      spark.material.opacity=.2+.8*flash
      u.aim.value.set(x,z)
      u.density.value=.03*wetness
    })
  }
  dispose(){
    this.ball.dispose()
    for(const {spark,haze} of this.lamps){spark.material.dispose();haze.material.dispose()}
  }
}
