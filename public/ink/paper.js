'use strict'
;(function(){
  const root=document.getElementById('paper')
  const canvas=document.getElementById('ink')
  const context=canvas.getContext('2d',{alpha:false})
  const tip=document.getElementById('tip')
  const reduce=matchMedia('(prefers-reduced-motion:reduce)')
  let model,pixels,req=0,prev=0,since=0,calm=0,ready=false,paused=reduce.matches
  let stamp=0,resizeTimer,step=1/50,dropsAt=5.8,ambient=0
  const pointers=new Map(),state=new Uint8Array(512*321)
  // A small, static paper grain. It stays still as the pigment below moves.
  const texture=document.createElement('canvas')
  texture.width=193;texture.height=193
  const ctx=texture.getContext('2d')
  const grain=ctx.createImageData(193,193)
  for(let k=0;k<grain.data.length;k+=4){
    let value=Math.random()*255
    grain.data[k]=grain.data[k+1]=grain.data[k+2]=value;grain.data[k+3]=255
  }
  ctx.putImageData(grain,0,0)
  document.getElementById('grain').style.backgroundImage='url("'+texture.toDataURL()+'")'
  function render(){
    model.render(pixels.data)
    context.putImageData(pixels,0,0)
  }
  function reset(){
    let w=root.clientWidth,h=root.clientHeight
    if(!h||!w)return
    let fit=Math.min(264/Math.max(w,h),Math.sqrt(39800/(w*h)),.44)
    model=new Ink(Math.max(40,Math.round(w*fit)),Math.max(40,Math.round(h*fit)),state)
    canvas.width=model.W;canvas.height=model.H
    pixels=context.createImageData(model.W,model.H)
    stamp=prev=since=calm=ambient=0;dropsAt=5.8
    render();request()
  }
  const initial=new Image()
  initial.onload=()=>{
    texture.width=512;texture.height=321
    ctx.drawImage(initial,0,0)
    let bytes=ctx.getImageData(0,0,512,321).data
    for(let i=0;i<state.length;i++)state[i]=bytes[i*4]
    ready=true;reset()
  }
  initial.src='start.png'
  function request(){if(!req&&!document.hidden&&!paused&&ready)req=requestAnimationFrame(frame)}
  function frame(now){
    req=0
    if(!model||document.hidden||paused)return
    if(!stamp)stamp=now
    const elapsed=Math.min(1/24,(now-(prev||now))/1000)
    prev=now
    // Hold the opening contours, then ease into a very slow current until touched.
    const pace=since===0?Math.max(0,Math.min(1,((now-stamp)/1000-1)*.52)):1
    const dt=elapsed*pace
    calm+=dt
    if(calm>dropsAt){
      const intervals=[[.25,.12],[.77,.71],[.32,.58],[.68,.22]]
      const [x,y]=intervals[ambient++%4]
      model.drop(x+.12*(Math.random()-.5),y+.12*(Math.random()-.5),.42+.26*Math.random())
      calm=0;dropsAt=4.7+Math.random()*2.7
    }
    model.remain=(model.remain||0)+dt*.84
    if(model.remain>=step*.92){
      const n=Math.min(2,Math.round(model.remain/step))
      const sample=Math.min(.03,model.remain/n)
      for(let i=0;i<n;i++)model.advance(sample)
      model.remain=Math.max(0,model.remain-n*sample)
      render()
    }
    request()
  }
  const point=e=>{
    let r=root.getBoundingClientRect()
    return {x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height}
  }
  const nib=e=>{
    if(e.pointerType==='touch')return
    tip.style.transform='translate3d('+e.clientX+'px,'+e.clientY+'px,0) translate(-50%,-50%)'
    root.classList.add('tracing')
  }
  function touch(){
    since=1;calm=0;dropsAt=7.5
  }
  root.addEventListener('pointerdown',e=>{
    if(!model||e.button!==0)return
    let p=point(e)
    nib(e)
    root.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,p)
    model.drop(p.x,p.y)
    touch();render();request()
  })
  root.addEventListener('pointermove',e=>{
    if(!model)return
    nib(e)
    const p=point(e),q=pointers.get(e.pointerId)
    pointers.set(e.pointerId,p)
    if(!q||paused||(p.x===q.x&&p.y===q.y))return
    model.stir(q.x,q.y,p.x,p.y,e.buttons?.94:.69)
    touch()
  })
  for(const event of ['pointerleave','pointercancel','pointerup'])root.addEventListener(event,e=>{
    pointers.delete(e.pointerId)
    if(event!=='pointerup')root.classList.remove('tracing')
  })
  function pause(value){paused=value;prev=0;request()}
  window.addEventListener('keydown',e=>{
    if(!model||e.metaKey||e.ctrlKey||e.altKey||e.repeat)return
    if(e.code==='Space'){e.preventDefault();pause(!paused)}
    if(e.code==='Enter'){model.drop(.5,.5);touch();render()}
    if(e.key.toLowerCase()==='r')reset()
  })
  reduce.addEventListener('change',()=>pause(reduce.matches))
  document.addEventListener('visibilitychange',()=>{prev=0;request()})
  window.addEventListener('resize',()=>{
    clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(ready)reset()},125)
  })
})()
