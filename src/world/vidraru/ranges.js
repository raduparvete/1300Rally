import * as T from 'three'
import {reflectionLayer} from '../probe.js'
import {weatherField} from '../highlands.js'

// The mountains around the head of the lake, at their true height and
// distance. The near rings lie behind the hills of the driven valley.
const bearings=896,bands=64
export function rangeShape(data,altitude,mirror){
  if(data.byteLength!==bearings*(bands+1)*2)throw Error('Missing skyline')
  const h=new DataView(data),stride=mirror?4:1,columns=bearings/stride,rows=bands/stride
  const pos=new Float32Array(columns*(rows+1)*3),faces=[]
  // Far to near at sky depth, so that near ridges cover the far ones.
  for(let j=rows,row=0;j>=0;j--,row++){
    const r=3300+27700*(j/rows)**1.5
    for(let i=0;i<columns;i++){
      const a=i*Math.PI*2/columns,k=(row*columns+i)*3
      pos[k]=Math.sin(a)*r
      // The earth curves away under a distant ridge.
      pos[k+1]=h.getUint16((j*bearings+i)*stride*2,true)*.25-altitude-r*r/14.9e6
      pos[k+2]=-864-Math.cos(a)*r
      if(j<rows){
        const u=row*columns+i,v=row*columns+(i+1)%columns
        faces.push(u-columns,u,v-columns,v-columns,u,v)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  return geo
}

export function fagarasRange(w,uniforms){
  const mat=new T.ShaderMaterial({
    uniforms:{...uniforms,erode:{value:weatherField(w)},overcast:{value:0}},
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
      float relief(vec2 band){return texture2D(erode,band/256.).r;}
      void main(){
        float range=distance(p,cameraPosition);
        vec3 n=normalize(slope);
        if(n.y<0.)n=-n;
        float fold=.5*relief(p.xz*.0042)+.3*relief(p.xz*.013+p.y*.01)+.2*relief(p.xz*.041);
        n=normalize(n+vec3(fold-.5,0.,relief(p.zx*.0046+9.)-.5)*.5);
        float sun=max(0.,dot(n,skySun))*(1.-.85*overcast);
        // Forest to about 1,750 m, then grass, then grey schist.
        float height=p.y+708.+130.*(fold-.5);
        vec3 wood=mix(vec3(.026,.045,.022),vec3(.060,.082,.030),fold);
        vec3 grass=mix(vec3(.13,.145,.060),vec3(.21,.195,.095),fold);
        vec3 crag=vec3(.21,.21,.205)*(.7+.6*fold);
        vec3 ground=mix(wood,grass,smoothstep(1640.,1800.,height));
        ground=mix(ground,crag,smoothstep(1950.,2250.,height+420.*(1.-n.y)));
        vec3 colour=ground*(.40+1.75*sun);
        // Take over the haze of the driven valley where its ground ends.
        float edge=max(0.,range-3300.),valley=1.-exp(-.436*(1.+3.*overcast));
        float air=1.-(1.-valley)*exp(-edge*mix(.000047,.00019,overcast));
        vec3 blue=mix(vec3(.42,.55,.74),haze,mix(1.,.38+.5*overcast,smoothstep(0.,9000.,edge)));
        colour=mix(colour,blue,air);
        // Valley haze pools below the ridges.
        colour=mix(colour,mix(blue,haze,.6),.5*air*(1.-smoothstep(120.,760.,p.y)));
        gl_FragColor=vec4(colour,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  for(const mirror of [false,true]){
    const mesh=new T.Mesh(rangeShape(w.survey.ridges,w.track.startAltitude,mirror),mat)
    if(mirror)mesh.layers.set(reflectionLayer)
    mesh.name='Munții Făgăraș'
    mesh.renderOrder=901
    mesh.frustumCulled=false
    mesh.onBeforeRender=()=>{mat.uniforms.overcast.value=(w.climate.cloud||0)*.86}
    w.group.add(mesh)
  }
}
