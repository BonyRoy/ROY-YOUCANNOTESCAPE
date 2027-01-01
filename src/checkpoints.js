import {generatorPower} from './power.js'
import {fuelCan} from './fuel.js'
import * as T from 'three'
import {Capsule} from 'three/addons/math/Capsule.js'

export function checkpoints(scene,camera,world,height,asset,generator,fuelModel){
  const useKey=document.body.classList.contains("touch-mode")?"EQUIP":"E"
  const can=fuelCan(fuelModel)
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
  const bounds=new T.Box3().setFromObject(generator)
  const scale=1.8/bounds.getSize(new T.Vector3()).x
  const center=bounds.getCenter(new T.Vector3())
  generator.scale.multiplyScalar(scale)
  generator.position.addScaledVector(new T.Vector3(center.x,bounds.min.y,center.z),-scale)
  // The engine stays in the clearing even when its objective markers are removed.
  const engine=new T.Group()
  engine.position.set(13,height(13,-21.4),-21.4)
  engine.rotation.y=-Math.PI/2
  engine.add(generator)
  scene.add(engine)
  const power=generatorPower(scene,camera,generator)
  let restart=false,needsFuel=false
  let sites=[],active=null,elapsed=0,interrupted=false
  const remaining=()=>sites.filter(s=>!s.done)
  function setDone(site){
    site.done=true
    if(site.fuel)site.root.visible=false
    site.marker.material=site.zone.material=status[1]
    site.mixer?.setTime(clip.duration)
  }
  function reset(wave,saved=[]){
    group.clear()
    sites=[]
    active=null
    interrupted=false
    elapsed=0
    restart=wave===3
    const total=restart?4:wave===4?5:0
    panel.hidden=bar.hidden=true
    // Stable positions per wave so a reload preserves the same route.
    let seed=wave*18731
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    for(let i=0;i<total;i++){
      const fuel=restart && i>0
      let x,z,y
      const isGenerator=restart && !fuel
      if(isGenerator){
        // The clearing-facing wall is at z=-22.4. Leave 10 cm behind the frame.
        ;({x,y,z}=engine.position)
        random() // Keep the fuel placement sequence stable for saved runs.
      }else for(let attempt=0;attempt<500;attempt++){
        const angle=(i+random())*2*Math.PI/total
        const r=fuel?40+random()*38:22+random()*87
        x=Math.sin(angle)*r
        z=Math.cos(angle)*r
        if(Math.abs(x-8)<18 && Math.abs(z+32)<15) continue
        if(sites.some(s=>Math.hypot(x-s.root.position.x,z-s.root.position.z)<12))continue
        y=height(x,z)
        probe.start.set(x,y+1.45,z)
        probe.end.set(x,y+1.55,z)
        if(!world.capsuleIntersect(probe))break
      }
      const root=new T.Group(), model=fuel?can.clone():restart?null:asset.scene.clone()
      if(!restart){
        model.scale.setScalar(.4)
        model.position.y=.04
      }
      if(model)root.add(model)
      root.position.set(x,y,z)
      const zone=new T.Mesh(ring,status[0]),marker=new T.Mesh(beacon,status[0])
      marker.position.y=3.18
      zone.position.y=.08
      zone.rotation.x=-Math.PI/2
      root.add(zone,marker)
      group.add(root)
      let mixer,action
      if(!restart){
        mixer=new T.AnimationMixer(model)
        action=mixer.clipAction(clip)
        action.setLoop(T.LoopOnce,1)
        action.clampWhenFinished=true
        action.play()
        mixer.setTime(0)
      }
      const site={id:i,fuel,root,marker,zone,mixer,action,done:false}
      sites.push(site)
      if(saved.includes(i) || (fuel && saved.includes(0)))setDone(site)
    }
    power.reset(wave,restart && sites[0].done)
    panel.hidden=!total
    count.textContent='Checkpoints '+(total-remaining().length)+' / '+total
    if(restart)showFuelGoal()
    label.textContent=''
  }
  function showFuelGoal(){
    const collected=sites.filter(s=>s.fuel && s.done).length
    needsFuel=collected<3
    count.textContent=needsFuel?'Fuel cans '+collected+' / 3':
      sites[0].done?'Generator running':'Restart the generator'
    sites[0].marker.visible=sites[0].zone.visible=collected===3
  }
  function update(dt,useHeld){
    const starting=power.starting
    power.update(dt)
    if(starting){
      if(power.starting)return false
      sites[0].marker.visible=sites[0].zone.visible=true
      return true
    }
    if(!sites.length)return false
    let closest=null,distance=Infinity,dx,dz
    for(const site of sites){
      if(site.done || (restart && needsFuel && !site.fuel))continue
      const p=site.root.position
      const x=p.x-camera.position.x,z=p.z-camera.position.z
      const d=Math.hypot(x,z)
      if(d<distance){distance=d;closest=site;dx=x;dz=z}
    }
    if(!closest)return false
    const behindWall=restart && !closest.fuel && camera.position.z<=-22.4
    const near=distance<=2.4 && !behindWall?closest:null
    if(active!==near){
      if(active?.action){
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
    if(near.fuel){
      bar.hidden=true
      label.textContent=useKey+' · Collect fuel'
      if(!useHeld)return false
      setDone(near)
      showFuelGoal()
      label.textContent='Fuel collected'
      active=null
      return true
    }
    if(restart && !useHeld){
      elapsed=bar.value=0
      interrupted=false
      label.textContent='Hold '+useKey+' · 5 s'
      return false
    }
    if(!restart)near.root.rotation.y=Math.atan2(dz,-dx)
    near.mixer?.update(dt)
    elapsed=interrupted?0:Math.min(5,elapsed+dt)
    interrupted=false
    bar.value=elapsed
    label.textContent=(restart?'Hold '+useKey+' · ':'Stay close · ')+elapsed.toFixed(1)+' / 5 s'
    if(elapsed<5-1e-6)return false
    setDone(near)
    if(restart){
      near.marker.visible=near.zone.visible=false
      power.start()
    }
    active=null
    bar.hidden=true
    count.textContent=restart?'Generator running':'Checkpoints '+(sites.length-remaining().length)+' / '+sites.length
    label.textContent=restart?'Power restored':'Activated'
    panel.animate([{color:'#50ffab'},{color:'white'}],900)
    return true
  }
  return {reset,update,power,
    get storyTarget(){return sites.find(s=>s.fuel)?.root.position ?? sites[0]?.root.position},interrupt(){interrupted=true;elapsed=0;bar.value=0},
    get completed(){return sites.filter(s=>s.done).map(s=>s.id)},
    get finished(){return !power.starting && sites.every(s=>s.done)}}
}
