import {strip,lay} from './cut.js'

// Raised lettering, each letter bent from flat bars in a box one unit high:
// the badges on the boot and the name on the wheel covers.
const {hypot,max}=Math
const glyphs={
  A:[.9,[[0,0],[.37,.94],[.45,1],[.53,.94],[.9,0]],[[.17,.3],[.73,.3]]],
  C:[.8,[[.8,.86],[.68,1],[.14,1],[0,.84],[0,.16],[.14,0],[.68,0],[.8,.14]]],
  D:[.84,[[0,0],[0,1],[.6,1],[.84,.76],[.84,.24],[.6,0],[0,0]]],
  G:[.86,[[.84,.93],[.74,1],[.14,1],[0,.84],[0,.16],[.14,0],[.72,0],[.86,.14],[.86,.5],[.46,.5]]],
  I:[.02,[[0,0],[0,1]]],
  L:[.74,[[0,1],[0,.06],[.06,0],[.74,0]]],
  M:[1.1,[[0,0],[0,.94],[.08,1],[.55,.3],[1.02,1],[1.1,.94],[1.1,0]]],
  N:[.84,[[0,0],[0,.94],[.08,1],[.76,0],[.84,.06],[.84,1]]],
  O:[.86,[[.14,0],[.72,0],[.86,.16],[.86,.84],[.72,1],[.14,1],[0,.84],[0,.16],[.14,0]]],
  P:[.78,[[0,0],[0,1],[.64,1],[.78,.86],[.78,.56],[.64,.42],[.04,.42]]],
  1:[.24,[[0,.84],[.2,1],[.24,.94],[.24,0]]],
  6:[.76,[[.68,1],[.16,1],[0,.84],[0,.16],[.14,0],[.62,0],[.76,.14],[.76,.46],[.62,.6],[.04,.6]]],
  '.':[.06,[[0,.02],[.06,.02]]]
}
const bar=(w,h)=>[[-w,-.2*h],[-w,.68*h],[-w*.62,h],[w*.62,h],[w,.68*h],[w,-.2*h]]

// place(u,v) puts a point of the flat drawing on the surface f. The word fills
// x0 to x1 and stands `tall` high on y0.
export function write(b,mat,f,place,word,{x0,x1,y0,tall,slant=.2,w=.0024,h=.0031,step=.011}){
  if(b.compact)return
  const wide=[...word].map(c=>c===' '?.42:glyphs[c][0]),gap=.24,total=wide.reduce((a,v)=>a+v+gap,-gap),k=(x1-x0)/total
  let x=x0
  for(const [i,c] of [...word].entries()){
    if(c!==' ')for(const stroke of glyphs[c].slice(1)){
      const line=stroke.map(([u,v])=>[x+u*k+v*tall*slant,y0+v*tall]),points=[line[0]]
      // Straight runs need no more points than their corners.
      for(let j=1;j<line.length;j++){
        const p=line[j-1],q=line[j],n=max(1,Math.round(hypot(q[0]-p[0],q[1]-p[1])/step))
        for(let e=1;e<=n;e++)points.push([p[0]+(q[0]-p[0])*e/n,p[1]+(q[1]-p[1])*e/n])
      }
      lay(b,mat,strip(f,points.map(q=>place(...q)),bar(w,h),{caps:true}),null)
    }
    x+=(wide[i]+gap)*k
  }
}
