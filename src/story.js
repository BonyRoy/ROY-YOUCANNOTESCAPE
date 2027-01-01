import {narrate} from './sound.js'
import * as T from 'three'

const chapters=[
  ['Pine Valley', 'You’re alone in the forest. Something is moving between the trees.',
    'All you have is a pistol. Survive the first attack.'],
  ['The safe house', 'The door is open. Whoever lived here left a weapon behind.',
    'Grab the KRISS Vector submachine gun inside the house before this wave ends.'],
  ['Blackout', 'The rescue checkpoints have no power. Find three fuel cans in the forest.',
    'Hold the generator switch for five seconds to bring the checkpoints back online.'],
  ['Distress signal', 'Power’s back. Activate all five checkpoints to call the rescue helicopter.',
    'Stay beside each checkpoint for five seconds without firing.'],
  ['Last stand', '“We hear you, Pine Valley. We can’t land with those things down there.”',
    'Take the shotgun inside the house. Kill both Mutants to bring the helicopter in.']
]

export function waveStory(wave, camera, target, mobile){
  const [title,first,second]=chapters[wave-1]
  let stopNarration
  const shot=camera.clone(false)
  const panel=document.createElement('section')
  panel.id='story'
  panel.innerHTML=`<header>WAVE 0${wave} &nbsp; / &nbsp; ${title}</header><p></p><small>${mobile?'Tap':'Space'} to skip</small><i></i>`
  const caption=panel.querySelector('p'), progress=panel.querySelector('i')
  document.body.append(panel)
  document.body.classList.add('story-playing')
  const shotSeconds=7.5, duration=2*shotSeconds
  let time=0
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  return {
    skip(){time=duration},
    frame(dt){
      time+=dt
      if(time>=duration){
        stopNarration?.()
        panel.remove()
        document.body.classList.remove('story-playing')
        return null
      }
      stopNarration??=narrate(wave)
      const close=time>=shotSeconds
      const local=time%shotSeconds
      // Reduce Motion keeps a small, smooth drift instead of two frozen shots.
      const phase=local/shotSeconds
      const t=reduced ? .4+.2*phase : phase
      const line=close?second:first
      if(caption.textContent!==line)caption.textContent=line
      progress.style.transform='scaleX('+time/duration+')'
      panel.style.setProperty('--fade',1-Math.min(1,local/.42,(shotSeconds-local)/.38))
      shot.aspect=camera.aspect
      shot.fov=close?54:65
      shot.updateProjectionMatrix()
      if(wave===1){
        shot.position.copy(camera.position)
        shot.position.y+=close?0:3.5-3*t
        shot.rotation.set(close?-.13+.15*t:-.23,close?.26-.55*t:1.4-t,0,'YXZ')
      }else if(wave===4 || (wave===3 && !close)){
        // Orbit the actual fuel can or terminal chosen for this run.
        const radius=close?1.9:3.2
        const angle=(close?1:0)+t*.65
        shot.position.copy(target).add(new T.Vector3(radius*Math.sin(angle),close?1.3:2.4-t,radius*Math.cos(angle)))
        shot.lookAt(target.x,target.y+(wave===3?.4:1),target.z)
      }else if(!close){
        shot.position.set(-2+6*t,6-2*t,-5-5*t)
        shot.lookAt(8,4,-25)
      }else if(wave===3){
        shot.position.set(15.4-1.3*t,2.95,-17.9-t)
        shot.lookAt(13,2.65,-21.4)
      }else{
        shot.position.copy(target).add(new T.Vector3(.65-t,.74-.27*t,1.45-.44*t))
        shot.lookAt(target)
      }
      return shot
    }
  }
}

export function showRecap(wave,play){
  const [title,first,second]=chapters[wave-1]
  const dialog=document.createElement('dialog')
  dialog.id='wave-recap'
  dialog.setAttribute('aria-labelledby','recap-title')
  dialog.innerHTML=`
    <small>WAVE 0${wave}</small>
    <h2 id="recap-title">${title}</h2>
    <p>${first}</p><p>${second}</p>
    <button autofocus><svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16"><path fill="currentColor" d="M3 1v14l12-7z"/></svg>Play</button>`
  dialog.oncancel=e=>e.preventDefault()
  dialog.querySelector('button').onclick=()=>{
    dialog.close()
    dialog.remove()
    play()
  }
  document.body.append(dialog)
  dialog.showModal()
  return dialog
}
