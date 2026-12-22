'use strict'
const $=id=>document.getElementById(id),all=selector=>Array.from(document.querySelectorAll(selector))
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const root=document.documentElement
const questions=[
 'What did you take apart as a kid that never quite worked again?',
 'What’s an opinion you’ve changed your mind about but haven’t told anyone yet?',
 'What would you spend a year learning if you had to keep it a secret?',
 'Who’s the most talented person you know that nobody’s heard of?',
 'Which two people in your life are overdue to meet?',
 'When did you last go somewhere just to see how something was made?',
 'What’s a tiny detail in your work that almost everyone misses?',
 'Which of your ideas would you be relieved to find out was wrong?',
 'What’s the strangest thing you’ve ever asked a stranger for help with?',
 'Which book did you stop reading because you had to go try something in it?',
 'What sound would tell you you’re home with your eyes closed?',
 'If you could open one locked door in your city, which would it be?',
 'What’s one thing you’ve kept working on long after it stopped making sense?',
 'What’s a question you wish someone would ask you more often?',
 'Whose ordinary Tuesday would you like to spend a day watching?',
 'Who would you pull up a seventeenth chair for?'
]
const menuBox=$('index')
function menu(open){
 if(open)menuBox.showModal()
 else if(menuBox.open)menuBox.close()
 $('menu').setAttribute('aria-expanded',String(open))
}
$('menu').onclick=()=>menu(true)
$('closeIndex').onclick=()=>menu(false)
menuBox.onclose=()=>$('menu').setAttribute('aria-expanded','false')
menuBox.onclick=e=>{if(e.target.closest('a')||e.target===menuBox||e.target.tagName==='NAV')menu(false)}
let soundOn=false
$('sound').onclick=async()=>{
 $('sound').disabled=true
 const wanted=!soundOn
 soundOn=await window.nocturne.set(wanted)
 $('volume').textContent=soundOn?'Sound on':wanted?'Sound unavailable':'Sound off'
 $('sound').setAttribute('aria-pressed',String(soundOn))
 $('sound').disabled=false
}
const cover=$('cover'),topPage=$('top'),ctx=cover.getContext('2d',{alpha:false}),dinner=$('dinner'),pick=$('pick')
const paths=letter.map(([x,d])=>[x,new Path2D(d)])
let L,start=0,active=-1,hover=-1,lastSeat=-1,light=0,opacity=1,frame=0,last=0,playing=false
const box=$('seatQuestion'),hint=$('hint')
function sizeHero(){
 const w=topPage.clientWidth,h=topPage.clientHeight,dpr=Math.min(2.5,devicePixelRatio||1,3000/w)
 if(!w||!h)return
 cover.width=Math.round(w*dpr)
 cover.height=Math.round(h*dpr)
 ctx.setTransform(dpr,0,0,dpr,0,0)
 L=plateLayout(w,h)
 const p=L.plate
 Object.assign(pick.style,{left:p.x+'px',top:p.y+'px',width:p.size+'px',height:p.size*2/3+'px'})
 $('caption').style.top=L.foot+'px'
 placePrompt()
 if(playing)paint(performance.now(),true)
}
function placePrompt(){
 const base=$('mast').offsetHeight*.5+$('emblem').offsetHeight*.5+10
 const y=L.plate.y+L.plate.size*.024
 box.style.top=(base+y)/2+'px'
 if(!box.hidden){
   $('prompt').style.fontSize=''
   let sz=parseFloat(getComputedStyle($('prompt')).fontSize)
   while(box.offsetHeight>y-base&&sz>16){sz--; $('prompt').style.fontSize=sz+'px'}
 }
}
function paint(now,force=false){
 if(!playing||!L)return
 if(!force)frame=0
 if(document.hidden||scrollY>L.h+30||document.querySelector('dialog[open]')){previousScroll=-1;return}
 const t=motion.matches?5:(now-start)/1000
 const seat=active>=0?active:hover
 const dt=Math.min(90,Math.max(0,now-last))
 const changing=(seat>=0&&light<1)||(seat<0&&light>0)||opacity!==(active<0?1:0)||lastSeat!==seat
 const progress=motion.matches?0:Math.max(0,scrollY/L.h)
 if(!motion.matches&&!force&&t>2.7&&!changing&&progress===0&&dt<51){queue();return}
 if(seat>=0&&lastSeat!==seat){light=0;lastSeat=seat}
 const step=motion.matches?1:dt/375
 light=Math.min(1,Math.max(0,light+(seat<0?-step:step)))
 opacity=Math.min(1,Math.max(0,opacity+(active<0?step*1.3:-step*2.2)))
 if(!light&&seat<0)lastSeat=-1
 last=now
 const still=!motion.matches&&t>=2.7&&!changing&&!force&&progress===0&&previousScroll===0
 // Idle frames only redraw the candle, leaving the rest of the print untouched.
 if(still){ctx.save();ctx.beginPath();const p=L.plate;ctx.rect(p.x+p.size*.39,p.y+p.size*.10,p.size*.23,p.size*.23);ctx.clip()}
 printDinner(ctx,L,dinner,paths,t,progress,lastSeat,light,opacity,!motion.matches)
 if(still)ctx.restore()
 previousScroll=progress
 if(!motion.matches&&!document.hidden)queue()
}
let previousScroll=-1
function queue(){if(!frame&&playing)frame=requestAnimationFrame(now=>paint(now))}
function begin(){
 if(playing||!dinner.naturalWidth)return
 start=last=performance.now();playing=true;sizeHero();topPage.classList.add('ready');queue()
}
if(dinner.complete)begin();else dinner.addEventListener('load',begin)
function seatAt(e){
 const r=topPage.getBoundingClientRect()
 const n=nearestSeat(L,e.clientX-r.left,e.clientY-r.top)
 return n<0?0:n
}
function choose(n,focus=false){
 active=n<0?-1:n%16
 hover=-1;hint.style.opacity=0
 if(active<0){box.hidden=true;pick.setAttribute('aria-label','Choose a seat to read a dinner question')}
 else{
  const prompt=$('prompt')
  prompt.textContent=questions[active]
  $('number').textContent='Seat '+(active+1)+' of 16'
  pick.setAttribute('aria-label','Choose another seat')
  box.hidden=false
  placePrompt()
  if(!motion.matches&&prompt.animate)prompt.animate([{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],{duration:440,easing:'ease-out'})
 }
 if(focus)pick.focus({preventScroll:true})
 queue()
}
pick.onpointermove=e=>{
 if(e.pointerType==='touch'||active>=0)return
 hover=seatAt(e)
 hint.style.transform='translate3d('+Math.min(innerWidth-115,e.clientX+15)+'px,'+(e.clientY+15)+'px,0)'
 hint.style.opacity=1
 queue()
}
function leave(){hover=-1;hint.style.opacity=0;queue()}
pick.onpointerleave=leave
pick.onclick=e=>choose(!e.detail?(active+1)%16:seatAt(e))
$('endSeat').onclick=()=>choose(-1,true)
$('nextSeat').onclick=()=>choose(active+1)
$('prevSeat').onclick=()=>choose((active+15)%16)
document.addEventListener('keydown',e=>{
 if(active<0||document.querySelector('dialog[open]')||scrollY>L.h*.68)return
 if(e.key==='Escape')choose(-1,true)
 else if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();choose((active+(e.key==='ArrowRight'?1:15))%16)}
})
let turn=0
function firstDinner(e){
 e.preventDefault();menu(false)
 window.scrollTo({top:0,behavior:motion.matches?'instant':'smooth'})
 choose(turn++%16,true)
}
$('firstDinner').onclick=$('tableLink').onclick=firstDinner
all('a[href="#top"]:not(#tableLink)').forEach(a=>a.onclick=()=>choose(-1))
const entries=all('#day details'),pictures=all('.relic')
entries.forEach((entry,i)=>entry.addEventListener('toggle',()=>{
 if(entry.open){
  entries.forEach(e=>{if(e!==entry)e.open=false})
  $('objects').classList.add('active')
  pictures.forEach((e,k)=>e.classList.toggle('active',k===i))
 }
}))
root.style.setProperty('--art','url("'+$('plates').getAttribute('src')+'")')
if(photographs.length){
 $('album').hidden=false
 let index=0
 function photo(update){
  index=(index+update+photographs.length)%photographs.length
  const entry=photographs[index];$('moment').alt=entry.alt;$('moment').src=entry.src;$('label').textContent=entry.caption
 }
 $('backPhoto').onclick=()=>photo(-1);$('nextPhoto').onclick=()=>photo(1);photo(0)
}
// A single pen path with local coordinates taken from the actual illustrations.
// It turns into a small daisy, a tied loop and the long lower tail of a swallow.
const paper=$('paper'),stroke=$('stroke')
let total=0,markers=[],paperY=0,previous=-1,target=0,anim=0
function inkPath(){
 const R=paper.getBoundingClientRect(),w=R.width,h=R.height,mobile=w<900
 paperY=R.top+scrollY
 function place(id){
  const r=$(id).getBoundingClientRect()
  return (u,v)=>[r.left-R.left+r.width*u,r.top-R.top+r.height*v]
 }
 const gift=place('gift'),obj=place('objects'),bird=place('bird')
 const A=gift(.67,.35),B=obj(.556,.91),C=bird(.902,.814)
 const pair=([x,y])=>x.toFixed(2)+' '+y.toFixed(2)+' '
 let d='',parts=[]
 function m(a){d+='M'+pair(a)}
 function c(a,b,x){d+='C'+pair(a)+pair(b)+pair(x)}
 function checkpoint(y){parts.push([y,d])}
 const inset=mobile?.044*w:w*.056
 const [x,y]=gift(.935,.25),stem=.042*w
 m([mobile?w*.91:w*.72,-4])
 c([mobile?w*.951:w*.717,42],[w-inset,50],[w-inset,y*.62])
 c([w-inset,y-42],[x+stem,y-34],[x,y])
 checkpoint(y)
 // Draw a daisy around a knot in the thread.
 const radius=Math.min(32,w*.031)
 for(let i=0;i<9;i++){
  const a=i*Math.PI*2/9-.1
  const leaf=t=>[x+radius*Math.cos(a+t),y+radius*Math.sin(a+t)]
  c(leaf(-.52),leaf(.51),[x,y])
 }
 c([x+radius*.76,y+radius*.25],gift(.77,.22),A)
 c(gift(.57,.51),gift(.76,.59),gift(.846,.63))
 c(gift(1.17,.81),gift(.61,.895),gift(.53,1.05))
 checkpoint(gift(0,1)[1])
 const middle=$('week').getBoundingClientRect().top-R.top
 if(mobile){
  c([w*.29,middle+56],[inset,middle-65],[inset,middle+36])
  c([inset,middle+177],[inset*.4,B[1]-340],[inset,B[1]-200])
  checkpoint((middle+B[1])/2)
  c([inset,B[1]],[w*.18,B[1]+25],B)
 }else{
  c([w*.61,middle+64],[w*.37,middle-70],[w*.243,middle+5])
  checkpoint(middle+5)
  c([w*.016,middle+126],obj(-.14,.89),obj(.08,1.01))
  c(obj(.36,1.22),obj(.50,.87),B)
 }
 checkpoint(B[1])
 c(obj(.71,1.039),obj(.47,1.25),obj(.45,1.165))
 const mid=$('years').getBoundingClientRect().top-R.top
 c(obj(.415,1.011),[w*.59,mid+17],[w*.72,mid])
 checkpoint(mid)
 if(mobile){c([w*.95,mid-26],[w-inset,mid+12],[w-inset,mid+65]);c([w-inset,mid+135],[w-inset,C[1]-161],[w-inset,C[1]-100])}
 else c([w*.95,mid-26],[w-inset*.85,mid+139],[w-inset,C[1]-100])
 c([w-inset,C[1]+38],bird(1.09,.92),C)
 checkpoint(C[1])
 markers=[[0,0]]
 for(const [pos,segment] of parts){stroke.setAttribute('d',segment);markers.push([pos,stroke.getTotalLength()])}
 total=markers.at(-1)[1]
 stroke.style.strokeDasharray=total+' '+total
 previous=-1;inkProgress()
}
function inkProgress(){
 const y=scrollY-paperY+innerHeight*.82
 target=0
 if(motion.matches||y>=markers.at(-1)[0])target=total
 else for(let i=1;i<markers.length;i++){
  const [a,u]=markers[i-1],[b,v]=markers[i]
  if(y>=a&&y<=b){target=u+(v-u)*(y-a)/(b-a);break}
 }
 if(previous<0||motion.matches){previous=target;stroke.style.strokeDashoffset=total-previous}
 if(!anim&&previous!==target)anim=requestAnimationFrame(advance)
}
function advance(){
 previous+=(target-previous)*.205
 if(Math.abs(previous-target)<.26)previous=target
 stroke.style.strokeDashoffset=total-previous
 anim=previous===target?0:requestAnimationFrame(advance)
}
function refresh(){sizeHero();inkPath()}
inkPath()
let observer=new ResizeObserver(()=>inkPath())
observer.observe(paper);all('.spread').forEach(e=>observer.observe(e))
addEventListener('resize',refresh)
addEventListener('scroll',()=>{inkProgress();leave()},{passive:true})
document.addEventListener('visibilitychange',queue)
all('dialog').forEach(d=>d.addEventListener('close',()=>{if(scrollY<L.h)paint(performance.now(),true);queue()}))
motion.addEventListener('change',()=>{refresh();queue()})
