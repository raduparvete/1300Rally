import {material,batch} from '../dacia1300/extSurface.js'
import {BufferAttribute,LatheGeometry,Vector2} from 'three'
import {serviceBed} from './service.js'
import {fittings} from './bonnets.js'
import {luggageWell,secureLoad} from './luggage.js'
import {panelWarp} from '../dacia1300/panelWarp.js'
import {rubRail} from './sills.js'
import {guard} from './guards.js'
import {spoiler} from './aero.js'
import {pressParts} from '../dacia1300/deformation.js'
import {parts} from '../../battle/breakage.js'
import {running,spares} from '../raid/setup.js'
import {restraint} from '../raid/load.js'
import {fitAprons} from '../apron.js'
import {panelFrame} from '../../roofDamage.js'

const sides=[-1,1]

// The player uses raidBed's full carriers and running wheels. Bake the same
// two restrained spares and recovery gear into the rival cage draw. Keep
// the chest ahead of the tailgate so a lost gate uncovers the load.
function raidCargo(b,m){
  const {y,z}=spares,r=running.radius,w=running.tyre
  for(const s of sides){
    const x=spares.x*s
    const mount=[s*.722,1.039,2.053],top=[s*.595,1.459,.57]
    b.line(m.steel,[[s*.638,.72,.663],top,[s*.506,1.525,.558],[0,1.527,.558]],.028)
    b.rod(m.steel,top,mount,.025)
    b.rod(m.steel,[s*.59,.745,.691],[s*.658,1.245,1.327],.019)
    b.rod(m.steel,[s*.636,1.024,.64],[s*.67,1.21,1.451],.015)
    b.box(m.steel,mount,[.078,.024,.195])
    b.box(m.slats,[x,.747,z],[.252,.076,.412])
    const turn=(mat,profile)=>b.add(mat,new LatheGeometry(
      profile.map(([a,d])=>new Vector2(r*d,-s*a*w)),18).rotateZ(-Math.PI/2),[x,y,z])
    turn(m.tire,[[-.5,.54],[-.5,.801],[-.41,.94],[-.32,1],[.32,1],[.41,.94],[.5,.801],[.5,.54]])
    turn(m.rim,[[-.49,.584],[-.49,.51],[.48,.5],[.49,.579]])
    turn(m.ivory,[[.5,.565],[.53,.592]])
    b.cyl(m.rim,[x-s*w*.304,y,z],r*.227,w*.23,'x',10)
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      b.box(m.rim,[x-s*w*.35,y+r*.353*Math.cos(a),z+r*.353*Math.sin(a)],[.028,r*.359,.041],0,[a,0,0])
    }
    restraint(b,m,m.red,x,true)
  }
  b.rod(m.steel,[-.631,.958,.647],[.631,.958,.647],.021)
}

function cage(b,m,p,rival){
  if(p?.pickup){
    if(p.raid){
      if(rival)raidCargo(b,m)
      return
    }
    for(const s of sides){
      const corner=[s*.572,1.467,.599]
      b.rod(m.slats,[s*.685,.714,.663],corner,.027,9)
      b.rod(m.slats,[s*.711,1.01,2.053],corner,.026,9)
      b.rod(m.stripe,[s*.682,.733,.661],[-s*.583,1.395,.605],.019)
      b.box(m.steel,[s*.71,1.021,2.057],[.084,.022,.172],.005)
    }
    b.rod(m.slats,[-.572,1.467,.599],[.572,1.467,.599],.026,9)
    return
  }
  // Tie the rear cell into the actual main hoop and wheel towers.
  // Use the crush model's brace station so the roof can fold around it.
  const {hoop,brace}=panelFrame(p,m.estate,true)
  const high=p?.sport?1.159:1.248,width=p?.eleven?.507:.542
  const low=m.estate?.719:.894
  const corner=s=>[s*width,high,brace]
  // The estate ties forward to the tops of the wheel tubs. Behind that
  // crossmember the spare, its ratchet and the tool chest need a clear bay.
  const foot=s=>[s*(width+.029),low,m.estate?1.122:brace+.222]
  const bar=(a,d,r=.019)=>{
    b.rod(m.stripe,a,d,r,8)
    const along=t=>a.map((v,i)=>v+(d[i]-v)*t)
    for(const end of [.05,.92])b.rod(m.steel,along(end),along(end+.031),r+.0025,8)
  }
  const early=p?.eleven||(!p&&!m.estate&&!m.works)
  for(const s of sides){
    const top=p?p.sideGlass(s,hoop,.937,-.062):[s*.552,1.269,hoop]
    b.rod(m.steel,top,corner(s),.021,8)
    b.rod(m.steel,corner(s),foot(s),.021,8)
    b.box(m.steel,foot(s),[.078,.013,.083],.004)
    if(m.estate)bar(corner(s),foot(0))
    else if(!early||s<0)bar(corner(s),foot(-s))
  }
  if(m.estate)b.rod(m.steel,foot(-1),foot(1),.023)
  if(!early&&!m.estate)b.cyl(m.steel,[0,(high+low)*.5,brace+.111],.031,.052,'z',8)
}

export function armour(entry,p,m,shell,fore,aft,lid,boot,mould=batch){
  const rival=mould!==batch
  const steel=rival?m:{...m,stripe:material('Enamel roll cage',entry.accent,.289,.232)}
  const iron=[],moving=[]
  function attach(to,name,build,press=iron){
    const b=mould(name,steel)
    build(b)
    const group=b.finish()
    to.add(group)
    press?.push(...group.children)
    return group
  }
  attach(fore,'Front crash tubes',b=>guard(b,steel,p,-1))
  attach(aft,'Rear crash tubes',b=>guard(b,steel,p,1))
  attach(lid,'Heat extractors',b=>{
    fittings(b,steel,entry,p)
    const fit=panelWarp(p,m.estate)
    b.form(geometry=>fit({geometry}))
  },moving)
  attach(shell,'Cage cross braces',b=>cage(b,steel,p,rival),null)
  const tray=p?.pickup?serviceBed(shell,steel,rival?mould:null,entry):null
  const left=attach(shell,'Left rub rail',b=>rubRail(b,steel,p,-1))
  const right=attach(shell,'Right rub rail',b=>rubRail(b,steel,p,1))
  const foil=attach(boot,'Rear wing',b=>spoiler(b,steel,p),moving)
  // Paint shared with the body uses the same abrasion shader. Give
  // attached guards their own scratch depth so a hit marks both skins.
  if(!rival)for(const mesh of [...iron,...moving]){
    if(mesh.material===m.ivory||mesh.material===m.arch||mesh.material===m.chrome){
      const g=mesh.geometry
      g.setAttribute('scuff',new BufferAttribute(new Float32Array(g.attributes.position.count),1))
    }
  }
  const fold=pressParts(iron,.74)
  const brackets=pressParts(moving,1,entry)
  const load=luggageKit(entry,p,steel,shell,mould)
  return {left,right,foil,well:load.well,press(c){
    fold(c)
    brackets(c)
    load.press(c)
    tray?.(c)
  }}
}

export function luggageKit(entry,p,m,shell,mould=batch){
  const rival=mould!==batch
  const revealMounts=fitAprons(entry,p,m,shell,rival?mould:null)
  // The gutter is spot-welded to the shell. Apply the same forming die
  // and dent field as the outer panel, separately from the tubular guards.
  // The Maxi has its engine there instead of a boot.
  let well,pressWell
  if(!p?.ims&&!m.estate&&!p?.pickup&&p?.engineAt!=='middle'){
    const coat=rival?m:{...m,ivory:material('Inner wing enamel',entry?.colour??m.ivory.color,.48,.12,{vertexColors:true})}
    if(p?.logan&&!rival)coat.felt=material('Boot felt',0x26282a,.97,0,{vertexColors:true})
    const b=rival?mould('Spare wheel well',coat):batch('Spare wheel well',.049)
    const gear=rival?mould('Strapped spare',coat):batch('Strapped spare')
    const seat=luggageWell(b,gear,coat,p,rival,entry)
    well=b.finish()
    well.traverse(panelWarp(p,false))
    shell.add(well)
    pressWell=secureLoad(well,gear.finish(),coat,seat,entry)
  }
  return {well,press(c){
    revealMounts(c)
    pressWell?.(c)
    if(well)well.visible=!!(c?.missing&(p?.eleven?parts.bonnet:parts.boot))||
      (p?.eleven?c?.lid:c?.trunk)>.004
  }}
}
