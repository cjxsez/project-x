/* The dinner plate. The same scale drawing drives hit testing, flame and typography. */
function plateLayout(w,h){
  const phone=w<620, narrow=w<900
  const width=Math.min(w*(phone?.99:.91),h*(narrow?.74:.875))
  const logo=Math.min(w*(phone?.798:.69),h*.588)
  const space=h-.666667*width-.274*logo
  const top=space*(phone?.342:narrow?.35:.406),y=(space*(narrow?.492:.466)+logo*.274)
  const foot=narrow?(y+width*.667+space*.165):(y+width*.667+space*.131)
  return {w,h,phone,narrow,mark:{x:(w-logo)/2+logo*.008,y:top,size:logo},plate:{x:(w-width)/2,y,size:width},foot}
}
const seats=[[389,74],[520,77],[615,89],[707,121],[791,145],[796,210],[725,268],[643,303],[525,295],[390,317],[268,299],[151,261],[79,213],[120,146],[188,113],[274,86]]
function nearestSeat(layout,px,py){
 const {x,y,size}=layout.plate,u=(px-x)*900/size,v=(py-y)*900/size
 if(v<10||v>585||u<8||u>893)return -1
 const dist=seats.map(([a,b],i)=>{
   const rear=[0,1,2,3,4,13,14,15].includes(i)
   return Math.hypot(a-u,(b+Math.min(Math.max(0,v-b),rear?74:177)-v)*.75)
 })
 return dist.indexOf(Math.min(...dist))
}
function printDinner(ctx,L,img,paths,time,scroll,seat=-1,lit=0,markAlpha=1,motion=true){
 const {w,h,plate:p,mark:m}=L, t=time
 const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>1-(1-clamp(x))**3, smooth=x=>.5-.5*Math.cos(Math.PI*clamp(x))
 function trail(d,color,width,progress,len){
   ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=color;ctx.lineWidth=width;
   ctx.setLineDash([len,len]);ctx.lineDashOffset=len*(1-clamp(progress));ctx.stroke(new Path2D(d));ctx.restore()
 }
 const opening=smooth((t+.05)/1.35),breath=motion?Math.sin(t*3.5)*.04+Math.sin(6.2*t)*.04+Math.cos(10.3*t)*.023:0
 ctx.save();ctx.fillStyle='#000';ctx.fillRect(0,0,w,h)
 ctx.translate(p.x,p.y);ctx.scale(p.size/900,p.size/900)
 ctx.translate(450,280);let scale=1+.03*(1-opening)+scroll*.085;ctx.scale(scale,scale);ctx.translate(-450,-280+scroll*17)
 ctx.globalAlpha=(.04+.96*opening)*(1-.23*lit)
 ctx.drawImage(img,0,0,900,600)
 ctx.globalAlpha=1
 if(seat>=0&&lit>0){
  const [x,y]=seats[seat]
  let c=ctx.createRadialGradient(x,y,10,x,y,115);c.addColorStop(0,'rgba(255,255,255,.25)');c.addColorStop(1,'rgba(255,255,255,0)')
  ctx.save();ctx.globalAlpha=lit;ctx.globalCompositeOperation='overlay';ctx.fillStyle=c;ctx.fillRect(x-120,y-120,240,240);ctx.restore()
  ctx.save();ctx.globalAlpha=lit;ctx.translate(x,y)
  trail('M-47 20 C-67 -18 -22 -62 21 -46 C58 -33 59 11 32 36 C2 64 -49 42 -50 -3 C-50 -31 -28 -56 1 -51','#fafafa',L.phone?2.35:1.15,lit,420)
  ctx.restore()
 }
 ctx.save()
 ctx.translate(453,194);
 let field=ctx.createRadialGradient(0,-9,0,0,-9,68+44*breath)
 field.addColorStop(0,'rgba(255,255,255,.78)');field.addColorStop(.25,'rgba(255,255,255,.23)');field.addColorStop(1,'rgba(255,255,255,0)')
 ctx.globalAlpha=(.75+breath*2)*smooth((t+.02)*3)
 ctx.globalCompositeOperation='screen';ctx.fillStyle=field;ctx.fillRect(-80,-91,160,160)
 ctx.rotate(breath);ctx.scale(1,1+breath);ctx.fillStyle='#fff';ctx.fill(new Path2D('M0 0C-8 -7 -1 -16 0 -33C1 -16 8 -2 0 0'))
 ctx.restore()
 ctx.restore()
 // One curl of smoke from the wick to the downstroke of the pen.
 const sx=p.x+453*p.size/900,sy=p.y+164*p.size/900
 const ex=m.x+604*m.size/920,ey=m.y+69*m.size/920,r=m.size/920
 if(t<3.3&&motion){
  const rise=(sy-ey)/300
  const d='M'+sx+' '+sy+'c'+[-30*r,-60*rise,69*r,-82*rise,2*r,-147*rise].join(' ')+' C'+(sx-98*r)+' '+(sy-245*rise)+' '+(ex-107*r)+' '+(ey+122*rise)+' '+ex+' '+ey
  trail(d,'rgba(255,255,255,'+(.65*smooth(t*5)*(1-smooth((t-1.1)/1.45)))+')',.9,smooth(t*.92),Math.hypot(ex-sx,ey-sy)*1.26+18)
 }
 if(markAlpha>0){
 ctx.save();ctx.translate(m.x,m.y+(1-ease(t/1.2))*12-scroll*h*.095);ctx.scale(r,r)
 ctx.fillStyle='#f7f7f7'
 for(let i=0;i<paths.length;i++){
   const [dx,path]=paths[i]
   ctx.save();ctx.translate(dx,0)
   if(i<8)ctx.globalAlpha=markAlpha*ease((t-.05-i*.06)/.94)
   if(i>=8){
     ctx.globalAlpha=markAlpha
     const a=i===8,phase=smooth((t-(a?.86:1.31))/(a?.65:.81))
     if(phase<1){
       ctx.clip(path,'evenodd')
       if(a)trail('M552 88 C616 -40 673 86 701 133S792 281 871 161','#f7f7f7',55,phase,481)
       else trail('M546 202 Q503 249 568 223 C660 161 802 -6 853 18 Q887 36 801 76','#f7f7f7',45,phase,554)
       ctx.restore();continue
     }
   }
   ctx.fill(path,'evenodd');ctx.restore()
 }
 ctx.restore()
 }
}
