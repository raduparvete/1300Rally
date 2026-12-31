import {box,sheet,disc,place,type,ink,ivory} from './stencils.js'

// Small enamel club badges. The dies have a common 100 mm registration
// square so a grille badge also works on the quarter, tail or roof.
export function mark(c,e,x,y,w,dye,ground){
  place(c,x,y,w/100,w/100,()=>{
    const cut=(...v)=>sheet(c,dye,...v)
    const hole=(...v)=>sheet(c,ground,...v)
    switch(e.design){
      case '1300-17':{
        // A spark with opposing, forked electrodes.
        for(let i=0;i<8;i++){
          cut(-5,-10,0,i%2?-31:-52,5,-10)
          c.rotate(Math.PI/4)
        }
        disc(c,dye,0,0,17)
        disc(c,ground,0,0,10)
        break
      }
      case '1300-r100':
        disc(c,dye,0,0,47);disc(c,ground,0,0,40)
        cut(-53,7,9,-35,7,-10,52,-9,-11,35,-6,9)
        break
      case '1300-807':
        // Negative space separates a snow-capped peak from two ridges.
        cut(-55,31,-12,-36,10,-10,22,-24,56,31)
        hole(-31,12,-11,-20,2,-3,-9,-7,-13,4,-18,-2)
        hole(7,15,22,-12,39,13,22,0,18,8,17,2)
        hole(-21,32,8,-11,14,-5,-11,32)
        break
      case '1300-break':
        cut(-45,-39,-25,-39,-25,-24,-10,-24,-10,-39,10,-39,10,-24,25,-24,25,-39,45,-39,
          40,22,0,46,-40,22)
        box(c,ground,-12,6,24,32);disc(c,ground,0,6,12)
        for(const s of [-1,1])box(c,ground,-5+28*s,-7,10,19)
        break
      case '1410-sport':
        // Fletching and a narrow arrowhead.
        cut(-65,-22,-9,-22,63,0,-9,22,-65,22,-21,6,26,0,-21,-6)
        cut(-55,-5,-8,0,-55,5,-45,0)
        break
      case '1100-s':
        for(const s of [-1,1])place(c,0,0,s,1,()=>{
          cut(9,-10,42,-39,49,-13,22,1)
          cut(24,7,45,-3,40,17)
          box(c,dye,9,-39,4,22)
        })
        disc(c,dye,0,-16,13)
        cut(-21,0,21,0,18,27,0,46,-18,27)
        for(const t of [5,18])box(c,ground,-23,t,46,6)
        break
      case '1304-4x4':
        cut(-51,-26,49,-26,49,-10,26,-9,12,4,12,17,32,23,32,32,-28,32,-28,23,-9,16,-14,2,-37,-9)
        box(c,dye,-12,-40,61,9)
        break
      case '1304-r':
        cut(-57,33,-12,-23,10,-23,58,33,26,33,0,1,-17,33)
        cut(-10,33,0,13,16,33)
        for(let i=-1;i<=1;i++)cut(i*16,-28,i*27-5,-42,i*27+5,-45)
        break
      case 'logan':
        // A ram's head: two curled horns either side of a long face.
        for(const s of [-1,1])place(c,0,0,s,1,()=>{
          cut(8,-34,30,-42,49,-30,54,-8,44,12,27,16,17,5,20,-8,31,-11,35,-3,40,-10,37,-22,26,-27,10,-19)
        })
        cut(-15,-30,15,-30,19,-6,11,34,0,45,-11,34,-19,-6)
        for(const s of [-1,1])box(c,ground,s*9-4,-10,8,5)
        break
      case 'logan-cupa':
        // A bison from the front: short horns, a broad woolly brow, a beard.
        for(const s of [-1,1])place(c,0,0,s,1,()=>{
          cut(19,-25,33,-23,41,-32,39,-49,52,-36,53,-19,42,-8,22,-7)
          cut(22,-6,41,-1,37,8,20,7)
        })
        cut(-28,-29,-21,-41,-11,-39,-7,-48,0,-42,7,-48,11,-39,21,-41,28,-29,29,-5,21,15,16,33,9,38,6,48,0,53,-6,48,-9,38,-16,33,-21,15,-29,-5)
        for(const s of [-1,1]){
          hole(s*9,-1,s*20,-8,s*20,-1,s*12,4)
          hole(s*3,25,s*10,21,s*9,28)
        }
        break
    }
  })
}

const faces={
  '1300-17':['SCÂNTEIA',-.10,'900 100px Georgia, serif'],
  '1300-r100':['FULGER',-.23],
  '1300-807':['V I F O R',0],
  '1300-break':['BARICADA',0],
  '1410-sport':['SĂGEATA',-.28,'900 100px Georgia, serif'],
  '1100-s':['VIESPEA',-.12],
  '1304-4x4':['F I E R A R',0],
  'aro-m461':['CARPAȚI',0],
  '1304-r':['VULCAN',-.22],
  logan:['BERBECUL',-.12],
  'logan-cupa':['ZIMBRUL',-.12]
}
export function nameplate(c,e,x,y,w,h,dye=ivory){
  const [name,rake,font]=faces[e.design]
  type(c,name,x,y,w,h,dye,rake,font||'100px "Archivo Black", Arial, sans-serif')
}

// A narrow windscreen shade and a smaller timing sticker share the
// existing atlas strip. The rear number is kept clear of the mirror.
export function bannerPaint(c,w,h,e){
  box(c,ink,0,0,w,h)
  place(c,0,0,w/1256,h/120,()=>{
    const light=['1300-17','1300-r100','1300-break','1410-sport','logan','logan-cupa'].includes(e.design)
    const field=light?e.colour:e.accent,tone=light?e.accent:e.colour
    box(c,field,0,0,1056,120)
    box(c,tone,0,110,1056,10)
    mark(c,e,167,55,82,tone,field)
    nameplate(c,e,530,57,515,67,ivory)
    for(const [i,t] of ['#1a58ac','#ffc622','#e43b20'].entries())
      sheet(c,t,833+i*35,78,851+i*35,32,886+i*35,32,868+i*35,78)
    const card=light?e.accent:ivory
    box(c,card,1072,0,184,120)
    box(c,ink,1081,8,166,104)
    type(c,e.number,1164,62,110,83,card,-.06)
  })
}
