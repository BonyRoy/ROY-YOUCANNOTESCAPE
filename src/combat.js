import {surround,spread} from './pursuit.js'
import shotgunURL from '../3d modals/animated_shotgun.glb?url'
import bossURL from '../3d modals/fat_zombie_idle_animated.glb?url'
import {shotgunModel,mutant} from './waveFive.js'
import fuelURL from '../3d modals/low_poly_jerry_can_-_fuel_can.glb?url'
import generatorURL from '../3d modals/low_poly_generator.glb?url'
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

export const actorURLs=[pistol,zombies,aid,gridURL,vectorURL,terminalURL,generatorURL,fuelURL,shotgunURL,bossURL]

export function parseActors([pistolBuf,zombiesBuf,aidBuf,gridBuf,vectorBuf,terminalBuf,generatorBuf,fuelBuf,shotgunBuf,bossBuf]){
  const loader=new GLTFLoader()
  return Promise.all([
    loader.parseAsync(pistolBuf,''),
    loader.parseAsync(zombiesBuf,''),
    loader.parseAsync(aidBuf,''),
    gridBuf,
    loader.parseAsync(vectorBuf,''),
    loader.parseAsync(terminalBuf,''),
    loader.parseAsync(generatorBuf,''),
    loader.parseAsync(fuelBuf,'').catch(error=>console.warn('Using built-in fuel can',error)),
    loader.parseAsync(shotgunBuf,''),loader.parseAsync(bossBuf,'')
  ])
}

export function combat(scene,camera,world,height,renderer,actors,limit,directWave=0){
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
  const warning=document.createElement('div')
  warning.id='reloadWarning'
  warning.setAttribute('role','status')
  warning.hidden=true
  document.body.append(warning)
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
  const shotgun=shotgunModel(actors[8],scene,overlay)
  let pump=false,hasShotgun=false,shells=5
  const bossRange=30,guardCount=20
  const bossHP=Array(2).fill(3000)
  const bosses=[]
  const bar=document.createElement('div')
  bar.id='mutant'
  bar.hidden=true
  document.body.append(bar)
  function updateBossBar(){
    let closest=null,distance=Infinity
    for(const e of enemies){
      if(!e.boss || e.dead)continue
      const p=e.actor.position
      const d=Math.hypot(camera.position.x-p.x,camera.position.z-p.z)
      if(d<distance){closest=e;distance=d}
    }
    bar.hidden=!closest
    if(!closest)return
    const life=bossHP[closest.id]
    const label='Nearest mutant '+(closest.id+1)+' · '+life+'/3000 · '+Math.ceil(distance)+' m'+
      (distance>bossRange?' · OUT OF RANGE':'')+(life<900?' · ENRAGED':'')
    if(bar.textContent!==label){
      bar.textContent=label
      bar.style.setProperty('--life',life/30+'%')
    }
  }
  const bossThreshold=100
  const fightingBoss=()=>bossAlive() && left<=bossThreshold
  const bossAlive=()=>wave===5 && bossHP.some(Boolean)
  const capacity=()=>pump?5:auto?42:15
  const duration=()=>pump?2.7:auto?2.25:1.35
  function storeAmmo(){
    if(pump)shells=rounds
    else if(auto)vectorRounds=rounds
    else pistolRounds=rounds
  }
  function equip(useVector,usePump=false){
    if(loading || hiding || (auto===useVector && pump===usePump))return
    if((useVector && !owned) || (usePump && !hasShotgun))return
    storeAmmo()
    if(auto && !usePump){
      hiding=.26
      vector.play('Hide',hiding)
    }
    auto=useVector
    pump=usePump
    if(auto)vector.play('Draw',.32)
    if(pump)shotgun.play('Take',.45)
    rounds=pump?shells:auto?vectorRounds:pistolRounds
    kick=0
    elapsed=1
    showAmmo()
    save()
  }
  function switchWeapon(){
    if(!pump && !auto && owned)equip(true)
    else if(!pump && hasShotgun)equip(false,true)
    else equip(false)
  }
  function pickup(){
    if(!near || loading || hiding)return
    if(shotgun.pickup.visible){
      hasShotgun=true
      shotgun.pickup.visible=false
      equip(false,true)
    }else if(vector.pickup.visible){
      owned=true
      vector.pickup.visible=false
      equip(true)
    }else return
    near=false
    hint.hidden=true
  }
  let rounds=15, loading=0, savedKits, savedSpecial
  function showAmmo(){
    const touch=document.body.classList.contains('touch-mode')
    const low=!loading && rounds<=Math.floor(capacity()*.2)
    ammo.textContent=(pump?'Shotgun':auto?'Vector':'Pistol')+'  ·  '+(loading?'Reloading…':rounds+' / '+capacity()+(touch?'':'  ·  R to reload'))
    ammo.style.color=low?'#ff8269':'white'
    warning.hidden=!low
    warning.classList.toggle('empty',rounds===0)
    if(low){
      const hint=touch?'Tap Reload':'Press R'
      warning.textContent=(rounds?'Low ammo':'Empty')+' · '+hint
    }
  }
  function reload(){
    if(loading || hiding || rounds===capacity() || !hp) return
    loading=duration()
    if(pump)shotgun.play('ReloadStart',.45)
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
  const terminals=checkpoints(scene,camera,world,height,actors[5],actors[6].scene,actors[7]?.scene)
  let completed=[]
  const key='pine-valley.progress.v1'
  const counts=[20,50,80,150,200]
  // Retired wave sizes are only used to validate older saves.
  const retiredCounts=[250,300,350,400,500]
  const previousCounts=[20,50,80,150,200,300,550,700,850,1000]
  const size=n=>counts[n-1]
  let best=0, lifetime=0, runKills=0
  let wave=directWave||1, left=size(wave), serial=0, restored=false
  try{
    const data=directWave?null:JSON.parse(localStorage.getItem(key))
    // Preserve the fraction remaining in saves from the old doubling schedule.
    const previousThird=data?.schedule===2 && data.wave===3
    const oldSize=previousThird ? 100 : data && !data.schedule ? 5*2**(data.wave-1) : data?.schedule===4 ? (size(data.wave) ?? retiredCounts[data.wave-6]) : previousCounts[data?.wave-1]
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
      hasShotgun=wave>=5 && data.hasShotgun===true
      pump=hasShotgun && data.pump===true && !auto
      if(Number.isInteger(data.shells) && data.shells>=0 && data.shells<=5)shells=data.shells
      const validHP=n=>Number.isInteger(n) && n>=0 && n<=3000
      if(data.wave>counts.length || (wave===5 && data.bossHP===0))bossHP.fill(0)
      else if(wave===5){
        const saved=data.bossHP
        if(Array.isArray(saved) && [bossHP.length,4,10].includes(saved.length) && saved.every(validHP)){
          // Credit kills and damage from the earlier finales first.
          const kept=saved.length>bossHP.length?saved.slice().sort((a,b)=>a-b).slice(0,bossHP.length):saved
          kept.forEach((life,i)=>bossHP[i]=life)
          if(!bossHP.some(Boolean))left=0
        }else if(validHP(saved))bossHP[0]=saved
      }
      rounds=pump?shells:auto?vectorRounds:pistolRounds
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
    hud.textContent=fightingBoss()?`Wave 5 · ${bossHP.filter(Boolean).length} mutants left`:`Wave ${wave}   ·   ${left} left`
    if(!left && !bossAlive() && terminals.finished) best=Math.max(best,wave)
    storeAmmo()
    if(!fightingBoss())bar.hidden=true
    if(directWave)return
    const run=hp ? {hasShotgun,pump,shells,bossHP,wave,left,hp,runKills,completed:terminals.completed,rounds:pistolRounds,owned,auto,vectorRounds,kits:kits.positions(),special:kits.available} : {wave:1,left:size(1),hp:100}
    try{localStorage.setItem(key,JSON.stringify({...run,best,lifetime,schedule:4}))}
    catch(error){console.warn('Could not save progress',error)}
  }
  // Keep large waves playable by bringing in replacements as slots open.
  function reinforce(reveal=true){
    const inHouse=Math.abs(camera.position.x-8)<12.8 && Math.abs(camera.position.z+32)<9.6
    if(fightingBoss() && !enemies.some(e=>e.boss)){
      const centerX=inHouse?8:camera.position.x*.93
      const centerZ=inHouse?-18:camera.position.z*.93
      bossHP.forEach((life,id)=>{
        if(!life)return
        const angle=id*2*Math.PI/bossHP.length
        let x=centerX+Math.sin(angle)*14
        let z=centerZ+Math.cos(angle)*(inHouse?6:14)
        if(Math.abs(x-8)<15 && Math.abs(z+32)<12){
          z=z>-32?-19:-45
        }
        const rig=bosses[id]??=mutant({scene:clone(actors[9].scene),animations:actors[9].animations})
        const enemy=rig.spawn(x,height(x,z),z,reveal)
        enemy.id=id
        enemies.push(enemy)
        scene.add(enemy.actor)
      })
    }
    const target=fightingBoss()?guardCount:bossAlive()?Math.min(24,left,left-bossThreshold+guardCount):Math.min(24,left)
    const living=enemies.filter(e=>!e.boss && !e.dead).length
    for(let i=living;i<target;i++){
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
    shotgun.pickup.visible=wave>=5 && !hasShotgun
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
    if(hp) reinforce(false)
  }
  function reset(){
    wave=directWave||1
    runKills=0
    serial=0
    hp=100
    hasShotgun=pump=false
    shells=5
    bossHP.fill(3000)
    auto=owned=false
    vectorRounds=42
    rounds=pistolRounds=15
    left=size(wave)
    begin()
  }
  function advance(){
    if(left || bossAlive() || !terminals.finished || !hp || wave>=counts.length) return
    left=size(++wave)
    begin()
  }
  begin()
  const ray=new T.Ray(), point=new T.Vector3(),box=new T.Box3()
  function fire(){
    if(loading || hiding || !hp || (!left && !bossAlive() && terminals.finished) || ((auto || pump) && delay>0)) return
    if(!rounds){ click(); return }
    if(auto){
      delay=.1
      vector.play('Shoot',.1)
    }
    if(pump){
      delay=.85
      shotgun.play('Shoot',.85)
    }
    terminals.interrupt()
    rounds--
    showAmmo()
    shot(pump)
    elapsed=0
    kick=1
    ray.origin.copy(camera.position)
    camera.getWorldDirection(ray.direction)
    const hits=new Set()
    trace(hits)
    if(pump){
      for(let i=0;i<6;i++){
        const angle=i*Math.PI/3
        ray.direction.set(.067*Math.cos(angle),.067*Math.sin(angle),-1).normalize().applyQuaternion(camera.quaternion)
        trace(hits)
      }
    }
    save()
  }
  function targetUnderAim(hits){
    let nearest=world.rayIntersect(ray)?.distance ?? Infinity
    let victim
    for(const e of enemies){
      if(e.dead && !hits?.has(e)) continue
      const p=e.actor.position
      if(e.boss){
        if(Math.hypot(p.x-ray.origin.x,p.z-ray.origin.z)>bossRange)continue
        box.min.set(p.x-1.1,p.y,p.z-1.1)
        box.max.set(p.x+1.1,p.y+3.25,p.z+1.1)
      }else{
        box.min.set(p.x-.36,p.y,p.z-.35)
        box.max.set(p.x+.36,p.y+1.8,p.z+.4)
      }
      if(ray.intersectBox(box,point) && point.distanceTo(ray.origin)<nearest){
        nearest=point.distanceTo(ray.origin)
        victim=e
      }
    }
    return victim && {victim,nearest}
  }
  function trace(hits){
    const target=targetUnderAim(hits)
    if(!target)return
    const {victim,nearest}=target
    if(!hits.has(victim)){
      hits.add(victim)
      splatter(ray.at(nearest,new T.Vector3()))
      if(victim.boss){
        const head=ray.at(nearest,point).y-victim.actor.position.y>2.55
        bossHP[victim.id]=Math.max(0,bossHP[victim.id]-(pump?150:auto?20:30)*(head?3:1))
        if(bossHP[victim.id])return
      }
      if(victim.boss && !bossAlive()){
        // The horde falls with the last Mutant. Cancel unspawned reserves without awarding kills.
        for(const other of enemies){
          if(other.boss || other.dead)continue
          other.dead=.001
          lifetime++
          runKills++
        }
        left=0
      }
      victim.dead=.001
      lifetime++
      runKills++
      if(!victim.boss)left=Math.max(0,left-1)
      hud.animate([{color:'#ff7044'},{color:'white'}],240)
    }
  }
  function update(dt,dx=0,dz=0,onGround=true,held=false,realDt=dt,useHeld=false,autoFire=false){
    delay=delay<=dt+1e-6?0:delay-dt
    hiding=Math.max(0,hiding-dt)
    vector.update(dt)
    if(pump)shotgun.update(dt)
    if(shotgun.pickup.visible || vector.pickup.visible){
      const item=shotgun.pickup.visible?shotgun.pickup:vector.pickup
      const name=shotgun.pickup.visible?(document.body.classList.contains('touch-mode')?'Shotgun':'Shotgun [3]'):'KRISS Vector'
      item.rotation.y+=dt
      near=camera.position.distanceTo(item.position)<2
      hint.hidden=false
      const label=near?(document.body.classList.contains('touch-mode')?'EQUIP · Pick up ':'E · Pick up ')+name:name+' · Inside the house'
      if(hint.textContent!==label)hint.textContent=label
    }
    if(loading){
      const before=loading
      loading=Math.max(0,loading-dt)
      if(pump){
        for(const t of [2.25,1.9,1.55,1.2,.85]){
          if(before>t && loading<=t){shotgun.play('Reload',.35);click()}
        }
        if(before>.5 && loading<=.5)shotgun.play('ReloadEnd',.5)
      }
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
    if(autoFire && rounds && !delay && !loading && !hiding && !useHeld && hp){
      ray.origin.copy(camera.position)
      camera.getWorldDirection(ray.direction)
      if(targetUnderAim()){
        fire()
        if(!auto && !pump)delay=.3
      }
    }else if(held && auto && rounds && !delay)fire()
    let relocated=false
    const normalSpeed=Math.min(2.7,1.42+(wave-1)*.12)
    for(const e of enemies){
      const zombieSpeed=e.boss?(bossHP[e.id]<900?3.55:2.45):normalSpeed
      const walkRate=1.3*(zombieSpeed/1.42)
      const p=e.actor.position
      if(e.dead){
        e.dead+=dt
        e.actor.rotation.x=-Math.min(1,e.dead*2.5)*Math.PI/2
        if(e.dead>1) scene.remove(e.actor)
        continue
      }
      if(e.boss && !relocated && Math.hypot(camera.position.x-p.x,camera.position.z-p.z)>31){
        relocated=surround(e,enemies,camera.position,world,height,limit)
      }
      const delta=camera.position.clone().sub(p)
      delta.y=0
      e.actor.rotation.y=Math.atan2(delta.x,delta.z)
      const distance=delta.length()
      if(distance<closest){
        closest=distance
        pan=(-delta.x*Math.cos(camera.rotation.y)+delta.z*Math.sin(camera.rotation.y))/Math.max(.01,distance)
      }
      const visible=distance<(e.boss?2.1:1) && nav.clear(p,camera.position,2)
      if(visible && camera.position.y-p.y<2.6){
        if(!cooldown){
          cooldown=1
          hp=Math.max(0,hp-(e.boss?15:10))
          save()
          showHealth()
          if(e.boss)e.strike()
          else e.swing.reset().setEffectiveTimeScale(1.35).play()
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
        e.mixer.update(e.boss?dt:dt*walkRate)
        guardArms(e.actor,e.arms,nav)
        continue
      }
      if(e.boss){
        spread(e,enemies,delta,distance)
      }else{
        for(const other of enemies){
          if(other===e || other.dead)continue
          const away=p.clone().sub(other.actor.position).setY(0)
          if(away.length()<.9)delta.addScaledVector(away.normalize(),distance*1.2)
        }
      }
      if(distance>(e.boss?1.65:.83)){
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
      e.mixer.update(dt*(!e.boss && distance>.83?walkRate:1))
      guardArms(e.actor,e.arms,nav)
    }
    for(let i=enemies.length-1;i>=0;i--){
      if(enemies[i].dead>1) enemies.splice(i,1)
    }
    if(hp && terminals.update(realDt,useHeld))save()
    if(terminals.power.starting){
      for(const e of enemies)e.actor.visible=false
      return true
    }
    reinforce()
    if(wave===5)updateBossBar()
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
    shotgun.held.visible=pump
    shotgun.draw(kick,sway,bounce,loading)
    grip.visible=!vector.held.visible && !pump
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
  return {fire,reload,pickup,equip,switchWeapon,update,draw,compile,reset,advance,restored,
    get storyTarget(){
      if(wave===2)return vector.pickup.position
      if(wave===5)return shotgun.pickup.position
      return terminals.storyTarget
    },
    get cutscene(){return terminals.power.starting || bosses.some(b=>b.intro.active)},
    playCutscene(dt){
      const lead=bosses.find(b=>b?.intro.active)
      if(lead){
        const shot=lead.intro.frame(dt,camera)
        for(const b of bosses)if(b?.intro.active && b!==lead)b.intro.frame(dt,camera,false)
        for(const e of enemies)if(!e.boss)e.actor.visible=!lead.intro.active
        return shot
      }
      if(terminals.update(dt,false)){
        for(const e of enemies)e.actor.visible=true
        save()
      }
      return terminals.power.frame()
    },
    get result(){return {'Zombies killed':runKills,'Waves survived':wave,'Health remaining':hp+' / 100','Lifetime kills':lifetime}},
    get records(){return {best,lifetime}},
    get wave(){return wave},
    get dead(){return hp===0},
    get cleared(){return !bossAlive() && left===0 && !enemies.length && terminals.finished},
    get won(){return wave===counts.length && this.cleared && hp>0},
    get nextCount(){return size(wave+1)}
  }
}
