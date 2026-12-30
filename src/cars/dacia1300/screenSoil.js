import {Vector4} from 'three'
import {classic,glf,sweepAngle} from './linkage.js'

export const glassUniforms=()=>({glassSoil:{value:new Vector4(0,0,0,0)},glassPass:{value:new Vector4(0,0,0,0)},glassSnow:{value:0}})

export function loadScreen(u,{screen:w,sweep=0,rainClock=0},link=classic){
  if(!w){
    u.glassSoil.value.setScalar(0)
    return
  }
  u.glassSnow.value=w.snowy?1:0
  const a=sweepAngle(w.stroke,link),b=sweepAngle(sweep,link)
  u.glassSoil.value.set(w.edge,w.ahead,w.cleared,Math.max(0,1-(rainClock-w.washAt)*.43))
  u.glassPass.value.set(Math.min(a,b),Math.max(a,b),Math.min(1,w.rain),b)
}

// Both views evaluate this mask in the developed coordinates of the glass.
// The eccentric linkage puts the rubber a little ahead of each radial arm.
export const dirtMask=({pivots,pivotY,bladeStart,bladeEnd,lead,rest,swing}=classic)=>/* glsl */ `
  uniform vec4 glassSoil,glassPass;
  uniform float glassSnow;
  vec3 wipedSoil(vec2 pt,float pivot){
    vec2 d=pt-vec2(pivot,${pivotY});
    float r=sqrt(max(.00001,dot(d,d)-${lead*lead}));
    float a=atan(d.y,d.x)-atan(${lead},r);
    float edge=min(min(r-${bladeStart},${bladeEnd}-r),r*min(a-${glf(rest)},${glf(rest+2*swing)}-a));
    float reach=smoothstep(-.003,.003,edge);
    float passed=smoothstep(-.002,.002,min(a-glassPass.x,glassPass.y-a)*r);
    // Fine unwiped streaks and a bead of residue at each tip.
    float ring=.5+.5*sin(r*940.+sin(r*256.)*3.);
    float smear=(.014+.027*ring*ring)*(1.-smoothstep(.001,.0035,fwidth(r)));
    float contact=mix(glassSoil.y,glassSoil.z,passed);
    float mass=mix(glassSoil.x,mix(contact,glassSoil.x,smear),reach);
    return vec3(mass,exp(-abs(edge)*172.)*glassSoil.x,ring*reach);
  }
  vec3 screenSoil(vec2 pt){
    vec3 a=wipedSoil(pt,${pivots[0]});
    vec3 b=wipedSoil(pt,${pivots[1]});
    return a.x<=b.x?a:b;
  }
`

// Small opaque droplets amongst wider, translucent sprays. Use the same
// fixed sites as the load builds up rather than scrolling a noise layer.
export const insideSoil=({halfSpan,taper,height}=classic)=>/* glsl */ `
  vec3 fleckSeed(vec2 k){
    vec3 p=fract(k.xyx*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yzx+33.33);
    return fract((p.xxy+p.yzz)*p.zyx);
  }
  vec2 flecks(vec2 pt,float mass,float scatter){
    vec2 id=floor(pt);
    vec3 seed=fleckSeed(id);
    vec2 p=fract(pt)-.5-(seed.xy-.5)*.51;
    float rad=.05+seed.x*seed.y*.25;
    // Small satellites and uneven rims left by a drop breaking up.
    float dst=length(p)+sin(p.x*39.+seed.y*14.)*sin(p.y*31.)*rad*.10;
    float aa=clamp(fwidth(dst)*.81,.018,.48);
    float opacity=1.-smoothstep(rad-aa,rad+aa,dst);
    float density=smoothstep(seed.z*.79,seed.z*.79+.21,mass*scatter);
    float core=opacity*density*min(1.,rad/aa*1.7);
    return vec2(core,core*(.65+seed.x*.26+dst*.58));
  }
  vec4 soilOnPane(vec2 st){
    vec2 pt=vec2(.34+(st.x*2.-1.)*(${halfSpan}-${taper}*st.y),st.y*${height});
    vec3 dirty=screenSoil(pt);
    float load=dirty.x;
    float wet=max(glassPass.z,glassSoil.w);
    vec2 p=vec2((pt.x-.34)*.94,pt.y+abs(pt.x-.34)*.23);
    p+=sin(p.yx*24.+sin(p*39.))*.0041;
    float plume=.86+.16*sin(56.*p.y+21.*p.x)+.16*sin(48.*p.x-17.*p.y);
    float coverage=clamp(plume*(.53+.66*abs(p.x)+.50*(1.-st.y)),.32,1.53);
    vec2 spots=flecks(p*vec2(47.,31.),load,coverage*.70)
      +flecks(mat2(151.,30.,-28.,111.)*p+4.,load,coverage*1.35)
      +flecks(mat2(277.,-131.,164.,205.)*p-2.,load,coverage);
    float occlusion=spots.x*.66+dirty.y*.13;
    float veil=load*(.088+.036*dirty.z)*coverage;
    float most=.78;
    if(glassSnow>.5){
      // Wet clumps the size of a coin join up where the bank hit the glass.
      vec2 q=p+sin(p.yx*31.+sin(p*17.))*.011;
      vec2 clumps=flecks(q*vec2(23.,17.),load*1.3,coverage*1.05)+flecks(mat2(43.,11.,-9.,33.)*q+11.,load*1.25,coverage*1.1);
      occlusion=max(occlusion,min(1.,clumps.x)*.86);
      veil=load*load*.46*coverage;
      spots.y=max(spots.y,clumps.y);
      most=.92;
    }
    vec3 grit=mix(vec3(.30,.219,.124),vec3(.115,.069,.036),.38+.52*wet);
    vec3 tint=mix(vec3(.39,.306,.215),grit*(1.+.26*spots.y),smoothstep(.014,.22,occlusion));
    // Half-melted snow lets the light through and glows a dull white.
    tint=mix(tint,mix(vec3(.30,.325,.36),vec3(.62,.655,.71),smoothstep(.03,.5,occlusion))*(.86+.3*spots.y),glassSnow);
    return vec4(tint,clamp(veil+occlusion,0.,most));
  }
`
