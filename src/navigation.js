import * as T from 'three'

// 20 cm cells from scripts/house-grid.mjs. 2 = solid, 1 = body clearance.
const inside=p=>Math.abs(p.x-8)<19 && Math.abs(p.z+32)<19
const index=p=>Math.round((p.x+12)*5)+200*Math.round((p.z+52)*5)
const center=i=>new T.Vector3(i%200/5-12,0,Math.floor(i/200)/5-52)
const clamp=p=>new T.Vector3(T.MathUtils.clamp(p.x,-10,26),0,T.MathUtils.clamp(p.z,-50,-14))

export function navigator(grid){
  const next=new Int32Array(grid.length),queue=new Int32Array(grid.length)
  let goal=-1
  function clear(a,b,threshold=1){
    if(!inside(a) && !inside(b)) return true
    // Traverse every crossed cell, including short crossings at corners.
    const ax=(a.x+12)*5, az=(a.z+52)*5
    const bx=(b.x+12)*5, bz=(b.z+52)*5
    let x=Math.round(ax), z=Math.round(az)
    const ex=Math.round(bx), ez=Math.round(bz)
    const sx=Math.sign(bx-ax),sz=Math.sign(bz-az)
    const tx=sx?1/Math.abs(bx-ax):Infinity,tz=sz?1/Math.abs(bz-az):Infinity
    let u=(.5+sx*(x-ax))*tx,v=(.5+sz*(z-az))*tz
    while(x!==ex || z!==ez){
      if(z===ez || (x!==ex && u<v)){x+=sx; u+=tx}
      else{z+=sz; v+=tz}
      if(x>=0 && x<200 && z>=0 && z<200 && grid[x+200*z]>=threshold)return false
    }
    return true
  }
  // One reverse flood shared by every pursuer, with no diagonal corner cuts.
  function target(player){
    const point=clamp(player)
    let id=index(point)
    if(grid[id]){
      let best=Infinity
      for(let x=-7;x<=7;x++)for(let z=-7;z<=7;z++){
        const j=index(point)+x+z*200
        if(grid[j] || x*x+z*z>=best || !clear(point,center(j),2)) continue
        best=x*x+z*z
        id=j
      }
    }
    if(goal===id)return
    goal=id
    next.fill(-1)
    next[id]=id
    queue[0]=id
    let end=1
    for(let head=0;head<end;head++){
      const i=queue[head]
      for(const j of [i+1,i-1,i+200,i-200]){
        if(j<0 || j>=grid.length || j%200<2 || j%200>197 || grid[j] || next[j]!==-1)continue
        next[j]=i
        queue[end++]=j
      }
    }
  }
  function route(p,player){
    if(!inside(p) || clear(p,player))return null
    let i=index(p)
    if(next[i]<0)return null
    let dest=center(i)
    for(let k=0;k<10 && i!==goal;k++){
      const j=next[i],candidate=center(j)
      if(!clear(p,candidate))break
      i=j
      dest=candidate
    }
    return dest.sub(p).setY(0)
  }
  function roomSpawn(player,seed=0){
    target(player)
    const primary=[], fallback=[]
    const px=player.x, pz=player.z
    // Scan walkable house interior cells (step 2 = 40cm) that are reachable and clear of walls.
    for(let gz=16;gz<184;gz+=2){
      for(let gx=16;gx<184;gx+=2){
        const i=gx+200*gz
        if(grid[i] || next[i]<0) continue
        if(grid[i+1] || grid[i-1] || grid[i+200] || grid[i-200]) continue
        const p=center(i)
        if(Math.abs(p.x-8)>12.2 || Math.abs(p.z+32)>9) continue
        const d=Math.hypot(p.x-px,p.z-pz)
        if(d<2.2 || d>11) continue
        if(clear(player,p,2)){
          if(d>=3.2) primary.push(p)
          else fallback.push(p)
        }else if(d>=3.2 && d<=9){
          fallback.push(p)
        }
      }
    }
    const pool=primary.length?primary:fallback
    if(!pool.length) return null
    return pool[((seed*2654435761)>>>0)%pool.length]
  }
  return {target,route,clear,inside,roomSpawn}
}

// Fold each upper arm down when the forward reach would intersect masonry.
export function guardArms(actor,arms,nav){
  if(!nav.inside(actor.position))return
  actor.updateMatrixWorld(true)
  for(const arm of arms){
    const shoulder=arm.getWorldPosition(new T.Vector3())
    const handDirection=arm.children[0].children[0].getWorldPosition(new T.Vector3()).sub(shoulder).normalize()
    const reach=new T.Vector3(0,0,.92).applyQuaternion(actor.quaternion).add(shoulder)
    if(nav.clear(shoulder,reach))continue
    const q=arm.parent.getWorldQuaternion(new T.Quaternion()).invert()
    const rotation=new T.Quaternion().setFromUnitVectors(handDirection.applyQuaternion(q),new T.Vector3(0,-1,-.35).normalize().applyQuaternion(actor.quaternion).applyQuaternion(q))
    arm.quaternion.premultiply(rotation)
  }
}
