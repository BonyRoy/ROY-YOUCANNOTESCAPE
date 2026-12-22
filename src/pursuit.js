import {Capsule} from 'three/addons/math/Capsule.js'

// Move the existing pursuer so health, animation and wave progress survive the move.
export function surround(enemy,enemies,player,world,height,limit){
  const p=enemy.actor.position
  const radius=enemy.boss?1.05:.45
  const probe=new Capsule()
  probe.radius=radius
  let best=null,score=-Infinity
  const start=Math.random()*Math.PI*2
  for(let i=0;i<18;i++){
    const angle=start+i*2.399963
    const range=13+Math.random()*9
    const x=player.x+range*Math.sin(angle),z=player.z+range*Math.cos(angle)
    if(Math.hypot(x,z)>limit-radius)continue
    if(Math.abs(x-8)<16 && Math.abs(z+32)<13)continue
    let gap=12
    for(const other of enemies){
      if(other===enemy || other.dead)continue
      const q=other.actor.position
      gap=Math.min(gap,Math.hypot(x-q.x,z-q.z)-(other.boss?1.05:.45))
    }
    if(gap<radius+1)continue
    const rank=gap+Math.random()*2
    if(rank<=score)continue
    const y=height(x,z)
    probe.start.set(x,y+radius+.08,z)
    probe.end.set(x,y+(enemy.boss?2.2:1.35),z)
    if(world.capsuleIntersect(probe))continue
    best={x,y,z}
    score=rank
  }
  if(!best)return false
  p.copy(best)
  enemy.push.set(0,0,0)
  enemy.actor.rotation.y=Math.atan2(player.x-p.x,player.z-p.z)
  return true
}

export function spread(enemy,enemies,delta,distance){
  const p=enemy.actor.position
  // Keep a consistent flank per pursuer, easing into a direct attack up close.
  enemy.flank??=Math.random()*1.2-.6
  const turn=enemy.flank*Math.min(1,Math.max(0,(distance-2)/7))
  const x=delta.x
  delta.x+=delta.z*turn
  delta.z-=x*turn
  for(const other of enemies){
    if(other===enemy || other.dead)continue
    const q=other.actor.position
    const dx=p.x-q.x,dz=p.z-q.z
    const gap=Math.hypot(dx,dz)
    const spacing=(enemy.boss?1.55:.85)+(other.boss?1.55:.85)
    if(gap>=spacing || gap<.001)continue
    const force=distance*1.6*(1-gap/spacing)/gap
    delta.x+=dx*force
    delta.z+=dz*force
  }
}
