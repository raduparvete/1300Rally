import * as T from 'three'
import {reflectionLayer} from '../probe.js'
import {weatherField} from '../highlands.js'
import {rangeShape} from '../vidraru/ranges.js'
import {cloudShade} from '../bucegi/plateau.js'

// The mountains and the lowland beyond the ground of a hillclimb, at their
// true height and distance. Heights in metres above the sea.
const lands={
  costila:{name:'Munții Bucegi',forest:[1600,1790],rock:[2050,2420],clouds:1,blue:.000040},
  poiana:{name:'Țara Bârsei',forest:[1640,1800],rock:[1950,2350],clouds:0,blue:.000060,autumn:1}
}
export function climbRange(w,uniforms){
  const land=lands[w.track.id],{density}=w.climate
  const mat=new T.ShaderMaterial({
    uniforms:{...uniforms,erode:{value:weatherField(w)},overcast:{value:0},cloudField:{value:weatherField(w)},cloudClock:w.lampUniforms.rainClock},
    side:T.DoubleSide,depthWrite:false,depthTest:true,
    vertexShader:`
      varying vec3 slope,p;
      void main(){
        p=position;slope=normal;
        vec4 clip=projectionMatrix*viewMatrix*vec4(position,1.);
        gl_Position=clip.xyww;
      }`,
    fragmentShader:`
      uniform vec3 skySun,haze;
      uniform float overcast;
      uniform sampler2D erode;
      varying vec3 slope,p;
      ${cloudShade()}
      float relief(vec2 band){return texture2D(erode,band/256.).r;}
      void main(){
        float range=distance(p,cameraPosition);
        vec3 n=normalize(slope);
        if(n.y<0.)n=-n;
        float fold=.5*relief(p.xz*.0042)+.3*relief(p.xz*.013+p.y*.01)+.2*relief(p.xz*.041);
        // On a wall the plan view stretches into stripes. Beds and ledges run
        // across it instead, broken by a few gullies.
        float wall=smoothstep(.24,.52,1.-n.y);
        float beds=.62*relief(vec2(p.y*.031,(p.x-p.z)*.0021))+.38*relief(vec2(p.y*.083+7.,(p.x+p.z)*.0052));
        fold=mix(fold,.72*beds+.28*relief(vec2((p.x+p.z)*.0047,p.y*.0061+3.)),wall);
        n=normalize(n+vec3(fold-.5,0.,relief(p.zx*.0046+9.)-.5)*.5);
        float sun=max(0.,dot(n,skySun))*(1.-.85*overcast);
        float height=p.y+${w.track.startAltitude.toFixed(1)}+130.*(fold-.5);
        vec3 wood=${land.autumn?'mix(vec3(.060,.052,.020),vec3(.150,.098,.030),fold)':'mix(vec3(.024,.042,.021),vec3(.054,.076,.028),fold)'};
        // Fields and villages of the lowland, forest on the slopes.
        vec3 plain=mix(vec3(.105,.120,.050),vec3(.235,.205,.105),step(.52,relief(floor(p.xz/vec2(310.,170.))*3.7)));
        wood=mix(plain,wood,smoothstep(.05,.17,1.-n.y+.12*fold));
        vec3 grass=mix(vec3(.105,.128,.050),vec3(.20,.188,.088),fold);
        vec3 crag=vec3(.265,.255,.235)*(.7+.6*fold);
        vec3 ground=mix(wood,grass,smoothstep(${land.forest[0].toFixed(1)},${land.forest[1].toFixed(1)},height));
        // Grass keeps to the ledges.
        crag=mix(crag,grass*.86,wall*smoothstep(.56,.66,beds)*.7);
        ground=mix(ground,crag,smoothstep(${land.rock[0].toFixed(1)},${land.rock[1].toFixed(1)},height+900.*(1.-n.y)));
        ${land.clouds?'ground*=1.-.5*cloudCover(p.xz);':''}
        vec3 colour=ground*(.40+1.75*sun);
        // Take over the haze of the driven land where its ground ends.
        float edge=max(0.,range-3300.),valley=1.-exp(-${((3300*density)**2).toFixed(4)}*(1.+3.*overcast));
        float air=1.-(1.-valley)*exp(-edge*mix(${land.blue.toFixed(7)},.00019,overcast));
        vec3 blue=mix(vec3(.42,.55,.74),haze,mix(1.,.38+.5*overcast,smoothstep(0.,9000.,edge)));
        colour=mix(colour,blue,air);
        // Haze pools over the low land.
        colour=mix(colour,mix(blue,haze,.6),.42*air*(1.-smoothstep(700.,1500.,p.y+${w.track.startAltitude.toFixed(1)})));
        gl_FragColor=vec4(colour,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  for(const mirror of [false,true]){
    const mesh=new T.Mesh(rangeShape(w.survey.ridges,w.track.startAltitude,mirror),mat)
    if(mirror)mesh.layers.set(reflectionLayer)
    mesh.name=land.name
    mesh.renderOrder=901
    mesh.frustumCulled=false
    mesh.onBeforeRender=()=>{mat.uniforms.overcast.value=(w.climate.cloud||0)*.86}
    w.group.add(mesh)
  }
}
