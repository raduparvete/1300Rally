import {box,sheet,disc,place,type,ink,ivory,porcelain,red,digits,racePlate,roundel,inspection} from './stencils.js'
import {mark,nameplate} from './marks.js'
import {random} from '../../noise.js'

// X here is station along the body, measured in mm from wheelbase
// centre. Y is negative height above the road. The door cuts, mouldings
// and filling ports are in different places on each pressing.
const designs={
  '1300-17'(c,e,s){
    const white=e.accent
    // A broad ivory waist rises behind the rear door. Carry the fine
    // vermilion separation line all the way round the number circle.
    c.fillStyle=white
    c.beginPath()
    c.moveTo(-1820,-526);c.lineTo(658,-526)
    c.bezierCurveTo(1040,-526,1142,-812,1573,-812)
    c.lineTo(1960,-812);c.lineTo(1960,-739);c.lineTo(1550,-739)
    c.bezierCurveTo(1131,-739,1113,-418,647,-418)
    c.lineTo(-1820,-418);c.fill()
    box(c,white,-1765,-399,2738,12)
    box(c,e.colour,-1670,-451,2380,10)
    mark(c,e,455,-671,167,white,e.colour)
    place(c,530,-480,s,1,()=>nameplate(c,e,0,0,440,48,e.colour))
    place(c,-282,-625,s,1,()=>roundel(c,e,0,0,221))
    inspection(c,-1218,-749,s)
  },
  '1300-r100'(c,e,s){
    // Three warm steps, hooked over the rear arch like a touring car.
    const band=(y,tone,depth)=>{
      c.beginPath();c.moveTo(-1920,y);c.lineTo(354,y)
      c.bezierCurveTo(810,y,908,y-395,1257,y-395)
      c.lineTo(2280,y-395);c.lineTo(2280,y+depth-395)
      c.lineTo(1257,y+depth-395)
      c.bezierCurveTo(908,y+depth-395,810,y+depth,354,y+depth)
      c.lineTo(-1920,y+depth);c.closePath()
      c.fillStyle=tone;c.fill()
    }
    band(-494,e.accent,80);band(-415,'#f77d14',65);band(-351,'#d82d12',60)
    band(-274,porcelain,12)
    mark(c,e,463,-690,189,e.accent,e.colour)
    place(c,470,-575,s,1,()=>nameplate(c,e,0,0,363,65))
    place(c,-291,-628,s,1,()=>racePlate(c,e,0,0,1.04,e.colour,porcelain,.083))
    inspection(c,-1291,-743,s)
  },
  '1300-807'(c,e,s){
    const navy=e.accent
    // The snow line is hand cut to the door and rear wing. The summit
    // sits just clear of the rear handle. The thin keyline is a separate
    // pass so it stays continuous over the crown of the front fender.
    sheet(c,navy,-1880,-500,-390,-545,349,-568,710,-716,793,-677,1241,-936,1621,-681,1863,-677,
      2221,-523,2221,-155,-1800,-155)
    sheet(c,porcelain,814,-668,1241,-936,1578,-710,1333,-803,1388,-734,1207,-817,1142,-759,1100,-787)
    sheet(c,e.colour,588,-575,857,-724,970,-645,854,-684,771,-623,769,-641)
    sheet(c,red,-1807,-541,332,-612,319,-590,-1807,-522)
    box(c,porcelain,-915,-370,2100,16)
    place(c,517,-477,s,1,()=>nameplate(c,e,0,0,444,91))
    mark(c,e,463,-707,203,navy,e.colour)
    place(c,-283,-633,s,1,()=>roundel(c,e,0,0,222,porcelain,navy,red))
    inspection(c,-1252,-749,s)
  },
  '1300-break'(c,e,s){
    // Low gold bands turn up the load bay and continue over the roof.
    for(const [z,y,w,tone] of [[1529,-528,75,e.accent],[1650,-443,41,ivory],[1732,-392,16,e.accent]]){
      const bend=207
      c.beginPath();c.moveTo(-2060,y);c.lineTo(z-bend,y)
      c.quadraticCurveTo(z,y,z,y-bend);c.lineTo(z,-995)
      c.lineTo(z+w,-995);c.lineTo(z+w,y-bend)
      c.quadraticCurveTo(z+w,y+w,z-bend,y+w);c.lineTo(-2060,y+w)
      c.fillStyle=tone;c.fill()
    }
    mark(c,e,480,-716,160,e.accent,e.colour)
    place(c,523,-584,s,1,()=>nameplate(c,e,0,0,482,67))
    place(c,-281,-632,s,1,()=>racePlate(c,e,0,0,1.025,e.accent,ink))
    inspection(c,-1237,-749,s)
  },
  '1410-sport'(c,e,s){
    // Gold spear, a pair of lines carrying the crease of the short coupé.
    const gold=e.accent
    sheet(c,gold,-1870,-704,894,-722,1961,-858,1324,-718,1708,-692,798,-689)
    sheet(c,gold,-1124,-379,801,-413,1382,-498,570,-360,-1124,-352)
    for(const [i,t] of ['#ad2431','#de5525',gold].entries()){
      const z=1075+i*158
      sheet(c,t,z,-662,z+244,-707,z+601,-975,z+408,-966)
    }
    place(c,-154,-621,s,1,()=>{
      box(c,e.colour,-251,-197,502,374)
      box(c,gold,-246,-189,492,5)
      digits(c,e,-4,8,303,ivory,.18,1.08)
    })
    place(c,627,-593,s,1,()=>nameplate(c,e,0,0,396,67,gold))
    mark(c,e,666,-794,187,gold,e.colour)
    inspection(c,-1160,-750,s)
  },
  '1100-s'(c,e,s){
    // The two black bands wrap the engine end of the rear-engined 1100.
    box(c,e.accent,-1734,-583,3646,86)
    box(c,e.accent,-1783,-477,3709,12)
    box(c,e.accent,1314,-990,254,573)
    box(c,e.accent,1591,-990,44,522)
    box(c,'#ee6112',1652,-990,34,522)
    mark(c,e,414,-700,154,ink,e.colour)
    place(c,457,-538,s,1,()=>nameplate(c,e,0,0,396,47))
    place(c,-293,-605,s,1,()=>roundel(c,e,0,0,213,ivory,ink,ink))
    // The amber side repeater sits directly above the front wheel.
    place(c,-915,-695,s,1,()=>{
      box(c,ink,-90,-24,180,48)
      type(c,'1100 S',0,1,148,30,ivory,-.1)
    })
  },
  '1304-4x4'(c,e,s){
    // The bed has an off-centre cap (z=782, y=771) and a deep rubbing
    // strip. Reserve the entire top rail for the foundry lettering.
    const teal=e.accent
    box(c,teal,-2261,-624,4701,364)
    for(const [i,tone] of [teal,red].entries()){
      const h=-682-i*64
      sheet(c,tone,-1900,h,246,h,581,h-324,581,h-489,644,h-489,644,h-304,268,h+48,-1900,h+48)
    }
    place(c,1499,-869,s,1,()=>nameplate(c,e,0,0,978,122,teal))
    mark(c,e,182,-858,171,teal,e.colour)
    place(c,2000,-584,s,1,()=>type(c,'4×4',0,0,316,68,ivory,-.15))
    place(c,-404,-719,s,1,()=>racePlate(c,e,0,0,.922,teal))
    inspection(c,-1432,-811,s)
  },
  'aro-m461'(c,e,s){
    box(c,e.accent,-2200,-675,4400,98)
    roundel(c,e,0,-884,208)
  },
  '1304-r'(c,e,s){
    const ash=e.accent
    // Long stepped lava bands follow the cap and turn into the black
    // arch extension. Keep the sill tool and the filler surround bare.
    sheet(c,ash,-2340,-600,-510,-526,468,-619,1167,-877,2100,-877,2390,-1059,2460,-197,-2340,-197)
    for(const [i,tone] of ['#fbbc20','#ff7711','#d62314'].entries()){
      const y=-737+55*i
      sheet(c,tone,-2300,y,-494,y+162,365,y+61,1091,y-217,2021,y-217,2334,y-411,
        2350,y-354,2047,y-162,1116,y-162,393,y+116,-496,y+212,-2300,y+52)
    }
    mark(c,e,324,-850,216,ash,e.colour)
    place(c,1874,-894,s,1,()=>nameplate(c,e,0,0,383,77,ink))
    place(c,1974,-592,s,1,()=>type(c,'RAID',0,0,287,79,ivory,-.2))
    place(c,-408,-719,s,1,()=>racePlate(c,e,0,0,.928,ash,ivory,.09))
    inspection(c,-1455,-826,s)
  },
  logan(c,e,s){
    // Two curling horns: a broad band dives behind the front wheel and
    // rises again over the rear one.
    const acid=e.accent
    sheet(c,acid,-2330,-700,-1010,-706,-430,-470,650,-470,1160,-760,2350,-940,2350,-850,1200,-664,690,-372,-470,-372,-1040,-610,-2330,-604)
    sheet(c,ivory,-2330,-590,-1050,-596,-480,-354,700,-354,1214,-648,2350,-832,2350,-812,1222,-626,708,-332,-490,-332,-1058,-574,-2330,-568)
    mark(c,e,548,-700,182,acid,e.colour)
    // The name runs along the band, clear of the number and the door gap.
    place(c,448,-421,s,1,()=>nameplate(c,e,0,0,372,60,e.colour))
    place(c,-330,-642,s,1,()=>racePlate(c,e,0,0,.9,ink,acid))
    inspection(c,-1500,-800,s)
  },
  'logan-cupa'(c,e,s){
    // Snow breaking over a dark shoulder. The drift climbs towards the tail in
    // tufts that all lean back, with a paler row behind the first.
    const drift=(paint,up,lean)=>{
      const edge=[-2350,-120]
      for(let i=0;i<10;i++){
        const x=-2350+i*470,y=-300-26*i-up
        edge.push(x+lean,y,x+lean+365,y-150,x+lean+400,y-46)
      }
      sheet(c,paint,...edge,2420,-120)
    }
    drift('#8a68cf',74,96)
    drift(e.accent,0,0)
    mark(c,e,548,-716,182,e.accent,e.colour)
    place(c,448,-404,s,1,()=>nameplate(c,e,0,0,372,56,e.colour))
    place(c,-330,-672,s,1,()=>racePlate(c,e,0,0,.9,e.colour,e.accent))
    inspection(c,-1500,-800,s)
  }
}

function paintChips(c,e,s){
  const r=random(907+Number(e.number)*64+s)
  const axle=e.family==='pickup'?1338:e.family==='sport'?1120:e.family==='eleven'?1135:e.family==='logan'?1315:1221
  // Old chips behind the front arch and along the leading edge of the sill.
  for(let n=0;n<57;n++){
    const x=-axle+415+r()**3*488,y=-318-r()**2*221
    const l=2+22*r()**4
    c.globalAlpha=r()*.36
    box(c,ink,x,y,l,3)
    box(c,porcelain,x+1,y+2,l*.7,1.5)
  }
}

export function sidePaint(c,w,h,s,e){
  const high=e.family?1132:1000
  box(c,e.colour,0,0,w,h)
  place(c,w/2,h,-s*w/4800,h/high,()=>{
    designs[e.design](c,e,-s)
    paintChips(c,e,s)
  })
}
