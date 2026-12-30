import {Uint8BufferAttribute,Vector2} from 'three'
import {windowStress} from '../dacia1300/tempered.js'
import {raceGlass} from './glass.js'
import {parts} from '../../battle/breakage.js'
import {shadeWindow} from '../../world/shadow.js'
import {coatShader} from '../roadCoat.js'

// Each indexed sheet is a whole pane. Label it before the sheets merge,
// so triangles never interpolate different damage channels at a seam.
export function labelPanes(geometry,sheets,estate){
  const slots=new Uint8BufferAttribute(geometry.attributes.position.count,1)
  let base=0
  for(const sheet of sheets){
    const {position,normal}=sheet.attributes
    // A pane cut to its outline has no middle row. Its average serves as well.
    const [u,v]=sheet.userData.grid||[]
    const i=u&&Math.floor(v/2)*u+Math.floor(u/2)
    const mean=(attr,k)=>{let sum=0;for(let j=k;j<attr.array.length;j+=3)sum+=attr.array[j];return sum/attr.count}
    const z=u?position.getZ(i):mean(position,2),left=(u?position.getX(i):mean(position,0))<0
    const screen=Math.abs(u?normal.getX(i):mean(normal,0))<.66
    const code=screen?(z>0?5:0):estate&&z>1.11?(left?6:7):(left?1:3)+(z>.29?1:0)
    slots.array.fill(code,base,base+position.count)
    base+=position.count
  }
  geometry.setAttribute('paneSlot',slots)
}

function glazing(glass,shadowCentre,entry,row,coat){
  const chip={value:new Vector2()}
  glass.userData.roadCoat=true
  glass.onBeforeCompile=shader=>{
    shadeWindow(shader,{shadowCentre})
    shader.uniforms.laminate=chip
    const pane='varying vec2 paneUV; varying vec3 panelPosition,panelNormal;\n'
    shader.vertexShader=pane+shader.vertexShader.replace('#include <begin_vertex>',`
      panelPosition=position;panelNormal=normal;
      paneUV=uv;
      #include <begin_vertex>
    `)
    coatShader(shader,coat,undefined,'(.4*step(.5,paneIndex))')
    shader.fragmentShader=pane+'uniform vec2 laminate;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        vec2 border=min(paneUV,1.-paneUV)*vec2(2.4,1.);
        float edge=1.-smoothstep(.0,.08,min(border.x,border.y));
        float angle=1.-abs(dot(normal,normalize(vViewPosition)));
        outgoingLight*=1.-edge*.58;
        diffuseColor.a=min(.95,.43+.47*angle*angle+.38*edge);
        diffuseColor.a=mix(diffuseColor.a,.99,dirtLayer.amount);
        // The laminated screen retains its glass. A bright local fracture
        // follows the same impact side as the driver's detailed windscreen.
        if(paneIndex<.5 && laminate.x>.04){
          vec2 d=(paneUV-vec2(laminate.y,.18))*vec2(1.7,1.);
          float r=length(d),a=atan(d.y,d.x+.0001);
          float split=abs(fract(a*2.7+.13*sin(81.*r+5.*a))-.5)*r;
          float crack=1.-smoothstep(.0008,.0018+fwidth(r),split);
          crack*=1.-smoothstep(.024,.026+.54*laminate.x,r);
          outgoingLight+=vec3(.39,.46,.49)*crack;
          diffuseColor.a+=.29*crack;
        }
        #include <opaque_fragment>
        gl_FragColor.a*=opacity/.43;
      `)
  }
  raceGlass(glass,entry,row)
  const stress=windowStress(glass)
  return c=>{
    stress(c)
    chip.value.set(c?.screen||0,c?.crackSide<0?.125:.86)
  }
}

export function rivalGlass(windows,loose,shadowCentre,entry,row,coat){
  const mounted=glazing(windows,shadowCentre,entry,row,coat),detached=glazing(loose,shadowCentre,entry,row,coat)
  let missing=false
  return c=>{
    mounted(c)
    // The Break's tailgate carries its glass when it separates. A later
    // hit on the donor must not change cracks in an abandoned tailgate.
    const gone=!!(c?.missing&parts.boot)
    if(gone&&!missing)detached(c)
    missing=gone
  }
}
