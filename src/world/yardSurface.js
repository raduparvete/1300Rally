// Concrete panel joints in the works, compacted, chalky gravel around the
// pumping units. Every layer is sampled on the actual height-field mesh.
const concrete=/* glsl */ `
  vec2 broken=vec2(macroTint.r-.16,grassBase.g-.13);
  vec2 yardUV=yardPosition/vec2(4.2,5.25)+.032*broken;
  vec3 slab=texture2D(yardStone,yardUV).rgb;
  vec3 chips=texture2D(yardScatter,yardUV*2.9+.43*broken).rgb;
  vec2 between=abs(fract(yardUV+.5)-.5)*vec2(4.2,5.25);
  vec2 fw=max(vec2(.003),fwidth(yardPosition));
  float split=min(between.x,between.y);
  float aa=min(.42,max(fw.x,fw.y));
  float seam=(1.-smoothstep(.005,.017+aa,split))/(1.+19.*aa);
  float stain=clamp(.19+2.7*chips.r+.86*macroTint.r,0.,1.);
  vec3 slabTone=vec3(1.,1.073,1.15)*slab*(.88+.67*stain);
  vec3 surface=mix(chips*vec3(.85,.96,1.),slabTone,.56+.42*stain);
  surface*=1.-.59*seam-.25*(1.-smoothstep(.014,.16,split))*(1.-stain);
  // Worn keep-clear lines in the loading bays. Pixel coverage rolls off
  // before the paint can flicker at a grazing angle.
  float paintDist=abs(mod(yardPosition.x+2.46,12.6)-.21);
  float paint=(1.-smoothstep(.026,.054+fw.x,paintDist))/(1.+10.*fw.x);
  paint*=smoothstep(.096,.26,chips.r+.35*macroTint.g)*smoothstep(.7,.93,hardstanding);
  surface=mix(surface,vec3(.62,.42,.092),paint*.63);
  vec3 hardN=texture2D(yardNormal,yardUV).xyz*2.-1.;
  hardN.xy*=.61;
`

const drilling=/* glsl */ `
  vec2 yardUV=yardPosition*.326+macroTint.rg*.072;
  vec3 chips=texture2D(yardStone,yardUV).rgb;
  vec3 clay=texture2D(yardScatter,mat2(.63,-.44,.44,.63)*yardUV+.19*macroTint.rg).rgb;
  float binder=smoothstep(.15,.43,.67*macroTint.g+.67*grassBase.g+.46*chips.r);
  vec3 surface=mix(clay*vec3(1.59,1.51,1.37),chips*vec3(1.31,1.25,1.11),.38+.51*binder);
  vec3 hardN=texture2D(yardNormal,yardUV).xyz*2.-1.;
`

export function yardSurface(w){
  if(!w.track.circuit)return null
  const [stone,normal]=w.gravel
    ?['/road/rocky_trail_diff.ktx2','/road/rocky_trail_nor_gl.ktx2']
    :['/ground/concrete_layers_diff.ktx2','/ground/concrete_layers_nor_gl.ktx2']
  const textures={
    yardStone:{value:w.texture(stone)},
    yardNormal:{value:w.texture(normal,true)},
    yardScatter:{value:w.texture(w.gravel?'/road/brown_mud_rocks_01_diff.ktx2':'/road/asphalt_02_diff.ktx2')}
  }
  return {
    add(shader){
      Object.assign(shader.uniforms,textures)
      shader.vertexShader=`
        attribute float pad;
        varying float hardstanding;
        varying vec2 yardPosition;
      `+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        hardstanding=pad;
        yardPosition=position.xz;
      `)
      shader.fragmentShader=`
        uniform sampler2D yardStone,yardNormal,yardScatter;
        varying float hardstanding;
        varying vec2 yardPosition;
      `+shader.fragmentShader
    },
    finish:/* glsl */ `
      float lot=smoothstep(.19,.81,hardstanding+macroTint.g*.62+grassBase.g*.68-.181);
      ${w.gravel?drilling:concrete}
      diffuseColor.rgb=mix(diffuseColor.rgb,surface*(.69+.34*vColor.b),lot);
    `,
    normal:'surfaceN=mix(surfaceN,hardN,lot);'
  }
}
