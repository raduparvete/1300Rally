import * as T from 'three'
import {mistField} from '../../weather.js'
import {random} from '../../noise.js'

// Wood smoke from the stoves of the town. Every puff follows one path from
// its chimney with the wind, so its place depends only on the stage clock.
const puffs=18
// Whether a stove is lit depends only on where its chimney stands, so work on
// one house leaves the smoke over all the others alone.
const stove=({x,z})=>random(Math.imul(Math.round(x*4)+4404,73856093)^Math.imul(Math.round(z*4)-4404,19349663))
export function chimneySmoke(w){
  if(!w.chimneys?.length)return
  const g=new T.InstancedBufferGeometry(),vent=[],own=[]
  for(const c of w.chimneys){
    const {x,y,z}=c,r=stove(c)
    if(r()>=(c.d<70?.42:.24))continue
    const seed=r(),thick=.6+.8*r()
    for(let i=0;i<puffs;i++){vent.push(x,y,z);own.push(i/puffs,seed,thick,r())}
  }
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3))
  g.setIndex([0,1,2,2,1,3])
  g.setAttribute('vent',new T.InstancedBufferAttribute(new Float32Array(vent),3))
  g.setAttribute('own',new T.InstancedBufferAttribute(new Float32Array(own),4))
  g.instanceCount=own.length/4
  const map=mistField()
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,forceSinglePass:true,side:T.DoubleSide,
    uniforms:{mask:{value:map},clock:w.lampUniforms?.rainClock??{value:0},wind:{value:w.climate?.wind??1},
      haze:{value:w.scene?.fog?.color??new T.Color(0xb9bfcc)},density:{value:w.scene?.fog?.density??.0014}},
    vertexShader:/*glsl*/`
      attribute vec3 vent;
      attribute vec4 own;
      uniform float clock,wind,density;
      varying vec2 at;
      varying vec3 look;
      varying float air;
      void main(){
        at=position.xy;
        const float life=15.;
        float t=fract(clock/life+own.x+own.y),age=t*life;
        float gust=.75+.35*sin(clock*.21+vent.x*.01)+.2*sin(clock*.57+own.y*6.);
        vec3 p=vent+vec3(wind*gust*(age-.9*(1.-exp(-age))),1.25*(1.-exp(-.75*age))+.34*age,.33*age*gust);
        p.xz+=vec2(sin(age*.9+own.w*6.3),cos(age*.7+own.w*9.))*.05*age;
        vec4 v=viewMatrix*vec4(p,1.);
        float far=-v.z,size=(.30+2.5*pow(t,.74))*(.8+.45*own.w);
        float turn=6.3*own.w+(own.w-.5)*age*.22,c=cos(turn),s=sin(turn);
        v.xy+=mat2(c,s,-s,c)*at*size;
        gl_Position=projectionMatrix*v;
        float shown=smoothstep(0.,.04,t)*pow(1.-t,1.45)*own.z*smoothstep(1.5,5.,far);
        look=vec3(own.w*3.1,t,shown);
        air=1.-exp(-density*density*far*far);
        if(far>620.)gl_Position=vec4(0.,0.,2.,1.);
      }`,
    fragmentShader:/*glsl*/`
      uniform sampler2D mask;
      uniform vec3 haze;
      varying vec2 at;
      varying vec3 look;
      varying float air;
      void main(){
        float r=length(at);
        if(r>=1.)discard;
        float n=texture2D(mask,at*.24+look.x+vec2(0.,-.3*look.y)).r*.62+texture2D(mask,at*.61-look.x+vec2(.4*look.y,0.)).r*.4;
        float body=(1.-smoothstep(.1,1.,r+.7*(n-.5)))*smoothstep(.12,.62,n);
        vec3 tone=mix(vec3(.40,.425,.47),vec3(.63,.65,.69),smoothstep(.25,.75,n)*.6+.4*(at.y*.5+.5));
        gl_FragColor=vec4(mix(tone,haze,air),.8*body*look.z*(1.-.6*air));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(g,mat)
  mesh.name='Chimney smoke'
  mesh.frustumCulled=false;mesh.renderOrder=4
  mat.addEventListener('dispose',()=>map.dispose())
  // Under a changing sky the smoke bends over in a gust and fades into the
  // thicker air like the houses behind it.
  mesh.onBeforeRender=()=>{
    mat.uniforms.wind.value=w.climate.wind
    mat.uniforms.density.value=w.scene.fog.density
  }
  w.group.add(mesh)
  return mesh
}
