import {Vector3} from 'three'
import {sideAt} from './shape.js'
import {lay,through} from './cut.js'
import {loft,fan,count} from './fit.js'
import {seq,tau} from '../dacia1300/extSurface.js'

// Black door mirror: a round foot on the painted corner of the door and an egg
// that hides the glass until you stand behind it.
const {cos,sin}=Math
const foot=[.997,-.752],reach=.046
export const loganOptics={width:.128,height:.112,pin:[.157,-.112,-.007],pixels:[192,168],fov:27.5}
export const mirrorBase=side=>new Vector3(side*(sideAt(foot[1],foot[0])-.002),foot[0],foot[1])

// The rim round the glass from straight behind, seen on the car's right side:
// [away from the car, up] from its middle at (.899, 1.0105).
const centre=[.899,1.0105]
const rim=[[-.0725,.004],[-.0655,.0335],[-.0515,.0505],[-.026,.059],[.003,.0624],[.0265,.0622],[.0495,.0555],[.0665,.0378],[.0715,.012],[.0695,-.0105],[.0598,-.029],[.0322,-.0445],[.0014,-.0565],[-.0268,-.0625],[-.0425,-.0578],[-.0575,-.0445],[-.0675,-.0245]]
const loop=count(through(rim,(u,v)=>[u,v,0],.006,true),44,true)
// Slices from the glass to the nose: [forward, size, shift towards the car, down].
const shell=[[-.0015,.968,0,0],[.0005,.99,0,0],[.004,1.012,0,0],[.012,1.04,-.001,0],[.03,1.065,-.002,0],[.052,1.05,-.004,0],[.073,.985,-.008,-.001],[.09,.88,-.014,-.002],[.103,.74,-.02,-.003],[.112,.56,-.026,-.004],[.1175,.34,-.031,-.005],[.1192,.12,-.034,-.005]]
const well=[[-.0015,.968],[-.001,.945],[.002,.925],[.011,.912]]
const yaw=.17,c=cos(yaw),s=sin(yaw)
// The glass looks back and a little towards the driver.
const at=([u,v],f,k=1,dx=0,dy=0)=>{
  const a=u*k+dx,z=-.6205
  return [centre[0]+a*c-f*s*.35,centre[1]+v*k+dy,z-a*s-f*c]
}
// Outline of the silvered glass for the driver's view, each point with its place
// on the reflection: away from the car and up, in glass widths and heights.
export const mirrorFace=()=>({middle:at([0,0],.0088),edge:loop.map(p=>({point:at(p,.0088,.915),u:p[0]*.915/.134,v:p[1]*.915/.117}))})

export function loganMirror(arm,m,side,place){
  const put=(mat,mesh,uv)=>{
    const g=mesh.position.slice()
    for(let i=0;i<g.length;i+=3){const p=place(g[i],g[i+1],g[i+2]);g[i]=p[0];g[i+1]=p[1];g[i+2]=p[2]}
    const n=mesh.normal.map((v,i)=>i%3?v:v*side),index=mesh.index.slice()
    if(side<0)for(let i=0;i<index.length;i+=3){const t=index[i+1];index[i+1]=index[i+2];index[i+2]=t}
    lay(arm,mat,{...mesh,position:g,normal:n,index},uv)
  }
  const slices=shell.map(([f,k,dx,dy])=>loop.map(p=>at(p,f,k,dx,dy)))
  put(m.handle,loft(slices,{loop:true}))
  put(m.handle,fan(slices.at(-1),at([0,0],.1196,1,-.034,-.005),[0,0,-1]))
  put(m.mould,loft(well.map(([f,k])=>loop.map(p=>at(p,f,k))),{loop:true}))
  put(m.chrome,fan(loop.map(p=>at(p,.0095,.915)),at([0,0],.0095),[-s,0,c]))
  // Foot: a low dome on the door, and the neck that carries the head.
  const x=sideAt(foot[1],foot[0]),dome=[[1,-.006],[1,.005],[.985,.0105],[.93,.0175],[.8,.0255],[.6,.0325],[.35,.0365],[.1,.038]]
  const disc=dome.map(([k,h])=>seq(32,0,tau).slice(0,-1).map(t=>{const y=foot[0]+reach*k*sin(t),z=foot[1]+reach*k*cos(t);return [(h<.012?sideAt(z,y):x+.35*(sideAt(z,y)-x))+h,y,z]}))
  put(m.handle,loft(disc,{loop:true}))
  put(m.handle,fan(disc.at(-1),[x+.0382,foot[0],foot[1]],[1,0,0]))
  const a=[x+.012,foot[0]+.001,foot[1]+.006],b=[centre[0]-.058,centre[1]-.008,-.688]
  const neck=seq(6).map(t=>{
    const q=a.map((v,k)=>v+(b[k]-v)*t),r=.031-.006*Math.sin(Math.PI*t)
    return seq(20,0,tau).slice(0,-1).map(g=>[q[0]-.42*r*cos(g),q[1]+r*1.08*sin(g),q[2]+.9*r*cos(g)])
  })
  put(m.handle,loft(neck,{loop:true}))
  return at([0,0],.0095)
}
