export const mobile=new URLSearchParams(location.search).get('touch')==='1' ||
  navigator.maxTouchPoints>0 || window.matchMedia('(any-pointer: coarse)').matches ||
  /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)

export function touchControls(action,look,pause){
  const pad=document.createElement('div')
  pad.id='touchPad'
  pad.hidden=true
  pad.innerHTML=`
    <div class="stick move"><i></i><b>Move</b></div>
    <button data-key="Switch">Switch</button>
    <button data-key="KeyE">EQUIP</button>
    <button data-key="KeyR">Reload</button>
    <button data-key="Space">Jump</button>
    <button data-key="KeyF">Fire</button>
    <button data-key="Pause" aria-label="Pause">Ⅱ</button>`
  document.body.append(pad)
  const stick=pad.querySelector('.move')
  const fingers=new Map()
  const axis={x:0,z:0}
  let tap=false
  function center(){
    axis.x=axis.z=0
    stick.firstElementChild.style.transform=''
    stick.classList.remove('run')
  }
  function steer(e){
    const box=stick.getBoundingClientRect()
    const x=e.clientX-box.left-box.width/2,z=e.clientY-box.top-box.height/2
    const length=Math.hypot(x,z),radius=box.width*.32
    const strength=Math.min(1,Math.max(0,(length-5)/(radius-5)))
    const scale=strength/Math.max(1,length)
    axis.x=x*scale
    axis.z=z*scale
    stick.firstElementChild.style.transform='translate('+axis.x*radius+'px,'+axis.z*radius+'px)'
    stick.classList.toggle('run',length>=radius)
  }
  pad.oncontextmenu=e=>e.preventDefault()
  function down(e){
    const target=e.target.closest('button,.stick')||pad
    const code=target.dataset.key
    if(code==='Pause'){pause();return}
    if(target!==pad && [...fingers.values()].some(f=>f.target===target))return
    fingers.set(e.pointerId,{target,x:e.clientX,y:e.clientY})
    if(target===stick)steer(e)
    if(code){
      target.classList.add('pressed')
      if(code==='KeyE')tap=true
      action(code)
    }
  }
  function move(e){
    const f=fingers.get(e.pointerId)
    if(!f)return
    if(f.target===stick)steer(e)
    if(f.target===pad || f.target.dataset.key==='KeyF'){
      const sensitivity=2.6/Math.max(400,Math.min(innerHeight,innerWidth))
      look((e.clientX-f.x)*sensitivity,(e.clientY-f.y)*sensitivity)
      f.x=e.clientX
      f.y=e.clientY
    }
  }
  function up(e){
    const f=fingers.get(e.pointerId)
    if(!f)return
    if(f.target===stick)center()
    f.target.classList.remove('pressed')
    fingers.delete(e.pointerId)
  }
  // Touch targets stay attached to the original finger even outside the stick.
  // Handle touch contacts once, independently of Safari's pointer capture.
  const nativeTouch='ontouchstart' in window
  if(nativeTouch){
    for(const [type,handler] of Object.entries({touchstart:down,touchmove:move,touchend:up,touchcancel:up})){
      pad.addEventListener(type,event=>{
        if(event.cancelable)event.preventDefault()
        for(const finger of event.changedTouches){
          if(pad.hidden)break
          handler({pointerId:'t'+finger.identifier,target:finger.target,clientX:finger.clientX,clientY:finger.clientY})
        }
      },{passive:false})
    }
  }
  const pointer=e=>!nativeTouch || e.pointerType!=='touch'
  pad.onpointerdown=e=>{
    if(!pointer(e))return
    e.preventDefault()
    if(pad.hasPointerCapture && !pad.hasPointerCapture(e.pointerId))pad.setPointerCapture(e.pointerId)
    down(e)
  }
  pad.onpointermove=e=>{if(pointer(e))move(e)}
  pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{if(pointer(e))up(e)}
  const held=code=>[...fingers.values()].some(f=>f.target.dataset.key===code)
  return {axis,held,
    setAutoFire(on){pad.classList.toggle('auto-fire',on)},
    use(){const pressed=tap || held('KeyE');tap=false;return pressed},
    get sprint(){return stick.classList.contains('run')},
    show(on){
      fingers.clear()
      tap=false
      center()
      pad.querySelectorAll('.pressed').forEach(b=>b.classList.remove('pressed'))
      pad.hidden=!on
    }
  }
}
