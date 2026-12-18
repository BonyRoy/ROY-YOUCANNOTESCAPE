import terminalURL from '../3d modals/sci_fi_display_animated.glb?url'
import {checkpoints} from './checkpoints.js'
import vectorURL from '../3d modals/kriss_vector_animated_free.glb?url'
import {vectorModel} from './vector.js'
import gridURL from './house-grid.bin?url'
import {navigator,guardArms} from './navigation.js'
import aid from '../3d modals/first_aid_low_poly.glb?url'
import {shot,click,tickSound} from './sound.js'
import {supplies} from './supplies.js'
import {makeHand} from './hand.js'
import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import pistol from '../3d modals/low_poly_9mm_hand_gun.glb?url'
import zombies from '../3d modals/polyart_zombies_with_animations_free_pack.glb?url'

function fetchBuffer(url){
  return fetch(url).then(r=>{
    if(!r.ok) throw new Error('Asset unavailable: '+url)
    return r.arrayBuffer()
  })
}

export function fetchActors(){
  return Promise.all([pistol,zombies,aid,gridURL,vectorURL,terminalURL].map(fetchBuffer))
}

export function parseActors([pistolBuf,zombiesBuf,aidBuf,gridBuf,vectorBuf,terminalBuf]){
  const loader=new GLTFLoader()
  return Promise.all([
    loader.parseAsync(pistolBuf,''),
    loader.parseAsync(zombiesBuf,''),
    loader.parseAsync(aidBuf,''),
    gridBuf,
    loader.parseAsync(vectorBuf,''),
    loader.parseAsync(terminalBuf,'')
  ])
}

export function combat(scene,camera,world,height,renderer,actors){
  const [{scene:gun,animations:[gunTake]},{scene:pack,animations}]=actors
  const nav=navigator(new Uint8Array(actors[3]))
  const overlay=new T.Scene(), view=new T.PerspectiveCamera(60,1,.01,3)
  gun.getObjectByName('Gun').quaternion.identity()
  gun.rotation.y=Math.PI
  // Sample a single shot from the automatic burst, excluding the turntable.
  const parts=new T.AnimationMixer(gun)
  const brass=new T.AnimationMixer(gun)
  const tracksFor=pattern=>new T.AnimationClip('shot',gunTake.duration,
    gunTake.tracks.filter(track=>pattern.test(track.name)))
  parts.clipAction(tracksFor(/^(Slide|Magazine|polySurface3)\./)).play()
  brass.clipAction(tracksFor(/^Gating_Shell\./)).play()
  const casing=gun.getObjectByName('Gating_Shell')
  gun.traverse(o=>{ if(/^Gating_Shell/.test(o.name)) o.visible=false })
  let elapsed=1
  function poseGun(){
    parts.setTime(4.8+Math.min(elapsed,.16))
    casing.visible=elapsed>=.08 && elapsed<.32
    if(casing.visible) brass.setTime(4.8+elapsed)
  }
  poseGun()
  const grip=new T.Group()
  const {hand,index}=makeHand()
  grip.add(gun,hand)
  const flash=new T.PointLight(0xffab44,0,2)
  flash.position.set(0,0,-.1)
  grip.add(flash)
  overlay.add(grip,new T.HemisphereLight(0xfff5e8,0x91867b,2.5))
  const light=new T.DirectionalLight(0xffe1be,3)
  light.position.set(-2,4,1)
  overlay.add(light)

  // Keep the walking rig and its tracks from the multi-character showcase.
  pack.updateMatrixWorld()
  const mesh=pack.getObjectByName('Object_344')
  const origin=mesh.skeleton.bones[0].getWorldPosition(new T.Vector3())
  const root=pack.getObjectByName('RootNode')
  let rig=mesh
  while(rig.parent!==root) rig=rig.parent
  // The two bipeds share bone order. Transfer rotations only, preserving proportions.
  const source=pack.getObjectByName('Object_9').skeleton.bones
  const swings=[]
  source.forEach((bone,i)=>{
    if(i<3 || i>29) return
    const track=animations[0].tracks.find(t=>t.name===bone.name+'.quaternion')
    if(!track) return
    const copy=track.clone()
    copy.name=mesh.skeleton.bones[i].name+'.quaternion'
    swings.push(copy)
  })
  const attack=T.AnimationUtils.subclip(new T.AnimationClip('swing',-1,swings),'contact',150,183,30)
  root.clear().add(rig)
  pack.position.copy(origin).negate()
  const tracks=animations[0].tracks.filter(t=>pack.getObjectByName(t.name.split('.')[0]))
  const walk=new T.AnimationClip('walk',6.5,tracks)
  mesh.frustumCulled=false
  const enemies=[]
  const hud=document.createElement('div')
  hud.id='score'
  document.body.append(hud)
  const health=document.createElement('div')
  health.id='health'
  const damage=document.createElement('div')
  damage.id='damage'
  document.body.append(damage,health)
  let hp=100, cooldown=0
  function showHealth(){
    damage.style.opacity=1-hp/100
    health.textContent='Health  '+hp
    health.style.setProperty('--hp',hp+'%')
  }
  showHealth()
  let kick=0
  function spawn(x,z){
    const actor=new T.Group(), model=clone(pack)
    actor.add(model)
    actor.scale.setScalar(1.1)
    actor.position.set(x,height(x,z),z)
    actor.rotation.y=Math.atan2(-x,-z)
    const mixer=new T.AnimationMixer(model)
    mixer.clipAction(walk).play().time=Math.random()*6
    scene.add(actor)
    const swing=mixer.clipAction(attack)
    swing.setLoop(T.LoopOnce,1)
    const arms=model.getObjectByName('Object_344').skeleton.bones.filter(b=>b.name.includes('UpperArm'))
    enemies.push({actor,mixer,swing,arms,push:new T.Vector3()})
  }
  const kits=supplies(scene,camera,world,height,actors[2].scene)
  const ammo=document.createElement('div')
  ammo.id='ammo'
  const hit=document.createElement('div')
  hit.id='hit'
  hit.textContent='×'
  const plus=document.createElement('div')
  plus.id='heal'
  plus.textContent='+10 HP'
  document.body.append(ammo,hit,plus)
  const vector=vectorModel(actors[4],scene,overlay)
  const hint=document.createElement('div')
  hint.id='weaponHint'
  document.body.append(hint)
  let owned=false, auto=false, vectorRounds=42, pistolRounds=15
  let delay=0, hiding=0, near=false
  const capacity=()=>auto?42:15
  const duration=()=>auto?2.25:1.35
  function equip(useVector){
    if(loading || hiding || auto===useVector || !owned) return
    if(auto){
      vectorRounds=rounds
      hiding=.26
      vector.play('Hide',hiding)
    }else{
      pistolRounds=rounds
      vector.play('Draw',.32)
    }
    auto=useVector
    rounds=auto?vectorRounds:pistolRounds
    kick=0
    elapsed=1
    showAmmo()
    save()
  }
  function pickup(){
    if(!near || owned || loading || wave!==2) return
    owned=true
    vector.pickup.visible=false
    hint.hidden=true
    equip(true)
  }
  let rounds=15, loading=0, savedKits, savedSpecial
  function showAmmo(){
    ammo.textContent=(auto?'Vector':'Pistol')+'  ·  '+(loading?'Reloading…':rounds+' / '+capacity()+'  ·  R to reload')
    ammo.style.color=rounds<=3?'#ff8269':'white'
  }
  function reload(){
    if(loading || hiding || rounds===capacity() || !hp) return
    loading=duration()
    if(auto) vector.play("Reload",loading)
    click()
    showAmmo()
  }
  const drops=[]
  const bead=new T.SphereGeometry(.032,5,4)
  const red=new T.MeshBasicMaterial({color:0xb00911})
  function splatter(pos){
    hit.animate([{opacity:1,scale:'1.4'},{opacity:1,scale:'1',offset:.45},{opacity:0}],230)
    for(let i=0;i<21;i++){
      const drop=new T.Mesh(bead,red)
      drop.position.copy(pos)
      drop.scale.setScalar(.5+Math.random()*1.8)
      const velocity=new T.Vector3(Math.random()-.5,Math.random()-.22,Math.random()-.5).multiplyScalar(4)
      drops.push({drop,velocity,life:.48})
      scene.add(drop)
    }
  }
  const terminals=checkpoints(scene,camera,world,height,actors[5])
  let completed=[]
  const key='pine-valley.progress.v1'
  const counts=[20,50,80,150,200,300,550,700,850,1000]
  const size=n=>counts[n-1]
  let best=0, lifetime=0, runKills=0
  let wave=1, left=size(1), serial=0, restored=false
  try{
    const data=JSON.parse(localStorage.getItem(key))
    // Preserve the fraction remaining in saves from the old doubling schedule.
    const previousThird=data?.schedule===2 && data.wave===3
    const oldSize=previousThird ? 100 : data && !data.schedule ? 5*2**(data.wave-1) : size(data?.wave)
    if(data && Number.isSafeInteger(data.wave) && data.wave>=1 &&
       Number.isSafeInteger(oldSize) && Number.isInteger(data.left) &&
       data.left>=0 && data.left<=oldSize &&
       Number.isInteger(data.hp) && data.hp>=0 && data.hp<=100){
      wave=Math.min(counts.length,data.wave)
      left=data.wave>counts.length?0:Math.ceil(data.left*size(wave)/oldSize)
      if(previousThird) left=Math.max(0,size(3)-(oldSize-data.left))
      hp=data.hp
      if(Array.isArray(data.completed))completed=data.completed
      savedSpecial=data.special!==false
      if(Number.isInteger(data.rounds) && data.rounds>=0 && data.rounds<=15) pistolRounds=data.rounds
      owned=wave>=2 && data.owned===true
      auto=owned && data.auto===true
      if(owned && Number.isInteger(data.vectorRounds) && data.vectorRounds>=0 && data.vectorRounds<=42) vectorRounds=data.vectorRounds
      rounds=auto?vectorRounds:pistolRounds
      if(Array.isArray(data.kits) && data.kits.length<=10 && data.kits.every(p=>
        Array.isArray(p) && p.length===2 && p.every(Number.isFinite) && Math.hypot(...p)<120)) savedKits=data.kits
      // Older saves only recorded the current run.
      best=Math.min(counts.length,Number.isSafeInteger(data.best)?data.best:wave-Number(left>0))
      lifetime=Number.isSafeInteger(data.lifetime)?data.lifetime:oldSize*2-5-data.left
      runKills=Number.isSafeInteger(data.runKills)?data.runKills:
        counts.slice(0,wave).reduce((sum,n)=>sum+n,0)-left
      restored=true
    }
  }catch(error){ console.warn('Save unavailable',error) }

  function save(){
    hud.textContent=`Wave ${wave}   ·   ${left} left`
    if(!left && terminals.finished) best=Math.max(best,wave)
    if(auto) vectorRounds=rounds
    else pistolRounds=rounds
    const run=hp ? {wave,left,hp,runKills,completed:terminals.completed,rounds:pistolRounds,owned,auto,vectorRounds,kits:kits.positions(),special:kits.available} : {wave:1,left:size(1),hp:100}
    try{localStorage.setItem(key,JSON.stringify({...run,best,lifetime,schedule:3}))}
    catch(error){console.warn('Could not save progress',error)}
  }
  // Keep large waves playable by bringing in replacements as slots open.
  function reinforce(){
    const inHouse=Math.abs(camera.position.x-8)<12.8 && Math.abs(camera.position.z+32)<9.6
    while(enemies.length<Math.min(24,left)){
      const s=serial++
      if(inHouse){
        const indoor=nav.roomSpawn(camera.position,s)
        if(indoor){ spawn(indoor.x,indoor.z); continue }
      }
      const angle=s*2.39996+.28
      const range=10+serial%8
      const pos=camera.position.clone()
      pos.y=0
      pos.x+=range*Math.sin(angle)
      pos.z-=range*Math.cos(angle)
      if(pos.length()>121){
        pos.x-=2*range*Math.sin(angle)
        pos.z+=2*range*Math.cos(angle)
      }
      // New waves must approach from outside the building.
      if(Math.abs(pos.x-8)<14.5 && Math.abs(pos.z+32)<12){
        const factor=Math.min(14.6/Math.abs(Math.sin(angle)),12.1/Math.abs(Math.cos(angle)))
        pos.set(8+factor*Math.sin(angle),0,-32-factor*Math.cos(angle))
      }
      spawn(pos.x,pos.z)
    }
  }
  function begin(){
    for(const {actor} of enemies) scene.remove(actor)
    enemies.length=0
    cooldown=kick=loading=delay=hiding=0
    vector.pickup.visible=wave===2 && !owned
    near=false
    hint.hidden=true
    if(auto)vector.play('Draw',.32)
    for(const {drop} of drops) scene.remove(drop)
    drops.length=0
    terminals.reset(wave,completed)
    completed=[]
    kits.reset(savedKits,savedSpecial)
    savedSpecial=undefined
    savedKits=undefined
    showAmmo()
    elapsed=1
    poseGun()
    for(const animation of damage.getAnimations()) animation.cancel()
    showHealth()
    save()
    if(hp) reinforce()
  }
  function reset(){
    wave=1
    runKills=0
    serial=0
    hp=100
    auto=owned=false
    vectorRounds=42
    rounds=pistolRounds=15
    left=size(wave)
    begin()
  }
  function advance(){
    if(left || !terminals.finished || !hp || wave>=counts.length) return
    left=size(++wave)
    begin()
  }
  begin()
  const ray=new T.Ray(), point=new T.Vector3(),box=new T.Box3()
  function fire(){
    if(loading || hiding || !hp || (!left && terminals.finished) || (auto && delay>0)) return
    if(!rounds){ click(); return }
    if(auto){
      delay=.1
      vector.play('Shoot',.1)
    }
    terminals.interrupt()
    rounds--
    showAmmo()
    shot()
    elapsed=0
    kick=1
    ray.origin.copy(camera.position)
    camera.getWorldDirection(ray.direction)
    let nearest=world.rayIntersect(ray)?.distance ?? Infinity
    let victim
    for(const e of enemies){
      if(e.dead) continue
      const p=e.actor.position
      box.min.set(p.x-.36,p.y,p.z-.35)
      box.max.set(p.x+.36,p.y+1.8,p.z+.4)
      if(ray.intersectBox(box,point) && point.distanceTo(ray.origin)<nearest){
        nearest=point.distanceTo(ray.origin)
        victim=e
      }
    }
    if(victim){
      splatter(ray.at(nearest,new T.Vector3()))
      victim.dead=.001
      lifetime++
      runKills++
      left--
      hud.animate([{color:'#ff7044'},{color:'white'}],240)
    }
    save()
  }
  function update(dt,dx=0,dz=0,onGround=true,held=false,realDt=dt){
    delay=delay<=dt+1e-6?0:delay-dt
    hiding=Math.max(0,hiding-dt)
    vector.update(dt)
    if(vector.pickup.visible){
      vector.pickup.rotation.y+=dt
      near=camera.position.distanceTo(vector.pickup.position)<2
      hint.hidden=false
      const label=near?'E · Pick up KRISS Vector':'KRISS Vector · Inside the house'
      if(hint.textContent!==label)hint.textContent=label
    }
    if(loading){
      loading=Math.max(0,loading-dt)
      if(!loading){
        rounds=capacity()
        click()
        showAmmo()
        save()
      }
    }
    const heal=kits.collect(dt,hp)
    if(heal){
      hp=Math.min(100,hp+heal)
      plus.textContent=heal===100?'FULL HEALTH · 100 HP':'+10 HP'
      plus.style.color=heal===100?'#ffcf35':'#78ff9b'
      showHealth()
      save()
      plus.animate([{opacity:1,translate:'0 0'},{opacity:1,offset:.55},{opacity:0,translate:'0 -55px'}],1050)
    }
    for(let i=drops.length-1;i>=0;i--){
      const d=drops[i]
      d.velocity.y-=9*dt
      d.drop.position.addScaledVector(d.velocity,dt)
      d.life-=dt
      if(d.life<=0){scene.remove(d.drop);drops.splice(i,1)}
    }
    let closest=Infinity,pan=0
    cooldown=Math.max(0,cooldown-dt)
    nav.target(camera.position)
    const motion=new T.Vector3(dx,0,dz)
    elapsed+=dt
    poseGun()
    kick=Math.max(0,kick-dt*(auto?12:6))
    if(held && auto && rounds && !delay)fire()
    const zombieSpeed=Math.min(2.7,1.42+(wave-1)*.12)
    const walkRate=1.3*(zombieSpeed/1.42)
    for(const e of enemies){
      const p=e.actor.position
      if(e.dead){
        e.dead+=dt
        e.actor.rotation.x=-Math.min(1,e.dead*2.5)*Math.PI/2
        if(e.dead>1) scene.remove(e.actor)
        continue
      }
      const delta=camera.position.clone().sub(p)
      delta.y=0
      e.actor.rotation.y=Math.atan2(delta.x,delta.z)
      const distance=delta.length()
      if(distance<closest){
        closest=distance
        pan=(-delta.x*Math.cos(camera.rotation.y)+delta.z*Math.sin(camera.rotation.y))/Math.max(.01,distance)
      }
      const visible=distance<1 && nav.clear(p,camera.position,2)
      if(visible && camera.position.y-p.y<2.6){
        if(!cooldown){
          cooldown=1
          hp=Math.max(0,hp-10)
          save()
          showHealth()
          e.swing.reset().setEffectiveTimeScale(1.35).play()
          damage.animate([{opacity:Math.min(1,1-hp/100+.48)},{opacity:1-hp/100}],{duration:420,easing:'ease-out'})
          health.animate([{color:'#ff5040'},{color:'white'}],350)
        }
        if(motion.dot(delta)<0 && e.push.length()<.5){
          const forward=motion.clone().normalize()
          const side=new T.Vector3(-forward.z,0,forward.x)
          e.push.copy(forward).multiplyScalar(3).addScaledVector(side,side.dot(delta)>0?-6:6)
        }
      }
      if(e.push.length()>.15){
        const probe=new T.Ray(p.clone(),e.push.clone().normalize())
        probe.origin.y+=.8
        if(nav.clear(p,p.clone().addScaledVector(e.push,dt)) && !(world.rayIntersect(probe)?.distance<.45)){
          p.addScaledVector(e.push,dt)
          p.y=height(p.x,p.z)
        }
        e.push.multiplyScalar(Math.exp(-4*dt))
        e.mixer.update(dt)
        guardArms(e.actor,e.arms,nav)
        continue
      }
      const route=nav.route(p,camera.position)
      if(route && !visible){
        const length=route.length()
        if(length>.001){
          e.actor.rotation.y=Math.atan2(route.x,route.z)
          p.addScaledVector(route,Math.min(1,dt*zombieSpeed/length))
          p.y=height(p.x,p.z)
        }
        e.mixer.update(dt*walkRate)
        guardArms(e.actor,e.arms,nav)
        continue
      }
      for(const other of enemies){
        if(other===e || other.dead) continue
        const away=p.clone().sub(other.actor.position)
        away.y=0
        if(away.length()<.9) delta.addScaledVector(away.normalize(),distance*1.2)
      }
      if(distance>.83){
        const direction=delta.normalize()
        const probe=new T.Ray(p.clone(),direction.clone())
        probe.origin.y+=.86
        for(const angle of [0,.55,-.55,1.1,-1.1,1.65,-1.65]){
          probe.direction.copy(direction).applyAxisAngle(T.Object3D.DEFAULT_UP,angle)
          if(!nav.clear(p,p.clone().addScaledVector(probe.direction,dt*zombieSpeed)))continue
          if(world.rayIntersect(probe)?.distance<.58) continue
          p.addScaledVector(probe.direction,dt*zombieSpeed)
          p.y=height(p.x,p.z)
          break
        }
      }
      e.mixer.update(dt*(distance>.83?walkRate:1))
      guardArms(e.actor,e.arms,nav)
    }
    for(let i=enemies.length-1;i>=0;i--){
      if(enemies[i].dead>1) enemies.splice(i,1)
    }
    if(hp && terminals.update(realDt))save()
    reinforce()
    tickSound(dt,hp,onGround?motion.length():0,closest,pan)
    return hp>0
  }
  function draw(sway=0,bounce=0,gait=0){
    view.aspect=camera.aspect
    view.updateProjectionMatrix()
    grip.position.set(Math.min(.145,.14*view.aspect)+.021*sway,-.079-.015*gait+.012*bounce,-.54+.035*kick+.012*sway)
    grip.rotation.set(.105+kick*.18-.04*gait+.026*bounce,.13+.035*sway,-.065*sway)
    const tilt=Math.sin(Math.PI*loading/1.35)
    grip.rotation.z+=tilt*.92
    grip.rotation.x-=tilt*.33
    grip.position.y-=tilt*.08
    index.position.z=kick*5
    flash.intensity=kick>.62?1.8:0
    vector.held.visible=auto || hiding>0
    grip.visible=!vector.held.visible
    if(vector.held.visible) vector.draw(view,kick,sway,bounce)
    renderer.autoClear=false
    renderer.clearDepth()
    renderer.render(overlay,view)
    renderer.autoClear=true
  }
  async function compile(){
    grip.visible=true
    vector.held.visible=true
    await renderer.compileAsync(overlay,view)
  }
  return {fire,reload,pickup,equip,update,draw,compile,reset,advance,restored,
    get result(){return {'Zombies killed':runKills,'Final wave checkpoints':terminals.completed.length,'Health remaining':hp+' / 100','Lifetime kills':lifetime}},
    get records(){return {best,lifetime}},
    get wave(){return wave},
    get dead(){return hp===0},
    get cleared(){return left===0 && !enemies.length && terminals.finished},
    get won(){return wave===counts.length && this.cleared && hp>0},
    get nextCount(){return size(wave+1)}
  }
}
