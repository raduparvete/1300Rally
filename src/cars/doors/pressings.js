import {BufferGeometry,Float32BufferAttribute} from 'three'
import {mix} from '../dacia1300/extSurface.js'

// Each reveal is traced up from the sill to the window ledge, as (z, y)
// body stations. The rear cut sweeps around the top of the wheel tub.
function reveal(points){
  return y=>{
    for(let i=1;i<points.length;i++){
      const [a,l]=points[i-1],[b,h]=points[i]
      if(y<=h)return mix(a,b,Math.max(0,(y-l)/(h-l)))
    }
    return points.at(-1)[0]
  }
}

export function apertures(p){
  if(!p){
    const bottom=.339
    const front=reveal([[-.755,bottom],[-.776,.353],[-.791,.625],[-.789,.786],[-.778,.842],[-.738,.911]])
    const centre=reveal([[.199,bottom],[.199,.581],[.204,.755],[.224,.936]])
    const back=reveal([[.842,bottom],[.858,.383],[.892,.471],[.953,.543],[1.061,.586],
      [1.098,.721],[1.104,.849],[1.075,.94]])
    return {bottom,front,centre,back}
  }
  if(p.apertures)return p.apertures
  if(p.cuts){
    // Above the fold the wing ahead of the door belongs to the front lid.
    const {front,centre,back}=p.cuts
    return {bottom:front[0][1],front:reveal(front),centre:reveal(centre),back:back?reveal(back):null,lid:p.fold}
  }
  const bottom=p.floor(0)+(p.sill||.061),a=p.front[0],z=p.post[0],start=d=>a-d
  const front=reveal([[a-.019,bottom],[start(.048),bottom+.056],
    [start(.059),p.crease(a)-.021],[start(.048),p.crease(a)+.061],[a,p.belt(a)]])
  const centre=reveal([[z-.031,bottom],[z+.008,bottom+.028],[z+.022,p.crease(z)],[z,p.belt(z)]])
  return {bottom,front,centre,back:null}
}

// Keep the panel's original chart, vertex normals and diagonals. Cutting
// the triangles, rather than overlaying separate doors on top of the wing,
// makes the open aperture real in the colour, reflection and shadow passes.
function split(poly,key){
  const a=[],b=[]
  let prev=poly.at(-1)
  for(const p of poly){
    if((prev[key]<0&&p[key]>0)||(prev[key]>0&&p[key]<0)){
      const f=prev[key]/(prev[key]-p[key])
      const edge=p.map((n,i)=>mix(prev[i],n,f))
      a.push(edge)
      b.push(edge)
    }
    if(p[key]>=0)a.push(p)
    if(p[key]<=0)b.push(p)
    prev=p
  }
  return [a,b]
}

function patch(){
  const index=[],low=[],position=[],normal=[],uv=[],points=new Map()
  function vertex(v){
    let k=points.get(v)
    if(k!=null)return k
    k=position.length/3
    points.set(v,k)
    position.push(v[0],v[1],v[2])
    normal.push(v[3],v[4],v[5])
    uv.push(v[6],v[7])
    return k
  }
  return {
    put(poly,far){
      if(poly.length<3)return
      const output=far?low:index,base=vertex(poly[0])
      let prev=vertex(poly[1])
      for(let i=2;i<poly.length;i++){
        const k=vertex(poly[i])
        output.push(base,prev,k)
        prev=k
      }
    },
    emit(b,mat){
      if(!index.length)return
      const g=new BufferGeometry()
      g.setAttribute('position',new Float32BufferAttribute(position,3))
      g.setAttribute('normal',new Float32BufferAttribute(normal,3))
      g.setAttribute('uv',new Float32BufferAttribute(uv,2))
      g.normalizeNormals()
      g.setIndex(index)
      if(low.length)g.userData.far=low
      b.add(mat,g)
    }
  }
}

function select(list,max){
  if(list.length<=max+1)return list
  return Array.from({length:max+1},(_,i)=>list[Math.round(i*(list.length-1)/max)])
}

export function divide(body,slots,profile,compact,mat,columns,rows,point,texture,normal){
  const {bottom,front,centre,back,lid}=profile
  const fixed=patch(),forward=patch(),rear=patch()
  const tri=(a,b,c,far)=>{
    const points=[a,b,c]
    // At most four clipping planes touch a triangle. Most lie wholly
    // on one side of the reveals and can keep all their original edges.
    let poly=points
    for(const key of [8,9,10]){
      if(poly.every(v=>v[key]>=0))continue
      const [inside,outside]=split(poly,key)
      if(key!==9||!lid||outside.some(v=>v[1]<lid(v[2])-.0002))fixed.put(outside,far)
      if(inside.length<3)return
      poly=inside
    }
    if(!back||poly.every(v=>v[11]>=0))forward.put(poly,far)
    else if(poly.every(v=>v[11]<=0))rear.put(poly,far)
    else{
      const [left,right]=split(poly,11)
      forward.put(left,far)
      rear.put(right,far)
    }
  }
  const keys=compact?select(columns,16):columns
  const bands=compact?select(rows,16):rows
  const grid=bands.map(t=>keys.map(u=>{
    const pt=point(u,t),[,y,z]=pt
    return [...pt,...normal(...pt),...texture(u,t,pt),y-bottom,z-front(y),(back||centre)(y)-z,centre(y)-z]
  }))
  const trace=(lines,far)=>{
    for(let j=1;j<lines.length;j++)for(let i=1;i<lines[j].length;i++){
      const a=lines[j-1][i-1],b=lines[j-1][i],c=lines[j][i-1],d=lines[j][i]
      tri(a,b,d,far)
      tri(a,d,c,far)
    }
  }
  trace(grid,false)
  if(compact)trace(select(grid,7).map(row=>select(row,6)),true)
  fixed.emit(body,mat)
  forward.emit(slots[0],mat)
  rear.emit(slots[1],mat)
}
