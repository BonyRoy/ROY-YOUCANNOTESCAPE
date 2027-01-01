import {waveStory,showRecap} from './story.js'
import './pageInput.js'
import {mobile,touchControls} from './touch.js'
import {downloadAssets} from './download.js'
import helicopterURL from '../3d modals/helicopter_low-poly.glb?url'
import {ending} from './ending.js'
import {placeHouse,onFoundation} from './house.js'
import houseURL from '../3d modals/low-poly_furnished_abandoned_house.glb?url'
import {audioOn,audioOff} from './sound.js'
import {playIntro} from './intro.js'
import {showWave} from './wave.js'
import {combat,actorURLs,parseActors} from './combat.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import {loadTree} from './collision.js'
import collisionURL from './forest.bin?url'
import { Capsule } from 'three/addons/math/Capsule.js'
import forestURL from '../3d modals/pine_forest_at_sunset.glb?url'
import './style.css'

const scene = new T.Scene()
const camera = new T.PerspectiveCamera(72, 1, .045, 520)
camera.rotation.order = 'YXZ'
const renderer = new T.WebGLRenderer({antialias:true})
document.body.append(renderer.domElement)
function resize(){
  const viewport=mobile && window.visualViewport
  const width=Math.round(viewport?.width || innerWidth)
  const height=Math.round(viewport?.height || innerHeight)
  if(!width || !height)return
  document.documentElement.style.setProperty('--play-height',height+'px')
  // An iPhone Home Screen app can report a viewport shorter than the display
  // by the status bar height, even with viewport-fit=cover.
  if(mobile && (navigator.standalone || matchMedia('(display-mode: standalone)').matches)){
    document.documentElement.style.setProperty('--portrait-screen',Math.max(screen.width,screen.height)+'px')
  }
  camera.aspect=width/height
  camera.updateProjectionMatrix()
  // Keep the HUD at native resolution while reducing cinematic GPU work.
  const mobileStory=mobile && document.body.classList.contains('story-playing')
  const scale=mobileStory?Math.min(1,960/Math.max(width,height)):1.5
  renderer.setPixelRatio(Math.min(devicePixelRatio,scale))
  renderer.setSize(width,height)
}
resize()
window.addEventListener('resize',resize)
if(mobile){
  window.visualViewport?.addEventListener('resize',resize)
  window.addEventListener('orientationchange',()=>requestAnimationFrame(resize))
}
scene.fog = new T.FogExp2(0xffddbb,.0055)
const ambient=new T.HemisphereLight(0xfff4e6,0xbcb3a1,2)
scene.add(ambient)
const sun = new T.DirectionalLight(0xffd398,3)
sun.position.set(-4,4,-7)
scene.add(sun)
const sky = new T.Mesh(new T.SphereGeometry(390,48,32),new T.ShaderMaterial({
  uniforms:{night:{value:0}},
  side:T.BackSide,depthWrite:false,
  vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float night; varying vec3 v;void main(){
    vec3 d=normalize(v);
    float s=max(dot(d,normalize(vec3(-4.,4.,-7.))),0.);
    vec3 c=mix(vec3(1.,.72,.49),vec3(.16,.39,.68),smoothstep(0.,.76,d.y));
    gl_FragColor=vec4(c+vec3(1.,.65,.28)*pow(s,22.)+vec3(2.)*smoothstep(.9996,.9999,s),1.);
    gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(vec3(.045,.075,.11),vec3(.004,.01,.029),max(d.y,0.)),night);
    #include <colorspace_fragment>
  }`
}))
scene.add(sky)
function atmosphere(wave){
  const night=1-Math.exp(-.26*(wave-1))
  sky.material.uniforms.night.value=night
  ambient.intensity=2-1.12*night
  sun.intensity=3-2.65*night
  ambient.color.setHex(0xfff4e6).lerp(new T.Color(0x97b8ea),night)
  scene.fog.color.setHex(0xffddbb).lerp(new T.Color(0x334456),night)
  scene.fog.density=.0055+.045*night
}

let collisionWorld
const down = new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0))
let ground, limit
function height(x,z){
  if(onFoundation(x,z)) return 1.72
  down.ray.origin.set(x,10,z)
  return down.intersectObject(ground,false)[0].point.y
}

function mountains(rock){
  const vertices=[],uv=[],indices=[]
  const sides=512, rows=32
  for(let i=0;i<=sides;i++){
    const a=i*2*Math.PI/sides
    const peak=54+14*Math.sin(13*a)+9*Math.cos(23*a)+5*Math.sin(51*a)
    for(let j=0;j<=rows;j++){
      const t=j/rows
      const r=limit+75*t
      const h=-1.2+peak*(1-Math.abs(t-.64)/.64)+
        Math.min(1,t*10)*(3*Math.sin(81*a+5*t)+2*Math.cos(147*a-13*t)+Math.sin(19*j+203*a))
      vertices.push(r*Math.sin(a),h,r*Math.cos(a))
      uv.push(i/4,j/3)
      const k=i*(rows+1)+j
      if(i && j) indices.push(k-rows-2,k,k-1,k-rows-2,k-rows-1,k)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mat=rock.clone()
  mat.flatShading=true
  for(const map of [mat.map,mat.normalMap]) if(map){
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.needsUpdate=true
  }
  scene.add(new T.Mesh(geo,mat))
}

const button=document.querySelector('#menu button')
const aimSetting=document.querySelector('#aimSetting')
const aimSwitch=aimSetting.querySelector('input')
const keys=new Set()
const canvas=renderer.domElement
let touch=null,touchPlaying=false
const active=()=>mobile?touchPlaying:document.pointerLockElement===canvas
function stopPlay(){
  if(!mobile){document.exitPointerLock();return}
  touchPlaying=false
  touch.show(false)
  keys.clear()
  if(finale)return
  audioOff()
  if(dead || cleared)return
  aimSetting.hidden=false
  button.textContent='Tap to resume'
  button.hidden=false
}
if(mobile){
  document.body.classList.add('touch-mode')
  document.querySelectorAll('.use-key').forEach(el=>el.textContent='EQUIP')
  document.querySelectorAll('#briefing kbd').forEach(el=>{
    if(el.textContent==='F')el.textContent='Fire'
  })
  const finaleHelp=document.querySelector('#briefing dd:last-child')
  finaleHelp.textContent=finaleHelp.textContent.replace('Select it with 3 and reload with R','Tap Switch to change weapons and Reload')
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && touchPlaying)stopPlay()
  })
}
let finale=null, showingCutscene=false
let dead=false, cleared=false
const phone=mobile && (/iPhone|iPod|Android.*Mobile|Windows Phone/i.test(navigator.userAgent) ||
  (!/iPad|Macintosh/i.test(navigator.userAgent) && Math.min(screen.width,screen.height)<600))
const portrait=matchMedia('(orientation: portrait)')
const rotatePhone=document.querySelector('#rotatePhone')
function checkOrientation(){
  if(phone && portrait.matches){
    if(touchPlaying)stopPlay()
    if(finale)audioOff()
    if(!rotatePhone.open)rotatePhone.showModal()
  }else if(rotatePhone.open){
    rotatePhone.close()
    resize()
    if(finale)audioOn()
  }
}
if(phone){
  rotatePhone.oncancel=e=>e.preventDefault()
  portrait.addEventListener('change',checkOrientation)
  checkOrientation()
}
document.onpointerlockchange=()=>{
  if(mobile)return
  keys.clear()
  if(finale)return
  button.hidden=active()
  if(!active()) audioOff()
  if((dead || cleared) && !active()) return
  button.textContent='Paused · Press Space or click to resume'
}
window.onblur=()=>{keys.clear();if(touchPlaying)stopPlay()}
document.onkeydown=e=>{if(active()) keys.add(e.code)}
document.onkeyup=e=>keys.delete(e.code)
document.onmousemove=e=>{if(!mobile)look(e.movementX*.002,e.movementY*.002)}
function look(dx,dy){
  if(finale || showingCutscene || !active()) return
  camera.rotation.y-=dx
  camera.rotation.x=T.MathUtils.clamp(camera.rotation.x-dy,-1.54,1.54)
}

const body=new Capsule(), step=new T.Vector3()
let grounded=true, velocity=0
const eye=1.62, radius=.29
function move(dt,speed){
  step.set(keys.has('KeyD')-keys.has('KeyA'),0,keys.has('KeyS')-keys.has('KeyW'))
  if(touch && !step.lengthSq())step.set(touch.axis.x,0,touch.axis.z)
  if(!step.lengthSq() && grounded) return
  step.clampLength(0,1).applyAxisAngle(T.Object3D.DEFAULT_UP,camera.rotation.y)
  step.multiplyScalar(dt*speed)
  const p=camera.position
  const next=p.clone().add(step)
  next.y=0
  next.clampLength(0,limit-radius)
  velocity-=15*dt
  const floor=height(next.x,next.z)
  const feet=Math.max(floor,p.y-eye+velocity*dt)
  grounded=feet<=floor && velocity<=0
  body.radius=radius
  body.start.set(next.x,feet+radius,next.z)
  body.end.set(next.x,feet+eye-.16,next.z)
  for(let i=0;i<5;i++){
    const hit=collisionWorld.capsuleIntersect(body)
    if(!hit || hit.depth<.00001) break
    if(hit.normal.y>.55 && velocity<=0) grounded=true
    if(hit.normal.y<-.55 && velocity>0) velocity=0
    body.translate(hit.normal.multiplyScalar(hit.depth+.0001))
  }
  if(grounded) velocity=0
  next.set(body.start.x,0,body.start.z).clampLength(0,limit-radius)
  p.set(next.x,Math.max(body.start.y-radius,height(next.x,next.z))+eye,next.z)
}

async function start(){
  // Show only the groups still outstanding as parallel requests finish.
  function trackStage(start,verb){
    const pending=new Set(['forest','collision map','weapons and creatures','house','helicopter'])
    function report(){
      const detail=pending.size?verb+' '+[...pending].join(', '):start?'Placing trees and building the house':'Setting up 3D models'
      intro?.progress(start+(5-pending.size)*8,detail)
    }
    report()
    return (name,promise)=>promise.then(value=>{
      pending.delete(name)
      report()
      return value
    })
  }
  const paint=()=>intro?new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))):Promise.resolve()
  const [,buffers]=await Promise.all([
    intro?.settled,
    downloadAssets([forestURL,collisionURL,houseURL,helicopterURL,...actorURLs],intro?.transfer,
      Number(document.querySelector('meta[name="game-asset-bytes"]')?.content)||0)
  ])
  const [forestBuf,collisionBuf,houseBuf,heliBuf,...actorBufs]=buffers
  const prepare=trackStage(40,'Preparing')
  await paint()
  const loader=new GLTFLoader()
  const [{scene:forest},world,actors,{scene:house},{scene:helicopter}]=await Promise.all([
    prepare('forest',loader.parseAsync(forestBuf,'')),
    prepare('collision map',Promise.resolve(loadTree(collisionBuf))),
    prepare('weapons and creatures',parseActors(actorBufs)),
    prepare('house',loader.parseAsync(houseBuf,'')),
    prepare('helicopter',loader.parseAsync(heliBuf,''))
  ])
  await paint()
  collisionWorld=world
  forest.updateMatrixWorld(true)
  let rock
  forest.traverse(o=>{
    if(!o.isMesh) return
    const name=o.material.name
    if(name==='ground') ground=o
    if(name==='rock') rock=o.material
  })
  limit=new T.Box3().setFromObject(ground).max.x-6
  mountains(rock)
  scene.add(forest)
  placeHouse(scene,forest,world,house)
  camera.position.set(0,height(0,0)+eye,0)
  intro?.progress(85,'Setting up weapons, enemies and supplies')
  await paint()
  const game=await combat(scene,camera,world,height,renderer,actors,limit,directWave)
  if(phone){
    const messages=document.createElement('div')
    messages.id='phoneMessages'
    messages.append(...document.querySelectorAll('#mutant,#terminals,#weaponHint'))
    document.body.append(messages)
    document.body.classList.add('phone-hud')
  }
  atmosphere(game.wave)
  intro?.progress(90,'Compiling shaders for the forest and weapons')
  await paint()
  await Promise.all([renderer.compileAsync(scene,camera),game.compile()])
  intro?.progress(97,'Rendering the first frame')
  await paint()
  renderer.render(scene,camera)
  game.draw()
  await new Promise(requestAnimationFrame)
  button.hidden=true
  await intro?.reveal()

  const stats=document.querySelector('#stats')
  const toggle=stats.querySelector('button')
  const records=document.querySelector('#records')
  stats.hidden=false
  function displayStats(open){
    records.hidden=!open
    toggle.setAttribute('aria-expanded',String(open))
    document.querySelector('#best').textContent=game.records.best
    document.querySelector('#lifetime').textContent=game.records.lifetime.toLocaleString()
  }
  toggle.onclick=()=>{
    if(active()) stopPlay()
    displayStats(records.hidden)
    toggle.blur()
  }
  function playEnding(){
    cleared=true
    keys.clear()
    audioOn()
    finale=ending(scene,renderer,camera,sky,helicopter,game.result,actors[9],height)
    if(mobile)finale.button.textContent='Play again'
    if(active())stopPlay()
    finale.button.onclick=()=>{
      if(!finale?.ready)return
      finale.close()
      finale=null
      button.click()
    }
  }
  document.addEventListener('keydown',e=>{
    if(rotatePhone.open)return
    if(finale){
      if(e.code==='Space' && !e.repeat){
        e.preventDefault()
        finale.button.click()
      }
      return
    }
    if(recap){
      if(e.code==='Space'){
        e.preventDefault()
        if(!e.repeat)recap.querySelector('button').click()
      }
      return
    }
    if(story && active()){
      if(e.code==='Space' && !e.repeat)story.skip()
      return
    }
    if(showingCutscene && active())return
    if(e.code==='KeyT' && !e.repeat) toggle.click()
    if(e.code==='Escape') displayStats(false)
    if(!active() && e.code==='Space'){
      e.preventDefault()
      if(!e.repeat) button.click()
      return
    }
    if(!active() || e.repeat) return
    action(e.code)
  })
  function action(code){
    if(!active() || showingCutscene || finale || dead || cleared)return
    if(code==='Space' && grounded) { grounded=false; velocity=5.9 }
    if(code==='KeyE') game.pickup()
    if(code==='Digit1') game.equip(false)
    if(code==='Digit2') game.equip(true)
    if(code==='Switch') game.switchWeapon()
    if(code==='Digit3') game.equip(false,true)
    if(code==='KeyR') game.reload()
    if(code==='KeyF') game.fire()
  }
  if(mobile){
    touch=touchControls(action,look,stopPlay)
    const preference='pine-valley.autoFire'
    try{aimSwitch.checked=localStorage.getItem(preference)==='on'}catch{}
    touch.setAutoFire(aimSwitch.checked)
    aimSwitch.onchange=()=>{
      touch.setAutoFire(aimSwitch.checked)
      try{localStorage.setItem(preference,aimSwitch.checked?'on':'off')}catch{}
    }
  }
  button.disabled=false
  function prompt(){
    dead=game.dead
    cleared=game.cleared
    button.hidden=false
    showWave(dead?(directWave||1):game.wave+Number(cleared && !game.won))
    if(mobile){
      button.textContent=dead?'Try again':game.won?'Watch ending':cleared?'Start next wave':game.restored?'Tap to continue':'Tap to play'
      return
    }
    if(dead) button.textContent=`You died · Start over · Space or click`
    else if(game.won) button.textContent='Watch ending · Space or click'
    else if(cleared) button.textContent=`Start next wave (${game.nextCount} zombies) · Space or click`
    else button.textContent=`${game.restored?'Continue':'Start'} · Space or click · WASD to move · F to shoot · R to reload`
  }
  prompt()
  let stride=0, gait=0, sprint=0, speed=2.9
  let story=null, recap=null, needsStory=!game.restored
  document.addEventListener('pointerdown',()=>{
    if(mobile && active())story?.skip()
  })
  let savedEnding=game.won
  button.onclick=()=>{
    if(rotatePhone.open)return
    aimSetting.hidden=true
    if(savedEnding){
      savedEnding=false
      playEnding()
      return
    }
    if(dead || cleared){
      camera.position.set(0,height(0,0)+eye,0)
      camera.rotation.set(0,0,0)
      grounded=true
      velocity=stride=gait=sprint=0
      speed=2.9
      if(dead || game.won) game.reset()
      else game.advance()
      needsStory=true
      dead=cleared=false
    }
    displayStats(false)
    showWave(game.wave)
    atmosphere(game.wave)
    audioOn()
    if(needsStory){
      story=waveStory(game.wave,camera,game.storyTarget,mobile)
      showingCutscene=true
      needsStory=false
    }
    last=performance.now()
    if(mobile){
      const root=document.documentElement
      if(document.fullscreenEnabled && !document.fullscreenElement && root.requestFullscreen){
        root.requestFullscreen({navigationUI:'hide'}).catch(()=>resize())
      }
      resize()
      touchPlaying=true
      button.hidden=true
      touch.show(!showingCutscene)
    }else canvas.requestPointerLock()
  }
  let last=performance.now()
  renderer.setAnimationLoop(now=>{
    const realDt=Math.max(0,(now-last)/1000)
    const dt=Math.min(.05,realDt)
    last=now
    if(rotatePhone.open)return
    if(finale){finale.update(realDt);return}
    if(recap || !active() || dead || cleared) return
    if(story){
      const shot=story.frame(realDt)
      if(shot){
        sky.position.copy(shot.position)
        renderer.render(scene,shot)
        if(game.wave===1)game.draw()
        return
      }
      story=null
      if(mobile)resize()
      showingCutscene=false
      keys.clear()
      sky.position.copy(camera.position)
      renderer.render(scene,camera)
      stopPlay()
      recap=showRecap(game.wave,()=>{
        recap=null
        button.click()
      })
      return
    }
    if(showingCutscene){
      const shot=game.playCutscene(Math.min(.1,realDt))
      if(game.cutscene){
        sky.position.copy(shot.position)
        renderer.render(scene,shot)
        return
      }
      showingCutscene=false
      touch?.show(true)
      document.body.classList.remove('power-shot')
      keys.clear()
      if(game.cleared){
        prompt()
        stopPlay()
      }
      sky.position.copy(camera.position)
      renderer.render(scene,camera)
      game.draw()
      return
    }
    const running=touch?.sprint || keys.has('ShiftLeft') || keys.has('ShiftRight')
    const p=camera.position
    const x=p.x, z=p.z
    const moving=touch?.axis.x || touch?.axis.z || ['KeyW','KeyA','KeyS','KeyD'].some(key=>keys.has(key))
    speed=T.MathUtils.damp(speed,running && moving ? 5.8 : 2.9,7,dt)
    // Keep each collision step shorter than the player's radius.
    const steps=Math.max(1,Math.ceil(dt/.016))
    for(let i=0;i<steps;i++) move(dt/steps,speed)
    const distance=Math.hypot(p.x-x,p.z-z)
    sprint=T.MathUtils.damp(sprint,running && distance>dt ? 1 : 0,10,dt)
    const contact=grounded || (velocity<=0 && velocity>-.85)
    gait=T.MathUtils.damp(gait,contact && running ? T.MathUtils.clamp(distance/Math.max(dt,.001)/5.8,0,1) : 0,13,dt)
    if(contact) stride+=distance*1.85
    camera.fov=72+5*sprint
    camera.updateProjectionMatrix()
    const baseY=p.y
    const sway=gait*Math.sin(stride)
    const bounce=gait*(Math.cos(2*stride)-.25*Math.cos(4*stride))
    p.y+=.037*bounce
    camera.rotation.z=-.006*sway
    game.update(dt,p.x-x,p.z-z,contact,keys.has('KeyF') || touch?.held('KeyF'),realDt,keys.has('KeyE') || touch?.use(),mobile && aimSwitch.checked)
    if(game.cutscene){
      p.y=baseY
      camera.rotation.z=0
      showingCutscene=true
      touch?.show(false)
      keys.clear()
      document.body.classList.add('power-shot')
      renderer.render(scene,game.playCutscene(0))
      return
    }
    if(game.won){
      playEnding()
      return
    }
    if(game.dead || game.cleared){
      prompt()
      stopPlay()
    }
    sky.position.copy(p)
    renderer.render(scene,camera)
    game.draw(sway,bounce,gait)
    camera.rotation.z=0
    p.y=baseY
  })
  const redraw=()=>{if(!active() && !finale){renderer.render(scene,camera);game.draw()}}
  window.addEventListener('resize',redraw)
  if(mobile)window.visualViewport?.addEventListener('resize',redraw)
}
const path=location.pathname.toLowerCase().replace(/\/$/,'')
const directWave=['/one','/two','/three','/four','/five'].indexOf(path)+1
const intro=directWave?null:playIntro()
start().catch(error=>{
  intro?.reveal(true)
  button.hidden=false
  button.disabled=false
  console.error(error)
  button.textContent='Forest failed to load · Click to retry'
  button.onclick=()=>location.reload()
})
