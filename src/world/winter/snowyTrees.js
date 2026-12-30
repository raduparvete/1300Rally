// Winter dress for the shared forest shaders: snow on scanned spruce boughs,
// on bark that faces the sky or the weather, and a haze of bare twigs that
// keeps its density as it shrinks to less than a pixel.
const snow='vec3(.80,.825,.86)'

// The scans were lit by the sky alone, so the brightest needles are the ones
// that snow would reach first.
export function snowOnSpruce(shader){
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    {
      float seen=dot(sampledDiffuseColor.rgb,vec3(.3,.59,.11));
      float heap=smoothstep(.18,.40,seen);
      diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.42,.52,.42),${snow}*(.55+.45*min(1.,seen/.3)),heap);
    }
  `)
}
export function snowOnBark(shader){
  shader.vertexShader='varying vec3 vUpright;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    #ifdef USE_INSTANCING
      vUpright=mat3(instanceMatrix)*normal;
    #else
      vUpright=normal;
    #endif
  `)
  shader.fragmentShader='varying vec3 vUpright;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    {
      vec3 facing=normalize(vUpright);
      float crack=dot(sampledDiffuseColor.rgb,vec3(.3,.59,.11))*5.-.5;
      float lie=smoothstep(.12,.42,facing.y+.16*crack);
      // The storm came from the north-west and plastered one side of the bole.
      float blown=smoothstep(.62,1.02,dot(facing.xz,vec2(-.86,-.5))+.22*crack)*(1.-abs(facing.y));
      diffuseColor.rgb=mix(diffuseColor.rgb*vec3(1.95,1.9,1.88),${snow},max(lie,.8*blown));
    }
  `)
}
export const twigCover='smoothstep(.03,.44,diffuseColor.a)'
export const farCover='smoothstep(.05,.52,diffuseColor.a)'
