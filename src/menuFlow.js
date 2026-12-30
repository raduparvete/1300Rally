// The order of the screens before a run, for the time trial and the rally.
// Rally Battle, the garage and the settings open from the main menu and go
// back to it.
export const steps=['mode','home','cars','stages','setup']
export const mainMenu=['trial','rally','battle','garage','settings']
export const before=screen=>steps[steps.indexOf(screen)-1]
// The row of the main menu that led to a screen.
export const menuRow=(screen,full=false)=>mainMenu.indexOf(mainMenu.includes(screen)?screen:full?'rally':'trial')
// These share the live picture of the car on its forest road.
const pictured=new Set(['mode','home','cars'])
export const onTitle=screen=>pictured.has(screen)
