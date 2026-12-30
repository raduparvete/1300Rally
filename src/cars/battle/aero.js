import {mix,seq,smooth} from '../dacia1300/extSurface.js'
import {panelY} from '../dacia1300/extBody.js'
import {panelWarp} from '../dacia1300/panelWarp.js'

const sides=[-1,1]

// Loft a closed cross-section with a separate cap at each end. Long
// surfaces are sampled along the span, including on the underside. A
// released part is often seen upside down, and can bend around a post.
function loft(b,mat,profile,surface,n=28){
  const ring=[...profile,profile[0]]
  b.grid(mat,seq(n,-1,1),ring,(t,q)=>surface(t,...q))
  for(const s of sides){
    const c=profile.reduce(([x,y],[a,d])=>[x+a/profile.length,y+d/profile.length],[0,0])
    b.grid(mat,1,ring,(v,[x,y])=>surface(s,mix(c[0],x,v),mix(c[1],y,v)))
  }
}

// On the red car, a pressed blade rolled over the edge of the boot.
// The 807 has a taller, concave moulding and a black flexible Gurney lip.
function ducktail(b,m,race){
  const half=race?.646:.635
  const mount=(t,d,h)=>{
    const x=t*half,a=Math.abs(t)
    const z=2.132+d*(1-.37*smooth((a-.79)/.21))-.036*a**6
    const base=panelY(x,Math.min(2.137,z))
    const rise=(race?.127:.085)*(1-.63*a**8)
    return [x,base+rise*h,z]
  }
  const section=[[-.146,-.062],[-.145,.052],[-.114,.09],[-.073,.226],[-.035,.469],
    [.006,.908],[.011,.952],[.028,.952],[.031,.869],[.022,-.26],[-.014,-.27]]
  loft(b,race?m.stripe:m.ivory,section,mount,42)
  loft(b,m.rubber,[[.003,.892],[.002,1.005],[.009,1.048],[.032,1.051],[.035,.892]],mount)
  if(race)for(const x of [-.88,-.55,-.26,.26,.55,.88]){
    b.cyl(m.slats,mount(x,.031,.332),.012,.01,'z',10)
    b.cyl(m.trim,mount(x,.038,.332),.006,.006,'z',6)
  }
  // Six captive washers on the mounting flange.
  for(const s of sides)for(const u of [.175,.502,.857]){
    const p=mount(s*u,-.103,.127)
    b.cyl(m.trim,p,.011,.004,'y',10)
    b.cyl(m.slats,[p[0],p[1]+.002,p[2]],.005,.005,'y',6)
  }
}

// A laminated foil with a rounded nose, shallow undercut and a fine
// trailing edge. The mounting webs follow the boot slope, the spar is
// straight. Do not bend the whole airfoil around the body corners.
const blade=[[-.52,0],[-.509,.048],[-.46,.076],[-.325,.091],[-.065,.104],
  [.21,.137],[.487,.195],[.512,.19],[.502,.16],[.27,.064],[-.012,-.015],[-.29,-.056],[-.481,-.043]]
function wing(b,m,p){
  const sport=p?.sport||p?.logan
  // Half span, chord, height, station and spread of the uprights.
  const [half,chord,height,z,uprights]=p?.logan?[.59,.196,1.232,1.992,.43]:
    sport?[.726,.239,1.037,1.974,.452]:[.65,.184,1.003,2.069,.488]
  const foil=(t,a,h)=>[t*half,height+h*chord+.011*(1-t*t),z+(a+.11*t*t)*chord]
  loft(b,sport?m.slats:m.ivory,blade,foil)
  loft(b,m.stripe,[[.384,.161],[.48,.19],[.502,.21],[.524,.215],[.526,.151],[.477,.145]],foil)
  const deck=(x,d)=>p?p.top(d,x):panelY(x,d)
  for(const s of sides){
    const x=s*uprights
    const base=z-(sport?.103:.064)
    const foot=(d,u=0)=>[x+u,deck(x+u,base+d),base+d]
    loft(b,m.slats,[[-.086,-.007],[-.084,.008],[.078,.011],[.082,-.006]],
      (t,a,h)=>{const [w,y,k]=foot(a,t*.034);return [w,y+h,k]},4)
    for(const a of [-.068,.064]){
      const [u,h,d]=foot(a)
      b.cyl(m.trim,[u,h+.011,d],.008,.007,'y',7)
    }
    const stay=(t,d,h)=>{
      const x0=x+t*.009
      return [x0,mix(deck(x0,base+d),height+.006,h),d+mix(base,z+.002,h)]
    }
    if(sport){
      for(const web of [[[-.052,.008],[-.062,1],[-.036,1],[-.016,.008]],
        [[.008,.012],[.035,1],[.069,1],[.055,.012]]])loft(b,m.trim,web,stay,2)
      const inner=p.logan?.25:.27,pin=[s*inner,deck(inner,base-.009),base-.009]
      b.box(m.slats,pin,[.049,.021,.063],.005)
      b.rod(m.slats,[x-.003*s,height-.012,z+.046],pin,.008,7)
    }else{
      loft(b,m.ivory,[[-.068,.014],[-.054,.835],[-.069,1],[.082,1],[.054,.006]],stay,3)
    }
    const end=(t,d,h)=>[s*(half+.003+t*.005),height+h*chord,z+(d+.11)*chord]
    // Small clipped end fences, held by two countersunk screws.
    const tip=sport?[[-.521,-.091],[-.54,.132],[-.192,.191],[.526,.391],[.595,.316],
      [.582,-.151],[.37,-.235],[-.292,-.235]]:
      [[-.555,-.088],[-.49,.121],[.554,.259],[.54,-.068],[-.349,-.133]]
    loft(b,sport?m.ivory:m.stripe,tip,end,2)
    for(const a of [-.353,.335])b.cyl(m.trim,end(1,a,a<0?.02:.127),.008,.006,'x',9)
    if(sport)b.grid(m.stripe,6,1,(u,v)=>end(1.16,-.425+u,.061+.233*u+.049*v))
  }
}

function deflector(b,m){
  // The Break hinge line is in front of the upper window rubber. Take
  // the load into the top corners of the hatch above the glass.
  const shroud=(t,d,h)=>[t*.584,1.449-.036*t*t+h,1.79+.01*(1-t*t)+d-.025*t**8]
  loft(b,m.ivory,[[-.064,-.005],[-.061,.006],[-.01,.012],[.076,.007],[.164,-.021],
    [.175,-.03],[.173,-.042],[.132,-.04],[.065,-.015],[-.052,-.014]],shroud)
  loft(b,m.stripe,[[.165,-.024],[.176,-.028],[.177,-.041],[.166,-.041]],shroud)
  for(const s of [-1,0,1]){
    const x=s*.502
    const top=1.451-.031*s*s
    loft(b,m.slats,[[1.718,top-.051],[1.75,top-.004],[1.893,top-.019],
      [1.804,1.343-.009*s*s],[1.765,1.338-.009*s*s]],(u,z,y)=>[x+.014*u,y,z],3)
    for(const d of [1.75,1.803])b.cyl(m.trim,[x,top+.011,d],.008,.008,'y',8)
  }
}

function cooler(b,m,p){
  // The Viespea's engine breathes through the existing rows of slots
  // immediately ahead of this raised louvre. Leave an open throat.
  const vane=(t,d,h)=>{
    const x=.598*t,z=1.827+d+.024*t*t
    return [x,p.top(z,x)+h+.012*(1-t*t),z]
  }
  loft(b,m.stripe,[[-.09,.035],[-.079,.054],[.023,.086],[.115,.123],[.123,.111],
      [.085,.082],[.008,.056],[-.083,.022]],vane)
  loft(b,m.ivory,[[.103,.117],[.119,.126],[.126,.12],[.121,.11]],vane)
  for(const s of sides)for(const station of [.357,.923]){
    loft(b,m.slats,[[-.088,-.022],[-.076,.041],[.085,.102],[.073,-.019]],
      (t,d,h)=>vane(s*station+t*.013,d,h),3)
    for(const d of [-.073,.061]){
      const [x,y,z]=vane(s*station,d,.058+(d+.074)*.393)
      b.cyl(m.trim,[x,y,z],.007,.008,'y',7)
    }
  }
}

function gateCap(b,m,p){
  const end=p.tail
  if(p.raid){
    // Slotted aluminium trailing blade across the exposed bed.
    const ridge=(t,d,h)=>[t*.623,1.056+h,end+d-.017*t**6]
    loft(b,m.stripe,[[-.135,.018],[-.131,.031],[.02,.083],[.064,.113],
      [.065,.083],[.047,.063],[-.082,.019]],ridge)
    loft(b,m.ivory,[[.048,.095],[.064,.106],[.064,.125],[.055,.123]],ridge)
    for(const s of sides)for(const dx of [.332,.94])
      loft(b,m.stripe,[[-.071,-.011],[-.07,.043],[.037,.074],[.002,-.013]],
        (t,d,h)=>ridge(dx*s+.019*t,d,h),3)
  }else{
    // A folded wear plate with two tie-down handles. It leaves the
    // tailgate latches, lettering, rear lights and centre line unobstructed.
    loft(b,m.slats,[[-.044,-.026],[-.052,.006],[-.039,.02],[.021,.02],[.026,.007],
      [.026,-.036],[.014,-.036],[-.004,-.009]],(t,d,h)=>[.617*t,1.055+h,end+d])
    for(const s of sides){
      const x=s*.367
      b.line(m.trim,[[x-.122,1.067,end],[x-.104,1.118,end],[x-.062,1.125,end],
        [x+.066,1.125,end],[x+.104,1.118,end],[x+.122,1.067,end]],.013,8,18)
      b.rod(m.stripe,[x-.07,1.125,end],[x+.07,1.125,end],.016,10)
      for(const a of [-.128,.128]){
        b.box(m.stripe,[x+a,1.074,end],[.057,.011,.052],.004)
        b.cyl(m.trim,[x+a,1.053,end+.027],.009,.008,'z',6)
      }
    }
  }
}

export function spoiler(b,m,p){
  if(p?.sport||p?.logan||m.works&&!m.gordini)return wing(b,m,p)
  if(p?.pickup)gateCap(b,m,p)
  else if(m.estate)deflector(b,m)
  else if(p?.eleven)cooler(b,m,p)
  else ducktail(b,m,m.gordini)
  const fit=panelWarp(p,m.estate)
  b.form(geometry=>fit({geometry}))
}
