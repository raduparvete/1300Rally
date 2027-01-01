import {wheelSpec} from './wheels.js'
import {coatShader,coatUniforms,loadCoat} from '../roadCoat.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {batch,material,texture,seq} from '../dacia1300/extSurface.js'
import {sidePaint,topPaint,gatePaint,hatchPaint} from './paint.js'
import {bannerPaint} from './marks.js'
import {rubberStrip} from './rivalTyre.js'
import {enamelBadge,prism,spotLens,plate as numberPlate} from '../dacia1300/extPaint.js'
import {shadeWindow} from '../../world/shadow.js'
import {shadeBody} from '../../world/canopy.js'
import {labelPanes,rivalGlass} from './rivalGlass.js'
import {lampChart,lampMask,lampShader} from '../brokenLamp.js'
import {shieldArt,clearLamp,loganTones} from '../logan/paint.js'

// All paint, glass markings, badges and optics of one rival fit the
// same two-megapixel atlas. Plain metal uses a white patch.
// Give the lettering extra coverage. Extend the outermost ink into an
// 8-pixel gutter on all sides to keep plate edges crisp through mipmaps.
const width=2048,height=1024
const left=[8,8,1568,304],right=[8,328,1568,304],deck=[1592,8,448,1008]
const gate=[8,648,872,232],registration=[896,648,544,120],sign=[8,896,1256,120],plain=[1568,708,0,0]
const shield=[1456,648,88,128],reflector=[1456,792,120,88]
const tyre=[896,784,544,96]
const beam=[1456,896,120,120],head=[1280,896,160,120]
// Reuse the tailgate space for the coupé's name plates and the little
// inset script on the 1100's nose.
const maker=[8,648,472,84],sport=[496,648,288,84]
function mapped([x,y,w,h]){
  return `vec2((${x}.+p.x*${w}.)/${width}., 1.-(${y}.+(1.-p.y)*${h}.)/${height}.)`
}
// Keep the fracture chart intact. A lens still knows which loom it
// belongs to when the car rotates or loses its front bumper.
const lens=/* glsl */ `
  vec2 lensUv(vec2 chart){
    if(chart.x>=8.)return vec2(${plain[0]/width},${1-plain[1]/height});
    vec2 p=fract(abs(chart)*.5)*2.-.5;
    float kind=mod(floor(abs(chart.y)*.5),4.);
    if(kind==1.)return ${mapped(beam)};
    if(kind==0.)return ${mapped(head)};
    return ${mapped(reflector)};
  }
`
function atlas(e){
  return texture(width,height,c=>{
    c.fillStyle='#fff'
    c.fillRect(0,0,width,height)
    function coat([x,y,w,h],fn){
      c.save()
      c.beginPath()
      c.rect(x,y,w,h)
      c.clip()
      c.translate(x,y)
      fn(c,w,h,e)
      c.restore()
      c.drawImage(c.canvas,x,y,w,1,x,y-8,w,8)
      c.drawImage(c.canvas,x,y+h-1,w,1,x,y+h,w,8)
      c.drawImage(c.canvas,x,y-8,1,h+16,x-8,y-8,8,h+16)
      c.drawImage(c.canvas,x+w-1,y-8,1,h+16,x+w,y-8,8,h+16)
    }
    for(const s of [-1,1])coat(s<0?left:right,(c,w,h)=>sidePaint(c,w,h,s,e))
    coat(deck,topPaint)
    coat(sign,bannerPaint)
    coat(tyre,rubberStrip)
    if(e.family==='pickup'||e.estate)coat(gate,e.estate?hatchPaint:gatePaint)
    // The full-size car already has the plates, glass flutes and
    // reflector stampings. Copy their canvases once at assembly.
    const inset=(slot,map)=>{
      coat(slot,(ctx,w,h)=>ctx.drawImage(map.image,0,0,w,h))
      map.dispose()
    }
    inset(registration,numberPlate(false,false,e.works,e.gordini,e.registration,e.family))
    const logan=e.family==='logan'
    inset(shield,logan?shieldArt():enamelBadge(e.family))
    inset(beam,spotLens())
    const glass=prism()
    coat(head,logan?clearLamp:(ctx,w,h)=>ctx.drawImage(glass.image,0,0,w,h))
    inset(reflector,glass)
  })
}

// Tiny fittings thin out ahead of the geometry change. Keep the same
// threshold in the colour and light passes so an eliminated car and its
// directional shadow dissolve together, without a second draw of the body.
function coverage(shader,weather){
  shader.uniforms.battleRoad=weather
  shader.vertexShader=`
    attribute vec4 finish;
    varying float detailOnly;
  `+shader.vertexShader.replace('#include <begin_vertex>',`
    detailOnly=finish.w;
    #include <begin_vertex>
  `)
  shader.fragmentShader=`
    uniform vec4 battleRoad;
    varying float detailOnly;
  `+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
    #include <clipping_planes_fragment>
    float fade=max(battleRoad.z,battleRoad.w*detailOnly);
    if(fade>0. && fract(52.982*.99996*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<fade)discard;
  `)
}

function raceSurface(e,shadowCentre,coat,map=atlas(e)){
  const bodyShade={value:new T.Vector3()}
  // The unpowered detached copy still reflects daylight. Specify W
  // explicitly: Vector4 defaults to 1, which would light the reverse lamp
  // and strip off its small fittings even with no donor updates.
  const lamps={value:new T.Vector4(0,0,0,0)},live={value:new T.Vector4(1,1,1,1)}
  const mat=material(e.name+' • enamel and hardware',0xffffff,.34,.16,{map,vertexColors:true,envMapIntensity:1.43})
  mat.userData.unprinted=[plain[0]/width,1-plain[1]/height]
  mat.userData.roadCoat=true
  const weather={value:new T.Vector4(0,0,0,0)}
  // Keep the entire formed skin in one draw per moving part. Each triangle
  // carries its own gloss, metalness and lamp function as vertex attributes.
  mat.onBeforeCompile=shader=>{
    shader.uniforms.battleLights=lamps
    coverage(shader,weather)
    shadeWindow(shader,{shadowCentre})
    shadeBody(shader,bodyShade)
    shader.vertexShader=`
      attribute float scuff;
      varying vec4 skin;
      varying vec3 localPanel;
      varying vec3 paintAxis;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      localPanel=position;
      paintAxis=normal;
      skin=vec4(finish.xy,4.*finish.z,scuff);
      #include <begin_vertex>
    `)
    shader.fragmentShader=`
      uniform vec4 battleLights;
      varying vec4 skin;
      varying vec3 localPanel;
      varying vec3 paintAxis;
    `+shader.fragmentShader
      .replace('#include <map_fragment>',T.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )','texture2D( map, vMapUv, -0.3 )'))
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=max(.08,skin.x-.063*battleRoad.x);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=skin.y;')
      .replace('#include <opaque_fragment>',`
        if(skin.z>.5){
          float wattage=skin.z<1.5?battleLights.x:skin.z<2.5?battleLights.y:
            skin.z<3.5?battleLights.z:battleLights.w;
          // A silvered bowl returns skylight through the flutes even
          // with the filament off. Keep the amber and stop lamps dark.
          if(skin.z<1.5){
            float face=abs(dot(normal,normalize(vViewPosition)));
            outgoingLight+=sqrt(diffuseColor.rgb)*(.41+.64*face*face)*
              (reflectedLight.indirectDiffuse+.19*reflectedLight.directDiffuse);
          }
          outgoingLight+=diffuseColor.rgb*wattage;
        }
        if(skin.w>.02&&skin.z<.1){
          // A pressed surround catches the same grazing wear as the wings.
          // Filter out the individual scratches well before subpixel scale.
          float along=localPanel.z*7.24+localPanel.x*11.74;
          float line=localPanel.y*392.+sin(along)*3.2;
          float resolved=1.-smoothstep(.46,2.9,fwidth(line));
          float score=.5+resolved*(.33*sin(line)+.17*sin(line*.687-along));
          vec3 metal=vec3(.062+.117*score)+.18*reflectedLight.indirectSpecular+.13*reflectedLight.indirectDiffuse;
          outgoingLight=mix(outgoingLight,metal,smoothstep(.35,1.22,skin.w+.36*score));
        }
        #include <opaque_fragment>
      `)
    // The compact wheels use the same material as the entire shell.
    // Their positions are local to the hub, so sample the axle average.
    coatShader(shader,coat,'compactDirt(localPanel,paintAxis)','(1.-step(.5,skin.z))')
    shader.vertexShader=lens+shader.vertexShader
    lampShader(shader,live,'lensUv(uv)')
  }
  let lit=0
  function setFinish(_probe,wet=0,soil=0,lights=false,_cover=0,centre,shade){
    if(shade)bodyShade.value.copy(shade)
    else bodyShade.value.setScalar(0)
    if(centre)shadowCentre.copy(centre)
    lit=lights?1:0
    weather.value.x=wet
    weather.value.y=soil
  }
  function updateLighting(view,distance){
    loadCoat(coat,view.film)
    weather.value.z=view.exitFade||0
    weather.value.w=T.MathUtils.smoothstep(distance,33,49)
    const mask=view?.condition?.lamps||0
    lampMask(live.value,mask)
    const brake=Math.min(1,(view.brake||0)*2.7)
    lamps.value.set(3.9*lit,.085+.84*lit+5.9*brake,.07+.61*lit+2.7*brake,view.gear<0?2.73:.04)
  }
  return {mat,setFinish,updateLighting,weather}
}
export function rivalPaint(e,axle){
  // Lightweight descriptors, consumed only while packing the atlas.
  const tone=(paint,rough=.39,metal=.08,lamp=0,tile=plain)=>({
    color:new T.Color(paint),roughness:rough,metalness:metal,lamp,tile
  })
  const enamel=tile=>tone(0xffffff,.275,.16,0,tile)
  const colour=tone(e.colour,.286,.16),lamp=tone(0xfffcf4,.142,.12,1)
  const plate=enamel(registration)
  const driving=(!e.family||e.raid)?{...lamp,color:new T.Color(0xffe6be)}:lamp
  const windows=material('Tinted laminated glass',0x375261,.125,.23,{
    transparent:true,opacity:.43,depthWrite:false,envMapIntensity:1.81
  })
  windows.forceSinglePass=true
  const shadowCentre=new T.Vector2(.5,.5)
  const coat=coatUniforms(e,axle)
  const body=raceSurface(e,shadowCentre,coat)
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  depth.onBeforeCompile=shader=>coverage(shader,body.weather)
  // The knocked-out chassis dissolves, the severed parts stay on the road.
  const shed=raceSurface(e,shadowCentre,coat,body.mat.map)
  windows.map=body.mat.map
  const scraps=new Map([[body.mat,shed.mat],[windows,windows.clone()]])
  const updateGlass=rivalGlass(windows,scraps.get(windows),shadowCentre,e,sign,coat)
  return {
    ...body,scraps,windows,depth,updateGlass,battle:true,raid:e.raid,family:e.family,estate:e.estate,works:e.works,gordini:e.gordini,
    side:[enamel(left),enamel(right)],deck:enamel(deck),hatch:enamel(gate),battleGate:enamel(gate),
    ivory:colour,arch:colour,ends:colour,plate,rearPlate:plate,
    red:tone(0xd41b09),trim:tone(0xc8caca,.32,.71),chrome:tone(0xe4e9e9,.15,.87),
    bumper:tone(0xdee3e4,.19,.84),rubber:tone(0x171719,.65),steel:tone(0x41464b,.37,.53),
    pipe:tone(0xaba8a0,.45,.69),helmet:tone(0xece9db,.32,.11),
    visor:tone(0x15191e,.134,.51),skin:tone(0xb38266,.83),
    grille:tone(0x090b0d,.86),slats:tone(0x252731,.43,.29),seals:tone(0x302728),
    seat:tone(0x16161b,.71),pad:tone(0x323336,.72),lining:tone(0x4a4741,.8),
    head:lamp,spot:{...driving},beam:{...driving},badge:enamel(shield),garnet:tone(0x791b11,.24),
    brake:tone(0xed210f,.21,.13,2),tail:tone(0xc1220c,.23,.13,3),
    reverse:tone(0xdad7c8,.22,.11,4),reflex:tone(0xab2513,.28,.08,.25),
    indicator:tone(0xfe811c,.22,.08,.25),amber:tone(0xf88811,.24,.08,.25),clear:tone(0xd6d2c1,.26,.08,.25),
    position:tone(0xebbc7f,.17,.08,.25),fog:{...lamp},tire:tone(0x232326,.82),
    carcass:tone(0xffffff,.82,.02,0,tyre),
    rim:tone(wheelSpec(e).colour,.344,.43),stripe:tone(e.accent,.28,.18),body:colour,
    cup:e.cup,...(e.family==='logan'?loganTones(tone,enamel(shield)):{})
  }
}

// Downsample the same authored panel stations that define the player's
// full coachwork. Preserve the first/last rows so the edges still meet.
function samples(a,limit){
  if(typeof a==='number')return seq(Math.min(a,limit))
  const n=a.length-1
  if(n<=limit)return a
  return seq(limit).map(v=>a[Math.round(v*n)])
}
function packed(g,mat,detailOnly,m){
  const {uv,position}=g.attributes,n=position.count
  const col=new T.Uint8BufferAttribute(n*3,3,true),finish=new T.Uint8BufferAttribute(n*4,4,true)
  const [x,y,w,h]=mat.tile||plain
  const optics=mat.lamp&&lampChart(g,mat,m,true)
  for(let i=0;i<n;i++){
    col.setXYZ(i,mat.color.r,mat.color.g,mat.color.b)
    finish.setXYZW(i,mat.roughness,mat.metalness,optics?mat.lamp/4:0,detailOnly?1:0)
    if(optics)continue
    const u=Math.min(1,Math.max(0,uv.getX(i))),v=Math.min(1,Math.max(0,1-uv.getY(i)))
    uv.setXY(i,(x+u*w)/width,1-(y+v*h)/height)
  }
  g.setAttribute('finish',finish)
  g.setAttribute('color',col)
  g.setAttribute('scuff',new T.BufferAttribute(new Float32Array(n),1))
  return g
}

// Prune the long, flat spans first. Measure chord error along every row,
// so an arch lip or sharp corner in a single row keeps its whole station.
// This also works for the nonuniform cuts around the Dacia's windows.
function stations(p,n,step,rows,stride){
  const kept=[0]
  function span(a,b){
    let split=0,worst=.012**2
    for(let i=0;b>a+1&&i<rows;i++){
      const start=(a*step+i*stride)*3,end=start+(b-a)*step*3
      const x=p[start],y=p[start+1],z=p[start+2]
      const dx=p[end]-x,dy=p[end+1]-y,dz=p[end+2]-z
      const length2=dx*dx+dy*dy+dz*dz||1
      for(let j=a+1;j<b;j++){
        const k=start+(j-a)*step*3
        const u=p[k]-x,v=p[k+1]-y,w=p[k+2]-z
        const t=Math.max(0,Math.min(1,(u*dx+v*dy+w*dz)/length2))
        const error=(u-dx*t)**2+(v-dy*t)**2+(w-dz*t)**2
        if(error>worst){worst=error;split=j}
      }
    }
    if(split){span(a,split);span(split,b)}
    else kept.push(b)
  }
  const groups=Math.ceil((n-1)/3)
  for(let i=1;i<=groups;i++)span(kept.at(-1),Math.round((n-1)*i/groups))
  return kept
}

// Two index ranges address exactly the same deformed vertices. Glass and
// painted seams move with the dents without maintaining a second model.
function sparse(geometry,parts){
  const low=[]
  let base=0
  for(const g of parts){
    const lathe=g.type==='LatheGeometry',tube=g.type==='TubeGeometry'
    const grid=lathe?[g.parameters.points.length,g.parameters.segments+1]:
      tube?[g.parameters.radialSegments+1,g.parameters.tubularSegments+1]:g.userData.grid
    const coarse=g.userData.far||g.userData.doorLOD||g.userData.coarse
    if(coarse){
      for(const i of coarse)low.push(base+i)
    }else if(g.type==='RoundedBoxGeometry'&&g.parameters.segments===1&&g.attributes.position.count===324){
      // Each face of the one-step fillet is a non-indexed 3x3 patch.
      // Only its four extreme corners are distinguishable at distance.
      for(let face=base;face<base+324;face+=54)
        low.push(face,face+37,face+14,face+37,face+52,face+14)
    }else if(!grid){
      for(const index of g.index.array)low.push(base+index)
    }else{
      const [u,v]=grid,points=g.attributes.position.array
      const xs=lathe||tube?Array.from({length:u},(_,i)=>i):stations(points,u,1,v,u)
      const ys=lathe?Array.from({length:Math.ceil((v+1)/2)},(_,i)=>Math.min(v-1,i*2)):stations(points,v,u,u,1)
      for(let j=1;j<ys.length;j++)for(let i=1;i<xs.length;i++){
        const a=base+xs[i-1]+ys[j-1]*u,b=a+xs[i]-xs[i-1]
        const c=a+(ys[j]-ys[j-1])*u,d=c+b-a
        if(lathe||tube)low.push(a,c,b,d,b,c)
        else low.push(a,b,d,a,d,c)
      }
    }
    base+=g.attributes.position.count
  }
  geometry.userData.low=low
}
function twoRanges(g,low){
  const first=g.index.array
  const both=new first.constructor(first.length+low.length)
  both.set(first)
  both.set(low,first.length)
  g.setIndex(new T.BufferAttribute(both,1))
  g.userData.near=first.length
  g.userData.distant=low.length
  g.setDrawRange(0,first.length)
  delete g.userData.low
}

export function lightBatch(name,m){
  const lampPanel=name==='Rival coachwork'||name==='Front bumper assembly'
  const b=batch(name,0,true),core=batch(name,0,true),glass=batch(name,0,true)
  const paint=new Set([m.deck,m.hatch,m.battleGate,m.ivory,m.arch,m.windows,...m.side,m.bumper])
  const keep=new Set([...paint,m.head,m.spot,m.beam,m.fog,m.tail,m.brake,m.indicator,m.reverse,m.amber,m.garnet,m.pipe,m.helmet,
    m.plate,m.grille,m.tire,m.carcass,m.rim,m.stripe,m.rubber,m.slats,m.red,m.visor,m.band,m.mould,m.handle,m.bezel,m.edge])
  const solid=mat=>mat===m.windows?glass:keep.has(mat)?core:b
  return {
    compact:true,
    onDoor:(i,emit)=>core.onDoor(i,()=>b.onDoor(i,()=>glass.onDoor(i,emit))),
    add:(mat,g,...args)=>solid(mat).add(mat,g,...args),
    grid(mat,u,v,...args){
      // The reverse face of the roof closes the rival cabin. A separate
      // low-resolution liner would bridge creases and clip the paint.
      if(mat===m.lining||mat.transparent&&mat!==m.windows)return
      // Closed lamp and grille extrusions need all four corners. Thin
      // those loops at their source, keeping points at the tangencies.
      const loop=lampPanel&&Array.isArray(u?.[0])&&u[0][0]===u.at(-1)[0]&&u[0][1]===u.at(-1)[1]
      const ring=lampPanel&&Array.isArray(u)&&Math.min(u[0],u.at(-1))===0&&Math.max(u[0],u.at(-1))===Math.PI*2
      const n=paint.has(mat)?16:mat===m.head?12:9
      if(mat.name?.endsWith(' script')&&mat.map){
        const [x,y,w,h]=mat.tile=mat.name==='SPORT script'?sport:maker
        m.mat.map.image.getContext('2d').drawImage(mat.map.image,x,y,w,h)
        mat.map.dispose()
        mat.dispose()
      }
      const layer=mat===m.trim?core:solid(mat)
      layer.grid(mat,loop&&u.length<=64?u:samples(u,ring?20:n),samples(v,n),...args)
    },
    box(mat,p,sz,bevel,rotation){
      const size=Math.max(...sz)
      if(size<.032)return
      const layer=size>.123?core:solid(mat)
      layer.box(mat,p,sz,(size>.23&&bevel>.014||size>.13&&bevel>=.02&&(mat===m.chrome||mat===m.rubber))?bevel:0,rotation)
    },
    rod(mat,a,d,r){
      if(r<=.004)return
      const layer=r>=.012||r>=.007&&Math.hypot(a[0]-d[0],a[1]-d[1],a[2]-d[2])>.25?core:b
      layer.rod(mat,a,d,r,5)
    },
    line(mat,path,r=.004,n,segments=path.length+1,loop){
      if(r<.0034&&mat!==m.seals)return
      const layer=r>=.012||mat===m.red?core:b
      layer.line(mat,path,r,4,Math.min(loop?27:16,segments),loop)
    },
    cyl(mat,p,r,h,axis,n=16,r2=r){
      if(r>=.012)(r>=.036?core:solid(mat)).cyl(mat,p,r,h,axis,Math.min(16,n),r2)
    },
    blob(mat,p,r,rot){
      const size=Math.max(...r)
      if(size>.03)(size>.08?core:b).blob(mat,p,r,rot,8)
    },
    form(fn){core.form(fn);b.form(fn);glass.form(fn)},
    finish(){
      const layers=[core.finish(sparse),b.finish(),glass.finish((g,parts)=>{
        sparse(g,parts)
        labelPanes(g,parts,m.estate)
      })]
      const out=new T.Group()
      out.name=name
      const sheets=[],low=[],doors=[]
      let base=0
      for(const group of layers)for(const obj of [...group.children]){
        const g=obj.geometry
        if(obj.material===m.windows){
          twoRanges(g,g.userData.low)
          out.add(obj)
          continue
        }
        sheets.push(packed(g,obj.material,group===layers[1],m))
        for(const span of g.userData.doors||[])doors.push({...span,start:span.start+base})
        if(g.userData.low)for(const index of g.userData.low)low.push(base+index)
        base+=g.attributes.position.count
      }
      if(sheets.length){
        const g=mergeGeometries(sheets)
        if(doors.length)g.userData.doors=doors
        for(const sheet of sheets)sheet.dispose()
        twoRanges(g,low)
        const mesh=new T.Mesh(g,m.mat)
        mesh.name=name+' skin'
        mesh.castShadow=mesh.receiveShadow=true
        out.add(mesh)
      }
      return out
    }
  }
}
