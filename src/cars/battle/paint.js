import {box,sheet,place,type,ink,ivory,porcelain,red,digits,roundel} from './stencils.js'
import {mark,nameplate} from './marks.js'
export {sidePaint} from './quarters.js'

const sides=[-1,1]
const upper={
  'aro-m461'(c,e){
    for(const s of [-1,1])box(c,e.accent,s*257,-1960,s*67,1450)
  },
  '1300-17'(c,e){
    // Split coachline around the racing red bonnet and the boot.
    for(const s of sides){
      box(c,e.accent,345*s,-2230,77*s,4270)
      box(c,e.accent,438*s,-2230,13*s,4270)
    }
    box(c,e.accent,-705,-500,1410,1794)
    place(c,0,-1510,-1,-1,()=>roundel(c,e,0,0,298))
    digits(c,e,0,354,551,e.colour,.05)
    mark(c,e,0,1793,275,e.accent,e.colour)
  },
  '1300-r100'(c,e){
    for(const s of sides){
      sheet(c,e.accent,165*s,-2072,506*s,-2072,599*s,-804,463*s,-804)
      sheet(c,'#f77d14',520*s,-2050,565*s,-2050,662*s,-866,614*s,-866)
      box(c,e.accent,404*s,1357,149*s,940)
      box(c,'#f77d14',566*s,1357,36*s,940)
    }
    mark(c,e,0,-1621,374,e.accent,e.colour)
    digits(c,e,-5,383,593,porcelain,.111)
    mark(c,e,0,1748,254,e.accent,e.colour)
  },
  '1300-807'(c,e){
    // Offset pair runs down the passenger side of the Gordini.
    box(c,e.accent,286,-2340,104,4380)
    box(c,e.accent,416,-2340,104,4380)
    box(c,red,530,-2340,17,4380)
    place(c,-126,-1540,1,1,()=>{
      c.rotate(Math.PI)
      mark(c,e,0,-67,285,e.accent,e.colour)
      nameplate(c,e,0,117,470,82,e.accent)
    })
    roundel(c,e,-158,369,372,porcelain,e.accent,red)
    digits(c,e,-124,1732,213,e.accent,.068)
  },
  '1300-break'(c,e){
    for(const s of sides){
      box(c,ivory,465*s,-2130,113*s,3650)
      box(c,e.accent,405*s,-2130,41*s,3650)
    }
    box(c,ivory,-669,-509,1338,2025)
    box(c,e.accent,-669,1530,1338,75)
    box(c,ivory,-669,1648,1338,41)
    place(c,0,-1594,1,1,()=>{c.rotate(Math.PI);mark(c,e,0,0,353,e.accent,e.colour)})
    digits(c,e,0,546,620,e.colour)
    nameplate(c,e,0,1081,879,102,e.colour)
  },
  '1410-sport'(c,e){
    for(const s of sides){
      for(const [x,w] of [[552,19],[588,8]])box(c,e.accent,x*s,-2068,w*s,4214)
      sheet(c,e.accent,497*s,-909,35*s,-1723,35*s,-1621,437*s,-909)
    }
    place(c,0,-1175,1,1,()=>{c.rotate(Math.PI);nameplate(c,e,0,0,429,81,e.accent)})
    digits(c,e,-9,368,584,ivory,.18)
    mark(c,e,0,1599,325,e.accent,e.colour)
  },
  '1100-s'(c,e){
    // A flat black anti-glare panel on the luggage end, with a bright
    // perimeter. Keep the rear louvres free of print.
    box(c,e.accent,-569,-1830,1138,1024)
    place(c,0,-1328,-1,-1,()=>roundel(c,e,0,0,342,ivory,ink,ink))
    digits(c,e,0,283,531,ink,.028)
    for(const [z,h,tone] of [[1314,254,ink],[1591,44,ink],[1652,34,'#ee6112']])
      box(c,tone,-780,z,1560,h)
  },
  '1304-4x4'(c,e){
    for(const s of sides){
      box(c,e.accent,449*s,-2236,107*s,1764)
      box(c,red,565*s,-2236,38*s,1764)
    }
    place(c,0,-1738,1,1,()=>{
      c.rotate(Math.PI)
      mark(c,e,0,-58,332,e.accent,e.colour)
      nameplate(c,e,0,147,560,71,e.accent)
    })
    digits(c,e,0,-2,435,e.accent)
    box(c,e.accent,-664,245,1328,63)
    box(c,red,-664,321,1328,25)
  },
  logan(c,e){
    // The two horns spring from the bonnet, sweep out over the wings and
    // meet again on the boot lid.
    for(const s of sides){
      sheet(c,e.accent,96*s,-2110,238*s,-2110,612*s,-1240,612*s,-1090,470*s,-1090,470*s,-1190)
      box(c,ivory,646*s,-2110,16*s,1020)
      sheet(c,e.accent,470*s,1560,612*s,1560,612*s,1730,238*s,2140,96*s,2140,470*s,1680)
    }
    place(c,0,-1330,1,1,()=>{c.rotate(Math.PI);mark(c,e,0,0,330,e.accent,e.colour)})
    digits(c,e,0,196,590,e.accent)
    nameplate(c,e,0,812,760,94,ivory)
    mark(c,e,0,1860,232,e.accent,e.colour)
  },
  'logan-cupa'(c,e){
    // Tufts of snow point forward over the bonnet and back over the boot.
    for(const s of sides){
      for(const [a,b,x,z] of [[232,352,268,-1850],[360,492,402,-2120],[500,640,560,-1700]]){
        sheet(c,'#8a68cf',(a+26)*s,-1060,(b+26)*s,-1060,(x+30)*s,z-96)
        sheet(c,e.accent,a*s,-1060,b*s,-1060,x*s,z)
      }
      for(const [a,b,x,z] of [[250,390,300,1960],[400,560,486,2120]])sheet(c,e.accent,a*s,1520,b*s,1520,x*s,z)
    }
    place(c,0,-1330,1,1,()=>{c.rotate(Math.PI);mark(c,e,0,0,330,e.accent,e.colour)})
    digits(c,e,0,196,590,e.accent)
    nameplate(c,e,0,812,760,94,ivory)
    mark(c,e,0,1860,232,e.accent,e.colour)
  },
  '1304-r'(c,e){
    const dark=e.accent
    sheet(c,dark,-536,-1066,-396,-2169,396,-2169,536,-1066)
    for(const s of sides){
      sheet(c,'#ffb70e',554*s,-1118,424*s,-2169,471*s,-2169,591*s,-1118)
      digits(c,e,402*s,-19,296,ivory,.13,.86)
    }
    place(c,0,-1623,1,1,()=>{
      c.rotate(Math.PI)
      mark(c,e,0,-93,384,e.colour,dark)
      nameplate(c,e,0,154,583,112)
    })
  }
}

// A single plan projection is shared by the raised bonnet, fixed wings,
// roof, rear lid, the driver's near pass and all of the compact rivals.
export function topPaint(c,w,h,e){
  box(c,e.colour,0,0,w,h)
  place(c,w/2,h/2,w/2000,h/4800,()=>upper[e.design](c,e))
}

export function gatePaint(c,w,h,e){
  const dark=e.accent
  box(c,e.colour,0,0,w,h)
  place(c,0,0,w/1251,h/374,()=>{
    if(e.raid){
      box(c,dark,0,0,1251,374)
      for(const [i,t] of ['#ffbb12','#ff7010','#d92216'].entries())
        sheet(c,t,0,15+i*84,214,78+i*35,180,118+i*38,0,94+i*84)
      nameplate(c,e,574,184,669,129)
      digits(c,e,1057,184,156,'#ffbd26',.09,.92)
    }else{
      box(c,dark,0,61,1251,250)
      box(c,red,0,317,1251,19)
      mark(c,e,182,193,194,e.colour,dark)
      type(c,'D A C I A',597,190,521,103,ivory)
      box(c,ivory,926,106,4,162)
      digits(c,e,1058,186,136,ivory)
    }
  })
}

export function hatchPaint(c,w,h,e){
  box(c,e.colour,0,0,w,h)
  place(c,w/2,h,w/2000,h/1000,()=>{
    for(const s of sides){
      box(c,e.accent,s*495,-764,s*67,509)
      box(c,ivory,s*579,-764,s*16,509)
    }
    digits(c,e,425,-843,116,e.accent)
  })
}
