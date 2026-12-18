import helicopterURL from '../3d modals/helicopter_low-poly.glb?url'
import {ending} from './ending.js'
import {placeHouse,onFoundation} from './house.js'
import houseURL from '../3d modals/low-poly_furnished_abandoned_house.glb?url'
import {audioOn,audioOff} from './sound.js'
import {playIntro} from './intro.js'
import {showWave} from './wave.js'
import {combat,fetchActors,parseActors} from './combat.js'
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
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
  renderer.setSize(innerWidth, innerHeight)
}
resize()
window.addEventListener('resize',resize)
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
const keys=new Set()
const canvas=renderer.domElement
const active=()=>document.pointerLockElement===canvas
let finale=null
let dead=false, cleared=false
document.onpointerlockchange=()=>{
  keys.clear()
  if(finale)return
  button.hidden=active()
  if(!active()) audioOff()
  if((dead || cleared) && !active()) return
  button.textContent='Paused · Press Space or click to resume'
}
window.onblur=()=>keys.clear()
document.onkeydown=e=>{if(active()) keys.add(e.code)}
document.onkeyup=e=>keys.delete(e.code)
document.onmousemove=e=>{
  if(finale || !active()) return
  camera.rotation.y-=e.movementX*.002
  camera.rotation.x=T.MathUtils.clamp(camera.rotation.x-e.movementY*.002,-1.54,1.54)
}

const body=new Capsule(), step=new T.Vector3()
let grounded=true, velocity=0
const eye=1.62, radius=.29
function move(dt,speed){
  step.set(keys.has('KeyD')-keys.has('KeyA'),0,keys.has('KeyS')-keys.has('KeyW'))
  if(!step.lengthSq() && grounded) return
  step.normalize().applyAxisAngle(T.Object3D.DEFAULT_UP,camera.rotation.y)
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
  const fetchBuf=url=>fetch(url).then(response=>{
    if(!response.ok) throw new Error('Asset unavailable')
    return response.arrayBuffer()
  })
  // Download raw bytes in the background while the intro plays, then parse after it settles.
  const [,forestBuf,collisionBuf,actorBufs,houseBuf,heliBuf]=await Promise.all([
    intro.settled,
    fetchBuf(forestURL),
    fetchBuf(collisionURL),
    fetchActors(),
    fetchBuf(houseURL),
    fetchBuf(helicopterURL)
  ])
  const loader=new GLTFLoader()
  const [{scene:forest},world,actors,{scene:house},{scene:helicopter}]=await Promise.all([
    loader.parseAsync(forestBuf,''),
    Promise.resolve(loadTree(collisionBuf)),
    parseActors(actorBufs),
    loader.parseAsync(houseBuf,''),
    loader.parseAsync(heliBuf,'')
  ])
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
  const game=await combat(scene,camera,world,height,renderer,actors)
  atmosphere(game.wave)
  await Promise.all([renderer.compileAsync(scene,camera),game.compile()])
  renderer.render(scene,camera)
  game.draw()
  await new Promise(requestAnimationFrame)
  button.hidden=true
  await intro.reveal()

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
    if(active()) document.exitPointerLock()
    displayStats(records.hidden)
    toggle.blur()
  }
  function playEnding(){
    cleared=true
    keys.clear()
    audioOn()
    finale=ending(scene,renderer,camera,sky,helicopter,game.result)
    if(active())document.exitPointerLock()
    finale.button.onclick=()=>{
      if(!finale?.ready)return
      finale.close()
      finale=null
      button.click()
    }
  }
  document.addEventListener('keydown',e=>{
    if(finale){
      if(e.code==='Space' && !e.repeat){
        e.preventDefault()
        finale.button.click()
      }
      return
    }
    if(e.code==='KeyT' && !e.repeat) toggle.click()
    if(e.code==='Escape') displayStats(false)
    if(!active() && e.code==='Space'){
      e.preventDefault()
      if(!e.repeat) button.click()
      return
    }
    if(!active() || e.repeat) return
    if(e.code==='Space' && grounded) { grounded=false; velocity=5.9 }
    if(e.code==='KeyE') game.pickup()
    if(e.code==='Digit1') game.equip(false)
    if(e.code==='Digit2') game.equip(true)
    if(e.code==='KeyR') game.reload()
    if(e.code==='KeyF') game.fire()
  })
  button.disabled=false
  function prompt(){
    dead=game.dead
    cleared=game.cleared
    button.hidden=false
    showWave(dead?1:game.wave+Number(cleared && !game.won))
    if(dead) button.textContent=`You died · Start over · Space or click`
    else if(game.won) button.textContent='Watch ending · Space or click'
    else if(cleared) button.textContent=`Start next wave (${game.nextCount} zombies) · Space or click`
    else button.textContent=`${game.restored?'Continue':'Start'} · Space or click · WASD to move · F to shoot · R to reload`
  }
  prompt()
  let stride=0, gait=0, sprint=0, speed=2.9
  let savedEnding=game.won
  button.onclick=()=>{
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
      dead=cleared=false
    }
    displayStats(false)
    showWave(game.wave)
    atmosphere(game.wave)
    audioOn()
    last=performance.now()
    canvas.requestPointerLock()
  }
  let last=performance.now()
  renderer.setAnimationLoop(now=>{
    const realDt=Math.max(0,(now-last)/1000)
    const dt=Math.min(.05,realDt)
    last=now
    if(finale){finale.update(realDt);return}
    if(!active() || dead || cleared) return
    const running=keys.has('ShiftLeft') || keys.has('ShiftRight')
    const p=camera.position
    const x=p.x, z=p.z
    const moving=['KeyW','KeyA','KeyS','KeyD'].some(key=>keys.has(key))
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
    game.update(dt,p.x-x,p.z-z,contact,keys.has('KeyF'),realDt)
    if(game.won){
      playEnding()
      return
    }
    if(game.dead || game.cleared){
      prompt()
      document.exitPointerLock()
    }
    sky.position.copy(p)
    renderer.render(scene,camera)
    game.draw(sway,bounce,gait)
    camera.rotation.z=0
    p.y=baseY
  })
  window.addEventListener('resize',()=>renderer.render(scene,camera))
}
const intro=playIntro()
start().catch(error=>{
  intro.reveal(true)
  button.hidden=false
  console.error(error)
  button.textContent='Forest failed to load · Refresh to retry'
})
