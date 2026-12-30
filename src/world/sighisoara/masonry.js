import * as T from 'three'
import {scanStack} from '../../surfaceFiles.js'
import {receiveLamps} from '../lamps.js'
import {reflectionLayer} from '../probe.js'
import {waterLayer} from '../wetMirror.js'
import {winterScans,snowGLSL} from '../winter/snowLook.js'
import {grainMap} from '../grainMap.js'
import {lampLight,streetUniforms} from './streetLight.js'
import {towerMinutes} from './towerClock.js'

// One batch and one material for everything the town is built of. A face
// carries its finish, tint, height above the ground, decay, snow cover and
// lamplight. Glazing, doors and shutters are drawn in the shader, in metres,
// so a window keeps crisp bars nearby and a soft tone across the valley.
export const finish={plaster:0,scales:1,tiles:2,rubble:3,brick:4,planks:5,gate:6,smooth:7,ice:8,snow:9,
  casement:10,panes:11,shop:12,door:13,shutter:14,loft:15,plain:16,glass:17,facade:18,glazed:19,metal:20,dial:21,flame:22,quilt:23,
  // Only in the dry material of the hillclimbs.
  concrete:24,sheet:25,steel:26,shingle:27,ashlar:28}
const colour=['/ground/white_plaster_rough_01_diff.ktx2','/ground/beaver_tail_tiles_diff.ktx2','/ground/clay_roof_tiles_03_diff.ktx2',
  '/ground/old_stone_wall_diff.ktx2','/ground/handmade_brick_diff.ktx2','/ground/weathered_brown_planks_diff.ktx2','/ground/wooden_gate_diff.ktx2']
const relief=['/ground/white_plaster_rough_01_relief.ktx2','/ground/beaver_tail_tiles_relief.ktx2','/ground/clay_roof_tiles_03_relief.ktx2',
  '/ground/old_stone_wall_relief.ktx2','/ground/handmade_brick_relief.ktx2','/ground/weathered_brown_planks_relief.ktx2','/ground/wooden_gate_relief.ktx2']

const byte=x=>x<0?0:x>1?255:Math.round(255*x)
// Heights run from 4 m below the street to 16 m above it.
const level=h=>byte((h+4)/20)
const tones=new Map()
export function tone(hex){
  if(typeof hex!=='number')return hex
  if(!tones.has(hex)){
    const c=new T.Color(hex)
    tones.set(hex,[c.r,c.g,c.b])
  }
  return tones.get(hex)
}
export const shade=(hex,k)=>tone(hex).map(v=>Math.min(1,v*k))

const wintry=kind=>kind===finish.ice||kind===finish.snow||kind===finish.quilt

export class Masonry{
  constructor(w,{cell=96,range=1500,always=false,mirror=150,shadow=true,dry=false}={}){
    // Dry buildings leave out the snow, the ice and the quilts on the roofs.
    Object.assign(this,{w,cell,range,always,mirror,shadow,dry})
    this.chunks=new Map()
    this.faces=0
  }
  chunk(x,z){
    const k=Math.floor(x/this.cell)*4096+Math.floor(z/this.cell)
    if(!this.chunks.has(k))this.chunks.set(k,{pos:[],norm:[],skin:[],paint:[],wear:[],idx:[]})
    return this.chunks.get(k)
  }
  // A flat convex face. The points run round it either way: the normal
  // tells which side is seen. Skin coordinates come as one pair a point.
  face(points,normal,skin,kind,tint,{h,decay=0,snow=0,glow=1,at}={}){
    const n=points.length
    if(n<3||this.dry&&wintry(kind))return
    const [a,b]=points,c=points[n-1]
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2]
    const turn=(uy*vz-uz*vy)*normal[0]+(uz*vx-ux*vz)*normal[1]+(ux*vy-uy*vx)*normal[2]
    const o=at?this.chunk(at[0],at[1]):this.chunk(a[0],a[2]),base=o.pos.length/3,[r,g,l]=tone(tint)
    for(let i=0;i<n;i++){
      const p=points[i],s=skin[i]
      o.pos.push(p[0],p[1],p[2])
      o.norm.push(normal[0],normal[1],normal[2],0)
      o.skin.push(s[0],s[1])
      o.paint.push(byte(r),byte(g),byte(l),kind)
      const up=typeof h==='function'?h(p):Array.isArray(h)?h[i]:h??0
      o.wear.push(level(up),byte(decay),byte(snow),byte(Array.isArray(glow)?glow[i]:glow))
    }
    for(let i=1;i<n-1;i++){
      if(turn>=0)o.idx.push(base,base+i,base+i+1)
      else o.idx.push(base,base+i+1,base+i)
    }
    this.faces+=n-2
  }
  // Glazing and doors measure from their lower left corner and keep their
  // own size in place of the height and the decay.
  joinery(points,normal,kind,tint,width,height,seed=0,glow=0,at){
    const o=at?this.chunk(at[0],at[1]):this.chunk(points[0][0],points[0][2]),base=o.pos.length/3,[r,g,l]=tone(tint)
    const uv=[[0,0],[width,0],[width,height],[0,height]]
    for(let i=0;i<4;i++){
      const p=points[i]
      o.pos.push(p[0],p[1],p[2]);o.norm.push(normal[0],normal[1],normal[2],0)
      o.skin.push(uv[i][0],uv[i][1])
      o.paint.push(byte(r),byte(g),byte(l),kind)
      o.wear.push(byte(width/8),byte(height/8),byte(seed),byte(glow))
    }
    const [a,b,,c]=points
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2]
    const turn=(uy*vz-uz*vy)*normal[0]+(uz*vx-ux*vz)*normal[1]+(ux*vy-uy*vx)*normal[2]
    if(turn>=0)o.idx.push(base,base+1,base+2,base,base+2,base+3)
    else o.idx.push(base,base+2,base+1,base,base+3,base+2)
    this.faces+=2
  }
  // A curved sheet through a grid of points, seen from the side that facing
  // points to. Used for snow on the roofs, onion domes and vaults.
  sheet(rows,facing,kind,tint,{h=4,decay=0,snow=0,glow=1,at,skin,closed=false}={}){
    if(this.dry&&wintry(kind))return
    const m=rows.length,n=rows[0].length,first=rows[0][0]
    const o=at?this.chunk(at[0],at[1]):this.chunk(first[0],first[2]),base=o.pos.length/3,[r,g,l]=tone(tint)
    for(let i=0;i<m;i++)for(let j=0;j<n;j++){
      const p=rows[i][j],a=rows[Math.max(0,i-1)][j],b=rows[Math.min(m-1,i+1)][j]
      const c=rows[i][j?j-1:closed?n-2:0],d=rows[i][j<n-1?j+1:closed?1:n-1]
      const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=d[0]-c[0],vy=d[1]-c[1],vz=d[2]-c[2]
      let x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx
      const out=typeof facing==='function'?facing(p):facing,length=Math.hypot(x,y,z)
      if(length<1e-9)[x,y,z]=out
      else{
        const k=(x*out[0]+y*out[1]+z*out[2]<0?-1:1)/length
        x*=k;y*=k;z*=k
      }
      const s=skin?skin(i,j,p):[p[0],p[2]]
      o.pos.push(p[0],p[1],p[2]);o.norm.push(x,y,z,0);o.skin.push(s[0],s[1])
      o.paint.push(byte(r),byte(g),byte(l),kind)
      o.wear.push(level(typeof h==='function'?h(p):h),byte(decay),byte(typeof snow==='function'?snow(i,j):snow),byte(glow))
    }
    for(let i=0;i<m-1;i++)for(let j=0;j<n-1;j++){
      const a=base+i*n+j,b=a+1,c=a+n,d=c+1
      for(const [u,v,q] of [[a,b,d],[a,d,c]]){
        const P=k=>[o.pos[3*k],o.pos[3*k+1],o.pos[3*k+2]],[p0,p1,p2]=[P(u),P(v),P(q)]
        const ux=p1[0]-p0[0],uy=p1[1]-p0[1],uz=p1[2]-p0[2],vx=p2[0]-p0[0],vy=p2[1]-p0[1],vz=p2[2]-p0[2]
        const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx
        if(x*x+y*y+z*z<1e-12)continue
        const nx=o.norm[4*u]+o.norm[4*v]+o.norm[4*q],ny=o.norm[4*u+1]+o.norm[4*v+1]+o.norm[4*q+1],nz=o.norm[4*u+2]+o.norm[4*v+2]+o.norm[4*q+2]
        if(x*nx+y*ny+z*nz>=0)o.idx.push(u,v,q)
        else o.idx.push(u,q,v)
        this.faces++
      }
    }
  }
  // A block with its lower face centred on p. Heading as in Details: x runs
  // along (cos,sin), depth along (-sin,cos).
  block(p,width,height,depth,heading,kind,tint,o={}){
    const c=Math.cos(heading),s=Math.sin(heading),a=width/2,b=depth/2
    const at=(x,y,z)=>[p[0]+c*x-s*z,p[1]+y,p[2]+s*x+c*z]
    const snow=o.snow??0,side={...o,snow:0},k=o.seed??0
    const wall=(x0,z0,x1,z1,nx,nz,length)=>this.face([at(x0,0,z0),at(x1,0,z1),at(x1,height,z1),at(x0,height,z0)],
      [c*nx-s*nz,0,s*nx+c*nz],[[k,p[1]],[k+length,p[1]],[k+length,p[1]+height],[k,p[1]+height]],kind,tint,side)
    wall(-a,-b,a,-b,0,-1,width);wall(a,b,-a,b,0,1,width)
    wall(a,-b,a,b,1,0,depth);wall(-a,b,-a,-b,-1,0,depth)
    this.face([at(-a,height,-b),at(a,height,-b),at(a,height,b),at(-a,height,b)],[0,1,0],
      [[k,0],[k+width,0],[k+width,depth],[k,depth]],o.top??kind,o.cap??tint,{...o,snow})
    if(o.under)this.face([at(-a,0,-b),at(a,0,-b),at(a,0,b),at(-a,0,b)],[0,-1,0],
      [[k,0],[k+width,0],[k+width,depth],[k,depth]],kind,shade(tint,.6),side)
  }
  // Timber between two points.
  beam(a,b,width,height,kind,tint,o={}){
    const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d)||1,f=d.map(v=>v/l)
    let x=[f[2],0,-f[0]],n=Math.hypot(x[0],x[2])
    if(n<.01){x=[1,0,0];n=1}
    x=x.map(v=>v/n)
    const y=[f[1]*x[2]-f[2]*x[1],f[2]*x[0]-f[0]*x[2],f[0]*x[1]-f[1]*x[0]]
    const at=(p,i,j)=>[p[0]+x[0]*width*i/2+y[0]*height*j/2,p[1]+x[1]*width*i/2+y[1]*height*j/2,p[2]+x[2]*width*i/2+y[2]*height*j/2]
    const k=o.seed??0
    const side=(i0,j0,i1,j1,nrm,w)=>this.face([at(a,i0,j0),at(b,i0,j0),at(b,i1,j1),at(a,i1,j1)],nrm,
      [[k,0],[k+l,0],[k+l,w],[k,w]],kind,tint,{...o,snow:nrm[1]>.7?o.snow??0:0})
    const flip=y[1]<0?-1:1,up=y.map(v=>v*flip)
    side(-1,flip,1,flip,up,width);side(-1,-flip,1,-flip,up.map(v=>-v),width)
    side(1,-1,1,1,x,height);side(-1,-1,-1,1,x.map(v=>-v),height)
    const cap=(p,s)=>this.face([at(p,-1,-1),at(p,1,-1),at(p,1,1),at(p,-1,1)],f.map(v=>v*s),[[0,0],[width,0],[width,height],[0,height]],kind,tint,{...o,snow:0})
    cap(a,-1);cap(b,1)
  }
  *finish(material,name){
    const meshes=[]
    for(const o of this.chunks.values()){
      if(!o.idx.length)continue
      yield
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(o.pos,3))
      const norm=new Int8Array(o.norm.length)
      for(let i=0;i<norm.length;i++)norm[i]=Math.round(127*o.norm[i])
      g.setAttribute('normal',new T.BufferAttribute(norm,4,true))
      g.setAttribute('uv',new T.Float32BufferAttribute(o.skin,2))
      g.setAttribute('paint',new T.BufferAttribute(new Uint8Array(o.paint),4,false))
      g.setAttribute('wear',new T.BufferAttribute(new Uint8Array(o.wear),4,true))
      g.setIndex(o.idx)
      g.computeBoundingSphere()
      const mesh=new T.Mesh(g,material)
      mesh.name=name
      mesh.castShadow=this.shadow
      mesh.receiveShadow=true
      mesh.userData.obstacle=true
      mesh.layers.enable(waterLayer)
      if(this.mirror>150)mesh.layers.enable(reflectionLayer)
      this.w.put(mesh,this.range,this.always,this.mirror)
      meshes.push(mesh)
    }
    this.chunks.clear()
    return meshes
  }
}

const declarations=/*glsl*/`
  uniform highp sampler2DArray walls,wallReliefs;
  uniform float towerTime;
  varying vec2 vSkin;
  varying vec4 vPaint,vWear;
  // The share of a pixel, centred on x and 2h wide, between a and b.
  float band(float x,float a,float b,float h){return clamp((min(x+h,b)-max(x-h,a))/(2.*h),0.,1.);}
  float hash(vec2 p){return fract(sin(dot(p,vec2(41.7,289.3)))*7451.31);}
  // The share of the tiles that shows through snow of a given thickness.
  // Their raised lower ends come through first, so each row draws a broken
  // dark line. Rows finer than the pixels settle to their average tone.
  float bareRows(float height,float thick,float pixel){
    float part=.38*(1.-smoothstep(.08,1.22,thick)),edge=.975-.9*part;
    return mix(smoothstep(edge-.06,edge+.06,height),part,smoothstep(.022,.068,pixel))*smoothstep(.045,.12,part);
  }
`
const surface=/*glsl*/`
  vec3 place=cameraPosition-vViewPosition*mat3(viewMatrix);
  vec3 outward=inverseTransformDirection(normalize(vNormal),viewMatrix);
  float away=length(vViewPosition);
  float close=1.-smoothstep(14.,75.,away);
  float kind=floor(vPaint.a+.5);
  vec3 tint=vPaint.rgb/255.;
  bool rows=kind>17.5&&kind<18.5;
  vec2 uv=vSkin,gx=dFdx(uv),gy=dFdy(uv);
  // The scans hang the right way up: their first row is the top.
  vec2 im=vec2(uv.x,-uv.y),ix=vec2(gx.x,-gx.y),iy=vec2(gy.x,-gy.y);
  vec2 lean=vec2(0.),drift=vec2(0.);
  // Paint on lime fades towards the grey of the plaster.
  if(kind<.5||kind>6.5&&kind<7.5||rows)tint=mix(vec3(dot(tint,vec3(.3,.59,.11))),tint,.80)*1.06;
  vec3 skin=tint,lamp=vec3(0.);
  float rough=.9,gloss=0.,white=0.,pitched=0.,rise=vWear.x*20.-4.;
  #define wall(k,l) textureGrad(walls,vec3(im*(k),l),ix*(k),iy*(k)).rgb
  #define wallRelief(k,l) textureGrad(wallReliefs,vec3(im*(k),l),ix*(k),iy*(k)).rgb
  vec4 wide=texture2D(grain,uv*vec2(.041,.047)+.13);
  vec4 fine=texture2D(grain,uv*.27+.4);
  if(kind<9.5||kind>17.5){
    float decay=rows?.12+.4*fract(vWear.y*5.3):vWear.y,snow=rows?0.:vWear.z;
    vec3 bed=vec3(.5,.5,.5);
    if(kind<.5||kind>6.5&&kind<7.5||rows){
      // Lime plaster: patched, streaked by rain, damp near the ground, and
      // on some houses fallen away from the bricks.
      vec3 scan=wall(.52,0.);
      bed=wallRelief(.52,0.);
      float light=dot(scan,vec3(.3,.59,.11))/.128;
      float old=kind>6.5&&!rows?.25:1.;
      skin=tint*mix(1.,light,.52*old)*(.87+.26*mix(.5,wide.r,old));
      float streak=texture2D(grain,vec2(uv.x*.37,uv.y*.026)+.7).b;
      skin*=1.-(.05+.3*decay)*old*smoothstep(.5,.85,streak)*(.4+.6*fine.g);
      float splash=1.-smoothstep(.06,.55+.9*fine.g+.5*decay,rise);
      skin=mix(skin,skin*vec3(.60,.565,.52),splash*(.38+.5*decay)*old);
      float gone=decay*.9-.60+.62*(wide.g-.5)+.42*(fine.g-.5)+.09*(fine.b-.5)+.13*splash;
      float edge=mix(.09,.012,close);
      float open=smoothstep(-edge,edge,gone)*step(kind,.5);
      if(open>0.){
        // Old brick is pale and dusty, with lime left in its joints.
        vec3 brick=wall(.5,4.),laid=wallRelief(.5,4.);
        brick=mix(vec3(dot(brick,vec3(.3,.59,.11))),brick,.62)*2.1+.045*tint;
        skin=mix(skin*mix(1.,.62,smoothstep(-.03,.0,gone)),brick,open);
        bed=mix(bed,laid,open);
      }
      lean=(bed.xy-.5)*mix(.9,2.,open)*close*(old<.5?.4:1.);
      if(rows){
        // Houses away from the road wear whole rows of windows. Past the
        // size of a pixel they settle to their average tone.
        float seed=vWear.y,storey=vWear.z*8.,axis=vWear.w*8.;
        vec2 px=max(fwidth(uv)*.5,vec2(.0005)),cell=floor(uv/vec2(axis,storey));
        vec2 p=vec2(mod(uv.x,axis)-axis*.5,mod(uv.y,storey));
        float wing=.44+.12*fract(seed*3.1),low=.92,high=low+min(storey-1.35,1.32+.62*fract(seed*7.7));
        float hole=band(p.x,-wing,wing,px.x)*band(p.y,low,high,px.y);
        float ring=band(p.x,-wing-.13,wing+.13,px.x)*band(p.y,low-.13,high+.14,px.y)-hole;
        float bar=hole*max(1.-band(p.x,-wing+.055,-.035,px.x)-band(p.x,.035,wing-.055,px.x),
          max(1.-band(p.y,low+.055,high-.055,px.y),band(p.y,mix(low,high,.66)-.04,mix(low,high,.66)+.04,px.y)));
        float far=smoothstep(.35,.8,max(px.x*2./axis,px.y*2./storey)),above=step(0.,uv.y);
        hole=mix(hole,.24,far)*above;ring=mix(ring,.1,far)*above;bar=mix(clamp(bar,0.,1.),.07,far)*above;
        float who=hash(cell+floor(seed*255.)*vec2(.31,.17)),lit=step(who,.27);
        vec3 framed=fract(seed*11.)<.62?vec3(.62,.60,.55):vec3(.16,.085,.045);
        skin=mix(skin,mix(tint,vec3(.72,.70,.64),.55)*(.8+.2*wide.r),clamp(ring,0.,1.)*.85);
        float pane=clamp(hole-bar,0.,1.);
        skin=mix(skin,framed,clamp(bar,0.,1.));
        skin=mix(skin,mix(vec3(.013,.016,.019),vec3(.11,.105,.10),step(.55,fract(who*9.1))*.8),pane);
        lamp=mix(vec3(1.,.55,.21),vec3(1.,.72,.42),fract(who*31.))*pane*mix(lit,.27,far)*.62*(.6+.5*fract(who*17.));
        lean*=1.-pane;
        gloss=pane;rough=mix(rough,.08,pane);
      }
    }else if(kind<2.5||kind>18.5&&kind<19.5){
      // Clay tiles, and the snow that has not slid off them yet.
      bool glazed=kind>18.5;
      float sheetOf=glazed?1.:kind;
      vec2 k=sheetOf<1.5?vec2(.3968,.431):vec2(.4167,.3788);
      skin=wall(k,sheetOf)*tint*(.76+.5*wide.r)*1.22;
      bed=wallRelief(k,sheetOf);
      if(glazed){
        // Glazed tiles laid in diamonds of green, yellow and ox-blood.
        vec2 tile=floor(vec2(im.x*k.x*14.+.5*mod(floor(im.y*k.y*16.),2.),im.y*k.y*16.));
        vec2 rhomb=abs(fract(vec2(tile.x/9.,tile.y/14.))-.5);
        float ring=rhomb.x+rhomb.y,pick=hash(tile);
        vec3 glaze=ring<.13?vec3(.33,.055,.03):ring<.27?vec3(.46,.33,.07):ring<.5?vec3(.055,.15,.06):ring<.66?vec3(.40,.17,.045):vec3(.10,.17,.075);
        glaze=mix(glaze,vec3(.19,.085,.045),step(.8,pick)*.8);
        float seen=1.-smoothstep(60.,190.,away);
        skin=mix(skin,mix(vec3(.16,.13,.055),glaze,.45+.55*seen)*(.55+.9*dot(skin,vec3(.4,.4,.2))/.16*.5),.86);
        gloss=.55;
      }
      lean=(bed.xy-.5)*2.1*close;
      vec4 patches=texture2D(grain,uv*vec2(.031,.052)+wide.gb*.05);
      float thick=snow*1.5-.5+.66*(patches.r-.5)*step(.02,snow)+.30*(fine.r-.5);
      // Wind strips the ridge, which draws a roof against a pale sky.
      thick-=exp(-vWear.w*20./.3)*(.3+1.1*fine.g);
      float lie=thick-.30*(bed.b-.45)*close*step(snow,.97);
      float soft=mix(.24,.075,close);
      white=smoothstep(-soft,soft,lie)*step(.02,snow);
      if(!glazed&&white>0.){
        white*=1.-.92*bareRows(bed.b,thick+.5*(fine.g-.5),length(vec2(ix.y,iy.y)));
        pitched=1.-.045*(1.-smoothstep(.5,.95,bed.b))*close;
      }
      skin*=1.-.46*smoothstep(-.34,-.02,lie)*step(.02,snow);
      rough=mix(glazed?.42:.86,.62,smoothstep(-.4,0.,lie)*step(.02,snow));
      snow=0.;
    }else if(kind<3.5){
      vec3 scan=wall(.42,3.);
      bed=wallRelief(.42,3.);
      scan=mix(vec3(dot(scan,vec3(.3,.59,.11))),scan,.62)*1.85;
      skin=scan*tint*(.72+.52*wide.r)*(1.-.34*(1.-smoothstep(.1,1.3+fine.g,rise)));
      lean=(bed.xy-.5)*2.5*close;
      // Old limewash clings to the stones and has worn off the proud ones.
      if(decay>.01){
        float coat=smoothstep(-.16,.2,decay-.5+.75*(wide.g-.5)+.4*(fine.g-.5)-.34*(bed.b-.5));
        vec3 lime=wall(.52,0.);
        skin=mix(skin,tint*dot(lime,vec3(.3,.59,.11))/.128*.62*(.8+.4*wide.r),coat*.93);
        lean=mix(lean,(wallRelief(.52,0.).xy-.5)*1.1*close,coat*.8);
      }
    }else if(kind<4.5){
      skin=wall(.5,4.);
      skin=mix(vec3(dot(skin,vec3(.3,.59,.11))),skin,.58)*3.1*tint*(.7+.6*wide.r);
      bed=wallRelief(.5,4.);
      lean=(bed.xy-.5)*2.*close;
    }else if(kind<5.5){
      // Timber goes grey in the weather. The tint is its average colour.
      skin=wall(vec2(.55,.62),5.);
      skin=mix(vec3(dot(skin,vec3(.3,.59,.11))),skin,.6)*tint*(.75+.5*wide.r)*5.6;
      bed=wallRelief(vec2(.55,.62),5.);
      lean=(bed.xy-.5)*1.7*close;
    }else if(kind<6.5){
      skin=wall(vec2(.45,.43),6.);
      skin=mix(vec3(dot(skin,vec3(.3,.59,.11))),skin,.55)*tint*(.8+.4*wide.r)*11.;
      bed=wallRelief(vec2(.45,.43),6.);
      lean=(bed.xy-.5)*1.6*close;rough=.7;
    }else if(kind<8.5){
      skin=vec3(.50,.58,.64);rough=.12;gloss=1.;
    }else if(kind>22.5){
      // The blanket on a near roof. The rows of tiles print through it.
      bed=decay<.5?wallRelief(vec2(.3968,.431),1.):wallRelief(vec2(.4167,.3788),2.);
      vec4 patches=texture2D(grain,uv*vec2(.031,.052)+wide.gb*.05);
      float thick=snow*1.5-.5+.66*(patches.r-.5)+.30*(fine.r-.5)+.5*(fine.g-.5);
      skin=tint*vec3(.085,.046,.032)*(.7+.6*wide.r);
      white=1.-.92*bareRows(bed.b,thick,length(vec2(ix.y,iy.y)));
      lean=(bed.xy-.5)*1.6*close;
      pitched=1.-.045*(1.-smoothstep(.5,.95,bed.b))*close;
      snow=0.;
    }else if(kind>21.5){
      // Lamp glass, seen against the dusk.
      skin=vec3(.32,.27,.2);rough=.2;lamp=vec3(1.,.56,.22)*(1.5+2.6*vWear.y);snow=0.;
    }else if(kind>20.5){
      // The painted dial of the tower clock with its gilded numerals.
      vec2 q=uv/1.42;
      float r=length(q),turn=atan(q.x,q.y)/6.2831853*12.,hour=floor(turn+.5),px=max(fwidth(r),.0015);
      float side=(turn-hour)*.5235988*r,at=mod(hour+11.,12.)+1.;
      float strokes=at<4.5?at:at<5.5?2.:at<8.5?at-4.:at<9.5?3.:at<10.5?2.:at-8.;
      float slant=(at>4.5&&at<5.5||at>9.5&&at<10.5)?(r-.77)*.42:0.;
      float gilt=0.;
      for(int i=0;i<5;i++)if(float(i)<strokes){
        float o=(float(i)-(strokes-1.)*.5)*.058+(i==0?-1.:i==1?1.:0.)*slant;
        gilt=max(gilt,band(side,o-.0125,o+.0125,px)*band(r,.655,.885,px));
      }
      gilt=max(gilt,band(r,.945,.975,px));gilt=max(gilt,band(r,.575,.597,px));
      float mark=fract(turn*5.+.5)-.5;
      gilt=max(gilt,band(mark,-.09,.09,max(fwidth(turn)*5.,.01))*band(r,.905,.945,px));
      float hourly=towerTime/720.*6.2831853,minutely=towerTime/60.*6.2831853;
      vec2 a=vec2(sin(hourly),cos(hourly)),b=vec2(sin(minutely),cos(minutely));
      float hand=0.;
      hand=max(hand,band(dot(q,vec2(a.y,-a.x)),-.034,.034,px)*band(dot(q,a),-.13,.54,px));
      hand=max(hand,band(dot(q,vec2(b.y,-b.x)),-.024,.024,px)*band(dot(q,b),-.17,.83,px));
      hand=max(hand,1.-smoothstep(.06,.06+px*2.,r));
      skin=mix(vec3(.036,.021,.016),vec3(.058,.030,.021),smoothstep(.55,.62,r))*(.8+.5*wide.r);
      skin=mix(skin,vec3(.52,.34,.105)*(.75+.5*fine.r),max(gilt*.92,hand));
      rough=mix(.62,.38,max(gilt,hand));gloss=max(gilt,hand)*.8;
    }else if(kind>19.5){
      // Sheet metal, dulled and streaked by a century of weather.
      float run=texture2D(grain,vec2(uv.x*.61,uv.y*.07)+.2).g;
      skin=tint*(.62+.5*wide.r+.35*(run-.5));
      rough=.44+.2*fine.r;gloss=.8;lean=(fine.gb-.5)*.09*close;
    }else{white=1.;snow=0.;}
    // Snow lies on every ledge that faces the sky.
    if(snow>0.)white=max(white,smoothstep(.55,.8,outward.y)*smoothstep(.28,.52,snow+.5*(fine.r-.5)));
  }else{
    vec2 size=vWear.xy*8.;
    float seed=vWear.z,glow=vWear.w,W=size.x,H=size.y;
    vec2 px=max(fwidth(uv)*.5,vec2(.0005));
    vec2 q=uv/size;
    float wood=0.,seam=0.,glass=1.;
    vec2 pane=vec2(0.);
    if(kind<11.5||kind>15.5&&kind<16.5){
      float frame=.055;
      wood=1.-band(uv.x,frame,W-frame,px.x)*band(uv.y,frame,H-frame,px.y);
      float post=kind>15.5?.05:.042;
      if(W>.72)wood=max(wood,band(uv.x,W*.5-post,W*.5+post,px.x));
      pane.x=step(W*.5,uv.x);
      if(kind<10.5){
        // Two tall leaves under a pair of top lights.
        float top=H*.69;
        wood=max(wood,band(uv.y,top-.045,top+.045,px.y));
        wood=max(wood,band(uv.y,top*.52-.012,top*.52+.012,px.y));
        pane.y=step(top,uv.y)+step(top*.52,uv.y);
      }else if(kind<11.5){
        for(int i=1;i<3;i++){
          float y=H*float(i)/3.;
          wood=max(wood,band(uv.y,y-.013,y+.013,px.y));
          pane.y+=step(y,uv.y);
        }
      }
      seam=max(band(uv.x,W*.5-.004,W*.5+.004,px.x),0.)*step(.72,W);
    }else if(kind<12.5){
      float n=max(1.,floor(W/1.25+.5)),cell=W/n,x=mod(uv.x,cell);
      wood=1.-band(x,.045,cell-.045,px.x)*band(uv.y,.09,H-.06,px.y);
      wood=max(wood,band(uv.y,H*.76-.03,H*.76+.03,px.y));
      pane=vec2(floor(uv.x/cell),step(H*.76,uv.y));
    }else if(kind<13.5){
      // A panelled door in one or two leaves.
      glass=0.;wood=1.;
      float n=W>1.35?2.:1.,cell=W/n,x=mod(uv.x,cell);
      float inX=band(x,.13,cell-.13,px.x);
      float field=inX*(band(uv.y,.2,H*.36,px.y)+band(uv.y,H*.36+.14,H*.70,px.y)+band(uv.y,H*.70+.14,H-.16,px.y));
      float ring=inX*(band(uv.y,.2,.235,px.y)+band(uv.y,H*.36-.03,H*.36,px.y)+band(uv.y,H*.70-.03,H*.70,px.y));
      seam=max(1.-band(x,.007,cell-.007,px.x),0.)+.45*ring;
      skin=mix(tint,wall(vec2(.62,.3),6.)*12.*tint,.55)*mix(1.,.78,field);
      lean.x=(band(x,.11,.14,px.x)-band(x,cell-.14,cell-.11,px.x))*.5*close;
    }else if(kind<14.5){
      glass=0.;wood=1.;
      float slat=fract(uv.y/.062),edge=1.-band(uv.x,.06,W-.06,px.x)*band(uv.y,.07,H-.07,px.y);
      float blur=1.-smoothstep(.009,.03,px.y);
      skin=tint*mix(1.,mix(.74,.45+.75*slat,blur),1.-edge);
      lean.y=(1.-edge)*.45*blur*close;
    }else if(kind<15.5){
      // A dark opening under the roof, with a few boards across it.
      glass=0.;wood=1.;
      float bars=band(fract(uv.x/.19),.12,.88,px.x/.19);
      skin=mix(vec3(.012,.011,.010),tint*.5,.55*bars*step(.35,seed));
    }else{
      wood=0.;
    }
    if(glass>.5){
      glass=1.-wood;
      vec2 id=pane+floor(seed*255.)*vec2(.37,.71)+floor(place.xz*.31);
      // Lace curtains in most rooms, drawn half way in others.
      float cloth=seed<.62?1.:seed<.8?1.-smoothstep(H*.52,H*.54,uv.y):smoothstep(.36,.42,abs(q.x-.5));
      if(kind>11.5&&kind<12.5)cloth=0.;
      float fold=.72+.28*sin(uv.x*47.+5.*sin(uv.x*13.+seed*40.));
      vec3 room=mix(vec3(.011,.013,.015),vec3(.17,.165,.155)*fold*(.6+.4*q.y),cloth*.86);
      float lampHeight=exp(-4.*dot(q-vec2(.5,.74),q-vec2(.5,.74)));
      vec3 warm=mix(vec3(1.,.52,.19),vec3(1.,.70,.40),fract(seed*7.3));
      lamp=warm*glow*glass*(mix(.26,.62,lampHeight)*mix(.55,fold,cloth)+.05);
      if(kind>16.5)lamp=vec3(1.,.55,.21)*glow*2.6;
      if(kind>11.5&&kind<12.5){
        // Behind the glass of a shop: a lit back wall, three shelves and
        // rows of goods. It moves against the frame as a room would.
        vec3 q0=-dFdx(vViewPosition)*mat3(viewMatrix),q1=-dFdy(vViewPosition)*mat3(viewMatrix);
        float turned=gx.x*gy.y-gx.y*gy.x<0.?-1.:1.;
        vec3 along=normalize((q0*gy.y-q1*gx.y)*turned),above=normalize((q1*gx.x-q0*gy.x)*turned),ray=normalize(place-cameraPosition);
        vec2 deep=uv+vec2(dot(ray,along),dot(ray,above))/max(.3,-dot(ray,outward))*.62;
        float fade=smoothstep(.022,.075,max(px.x,px.y)),side=floor(deep.x/.17),shelf=0.,stock=0.;
        vec3 ware=vec3(.4);
        if(W>1.3)for(int i=0;i<4;i++){
          float y=.30+.44*float(i),pick=hash(vec2(side,float(i))+id.y),tall=.09+.24*pick;
          shelf=max(shelf,band(deep.y,y-.028,y,px.y));
          float one=band(fract(deep.x/.17),.10+.1*pick,.93,px.x/.17)*band(deep.y,y,y+tall,px.y)*step(.14,pick);
          vec3 hue=.5+.5*cos(6.2831853*(fract(pick*17.3)+vec3(0.,.33,.67)));
          ware=mix(ware,mix(vec3(.62),hue,.5)*(.35+.6*fract(pick*7.7)),one);
          stock=max(stock,one);
        }
        vec3 back=vec3(.86,.68,.46)*(.50+.50*smoothstep(0.,H,uv.y));
        back=mix(back,ware,stock*.86);
        back=mix(back,vec3(.30,.19,.10),shelf);
        back=mix(back,vec3(.56,.43,.29),fade*step(1.3,W));
        // Posters and a drawn blind keep a few of them from looking alike.
        lamp=back*vec3(1.,.82,.58)*glow*glass*.92;
      }
      skin=mix(room,tint*(.80+.3*fine.r),wood);
      // The frame stands proud of the glass and shades its edge.
      float shadeTop=0.;
      gloss=glass;
      rough=mix(.62,.045,glass);
      lean+=(vec2(hash(id),hash(id+3.7))-.5)*.05*glass+(fine.gb-.5)*.03*glass;
    }else rough=.66;
    skin*=1.-.72*clamp(seam,0.,1.);
    // Depth of the reveal: the top and one side of the opening lie in shade.
    float reveal=smoothstep(0.,.16,H-uv.y)*(.72+.28*smoothstep(0.,.12,min(uv.x,W-uv.x)));
    skin*=mix(.42,1.,reveal);
  }
  if(white>0.){
    vec3 fallen=freshSnow(place.xz+outward.xz*place.y*.7,away,drift);
    // A roof faces less of the sky than a field does.
    if(pitched>0.)fallen*=pitched*mix(vec3(1.),vec3(.865,.89,.925),1.-smoothstep(.74,.97,outward.y));
    skin=mix(skin,fallen,white);
    lean*=1.-white*(pitched>0.?.8:1.);
    rough=mix(rough,.92,white);
    gloss*=1.-white;
  }
  // Shade gathers under the eaves and where a wall meets the ground.
  float nook=1.;
  if(kind<9.5||kind>17.5)nook=(1.-.46*(kind>.5&&kind<2.5?0.:exp(-vWear.w*20./.5)))*(1.-.30*exp(-max(rise,0.)*2.4)*(1.-smoothstep(.3,.8,outward.y)));
  diffuseColor.rgb=skin;
`
const normals=/*glsl*/`
  vec3 upright=outward;
  if(abs(lean.x)+abs(lean.y)>0.){
    vec3 q0=-dFdx(vViewPosition)*mat3(viewMatrix),q1=-dFdy(vViewPosition)*mat3(viewMatrix);
    float det=gx.x*gy.y-gx.y*gy.x;
    float s=det<0.?-1.:1.;
    vec3 along=(q0*gy.y-q1*gx.y)*s,above=(q1*gx.x-q0*gy.x)*s;
    upright+=lean.x*along/max(length(along),1e-9)+lean.y*above/max(length(above),1e-9);
  }
  upright.xz+=drift*white;
  normal=normalize(mat3(viewMatrix)*upright);
`
// The same surfaces on a dry day: no snow, no lamplight, and five more of
// them for the buildings beside the hillclimbs.
function swap(text,from,to){
  if(!text.includes(from))throw Error('Town surface changed: '+from)
  return text.replace(from,to)
}
const dryGLSL=/*glsl*/`
  uniform sampler2D grain;
  float line(float x,float half_,float px){return 1.-smoothstep(half_,half_+px,abs(x));}
`
const drySurface=[
  ['snow=rows?0.:vWear.z;','snow=0.;'],
  ['vec3 fallen=freshSnow(place.xz+outward.xz*place.y*.7,away,drift);','vec3 fallen=skin;'],
  ['  diffuseColor.rgb=skin;','  lamp=vec3(0.);\n  diffuseColor.rgb=skin;'],
  // A second, larger print of the limewash and long rain marks, so that a
  // tall sunlit wall does not show the edges of one scan in rows.
  ['        skin=mix(skin,tint*dot(lime,vec3(.3,.59,.11))/.128*.62*(.8+.4*wide.r),coat*.93);',`        vec2 turned=mat2(.94,.34,-.34,.94)*uv;
        float washed=mix(dot(lime,vec3(.3,.59,.11)),dot(textureGrad(walls,vec3(turned.x*.171,-turned.y*.171,0.),ix*.171,iy*.171).rgb,vec3(.3,.59,.11)),.62);
        float runs=texture2D(grain,vec2(uv.x*.21,uv.y*.013)+.4).b,cloud=texture2D(grain,uv*.017+.2).g;
        washed=mix(washed,.128,.25)*(.86+.30*cloud)*(1.-.20*smoothstep(.46,.86,runs));
        skin=mix(skin,tint*washed/.128*.62*(.8+.4*wide.r),coat*.93);`],
  ['if(kind<.5||kind>6.5&&kind<7.5||rows){\n      // Lime plaster',`vec2 px=max(fwidth(uv),vec2(.0005));
    if(kind>23.5&&kind<24.5){
      // Concrete cast in lifts between boards, streaked by rain.
      vec3 scan=wall(.33,0.);
      bed=wallRelief(.33,0.);
      float lift=uv.y/1.3,row=floor(lift),each=hash(vec2(row,floor(uv.x/2.9)+3.));
      float joint=line((fract(lift)-.5)*1.3+.65*sign(.5-fract(lift)),.008,px.y)*close;
      float board=texture2D(grain,vec2(uv.x*.013+row*.37,uv.y*.83)).g;
      float run=texture2D(grain,vec2(uv.x*.29,uv.y*.017)+.7).b,run2=texture2D(grain,vec2(uv.x*1.3,uv.y*.05)+.2).b;
      skin=tint*mix(1.,dot(scan,vec3(.3,.59,.11))/.128,.38)*(.74+.42*wide.r)*(.93+.12*each)*(.94+.12*board);
      skin*=1.-(.16+.5*decay)*smoothstep(.48,.86,.65*run+.35*run2);
      skin=mix(skin,skin*vec3(1.16,1.02,.80),.5*smoothstep(.55,.85,fine.b)*decay);
      skin*=1.-.45*joint;
      lean=(bed.xy-.5)*1.1*close;
    }else if(kind>24.5&&kind<25.5){
      // Sheet metal with standing seams up the slope and laps across it.
      float seam=(fract(uv.x/.56)-.5)*.56,strip=floor(uv.x/.56),lap=fract(uv.y/1.9+hash(vec2(strip,4.))*.6);
      float bright=hash(vec2(strip,floor(uv.y/1.9+hash(vec2(strip,4.))*.6)));
      skin=tint*(.66+.4*wide.r)*(.86+.24*bright);
      float run=texture2D(grain,vec2(uv.x*.7,uv.y*.045)+.3).g;
      skin=mix(skin,vec3(.105,.048,.024)*(.6+.9*fine.r),decay*smoothstep(.50,.80,.6*run+.4*fine.g));
      float soft=1.-smoothstep(.02,.14,px.x);
      skin*=1.-.42*line(seam-.018,.008,px.x)*soft;skin*=1.+.35*line(seam+.012,.006,px.x)*soft;
      skin*=1.-.35*line((lap-.5)*1.9,.006,px.y)*(1.-smoothstep(.02,.2,px.y));
      lean.x=(line(seam-.014,.010,px.x)-line(seam+.014,.010,px.x))*.55*soft;
      rough=.50+.25*fine.r;gloss=.55*(1.-decay*.5);
    }else if(kind>25.5&&kind<26.5){
      // Painted steel plates: chalked by the sun, rust under the joints.
      float course=uv.y/2.2,plate=floor(course),post=uv.x/1.7+.5*mod(plate,2.);
      float jointY=line((fract(course)-.5)*2.2+1.1*sign(.5-fract(course)),.010,px.y),jointX=line((fract(post)-.5)*1.7+.85*sign(.5-fract(post)),.008,px.x);
      float seen=1.-smoothstep(.03,.2,px.y);
      float run=texture2D(grain,vec2(uv.x*.83,uv.y*.05)+.1).b;
      skin=mix(vec3(dot(tint,vec3(.3,.59,.11))),tint,.9)*(.78+.36*wide.r)*(.93+.12*hash(vec2(plate,floor(post))));
      skin=mix(skin,vec3(.12,.058,.03),(.1+.75*decay)*smoothstep(.60,.90,.6*run+.4*fine.g));
      skin*=1.-.4*max(jointY,jointX*.7)*seen;
      rough=.52+.2*fine.r;gloss=.35;
    }else if(kind>26.5&&kind<27.5){
      // Small shingles, patched over the years with whatever was at hand.
      float row=floor(uv.y/.19),x=uv.x/.24+.5*mod(row,2.)+.2*hash(vec2(row,1.)),tile=floor(x);
      float pick=hash(vec2(tile,row)),patchwork=texture2D(grain,vec2(tile*.031,row*.043)).r;
      float far=smoothstep(.05,.16,max(px.x,px.y));
      skin=tint*mix(1.,.62+.76*pick,1.-far)*(.55+.9*patchwork)*(.8+.4*wide.r);
      skin=mix(skin,tint.gbr*.9*(.6+.8*pick),step(.74,texture2D(grain,vec2(tile*.011,row*.017)+.3).g)*.35);
      float under=fract(uv.y/.19),side=abs(fract(x)-.5)*.24;
      skin*=mix(1.,(1.-.6*smoothstep(.86,1.,under))*(1.-.5*smoothstep(.108,.117,side)),1.-far);
      lean.y=.35*(1.-far)*(1.-smoothstep(.0,.25,under));
      rough=.93;
    }else if(kind>27.5){
      // Squared limestone in courses of uneven height, limewashed long ago.
      float at=uv.y/.36,row=floor(at),h=fract(at),shift=hash(vec2(row,7.)),x=uv.x/(.42+.36*shift)+shift*3.,block=floor(x);
      vec3 scan=wall(.42,3.),lime=wall(.52,0.);
      bed=wallRelief(.42,3.);
      float mean=dot(scan,vec3(.3,.59,.11)),pick=hash(vec2(block,row)),far=smoothstep(.06,.24,max(px.x,px.y));
      float joint=max(line((h-.5)*.36+.18*sign(.5-h),.014,px.y),line((fract(x)-.5)*(.42+.36*shift)+.5*(.42+.36*shift)*sign(.5-fract(x)),.012,px.x))*(1.-far);
      skin=tint*mix(1.,mean/.105,.62)*mix(1.,.80+.36*pick,1.-.6*far)*(.76+.42*wide.r);
      float coat=smoothstep(-.12,.2,decay-.5+.8*(wide.g-.5)+.4*(fine.g-.5));
      skin=mix(skin*mix(1.,.62,joint),tint*1.12*dot(lime,vec3(.3,.59,.11))/.128,coat*.72);
      float run=texture2D(grain,vec2(uv.x*.33,uv.y*.02)+.7).b;
      skin*=1.-.34*smoothstep(.5,.88,run)*(.5+.6*fine.g);
      skin=mix(skin,skin*vec3(.62,.60,.52),(1.-smoothstep(.1,1.4+fine.g,rise))*.5);
      lean=(bed.xy-.5)*1.9*close;
    }else if(kind<.5||kind>6.5&&kind<7.5||rows){
      // Lime plaster`]
].reduce((text,[from,to])=>swap(text,from,to),surface)
export function townMaterial(w,{dry=false}={}){
  const scans=dry?{uniforms:{grain:{value:grainMap()}}}:winterScans(w),tint=scanStack(colour,w.loader,true),shape=scanStack(relief,w.loader)
  const mat=new T.MeshStandardMaterial({roughness:.9,metalness:0})
  const own={walls:{value:tint},wallReliefs:{value:shape},towerTime:w.towerTime??={value:towerMinutes(0)}}
  mat.onBeforeCompile=shader=>{
    receiveLamps(shader,w,1.1)
    const lit=!dry&&streetUniforms(shader,w)
    Object.assign(shader.uniforms,scans.uniforms,own)
    shader.vertexShader=`
      attribute vec4 paint,wear;
      varying vec2 vSkin;
      varying vec4 vPaint,vWear;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vSkin=uv;vPaint=paint;vWear=wear;
    `)
    shader.fragmentShader=declarations+(lit?'uniform sampler2D streetMap;uniform vec4 streetFrame;':'')+(dry?dryGLSL:snowGLSL)+shader.fragmentShader
      .replace('#include <map_fragment>',dry?drySurface:surface)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=rough;')
      .replace('#include <normal_fragment_maps>',normals)
      .replace('#include <lights_physical_fragment>',`
        #include <lights_physical_fragment>
        material.specularColor=mix(material.specularColor,vec3(.105),gloss);
        material.specularColorBlended=mix(material.specularColorBlended,vec3(.105),gloss);
      `)
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=lamp;')
      .replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        ${lit?`
          vec2 streetAt=place.xz+outward.xz*1.5;
          ${lampLight}
          float walled=max(streetHere.a*25.,2.),climb=clamp(rise/walled,0.,1.),level=(rise-2.9)/2.3;
          float dim=streetHere.r*(1.-climb)*(1.-.75*smoothstep(.5,.95,outward.y));
          reflectedLight.indirectDiffuse*=(1.-dim*vec3(.80,.755,.69))*nook;
          reflectedLight.indirectSpecular*=1.-.55*dim;
          reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.60,.27)*streetHere.b*exp(-level*level)*(1.-.6*max(0.,outward.y))*1.15;
        `:'reflectedLight.indirectDiffuse*=nook;'}
      `)
  }
  mat.customProgramCacheKey=()=>dry?'dry masonry':'town masonry'
  mat.addEventListener('dispose',()=>{tint.dispose();shape.dispose()})
  return mat
}
