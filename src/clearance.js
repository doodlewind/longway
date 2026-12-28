// Shrub tips can overhang the shoulder on a sharp bend even when the
// roots are on the bank. A horizontal disc encloses every vertex of a
// crown under rotation. The second coefficient bounds the chord error
// from curvature over the few metres occupied by a plant.
import {route} from './route.js'

export const branchRadius=.811
export function trimScrub(base,shoots,cards){
  function scale(x,s,radius){
    const gap=Math.abs(x-route(s).x)-4.03
    if(gap>=1.426*radius)return 1
    const dx=route(s+.5).x-route(s-.5).x
    return Math.max(0,Math.min(1,gap/(radius*Math.hypot(1,dx)+.016*radius*radius)))
  }
  for(let k=0;k<shoots.length;k+=6){
    const h=shoots[k+3],w=shoots[k+4]
    const shrink=scale(shoots[k],base-shoots[k+2],branchRadius*h*Math.max(w,.71+.53*w))
    shoots[k+1]+=h*.223*(1.-shrink)
    shoots[k+3]*=shrink
  }
  for(let k=0;k<cards.length;k+=8){
    const w=cards[k+3],h=cards[k+4]
    const shrink=scale(cards[k],base-cards[k+2],w*.606+.041)
    cards[k+1]+=h*.224*(1.-shrink)
    cards[k+3]*=shrink
    cards[k+4]*=shrink
  }
}
