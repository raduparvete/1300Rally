import {BufferAttribute,Vector4} from 'three'

// Low two bits are the driving lamps, high two the rear clusters. Keep
// the chart in the pressing's *rest* coordinates. A twisted bumper can
// carry a spotlight across the centre line without rewiring its circuit.
export function lampMask(live,mask=0){
  return live.set(mask&1?0:1,mask&2?0:1,mask&4?0:1,mask&8?0:1)
}

// The optical plates have authored UVs, unlike the box, ribs and inset
// that make up an individual rear field. Project those together so a
// crack continues across all three, even on the stepped Papuc lights.
// The number plate lamps and co-driver's white page share one of these
// materials. Only chart fittings on the two ends of the car.
export function lampChart(g,mat,m,packed=false){
  const {position:p,uv}=g.attributes
  const plate=mat===m.head||mat===m.spot||mat===m.beam||mat===m.position||mat===m.fog
  const round=mat===m.beam||mat===m.spot||mat===m.position&&m.family==='eleven'
  const kind=plate?round?1:0:mat===m.brake?2:3
  // Each adjacent optic in a cluster has its own point of failure.
  const cut=mat===m.spot||mat===m.indicator||mat===m.amber?1:
    mat===m.fog||mat===m.reverse||mat===m.clear?2:mat===m.reflex||mat===m.position?3:0
  const sides=[]
  function tile(i){
    const z=p.getZ(i),x=p.getX(i)
    if(Math.abs(z)<1.55||mat===m.clear&&z>0)return -1
    // The Sport carries another red lens on each side of the rear wing.
    // It shares a circuit and material but needs its own Z/Y projection.
    const wing=m.family==='sport'&&(mat===m.tail||mat===m.amber)&&Math.abs(x)>.71
    return (wing?4:0)+(z>0?2:0)+(x>0?1:0)
  }
  for(let i=0;i<p.count;i++){
    const slot=tile(i)
    if(slot<0)continue
    const x=slot<4?p.getX(i):p.getZ(i),y=p.getY(i)
    const a=sides[slot]??={left:x,bottom:y,right:x,top:y}
    a.left=Math.min(a.left,x);a.right=Math.max(a.right,x)
    a.bottom=Math.min(a.bottom,y);a.top=Math.max(a.top,y)
  }
  if(!sides.length&&packed)return false
  const chart=packed?uv:new BufferAttribute(new Float32Array(p.count*2),2)
  for(let i=0;i<p.count;i++){
    const slot=tile(i),a=sides[slot]
    if(!a){
      chart.setXY(i,9,1)
      continue
    }
    // Keep an unused half unit around every tile: no interpolation
    // error at the edge can change the circuit or type of glass.
    const x=slot<4?p.getX(i):p.getZ(i)
    // A mirror may reach a little way behind its frame, past its picture.
    const inside=n=>Math.min(1,Math.max(0,n))
    const u=plate?inside(1-uv.getX(i)):(x-a.left)/Math.max(.001,a.right-a.left)
    const v=plate?inside(uv.getY(i)):(p.getY(i)-a.bottom)/Math.max(.001,a.top-a.bottom)
    // The 1100 S uses the same long-range optic in the nose and lower
    // lamp bar. Give the lower pair a separate, shallower fracture.
    const profile=mat===m.spot&&a.top<.48?4:cut
    chart.setXY(i,2*(slot%4)+.5+u,2*kind+8*profile+.5+v)
  }
  if(!packed)g.setAttribute('lampChart',chart)
  return true
}

// Broken glass uses reflected light only. The silvered dish, socket
// and dark inner wall have different parallax from the shards that
// remain in the gasket. Fade narrow edges with their pixel footprint.
const bowl=/* glsl */ `
  varying vec4 lampPlate;
  float fractureLine(float d,float w,float pixel){
    return (1.-smoothstep(.0,w+pixel,abs(d)))*w/(w+.53*pixel);
  }
  vec3 coldGlint(vec3 c){
    return c/(.84+max(c.r,max(c.g,c.b)));
  }
  vec3 shatteredLamp(vec2 p,float profile,vec2 eye,float side,vec3 glass,vec3 light,vec3 spec){
    float pixel=clamp(max(fwidth(p.x),fwidth(p.y)),.004,.74);
    float kind=mod(profile,4.),cut=floor(profile*.25);
    bool roundUnit=kind==1.,head=kind<2.;
    // The clear vertical front corner on both pickups contains an
    // amber bulb, even when the loom and glass are gone.
    bool turn=kind==0.&&cut==3.;
    float aspect=turn?.69:kind==0.?(cut==2.?1.91:1.55):1.;
    float edge=roundUnit?length(p):max(abs(p.x),abs(p.y));
    // The punched outer beam has lost most of its plate. An inner spot
    // or side light chips from a different edge, leaving longer slivers.
    vec2 wound=vec2(.131*side,-.11+.073*side);
    vec2 axis=vec2(1.,.094+.367*side);
    float size=.64-.082*side;
    if(cut==1.){
      wound=vec2(-.295*side,.22+.164*side);
      axis=vec2(.64*side,-.77);
      size=.396+.091*side;
    }else if(cut==2.){
      wound=vec2(.24,-.26*side);
      axis=vec2(-.47*side,.88);
      size=.455;
    }else if(cut>=3.){
      wound=vec2(-.209,.117*side);
      axis=vec2(.21*side,.97);
      size=cut==4.?.321:.49+.071*side;
    }
    if(!head)size=kind==2.?.55:.237;
    vec2 a=(p-wound)*vec2(side,head?1.:-1.);
    a=mat2(axis.x,axis.y,-axis.y,axis.x)*a;
    float shard=max(max(dot(a,vec2(.87,.41)),dot(a,vec2(-.73,.84))),
                    max(dot(a,vec2(-.93,-.33)),dot(a,vec2(.37,-.91))));
    shard=max(shard,max(abs(a.y+.16*a.x)-.06,abs(a.x-.07*a.y)+.026));
    shard+=max(.0,.207-abs(a.x+.37*a.y-.047)*1.62);
    shard-=max(.0,.122-abs(a.y-.26*a.x-.028)*1.32);
    shard+=max(.0,.083-abs(a.y+.154*a.x+.179)*1.7);
    float torn=max(shard-size,edge-.946);
    if(kind==3.&&cut>=2.)torn=1.; // split reversing lens or reflector
    float contour=max(.67*pixel,.51*fwidth(torn));
    float hole=1.-smoothstep(-contour,contour,torn);
    float s=a.y-.34*a.x+.023-.24*max(.0,a.x-.68);
    float t=a.x+.316*a.y-.03+.215*max(.0,a.y-.45);
    float split=min(min(abs(s),abs(t)),abs(.61*a.x-.816*a.y-.07));
    split=min(split,max(.59-a.y,abs(t-.64*(a.y-.59))));
    vec2 facet=vec2(smoothstep(-pixel,pixel,s),smoothstep(-pixel,pixel,t))-.5;

    // Look past the chips at a slightly canted parabolic reflector.
    // Close to the rim the plate and bowl meet, limiting parallax.
    vec2 shift=eye*vec2(1./aspect,1.)*(roundUnit?.67:head?.52:.32);
    vec2 q=p-shift*clamp(1.-edge*edge,.21,1.);
    float wall=roundUnit?length(q):max(abs(q.x),abs(q.y));
    vec2 dish=q*vec2(aspect,1.)-.31*wound;
    vec3 see=vec3(eye,sqrt(max(.002,1.-dot(eye,eye))));
    vec3 axisNormal=normalize(vec3(-dish+axis*.083,.79+.17*dish.y));
    vec3 ray=reflect(-see,axisNormal);
    vec3 glow=coldGlint(light),shine=coldGlint(spec);
    float energy=.046+max(glow.r,max(glow.g,glow.b));
    vec3 silver=vec3(.72,.79,.85)*energy+.14*shine;
    float sky=smoothstep(-.21-pixel,.32+pixel,ray.y+.16*ray.x);
    float low=fractureLine(ray.y+.124-.173*ray.x,.16,pixel);
    vec3 mirror=silver*(.104+.36*sky+.231*low);
    vec3 gleam=shine*.38;
    #ifdef OPEN_REFLECTOR
      // Reuse the live car probe where available. Neither the detached
      // copy nor the low-cost rival shader carries a probe reference.
      vec3 up=normalize(upEye),forward=normalize(forwardEye);
      mat3 frame=mat3(cross(forward,up),up,forward);
      vec3 field=coldGlint(surroundings(frame*ray,.17+.18*pixel));
      mirror=mix(mirror,field,.39+.26*smoothstep(-.18,.68,ray.z));
      vec3 shardN=normalize(vec3(p*.117+facet*.184,1.));
      gleam+=.31*coldGlint(surroundings(frame*reflect(-see,shardN),.104+.21*pixel));
    #endif
    mirror*=.20+.80*(1.-smoothstep(.51-pixel,1.04+pixel,wall));
    // Bent bulb carrier, brass contact and its shadow across the silver.
    vec2 base=(p-.73*shift)*vec2(aspect,1.)-.33*wound;
    vec2 clip=mat2(axis.x,axis.y,-axis.y,axis.x)*base;
    float lug=max(abs(clip.x+.028)+.19*clip.y-.076,abs(clip.y)+.41*abs(clip.x)-.138);
    float shade=1.-smoothstep(-.014-pixel,.136+pixel,lug);
    mirror*=1.-.59*shade;
    float contact=fractureLine(clip.x+.034+.21*clip.y,.022,pixel)*shade;
    float bent=fractureLine(clip.y+.11+.32*clip.x,.017,pixel)*shade;
    mirror+=energy*contact*vec3(.41,.236,.083)+silver*bent*.36;
    if(turn)mirror=mirror*vec3(.64,.29,.098)+vec3(.214,.057,.006)*energy*shade;

    // Fluted remnants, with a bright edge on the light-facing surface
    // and a softer dark band behind the exposed thickness of the glass.
    float rib=abs(fract(p.x*(roundUnit?10.:14.)+.23*facet.y)-.5);
    float grain=fractureLine(rib,.124,12.*pixel);
    vec3 chips=(.256+.14*facet.x-.083*facet.y)*(.74*glow+.063*glass)+gleam*(.78+.38*facet.y);
    chips+=silver*((head?.079:.018)+.127*grain);
    if(turn)chips=chips*vec3(.68,.387,.18)+vec3(.113,.031,.004)*energy;
    chips*=1.-.61*smoothstep(.81,1.05,edge);
    chips=mix(chips,silver*.04,fractureLine(split,.015,pixel));
    chips+=silver*.47*fractureLine(split-.017,.009,pixel);
    float bevel=fractureLine(torn,.029,contour);
    mirror*=1.-.79*fractureLine(torn+.026,.089,contour);
    return mix(chips,mirror,hole)+bevel*(.23*glow+.61*silver+gleam);
  }
`

// The compact car uses a single set of UVs for the fracture chart
// and the lens artwork. Convert them to an atlas location per vertex.
// This costs no extra vertex buffer or draw call on the five rivals.
export function lampShader(shader,live,swatch){
  shader.uniforms.liveLamp=live
  shader.vertexShader=(swatch?'':'attribute vec2 lampChart;\n')+'varying vec4 lampPlate;\n'+shader.vertexShader
    .replace('#include <project_vertex>',`
      #include <project_vertex>
      lampPlate=vec4(0.);
      ${swatch?'if(finish.z>0.)':''}{
        lampPlate=vec4(${swatch?'uv':'lampChart'},(-mvPosition.xyz*mat3(modelViewMatrix)).xy);
        ${swatch?'vMapUv='+swatch+';':''}
      }
    `)
  const probe=shader.uniforms.lampProbe?'#define OPEN_REFLECTOR\n':''
  shader.fragmentShader='uniform vec4 liveLamp;\n'+shader.fragmentShader
    .replace('void main() {',probe+bowl+'\nvoid main() {')
    .replace('#include <opaque_fragment>',`
      ${swatch?'if(skin.z>.1)':''}{
        vec2 code=abs(lampPlate.xy);
        float slot=floor(.5*code.x);
        vec2 pair=slot<2.?liveLamp.xy:liveLamp.zw;
        float live=mod(slot,2.)<.5?pair.x:pair.y;
        if(slot<4.&&(live<.5||lampPlate.y<0.)){
          vec2 coords=fract(.5*code)*4.-2.;
          outgoingLight=shatteredLamp(coords,floor(.5*code.y),lampPlate.zw/max(.01,length(vViewPosition)),
            mod(slot,2.)*2.-1.,diffuseColor.rgb,reflectedLight.indirectDiffuse+reflectedLight.directDiffuse,
            reflectedLight.indirectSpecular+.19*reflectedLight.directSpecular);
        }
      }
      #include <opaque_fragment>
    `)
}

// The Logan's reflectors sit behind one clear cover. Take it away on the side
// that was hit, so the splinters are what is left.
export function coverShader(shader,live){
  shader.uniforms.liveLamp=live
  shader.vertexShader='varying float coverSide;\n'+shader.vertexShader
    .replace('#include <begin_vertex>','coverSide=position.x;\n#include <begin_vertex>')
  shader.fragmentShader='uniform vec4 liveLamp;varying float coverSide;\n'+shader.fragmentShader
    .replace('#include <opaque_fragment>','if((coverSide<0.?liveLamp.x:liveLamp.y)<.5)discard;\n#include <opaque_fragment>')
}

// Detached lamps have no power. Freeze the four bits at the instant
// the loom tore, even if a replay skips straight to a subsequent crash.
export function looseLamps(g,mat,mask){
  if(!mask)return
  const {lampChart,finish,uv}=g.attributes
  if(lampChart){
    const live={value:lampMask(new Vector4(),mask)}
    mat.customProgramCacheKey=()=>'loose-lamp'
    mat.onBeforeCompile=shader=>lampShader(shader,live)
  }else if(finish){
    // Each rival's debris shares one unlit paint material. Store the
    // damage on this piece only in the sign of its copied lamp chart.
    for(let i=0;i<finish.count;i++)if(finish.getZ(i)>0&&mask&(1<<Math.floor(uv.getX(i)*.5)))
      uv.setY(i,-uv.getY(i))
  }
}
