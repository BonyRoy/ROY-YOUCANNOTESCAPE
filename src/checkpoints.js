import * as T from 'three'
import {Capsule} from 'three/addons/math/Capsule.js'

export function checkpoints(scene,camera,world,height,asset){
  const group=new T.Group()
  scene.add(group)
  const panel=document.createElement('div')
  panel.id='terminals'
  panel.innerHTML='<div><b></b><span></span></div><progress max="5" value="0"></progress>'
  document.body.append(panel)
  const [count,label,bar]=panel.querySelectorAll('b,span,progress')
  const clip=asset.animations[0]
  const ring=new T.RingGeometry(2.35,2.4,64)
  const status=[0xffab37,0x50ffab].map(color=>new T.MeshBasicMaterial({color,side:T.DoubleSide}))
  const beacon=new T.OctahedronGeometry(.15)
  const probe=new Capsule()
  probe.radius=1.45
  let sites=[],active=null,elapsed=0,interrupted=false
  const remaining=()=>sites.filter(s=>!s.done)
  function setDone(site){
    site.done=true
    site.marker.material=site.zone.material=status[1]
    site.mixer.setTime(clip.duration)
  }
  function reset(wave,saved=[]){
    group.clear()
    sites=[]
    active=null
    interrupted=false
    elapsed=0
    const total=Math.max(0,wave-3)*5
    panel.hidden=bar.hidden=true
    // Stable positions per wave so a reload preserves the same route.
    let seed=wave*18731
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    for(let i=0;i<total;i++){
      let x,z,y
      for(let attempt=0;attempt<500;attempt++){
        const angle=(i+random())*2*Math.PI/total
        const r=22+random()*87
        x=Math.sin(angle)*r
        z=Math.cos(angle)*r
        if(Math.abs(x-8)<18 && Math.abs(z+32)<15) continue
        if(sites.some(s=>Math.hypot(x-s.root.position.x,z-s.root.position.z)<12))continue
        y=height(x,z)
        probe.start.set(x,y+1.45,z)
        probe.end.set(x,y+1.55,z)
        if(!world.capsuleIntersect(probe))break
      }
      const root=new T.Group(), model=asset.scene.clone()
      model.scale.setScalar(.4)
      model.position.y=.04
      root.position.set(x,y,z)
      const zone=new T.Mesh(ring,status[0]),marker=new T.Mesh(beacon,status[0])
      marker.position.y=3.18
      zone.position.y=.08
      zone.rotation.x=-Math.PI/2
      root.add(model,zone,marker)
      group.add(root)
      const mixer=new T.AnimationMixer(model)
      const action=mixer.clipAction(clip)
      action.setLoop(T.LoopOnce,1)
      action.clampWhenFinished=true
      action.play()
      mixer.setTime(0)
      const site={id:i,root,marker,zone,mixer,action,done:false}
      sites.push(site)
      if(saved.includes(i))setDone(site)
    }
    panel.hidden=!total
    count.textContent='Checkpoints '+(total-remaining().length)+' / '+total
    label.textContent=''
  }
  function update(dt){
    if(!sites.length)return false
    let closest=null,distance=Infinity,dx,dz
    for(const site of sites){
      if(site.done)continue
      const p=site.root.position
      const x=p.x-camera.position.x,z=p.z-camera.position.z
      const d=Math.hypot(x,z)
      if(d<distance){distance=d;closest=site;dx=x;dz=z}
    }
    if(!closest)return false
    const near=distance<=2.4?closest:null
    if(active!==near){
      if(active){
        active.action.reset().play()
        active.mixer.setTime(0)
      }
      active=near
      elapsed=0
    }
    bar.hidden=!near
    if(!near){
      const angle=Math.atan2(-dx,-dz)-camera.rotation.y
      const arrow=['↑','↖','←','↙','↓','↘','→','↗'][(Math.round(angle*4/Math.PI)%8+8)%8]
      label.textContent=arrow+'  '+Math.ceil(distance)+' m'
      interrupted=false
      return false
    }
    near.root.rotation.y=Math.atan2(dz,-dx)
    near.mixer.update(dt)
    elapsed=interrupted?0:Math.min(5,elapsed+dt)
    interrupted=false
    bar.value=elapsed
    label.textContent='Stay close · '+elapsed.toFixed(1)+' / 5 s'
    if(elapsed<5-1e-6)return false
    setDone(near)
    active=null
    bar.hidden=true
    count.textContent='Checkpoints '+(sites.length-remaining().length)+' / '+sites.length
    label.textContent='Activated'
    panel.animate([{color:'#50ffab'},{color:'white'}],900)
    return true
  }
  return {reset,update,interrupt(){interrupted=true;elapsed=0;bar.value=0},
    get completed(){return sites.filter(s=>s.done).map(s=>s.id)},
    get finished(){return sites.every(s=>s.done)}}
}
