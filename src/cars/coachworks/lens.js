import {material} from '../dacia1300/extSurface.js'

// Renderer-owned probes are live GPU resources. Material.copy serializes
// enumerable userData, including all six cube faces if left on the glass
// when a spotlight tears off. Keep the lamp's live uniforms out of it.
export function lampInputs(m){
  const inputs={lampProbe:{value:null},lampLocal:{value:0},lampWet:{value:0}}
  Object.defineProperty(m.userData,'optics',{value:inputs})
  return inputs
}

// A lamp seen through its own glass. Rays bend at the ribs, strike a
// silvered paraboloid and either meet the bulb at the focus or cross the
// bowl and leave again. Seen from ahead the colour of the bulb therefore
// fills the mirror. From the side it clears to silver. Lengths in metres.
const bowl=/* glsl */ `
  varying vec2 cutUV;
  varying vec3 forwardEye,upEye;
  uniform samplerCube lampProbe;
  uniform float lampLocal,lampWet;
  vec3 surroundings(vec3 ray,float blur){
    vec3 dir=inverseTransformDirection(normalize(ray),viewMatrix);
    if(lampLocal>.5)return textureCube(lampProbe,dir,1.+blur*10.).rgb;
    #if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_CUBE_UV)
      return textureCubeUV(envMap,envMapRotation*dir,blur).rgb*envMapIntensity;
    #else
      return vec3(.34+.23*dir.y);
    #endif
  }
  // Deep-drawn mirrors carry faint radial flow marks from the press.
  vec3 silver(vec3 P){
    vec3 n=normalize(vec3(-P.xy,.5*PARABOLA));
    float r=length(P.xy),a=atan(P.y,P.x),e=smoothstep(.12,.5,r/SPAN.x);
    float flow=sin(a*5.+.7)*.5+sin(a*11.+2.1)*.32+sin(a*23.)*.18;
    vec2 across=vec2(-P.y,P.x)/max(r,1e-4);
    n.xy+=across*flow*e*FLOW+P.xy/max(r,1e-4)*sin(r/SPAN.x*9.+a*2.)*FLOW*.45;
    #ifdef FLUTES
      // Flutes pressed into the upper half of the mirror fan out from the bulb.
      float fan=P.x/max(.35,.55+P.y/SPAN.y*.45)/SPAN.x*FLUTES,cell=fract(fan)-.5;
      n.x+=cell*.34*smoothstep(.02,.1,P.y/SPAN.y);
    #endif
    return normalize(n);
  }
  // Vertical cylinder ribs between an upper and a lower prism band.
  vec4 ribs(vec2 p,float pixel){
    float high=smoothstep(BAND-.012,BAND+.012,p.y),low=1.-smoothstep(-BAND-.09,-BAND-.066,p.y);
    float edge=high+low;
    float n=RIBS*mix(.5,1.,edge);
    float k=n*p.x+.5*edge,cell=fract(k)-.5;
    float seen=1.-smoothstep(.24,.86,pixel*n);
    float line=(1.-smoothstep(.0,.07+pixel*n,.5-abs(cell)))*seen;
    float step=1.-smoothstep(.007,.014+pixel,min(abs(p.y-BAND),abs(p.y+BAND+.078)));
    return vec4(cell*2.*RAKE*mix(.55,1.,edge)*seen,(low-high)*.05,line*.6+step*.5,RAKE*(1.-seen));
  }
  vec3 lampGlass(vec3 v,vec3 glass,vec3 source,vec3 indirect){
    vec3 up=normalize(upEye),forward=normalize(forwardEye);
    mat3 basis=mat3(cross(up,forward),up,forward);
    vec3 see=v*basis,face=normalize(glass*basis);
    vec2 p=cutUV*2.-1.;
    float pixel=clamp(max(fwidth(p.x),fwidth(p.y)),.002,.6);
    #ifdef ACROSS
      vec4 rib=ribs(p.yx,pixel);
      rib.xy=rib.yx;
    #else
      vec4 rib=ribs(p,pixel);
    #endif
    #ifdef BARE
      vec3 D=normalize(-see+vec3(rib.xy*.62,0.));
    #else
    vec3 D=refract(refract(-see,face,.658),normalize(face+vec3(rib.xy,0.)),1.52);
    #endif
    if(D.z>-.08)D=normalize(vec3(-see.xy+rib.xy,-max(.12,see.z)));
    vec3 P=vec3(p*SPAN,0.);
    float a=dot(D.xy,D.xy),b=2.*dot(P.xy,D.xy)-PARABOLA*D.z;
    float c=dot(P.xy,P.xy)-PARABOLA*DEPTH;
    float t=max(0.,-2.*min(c,0.)/max(1e-4,b+sqrt(max(0.,b*b-4.*a*c))));
    vec3 S=P+D*t;
    vec3 B=reflect(D,silver(S));
    // The bulb stands at the focus with its coloured or clear envelope.
    vec3 focus=vec3(0.,0.,.25*PARABOLA-DEPTH);
    vec3 miss=S+B*dot(focus-S,B)-focus;
    float near=length(miss);
    float soft=.0016+.045*rib.w+.05*pixel*SPAN.y;
    float bulb=1.-smoothstep(BULB-soft,BULB*1.25+soft*2.,near);
    float a2=max(1e-5,dot(B.xy,B.xy));
    vec3 S2=S+B*min(1.,(PARABOLA*B.z-2.*dot(S.xy,B.xy))/a2);
    vec3 C=reflect(B,silver(S2));
    float leaves=smoothstep(-.011,.011,S2.z);
    vec3 spread=vec3(rib.x*.8,rib.y,0.);
    float blur=.09+.7*rib.w;
    vec3 far=mix(surroundings(basis*(C+spread),blur+.05)*.76,surroundings(basis*(B+spread),blur)*.87,leaves);
    vec3 light=surroundings(basis*vec3(0.,.55,.8),.8)*.62+indirect*.3;
    // Each part of the bowl faces another side of the glowing glass bulb.
    vec3 skin=normalize(miss/BULB-B*sqrt(max(.02,1.-dot(miss,miss)/(BULB*BULB))));
    vec3 around=surroundings(basis*skin,.62)*mix(.3,1.1,smoothstep(-.95,.5,skin.z))*.62+indirect*.16;
    vec3 gloss=surroundings(basis*reflect(B,skin),.16);
    float wire=1.-smoothstep(.0,BULB*.34,abs(near-BULB*.2));
    vec3 image=BULB_TINT*around*(1.12-.34*wire)+gloss*.075;
    vec3 mirror=mix(far,image*(1.+.4*rib.z),bulb*BULB_FILL);
    // Truncated tops and bottoms are folded plates, not part of the mirror.
    vec2 past=abs(S.xy)/SPAN;
    float plate=CUT*smoothstep(1.,1.05,max(past.x,past.y));
    mirror=mix(mirror,surroundings(basis*reflect(D,vec3(0.,-sign(S.y),0.)),.33)*.37+indirect*.06,plate);
    mirror*=mix(1.,.6,smoothstep(.62,1.,clamp(-S.z/DEPTH,0.,1.))*.5);
    // Direct view of the bulb and of the metal cap in front of it.
    float axis=clamp(-dot(P.xy,D.xy)/max(1e-5,a),CAP_AT/max(.1,-D.z),max(t,CAP_AT/max(.1,-D.z)));
    float stem=length(P.xy+D.xy*axis);
    float aa=.0006+pixel*SPAN.y;
    float envelope=1.-smoothstep(BULB-aa,BULB+aa,stem);
    mirror=mix(mirror,BULB_TINT*light*(.75+.5*smoothstep(BULB,0.,stem)),envelope*.86);
    vec2 q=P.xy+D.xy*CAP_AT/max(.1,-D.z);
    float disc=length(q),cap=CAP>0.?1.-smoothstep(CAP-aa,CAP+aa,disc):0.;
    vec3 dome=normalize(vec3(q/max(CAP,.001)*.9,1.));
    vec3 plated=surroundings(basis*reflect(-see,dome),.2)*.56+.012;
    mirror=mix(mirror,plated,cap);
    // Clear, slightly green cast glass over the whole assembly.
    float facing=clamp(dot(v,glass),0.,1.);
    float fresnel=.045+.8*pow(1.-facing,4.6);
    #ifdef BARE
      fresnel=0.;
    #endif
    vec3 sky=surroundings(reflect(-v,glass),.03);
    float rim=ROUND>.5?length(p):max(abs(p.x),abs(p.y));
    float seat=1.-.62*smoothstep(.9,.995,rim);
    vec3 cold=mix((mirror*GLASS*(1.-.16*rib.z)+.012*rib.z*light)*seat,sky,fresnel)+lampWet*.01;
    // With the lamp on, only rays that find the filament are bright.
    float filament=exp(-near*near/(BULB*BULB*.8));
    float naked=exp(-stem*stem/(BULB*BULB*1.3))*(1.-cap*.86);
    float lit=.028+.36*filament*(1.-plate)*(1.-cap)+.32*naked;
    return cold+source*lit*seat*(1.+.25*rib.z);
  }
`
const float=n=>Number(n).toFixed(5)
const vector=a=>`vec${a.length}(${a.map(float).join(',')})`
export function mirrorLamp(name,{span,focal,depth,glass=[.93,.96,.93],bulb,tint,fill=.9,flow=.02,cap=0,capAt=.02,ribs=20,rake=.12,band=.36,
  round=true,emissive=0xffeac8,emissiveIntensity=0,bare=false,flutes=0,across=false}){
  const m=material(name,0xffffff,.07,0,{emissive,emissiveIntensity})
  const inputs=lampInputs(m)
  const parabola=4*focal
  const constants=Object.entries({SPAN:vector(span),PARABOLA:float(parabola),DEPTH:float(depth??span[0]**2/parabola),
    GLASS:vector(glass),BULB:float(bulb),BULB_TINT:vector(tint),BULB_FILL:float(fill),FLOW:float(flow),CAP:float(cap),CAP_AT:float(capAt),
    RIBS:float(ribs),RAKE:float(rake),BAND:float(band),ROUND:round?'1.':'0.',CUT:round?'0.':'1.',
    // The Logan's mirrors stand behind a clear cover of their own.
    ...(bare&&{BARE:'1'}),...(flutes&&{FLUTES:float(flutes)}),...(across&&{ACROSS:'1'})})
    .map(([k,v])=>`#define ${k} ${v}\n`).join('')
  m.customProgramCacheKey=()=>'mirrorLamp'+constants
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,inputs)
    shader.vertexShader='varying vec2 cutUV;varying vec3 forwardEye,upEye;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`
        cutUV=uv;
        forwardEye=mat3(modelViewMatrix)*vec3(0.,-.012,-1.);
        upEye=mat3(modelViewMatrix)*vec3(0.,1.,-.012);
        #include <begin_vertex>
      `)
    shader.fragmentShader=shader.fragmentShader
      .replace('void main() {',constants+bowl+'\nvoid main() {')
      .replace('#include <opaque_fragment>',`
        outgoingLight=lampGlass(normalize(vViewPosition),normal,totalEmissiveRadiance,
          reflectedLight.indirectDiffuse)+reflectedLight.directSpecular*.6;
        #include <opaque_fragment>
      `)
  }
  return m
}

// The Sport's four clear lamps share one reflector. The 1100 S has a
// smaller pair of long range lamps.
export function lampsFor(family){
  const clear=[.95,.93,.83]
  if(family==='sport'){
    const lamp={span:[.0715,.0715],focal:.0215,bulb:.0098,tint:clear,fill:.66,cap:.0105,capAt:.017,ribs:23,emissive:0xffe3b0}
    return {beam:mirrorLamp('Driving lights',lamp),
      spot:mirrorLamp('Auxiliary lights',{...lamp,ribs:15,rake:.085,band:.5})}
  }
  if(family==='eleven'||family==='m461')return {
    beam:mirrorLamp('Driving lights',{span:[.087,.087],focal:.026,bulb:.0105,tint:clear,fill:.72,cap:.0125,capAt:.021,ribs:27,emissive:0xffe3b0}),
    spot:mirrorLamp('Auxiliary lights',{span:[.074,.074],focal:.021,bulb:.0085,tint:clear,fill:.7,cap:.0115,capAt:.015,ribs:13,rake:.075,band:.62,emissive:0xffebcb}),
    position:mirrorLamp('Front side lamps',{span:[.034,.034],focal:.0135,bulb:.0092,tint:clear,fill:.6,ribs:11,rake:.16,emissive:0xffe3b0})
  }
  if(family==='pickup')return {
    head:mirrorLamp('Headlamp glass',{span:[.11,.057],focal:.0215,depth:.095,glass:[.96,.98,.97],bulb:.0095,tint:clear,fill:.5,cap:.0095,capAt:.018,
      flow:.016,ribs:23,rake:.1,band:2,round:false,emissive:0xffe9c4}),
    position:mirrorLamp('Front turn signals',{span:[.046,.071],focal:.0165,depth:.05,bulb:.0098,tint:[1,.36,.015],fill:.46,flow:.05,
      ribs:15,rake:.11,band:2,round:false,emissive:0x000000}),
    fog:mirrorLamp('Fog lamp glass',{span:[.099,.043],focal:.02,depth:.055,bulb:.0085,tint:clear,fill:.6,cap:.0095,capAt:.018,
      ribs:19,rake:.13,band:2,round:false,emissive:0xffebcb})
  }
  if(family==='logan'){
    const open={round:false,bare:true,band:2,glass:[1,1,.99],flow:.012}
    return {
      head:mirrorLamp('Headlamp mirror',{...open,span:[.0915,.0685],focal:.0205,depth:.1,bulb:.0095,tint:[.62,.66,.66],fill:.55,cap:.0085,capAt:.016,
        ribs:1,rake:0,flutes:9,emissive:0xffe9c4}),
      position:mirrorLamp('Clear turn signal',{...open,span:[.0465,.0715],focal:.019,depth:.055,bulb:.0088,tint:[1,.62,.2],fill:.34,
        ribs:19,rake:.62,across:true,emissive:0xffe6bd}),
      fog:mirrorLamp('Fog lamp mirror',{span:[.0288,.0288],focal:.0095,depth:.02,bulb:.0052,tint:clear,fill:.6,ribs:7,rake:.05,band:2,emissive:0xffebcb})
    }
  }
  return {}
}
