// What the ear needs to know about a motor. Everything that cracks, flames
// or gulps asks here, so that all of it agrees on which car is a race car.
// The Lup has sixteen valves too, but behind a road car's silencer and filter.
export const racing=p=>!!(p?.twinCarbs||p?.turbo||p?.race||p?.sixteenValve&&!p.sleeper)
// In the tail, or behind the seats.
export const aft=p=>!!p?.rearEngine||p?.engineAt==='middle'
