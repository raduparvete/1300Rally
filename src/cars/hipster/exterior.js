import * as T from 'three'
import {batch,material,texture,seq,tau,pi,mix,clamp} from '../dacia1300/extSurface.js'
import {fitCrew} from '../dacia1300/crew.js'
import {pressParts} from '../dacia1300/deformation.js'

const sides=[-1,1]
// A cross-section in the XY plane, extruded along the car's length.
function section(b,m,path,z,depth,bevel=.006){
  const shape=new T.Shape(path.map(p=>new T.Vector2(...p)))
  b.add(m,new T.ExtrudeGeometry(shape,{depth,bevelEnabled:!!bevel,
    bevelThickness:bevel,bevelSize:bevel,bevelSegments:2}),[0,0,z])
}

function wheel(){
  const b=batch('Aero wheel')
  const tyre=material('Sidewall',0x17171a,.81),tread=material('Tread',0x242427,.84)
  const rim=material('Graphite',0x303138,.29,.67),blade=material('Machined faces',0xc0c3bf,.23,.78)
  const shadow=material('Wheel vents',0x101114,.65)
  b.grid(tyre,64,[[-.094,.205],[-.101,.25],[-.096,.287],[-.083,.31],[-.072,.316],
    [.072,.316],[.083,.31],[.096,.287],[.101,.25],[.094,.205]],(u,[x,r])=>[x,r*Math.cos(u*tau),r*Math.sin(u*tau)])
  for(const r of [.218,.232,.281,.296])b.add(tyre,new T.TorusGeometry(r,.002,5,48),[r>.28?.095:.1,0,0],[0,pi/2,0])
  for(const angle of seq(56,0,tau).slice(1)){
    for(const s of sides)b.box(tread,[s*.049,.309*Math.cos(angle),.309*Math.sin(angle)],[.076,.019,.026],0,[angle,0,s*.09])
  }
  b.cyl(rim,[0,0,0],.218,.187,'x',48)
  b.cyl(shadow,[.095,0,0],.203,.008,'x',48)
  for(let i=0;i<4;i++){
    const a=i*pi/2
    const polar=(y,z,x)=>[x,y*Math.cos(a)-z*Math.sin(a),y*Math.sin(a)+z*Math.cos(a)]
    const face=(mat,p,x)=>{
      const g=new T.ShapeGeometry(new T.Shape(p.map(([y,z])=>new T.Vector2(y,z))))
      const pos=g.attributes.position
      for(let j=0;j<pos.count;j++)pos.setXYZ(j,...polar(pos.getX(j),pos.getY(j),x))
      g.computeVertexNormals();b.add(mat,g)
    }
    face(rim,[[.03,-.066],[.178,-.084],[.202,0],[.18,.087],[.142,.14],[.09,.093],[.046,.064]],.102)
    face(blade,[[.071,-.066],[.178,-.079],[.192,-.042],[.163,.074]],.105)
    face(blade,[[.079,-.035],[.143,.073],[.079,.066]],.104)
    b.cyl(blade,polar(.046,.046,.11),.009,.01,'x',6)
  }
  b.box(rim,[.105,0,0],[.016,.092,.092],.007)
  for(const s of sides)b.line(blade,[[.115,.014,s*.029],[.115,.014,s*.015],[.115,0,0],[.115,-.014,s*.015],[.115,-.014,s*.029]],.004)
  return b.finish()
}

function markings(b){
  const printed=(name,w,h,draw)=>material(name,0xffffff,.38,.16,{map:texture(w,h,draw)})
  const plate=printed('Hipster Concept',768,288,(g,w,h)=>{
    g.fillStyle='#e6e5dc';g.fillRect(0,0,w,h)
    g.textAlign='center';g.fillStyle='#141720'
    g.font='900 136px Arial';g.fillText('HIPSTER',w/2,146)
    g.font='bold 80px Arial';g.fillText('C O N C E P T',w/2,242)
  })
  const logo=printed('Dacia Link',512,144,(g,w,h)=>{
    g.fillStyle='#101419';g.fillRect(0,0,w,h)
    g.fillStyle='#e4ebec'
    for(const s of sides){
      g.save();g.translate(w/2,72);g.scale(s,1)
      g.beginPath()
      for(const [x,y] of [[0,-32],[38,-61],[224,-61],[224,-24],[60,-24],[30,0],[60,24],[224,24],[224,61],[38,61],[0,32],[-34,0]])g.lineTo(x,y)
      g.fill();g.restore()
    }
  })
  const letters=printed('Embossed DACIA',1024,128,(g,w,h)=>{
    g.clearRect(0,0,w,h);g.lineWidth=26;g.strokeStyle='#b7cad5'
    for(const pts of [[[0,18],[120,18],[166,64],[120,110],[0,110]],[[247,115],[331,17],[415,115]],
      [[666,18],[545,18],[499,64],[545,110],[666,110]],[[759,12],[759,116]],[[846,115],[929,17],[1013,115]]]){
      g.beginPath();for(const p of pts)g.lineTo(...p);g.stroke()
    }
  })
  letters.alphaTest=.5
  b.add(letters,new T.PlaneGeometry(.914,.112),[0,.904,1.451])
  b.add(logo,new T.PlaneGeometry(.271,.079),[0,.912,-1.463],[0,pi,0])
  for(const s of sides)b.add(plate,new T.PlaneGeometry(.31,.116),[0,.455,s*1.502],[0,s<0?pi:0,0])
}

export function createExterior(entry){
  const b=batch('Hipster • coachwork'),inside=batch('Four seat cabin'),lid=batch('Service cover')
  const paint=material('Fjord blue',entry.colour,.29,.51)
  const roof=material('Polar roof',0xe1e3e1,.29,.26),alloy=material('Aluminium',0x929da6,.33,.61)
  const trim=material('Recycled cladding',0x292b32,.68),dark=material('Satin black',0x13171e,.41)
  const black=material('Glass surround',0x0b1017,.17,.19),silver=material('Skid plates',0x697681,.49,.42)
  const glass=material('Solar glass',0x202933,.068,.31,{transparent:true,opacity:.58,depthWrite:false})
  const strap=material('Plum webbing',0xba497d,.72),plum=material('Anodised pillar',0x923961,.35,.51)
  const lamp=(name,color,glow)=>material(name,color,.16,.24,{emissive:glow,emissiveIntensity:.35})
  const led=lamp('Pixel LED',0xe6f7ff,0xc6edff),red=lamp('Brake matrix',0xff2430,0xff0812)
  const reverse=lamp('Reverse',0x8d9397,0xfff9db),ruby=material('Lens',0x8c0a18,.16)
  // Floor, battery case, protection rails and front drive unit.
  b.box(dark,[0,.283,0],[1.26,.124,1.72],.032)
  b.box(silver,[0,.211,0],[1.17,.038,1.57],.013)
  for(let i=-4;i<=4;i++)b.box(trim,[0,.19,i*.16],[1.08,.014,.026],.005)
  b.box(dark,[0,.494,.22],[1.111,.452,2.33],.036)
  b.box(dark,[0,.544,-1.119],[1.09,.412,.608],.052)
  for(const end of sides){
    b.cyl(dark,[0,.324,1.12*end],.035,1.32,'x')
    for(const s of sides)b.rod(silver,[s*.38,.269,end*.801],[s*.615,.312,end*1.12],.022)
    b.box(trim,[0,.459,1.33*end],[1.13,.441,.32],.064)
    const shield=[[-.644,.632],[.644,.632],[.61,.48],[.493,.415],[.454,.288],[-.454,.288],[-.493,.415],[-.61,.48]]
    section(b,silver,shield,end>0?1.412:-1.491,.079)
    b.box(dark,[0,.657,1.43*end],[1.256,.038,.097],.014)
    b.box(trim,[0,.387,1.495*end],[.829,.058,.01])
    b.box(dark,[0,.303,end*1.495],[.806,.048,.011])
    b.box(dark,[0,.45,1.496*end],[.325,.129,.01],.004)
  }
  b.box(alloy,[-.098,.862,-1.086],[.45,.21,.304],.025)
  b.cyl(silver,[.14,.855,-1.127],.102,.265,'x',24)
  for(let i=-7;i<=7;i++)b.box(silver,[-.098+i*.024,.97,-1.086],[.009,.018,.248],.003)
  for(const x of [-.392,.381])b.box(trim,[x,.875,-1.06],[.159,.162,.33],.024)
  const orange=material('HV insulation',0xed5412,.48)
  for(const dz of [-.06,0,.06])b.line(orange,[[.052,.918,-1.079+dz],[.195,.974,-1.082+dz],[.295,.921,-1.145+dz],[.303,.855,-1.22+dz]],.012,8,18)
  b.box(black,[0,.828,-.849],[1.35,.395,.047])
  // Crown the bonnet between the two front corner caps.
  lid.grid(paint,24,16,(u,v)=>[(u-.5)*1.216,1.035+.015*v+.016*Math.sin(u*pi)+.008*Math.sin(v*pi),-.536+.536*v])
  lid.box(dark,[0,1.024,-.264],[1.208,.018,.52],.008)
  b.box(paint,[0,.864,-1.379],[1.408,.358,.112],.05)
  b.box(black,[0,.913,-1.421],[1.334,.207,.078],.036)
  b.box(trim,[0,.727,-1.409],[1.35,.115,.088],.036)
  b.box(plum,[.322,.913,-1.462],[.024,.125,.008])
  // Rear split hatch, framed glass and full-width roof lip.
  b.box(paint,[0,.887,1.371],[1.413,.355,.155],.066)
  b.box(black,[0,.709,1.407],[1.336,.061,.086],.022)
  b.box(dark,[0,.74,1.449],[.144,.049,.009],.004)
  b.box(glass,[0,1.241,1.405],[1.11,.369,.009])
  b.box(black,[0,1.079,1.408],[1.208,.047,.032],.012)
  b.box(black,[0,1.397,1.408],[1.22,.046,.031],.01)
  for(let j=0;j<6;j++)b.box(trim,[0,1.128+j*.039,1.411],[1.05,.001,.001])
  b.box(roof,[0,1.437,.331],[1.369,.083,2.167],.04)
  b.box(black,[0,1.393,.327],[1.356,.023,2.156],.01)
  b.grid(glass,24,10,(u,v)=>[(u-.5)*(1.318-.054*v),1.044+.364*v,-.951+.227*v-.033*Math.sin(pi*u)])
  for(const s of sides){
    // Swept wheel-arch returns and rolled shoulders. Keep real apertures
    // for the independently steered, sprung wheels.
    const edge=z=>Math.sqrt(Math.max(0,.396**2-(Math.abs(z)-1.12)**2))+.31
    b.grid(paint,seq(152,-1.363,1.381),[0,.32,.71,.87,.941,.974,.991,1],(z,v)=>{
      const y=mix(edge(z),1.053,v)
      const w=.715+.017*Math.sin(v*pi)-.031*(v**20)-.036*Math.max(0,(Math.abs(z)-1.307)/.075)**2
      return [s*w,y,z]
    })
    b.box(paint,[s*.654,.863,-1.099],[.112,.356,.576],.045)
    b.box(trim,[s*.628,.442,0],[.175,.462,1.523],.034)
    b.box(black,[s*.73,.486,-.103],[.016,.101,1.039],.006)
    b.box(trim,[s*.735,.343,-.103],[.029,.187,1.047],.012)
    b.box(dark,[s*.697,.229,0],[.072,.069,1.634],.019)
    for(const end of sides){
      const at=(a,r,w)=>[s*w,.319+r*Math.cos(a),end*(1.12+r*Math.sin(a))]
      b.grid(trim,seq(56,-1.746,1.124),[[.352,.566],[.352,.754],[.36,.772],[.374,.775],[.39,.763],[.406,.741],[.411,.704],[.404,.572]],
        (a,[r,w])=>at(a,r,w))
      b.grid(dark,seq(48,-1.73,1.1),[[.353,.551],[.352,.739],[.354,.77]],(a,[r,w])=>at(a,r,w))
      b.grid(trim,[[.36,.766],[.403,.74],[.402,.53],[.35,.542],[.36,.766]],6,([r,w],v)=>{
        const p=at(1.12,r,w)
        return [mix(p[0],s*.502,v),mix(p[1],.264,v),mix(p[2],end*1.468,v)]
      })
    }
    const upright=(z,y0,y1)=>b.line(dark,seq(10,y0,y1).map(y=>{
      const v=(y-edge(z))/(1.053-edge(z))
      return [s*(.715+.017*Math.sin(v*pi)-.031*v**20),y,z]
    }),.003)
    upright(.516,.294,.714);upright(-.707,.309,1.031)
    b.box(black,[s*.728,.861,-.627],[.028,.39,.145],.008)
    b.box(plum,[s*.724,1.02,.584],[.028,.752,.152],.013)
    b.box(dark,[s*.733,.856,.464],[.017,.31,.088],.008)
    b.line(strap,[[s*.751,.993,.464],[s*.765,.939,.464],[s*.76,.791,.464],[s*.75,.715,.464]],.016,7)
    b.box(strap,[s*.758,.849,.465],[.016,.28,.052],.008)
    for(const z of [-.64,-.594,.462])for(const y of [.745,.968])b.cyl(alloy,[s*.771,y,z],.006,.006,'x',8)
    // Side glazing, sliding rear light and the two raised rail ends.
    const rail=(z,y)=>[s*(.695-(y-1.044)*.078),y,z]
    b.grid(glass,12,6,(u,v)=>rail(mix(-.926+.221*v,1.368,u),1.041+.37*v))
    for(const z of [-.702,.495,1.09,1.366])b.rod(black,rail(z,1.045),rail(z,1.414),z===1.366?.039:.012)
    b.rod(black,rail(-.936,1.044),rail(-.71,1.411),.037)
    b.rod(black,rail(-.932,1.045),rail(1.357,1.045),.013)
    b.box(roof,[s*.661,1.441,.336],[.069,.107,2.106],.022)
    for(const z of [-.551,1.23])b.box(roof,[s*.659,1.484,z],[.076,.092,.267],.021)
    b.box(dark,[s*.813,1.088,-.674],[.172,.106,.092],.017)
    b.box(alloy,[s*.818,1.089,-.627],[.142,.08,.004])
    b.rod(black,[s*.709,1.019,-.666],[s*.786,1.078,-.666],.024)
    b.box(silver,[s*.676,.921,-1.39],[.052,.189,.096],.022)
    b.box(alloy,[s*.535,.909,-1.46],[.188,.144,.009],.004)
    b.box(black,[s*.535,.909,-1.467],[.166,.125,.009],.004)
    for(let x=0;x<6;x++)for(let y=0;y<4;y++){
      if(y<2||x===0||x===5)b.box(led,[s*(.466+.027*x),.865+.028*y,-1.475],[.024,.025,.008])
    }
    b.box(black,[s*.605,1.234,1.369],[.166,.38,.117],.035)
    for(const y of [1.164,1.313]){
      b.box(ruby,[s*.604,y,1.43],[.101,.117,.009],.004)
      for(let r=0;r<4;r++)for(let j=0;j<4;j++)
        b.box(red,[s*(.571+.022*j),y-.038+.025*r,1.437],[.016,.019,.005])
    }
    b.box(reverse,[s*.604,1.239,1.432],[.083,.014,.008])
    for(const z of [.224,.978]){
      inside.box(trim,[s*.33,.641,z-.151],[.471,.132,.466],.063)
      inside.box(dark,[s*.33,.869,z],[.466,.563,.146],.065,[-.12,0,0])
      inside.box(trim,[s*.33,1.209,z+.046],[.291,.194,.105],.039)
      inside.box(plum,[s*.33,1.203,z+.1],[.194,.022,.014])
    }
  }
  inside.box(trim,[0,.936,-.665],[1.323,.151,.384],.061)
  inside.box(black,[0,1.024,-.871],[1.303,.033,.181],.014)
  for(const x of [-.35,.32])inside.box(black,[x,1.047,-.935],[.56,.011,.022],.004)
  const crew=new T.Group()
  crew.position.set(0,.021,-.092)
  crew.scale.set(.956,.969,1)
  const placeCrew=fitCrew(crew)
  markings(b)
  lid.form(geo=>geo.translate(0,-1.035,0))
  const body=b.finish(),hood=lid.finish(),root=new T.Group(),springs=new T.Group(),shell=new T.Group()
  root.name='Dacia Hipster Concept';root.userData.shutterBounds=new T.Vector4(.91,1.55,-1.51,1.51)
  root.add(springs);springs.add(shell);shell.position.y=-.442
  shell.add(body,inside.finish(),hood,crew);hood.position.set(0,1.035,-.843)
  const dent=pressParts(body.children,.83)
  const rim=wheel()
  const wheels=sides.flatMap(s=>sides.map(end=>{
    const hub=new T.Group(),rolling=rim.clone()
    hub.add(rolling);root.add(hub)
    return {s,end,hub,rolling}
  }))
  let lights=false
  function setFinish(env,wet=0,soil,lamps=false){
    lights=lamps
    paint.roughness=.29-.11*wet
    for(const m of [paint,glass,alloy,silver])m.envMap=env??null
    led.emissiveIntensity=lamps?4.2:.53
  }
  function update(view={}){
    placeCrew(view)
    dent(view.condition)
    springs.rotation.set(view.pitch||0,0,-(view.roll||0))
    springs.position.y=.442+(view.heave||0)
    hood.rotation.x=Math.max(1.22*(view.open||0),view.condition?.lid||0)
    wheels.forEach(({s,end,hub,rolling},i)=>{
      const hit=view.condition?.corners?.[i]
      hub.position.set(s*.663,.319+(view.wheelDrop?.[i]||0),end*1.12+(hit?.setback||0))
      hub.rotation.y=(s<0?pi:0)-(view.wheelSteer?.[i]??(end<0?view.steer||0:0))
      hub.rotation.z=s*(view.tyres?.[i]?.camber||hit?.bend||0)
      rolling.rotation.x=-s*(view.wheelSpin?.[i]??view.spin??0)
    })
    red.emissiveIntensity=.25+(lights?.85:0)+clamp((view.brake||0)*2.7)*4.7
    reverse.emissiveIntensity=view.gear<0?3:0
  }
  function silhouette(){
    return {ride:.442,panels:body.children.map(o=>({geometry:o.geometry,
      tone:o.material===red?-1:o.material===paint?.74:o.material===roof?.95:.24}))}
  }
  setFinish();update()
  const mirrors={frame:shell,
    centre:{point:[0,1.31,-.263],down:.065,fov:16},
    door:{point:[-.831,1.099,-.582],down:.129,out:-.119,fov:31}}
  return {root,update,setFinish,silhouette,mirrors}
}
