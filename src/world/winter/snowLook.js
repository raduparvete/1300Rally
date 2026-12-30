import {scanStack} from '../../surfaceFiles.js'
import {grainMap} from '../grainMap.js'

// Scans shared by the winter road, its verges and the ground beyond. The
// relief layers pack a normal in red and green and the height of the
// stones in blue, so snow can fill the joints before it hides the tops.
const colour=['/road/asphalt_02_diff.ktx2','/road/cobblestone_floor_07_diff.ktx2','/road/cobblestone_floor_08_diff.ktx2',
  '/road/brown_mud_03_diff.ktx2','/road/snow_02_diff.ktx2','/road/snow_03_diff.ktx2','/road/rocky_trail_diff.ktx2']
const relief=['/road/asphalt_02_nor_gl.ktx2','/road/cobblestone_floor_07_relief.ktx2','/road/cobblestone_floor_08_relief.ktx2',
  '/road/brown_mud_03_relief.ktx2','/road/snow_02_relief.ktx2','/road/snow_03_relief.ktx2','/road/rocky_trail_nor_gl.ktx2']
export function winterScans(w){
  if(w.scans)return w.scans
  const tint=scanStack(colour,w.loader,true),shape=scanStack(relief,w.loader)
  const grain=grainMap()
  w.scans={
    uniforms:{scans:{value:tint},reliefs:{value:shape},grain:{value:grain}},
    dispose(){tint.dispose();shape.dispose();grain.dispose()}
  }
  return w.scans
}

export const snowGLSL=/*glsl*/`
  uniform highp sampler2DArray scans,reliefs;
  uniform sampler2D grain;
  // Snow as it fell: nearly white, blue where it is deep, with soft wind
  // ripples and a crust that breaks up the light at walking distance.
  vec3 freshSnow(vec2 at,float away,out vec2 slope){
    vec4 wide=texture2D(grain,at*.017);
    vec4 fine=texture2D(grain,at*.19+wide.gb*.11);
    vec2 uv=at*.47+.02*fine.gb;
    vec3 crust=texture(reliefs,vec3(uv,4.)).rgb;
    vec3 clods=texture(reliefs,vec3(at*.83+.3,5.)).rgb;
    float close=1.-smoothstep(9.,52.,away);
    slope=(crust.xy-vec2(.577,.578))*1.15*close+(clods.xy-.5)*.34*close*smoothstep(.35,.75,fine.g);
    // The slopes of the drifts themselves, from two taps of the same noise.
    vec2 e=vec2(.0021,0.);
    slope-=(vec2(texture2D(grain,at*.017+e).r,texture2D(grain,at*.017+e.yx).r)-wide.r)*1.05;
    float shade=dot(texture(scans,vec3(uv,4.)).rgb,vec3(.3,.6,.1))/.522;
    float hollow=mix(1.,.72+.42*crust.b,close*.8);
    return vec3(.80,.825,.86)*mix(1.,shade,.55*close)*hollow*(.95+.1*wide.r+.05*(fine.r-.5));
  }
`
