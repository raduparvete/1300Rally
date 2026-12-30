import fs from 'fs'
import zlib from 'zlib'
// Smallest reader for a tiled, deflated, single band float GeoTIFF, which is
// how the Copernicus height tiles are published.
export function openTiff(path){
  const fd=fs.openSync(path,'r'),size=fs.fstatSync(fd).size
  const read=(at,n)=>{const b=Buffer.alloc(n);fs.readSync(fd,b,0,n,at);return b}
  const h=read(0,16),le=h.toString('latin1',0,2)==='II'
  if(!le||h.readUInt16LE(2)!==42)throw Error('unexpected tiff '+h.toString('hex'))
  const bytes={1:1,2:1,3:2,4:4,5:8,11:4,12:8,16:8}
  let at=h.readUInt32LE(4);const list=[]
  while(at){
    const n=read(at,2).readUInt16LE(0),d=read(at+2,n*12+4),tags={}
    for(let i=0;i<n;i++){
      const o=i*12,tag=d.readUInt16LE(o),type=d.readUInt16LE(o+2),count=d.readUInt32LE(o+4),len=bytes[type]*count
      const v=len<=4?d.subarray(o+8,o+8+len):read(d.readUInt32LE(o+8),len)
      tags[tag]=type===2?v.toString('latin1'):Array.from({length:count},(_,k)=>type===3?v.readUInt16LE(k*2):type===4?v.readUInt32LE(k*4):type===12?v.readDoubleLE(k*8):type===11?v.readFloatLE(k*4):v[k])
    }
    list.push(tags);at=d.readUInt32LE(n*12)
  }
  const t=list[0],W=t[256][0],H=t[257][0],tw=t[322][0],th=t[323][0],across=Math.ceil(W/tw)
  const cache=new Map()
  function tile(tx,ty){
    const k=ty*across+tx
    if(cache.has(k))return cache.get(k)
    const raw=zlib.inflateSync(read(t[324][k],t[325][k])),p=t[317]?.[0]??1,out=new Float32Array(tw*th)
    if(p===3){
      const row=tw*4,b=Buffer.alloc(row)
      for(let j=0;j<th;j++){
        const r=raw.subarray(j*row,j*row+row)
        for(let i=1;i<row;i++)r[i]=(r[i]+r[i-1])&255
        for(let i=0;i<tw;i++)for(let c=0;c<4;c++)b[i*4+3-c]=r[c*tw+i]
        for(let i=0;i<tw;i++)out[j*tw+i]=b.readFloatLE(i*4)
      }
    }else if(p===1)for(let i=0;i<out.length;i++)out[i]=raw.readFloatLE(i*4)
    else throw Error('predictor '+p)
    cache.set(k,out);return out
  }
  const scale=t[33550],tie=t[33922],keys=t[34735]||[]
  // Raster type 2 puts the tie point on the middle of the first sample.
  let half=.5
  for(let i=4;i<keys.length;i+=4)if(keys[i]===1025&&keys[i+3]===2)half=0
  const at2=(i,j)=>{i=Math.max(0,Math.min(W-1,i));j=Math.max(0,Math.min(H-1,j));return tile(i/tw|0,j/th|0)[(j%th)*tw+i%tw]}
  return {W,H,half,
    sample(lon,lat){
      const u=(lon-tie[3])/scale[0]-half,v=(tie[4]-lat)/scale[1]-half,i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j
      return (at2(i,j)*(1-f)+at2(i+1,j)*f)*(1-g)+(at2(i,j+1)*(1-f)+at2(i+1,j+1)*f)*g
    }}
}
