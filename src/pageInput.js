// Apply to the entire game, including menus and cutscenes.
const cancel=event=>event.preventDefault()
for(const type of ['copy','cut','paste','selectstart','contextmenu','dragstart']){
  document.addEventListener(type,cancel,true)
}

// Safari can ignore the viewport zoom limit. Leave single-finger scrolling
// available on the briefing and results screens.
for(const type of ['gesturestart','gesturechange','gestureend']){
  document.addEventListener(type,cancel,{passive:false})
}
document.addEventListener('touchmove',event=>{
  if(event.touches.length>1 && !event.target.closest('#touchPad'))event.preventDefault()
},{passive:false})
