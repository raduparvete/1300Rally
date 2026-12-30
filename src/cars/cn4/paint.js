import {material,texture} from '../dacia1300/extSurface.js'
import {mirrorLamp} from '../coachworks/lens.js'

// Rows of fine prisms, as moulded inside the rear lenses.
function ribs(across){
  return texture(384,192,(c,w,h)=>{
    c.fillStyle='#b9b4ac';c.fillRect(0,0,w,h)
    for(let i=0;i<w;i+=12){
      const g=c.createLinearGradient(i,0,i+12,0)
      for(const [t,v] of [[0,'rgba(24,18,16,.5)'],[.3,'rgba(90,84,80,.1)'],[.55,'rgba(255,252,246,.55)'],[1,'rgba(24,18,16,.46)']])g.addColorStop(t,v)
      c.fillStyle=g;c.fillRect(i,0,12,h)
    }
    if(across)for(let j=0;j<h;j+=16){
      c.fillStyle='rgba(18,12,11,.24)';c.fillRect(0,j,w,5)
      c.fillStyle='rgba(255,251,246,.2)';c.fillRect(0,j+7,w,3)
    }
    const edge=c.createLinearGradient(0,0,0,h)
    for(const [t,v] of [[0,.4],[.15,.04],[.7,0],[1,.42]])edge.addColorStop(t,'rgba(14,8,7,'+v+')')
    c.fillStyle=edge;c.fillRect(0,0,w,h)
  })
}

// The shield of the last cars: black field, silver edge, the name across it.
function shield(){
  return texture(256,320,(c,w,h)=>{
    c.fillStyle='#c9ccce';c.fillRect(0,0,w,h)
    c.fillStyle='#14171a';c.fillRect(15,14,w-30,h-30)
    c.fillStyle='#e4e6e7';c.textAlign='center';c.textBaseline='middle'
    c.font='900 74px Arial, sans-serif'
    c.save();c.translate(128,96);c.scale(.8,1.32);c.fillText('DACIA',0,0,266);c.restore()
  })
}

// The name on the boot lid, traced from the car photographed in Cluj: broad
// grey letters with a flick at their upper left and a dark line around them.
function lidName(){
  const line=(c,points)=>{points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath()}
  const a=(c,x)=>{
    line(c,[[x,118],[x+46,50],[x+22,26],[x+78,26],[x+160,118],[x+112,118],[x+100,105],[x+29,105],[x+19,118]])
    line(c,[[x+64,54],[x+90,92],[x+39,92]])
  }
  return texture(768,144,(c,w,h)=>{
    c.clearRect(0,0,w,h)
    c.lineJoin='round'
    c.beginPath()
    c.moveTo(14,26);c.lineTo(90,26);c.bezierCurveTo(150,26,178,44,178,72);c.bezierCurveTo(178,100,150,118,90,118);c.lineTo(38,118);c.lineTo(38,45);c.closePath()
    c.moveTo(68,40);c.lineTo(68,104);c.lineTo(92,104);c.bezierCurveTo(126,104,146,92,146,72);c.bezierCurveTo(146,52,126,40,92,40);c.closePath()
    a(c,195);a(c,594)
    c.moveTo(486,26);c.lineTo(486,53);c.lineTo(474,53);c.bezierCurveTo(466,44,450,40,432,40);c.bezierCurveTo(404,40,388,52,388,72);c.bezierCurveTo(388,92,406,104,436,104)
    c.bezierCurveTo(456,104,474,101,489,96);c.lineTo(489,110);c.bezierCurveTo(472,116,452,119,430,119);c.bezierCurveTo(382,119,354,102,354,72);c.bezierCurveTo(354,42,384,25,430,25);c.bezierCurveTo(446,25,460,27,472,31);c.lineTo(476,26);c.closePath()
    line(c,[[497,26],[552,26],[552,118],[520,118],[520,47]])
    c.strokeStyle='#17191b';c.lineWidth=11;c.stroke()
    c.fillStyle='#a9b0b3';c.fill('evenodd')
  })
}

function words(name,w,font,colour='#c8cbcc',outline=false){
  return texture(w,96,(c,W,h)=>{
    c.clearRect(0,0,W,h)
    c.textAlign='center';c.textBaseline='middle';c.font=font
    if(outline){
      // Slanted here, because not every system has this face in italics.
      c.setTransform(1,0,-.2,1,.108*h,0)
      c.lineJoin='round';c.lineWidth=11;c.strokeStyle='#17191b';c.strokeText(name,W/2,h*.54,W-20)
      c.fillStyle=colour;c.fillText(name,W/2,h*.54,W-20)
      return
    }
    c.fillStyle='rgba(16,18,20,.75)';c.fillText(name,W/2+2,h*.54+3,W-12)
    c.fillStyle=colour;c.fillText(name,W/2,h*.54,W-12)
  })
}
const applied=(name,map,params)=>material(name,0xffffff,.3,.42,{map,transparent:true,depthWrite:false,
  polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,...params})

// By 2001 nothing on the car was chromed any more. The mouldings are grained
// grey plastic and every surround is black rubber.
export function lateFinishes(){
  const clear=[.95,.93,.83],fine=ribs(false),cells=ribs(true)
  const lens=(name,colour,glow,map)=>material(name,colour,.16,.05,{map,bumpMap:map,bumpScale:.00016,
    emissiveMap:map,emissive:glow,emissiveIntensity:.05})
  return {
    cn4:true,
    surround:material('Black surrounds',0x121314,.5,.04),
    mould:material('Grained grey bumper',0x3b3f45,.55,.03),
    handle:material('Black door handle',0x141516,.46,.03),
    slats:material('Radiator grille',0x1b1d1f,.5,.04),
    rim:material('Silver wheel cover',0xb3b6b8,.36,.42),
    head:mirrorLamp('Headlamp glass',{span:[.1125,.0635],focal:.0225,depth:.1,glass:[.97,.98,.97],bulb:.0095,tint:clear,fill:.5,cap:.0095,capAt:.018,
      flow:.014,ribs:27,rake:.105,band:2,round:false,emissive:0xffe9c4}),
    position:mirrorLamp('Front turn signals',{span:[.036,.0635],focal:.0165,depth:.05,bulb:.009,tint:[1,.6,.28],fill:.3,flow:.04,
      ribs:17,rake:.12,band:2,round:false,emissive:0x000000}),
    tail:lens('Tail lenses',0x8e100d,0xf02a16,cells),
    brake:lens('Stop lenses',0x960f0c,0xf52c14,cells),
    reflex:lens('Rear reflector',0xa8140f,0x7d0c08,cells),
    indicator:lens('Rear indicator',0xe4720e,0xff8a10,fine),
    reverse:lens('Reversing lights',0xe9e8e2,0xf5edda,fine),
    badge:material('Dacia shield',0xffffff,.28,.3,{map:shield()}),
    lidName:applied('Lid name',lidName()),
    lidModel:applied('Lid model',words('Berlina',384,'700 80px Futura, "Century Gothic", Arial, sans-serif','#b4bcb9',true)),
    wingModel:applied('Wing badge',words('1310 Li',384,'800 78px Arial, sans-serif')),
    stripName:applied('Strip name',words('DACIA',384,'900 86px Arial, sans-serif','#b9bcbd'))
  }
}
