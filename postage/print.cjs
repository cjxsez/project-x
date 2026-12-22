// Project X private post. The lettering, steel-plate frame and paper are
// drawn at press resolution. The four historical illustrations are linked
// to their scans in SOURCES.md. No external resources load on the site.
const {createCanvas,loadImage,Path2D,GlobalFonts}=require('@napi-rs/canvas')
const sharp=require('sharp'), fs=require('fs')
process.chdir(__dirname)
const TAU=2*Math.PI, {sin,cos,sqrt,max,min,abs,floor,round,pow,PI}=Math
const W=780,H=960,S=2,w=W*S,h=H*S
let g,c,seed
const rng=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
const normal=()=>rng()+rng()+rng()+rng()-2
const K='#050505',P='#fff',G='#777'
function line(d,width=1,col=P){g.strokeStyle=col;g.lineWidth=width;g.stroke(typeof d==='string'?new Path2D(d):d)}
function fill(d,col=P){g.fillStyle=col;g.fill(typeof d==='string'?new Path2D(d):d)}
function ring(x,y,r,col=P,l=1.5){g.beginPath();g.arc(x,y,r,0,TAU);g.lineWidth=l;g.strokeStyle=col;g.stroke()}
function dot(x,y,r,col=P){g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle=col;g.fill()}
function box(x,y,b,d,col=P){g.fillStyle=col;g.fillRect(x,y,b,d)}
function rect(x,y,b,d,t,col=P){g.strokeStyle=col;g.lineWidth=t;g.strokeRect(x,y,b,d)}
function trace(n,fn,width=1,col=P){
 const a=new Path2D()
 for(let j=0;j<=n;j++){const [x,y]=fn(j/n);j?a.lineTo(x,y):a.moveTo(x,y)}
 line(a,width,col)
}
function circleDots(x,y,r,n,R=2,col=P){
 for(let j=0;j<n;j++){let a=j*TAU/n;dot(x+r*sin(a),y+r*cos(a),R,col)}
}
function lathe(x,y,diam,n){
 g.save();g.translate(x,y);g.scale(diam/100,diam/100)
 dot(0,0,50,P);dot(0,0,47,K)
 for(let i=0;i<12;i++){
  trace(330,t=>{let an=t*TAU,r=28+15*cos(an*n+i*.22)
   return [r*cos(an+.16*i/n),r*sin(an+.16*i/n)]},1.13,P)
 }
 ring(0,0,44,P,1.4);dot(0,0,10.5,K);ring(0,0,9,P,1.7)
 for(let j=0;j<4;j++){g.rotate(TAU/4);fill('M-1 1Q-1 -4 0 -8Q1 -4 1 1Z')}
 dot(0,0,2.9,P);g.restore()
}

// Each glyph is set independently. Adjust advances on the curve by eye.
function onArc(txt,x,y,r,angles,siz,font,col){
 g.font='bold '+siz+'px "'+font+'"';g.textAlign='center';g.textBaseline='alphabetic'
 for(let j=0;j<txt.length;j++){
  g.save();g.translate(x,y);g.rotate(angles[j]*PI/180);g.translate(0,-r)
  g.scale(.92,1);g.fillStyle=col;g.strokeStyle=col;g.lineWidth=.5
  g.strokeText(txt[j],0,0);g.fillText(txt[j],0,0);g.restore()
 }
}
function spaced(txt,x,y,width,siz,font,tracking,co,wt='bold'){
 g.save();g.font=wt+' '+siz+'px "'+font+'"';g.textBaseline='alphabetic';g.textAlign='left';g.fillStyle=co
 const lengths=[...txt].map(a=>g.measureText(a).width),len=lengths.reduce((a,b)=>a+b,0)+(txt.length-1)*tracking
 g.translate(x,y);g.scale(width/len,1);let left=-len/2
 for(let i=0;i<txt.length;i++){g.fillText(txt[i],left,0);left+=lengths[i]+tracking}
 g.restore()
}
function garden(k){
 // The fine cross-hatch and lathe work run under all four corner devices.
 const lobes=[12,14,13,10][k]
 box(0,0,700,870,K)
 for(let j=-60;j<245;j++){
  trace(165,t=>[t*700,j*5.9+19*sin(t*PI*7+j*.108)+36*cos(t*PI*3+j*.066)],.99,'#aaa')
  trace(165,t=>[t*700,j*6.2+25*cos(t*PI*9-j*.123)-32*cos(t*PI*4-j*.06)],.83,'#aaa')
 }
 for(let x of [103,597])for(let y of [97,750]){
  for(let i=0;i<7;i++){
   trace(460,t=>{const a=TAU*t,r=76+28*cos(a*lobes+.45*i)
      return [x+r*cos(a+.015*i),y+r*sin(a+.015*i)]},.72,'#aaa')
  }
 }
 for(const t of [-1,1]){
  g.save();g.translate(t===1?0:700,0);g.scale(t,1)
  box(14,32,33,798,K)
  for(let j=0;j<8;j++)trace(990,f=>[30+12*cos(36*PI*f+j*.88),48+772*f],1.53)
  line('M47 60V805',2.3)
  g.restore()
 }
 rect(2,2,696,866,6,K);rect(9,9,682,852,4,P);rect(14,14,672,842,1.8)
}
function pill(x,y,value){
 dot(x,y,80,K);ring(x,y,77,P,3);ring(x,y,71,P,1.55)
 circleDots(x,y,65,42,2.34,P);ring(x,y,60,P,1.1);dot(x,y,56,P)
 g.save();g.translate(x,y)
 const dx=value===1?0:-3
 g.fillStyle=K;g.textAlign='center';g.font='bold 92px "Baskerville"';g.textBaseline='alphabetic'
 g.fillText(String(value),-11+dx,30)
 g.font='italic bold 35px "Baskerville"';g.fillText('d',24,-5)
 line('M15 2H32',2.1,K);g.restore()
}
const windows=[
 'M61 278 Q61 254 80 242 Q350 37 620 242 Q639 254 639 278 V653 Q639 710 553 729 Q350 752 147 729 Q61 710 61 653 Z',
 'M70 406 C70 74 630 74 630 406 L630 675 Q574 719 532 746 H168 Q126 719 70 675Z',
 'M350 140 C170 151 58 257 58 441 C58 608 156 740 350 746 C544 740 642 608 642 441 C642 257 530 151 350 140Z',
 'M350 139 C450 139 592 225 631 263 V578 Q631 712 350 748 Q69 712 69 578 V263 C108 225 250 139 350 139Z'
]
const scans=[
 ['craigievar.jpg',[46,35,1015,1346],[50,110,600,632],.11,.84,.92],
 ['atf.svg',[0,0,1408,1984],[82,155,536,621],0,1,1],
 ['owl.jpg',[130,304,1710,1662],[36,143,628,611],.09,.83,1],
 ['d5.jpg',[42,0,418,531],[56,134,588,634],.095,.46,.87]
]
function cameo(k,plate){
 const window=new Path2D(windows[k])
 for(let [l,col] of [[25,K],[21,P],[16,K],[8,P],[4,K]])line(window,l,col)
 g.save();g.clip(window);box(0,0,700,870,P)
 let [a,src,dst,dark,light,gamma]=scans[k]
 if(k===1){
  g.drawImage(plate,0,0,plate.width,plate.height,82,137,536,645)
 }else g.drawImage(plate,...src,...dst)
 // The steel-engraved stripes follow the lines of type.
 if(k===0||k===3){
  g.globalAlpha=.245
  for(let j=125;j<757;j+=3.5)line('M42 '+j+'h625',.82,K)
  g.globalAlpha=1
 }
 g.restore()
 // A keyline separates the vignette from the printer's ornament.
 line(window,3,K)
}
function type(k){

 // The top band is part of a pair of true concentric arcs.
 const band=new Path2D()
 band.arc(350,485,450,-PI/2-.728,-PI/2+.728)
 band.arc(350,485,357,-PI/2+.728,-PI/2-.728,true);band.closePath()
 line(band,16,K);line(band,10,P);line(band,6,K);fill(band,K);line(band,2,P)
 g.save();g.clip(band)
 for(let j=360;j<450;j+=4.15)ring(350,485,j,'#454545',1.26)
 g.restore()
 onArc('PROJECTX',350,485,377,[-31.9,-23.3,-14.18,-6.58,.94,9.9,19.04,31.94],76,'Baskerville',P)
 for(let t of [-1,1]){
  const x=350+t*sin(.671)*405,y=485-cos(.671)*405
  dot(x,y,6);ring(x,y,11,P,1.4)
 }
 ;[62,638].forEach(x=>lathe(x,64,85,[7,9,8,6][k]))
 // Narrow letterpress inscription along the foot of the plate.
 const foot='M94 739 H606 V832 H94 Z'
 line(foot,15,K);line(foot,10,P);line(foot,6,K);fill(foot,K);line(foot,2.1,P)
 spaced('PRIVATE POST',350,804,325,54,'Baskerville',2.3,P)
 for(let i=0;i<84;i++)dot(145+i*4.95,847,1.56,P)
 for(const x of [90,610])pill(x,779,k+1)
}
// Work in one ink per plate, like a local post. The paper itself and the
// printing pressure are applied only when all type has been set.
async function plate(k){
 const [a,src,dst,dark,light,gamma]=scans[k]
 const pic=await loadImage(await sharp(a,a.endsWith('.svg')?{density:72}:{}).flatten({background:'#fff'}).png().toBuffer())
 const input=createCanvas(pic.width,pic.height),q=input.getContext('2d')
 q.drawImage(pic,0,0);const data=q.getImageData(0,0,pic.width,pic.height)
 const pix=data.data
 for(let i=0;i<pix.length;i+=4){
  const v=(pix[i]*.299+pix[i+1]*.587+pix[i+2]*.114)/255
  let l=pow(max(0,min(1,(v-dark)/(light-dark))),gamma)
  pix[i]=pix[i+1]=pix[i+2]=round(255*l)
 }
 q.putImageData(data,0,0)
 const frame=createCanvas(w,h);c=frame;g=c.getContext('2d')
 g.scale(S,S);g.fillStyle=P;g.fillRect(0,0,W,H)
 g.translate(40,45);g.save();g.beginPath();g.rect(0,0,700,870);g.clip();garden(k);cameo(k,input);type(k);g.restore()
 return g.getImageData(0,0,w,h).data
}
const inks=[[13,42,70],[104,20,21],[6,53,39],[79,35,69]]
const grounds=[[245,229,191],[248,226,187],[242,233,197],[241,218,180]]
function tile(n){
 const len=Math.ceil(w/n)+2,arr=Float32Array.from({length:len*(Math.ceil(h/n)+2)},()=>normal())
 return (x,y)=>{
  x/=n;y/=n;const i=(x|0)+(y|0)*len,u=x%1,v=y%1
  return (arr[i]*(1-u)+arr[i+1]*u)*(1-v)+(arr[i+len]*(1-u)+arr[i+len+1]*u)*v
 }
}
function print(values,k){
 seed=3852+k*8163
 const grain=tile(3),fibre=tile(9),stain=tile(93),mist=tile(440),wavex=tile(100),wavey=tile(85),rag=tile(6)
 const ink=inks[k],paper=grounds[k],data=Buffer.alloc(w*h*4)
 const px=4,py=4,td=[15,15,15,15][k],ld=[19,19,19,19][k]
 const dx=(W-2*px)/td,dy=(H-2*py)/ld
 const holes=(n,d)=>Array.from({length:n+1},(_,i)=>[i*d+4+normal()*.87,3.6+normal()*1.67,15.6+normal()*1.24])
 const top=holes(td,dx),bt=holes(td,dx),lt=holes(ld,dy),rt=holes(ld,dy)
 function hole(arr,p,q,d){
  let [a,b,r]=arr[round((p-4)/d)]
  return Math.min(q-4.6,Math.sqrt((a-p)*(a-p)+(b-q)*(b-q))-r)
 }
 const skew=[-.007,.005,-.004,.008][k],offset=[3,-6,2,-4][k]
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
  const X=x/S,Y=y/S,f=fibre(x,y),a=grain(x,y),m=mist(x,y),s=stain(x,y),r=rng()-.5
  let edge=Math.min(X,Y,W-X,H-Y)
  if(edge<30){
   edge=Math.min(hole(lt,Y,X,dy),hole(rt,Y,W-X,dy),hole(top,X,Y,dx),hole(bt,X,H-Y,dx))+rag(x,y)*1.23+normal()*1.38+wavex(x,y)*.92
   if(edge<0)continue
  }
  const xu=round(x+S*offset+skew*(y-h*.5)+1.35*wavex(x,y)+f*.45+a*.9+r)
  const yu=round(y+(k-1)*3-skew*(x-w*.5)+1.8*wavey(x,y)+rag(x,y)*.72+normal()*.53)
  const idx=4*(min(h-1,max(0,yu))*w+min(w-1,max(0,xu)))
  let cover=1-values[idx]/255
  // Ink collects differently on the high and low spots in a sheet.
  cover=max(0,min(1,cover*1.14-.01+a*.055+f*.023+r*.075))
  const skip=max(0,(a*.54+f*.26+r*.46+normal()*.51)-.62)*.65
  const wear=max(0,1-edge/9),fading=.048+m*.049+s*.03
  cover*=1-min(.82,max(.001,fading+skip))
  const mottling=a*8+r*29+normal()*6+s*8+m*8+f*4
  const fox=(max(0,s*.67+f*.37+m*.28-.6)+wear)*.65
  for(let z=0;z<3;z++){
   let value=paper[z]*(1-cover)+ink[z]*cover+mottling*(1-.37*cover)-fox*[42,58,70][z]
   data[i+z]=max(0,min(255,round(value)))
  }
  data[i+3]=255
 }
 return data
}
async function run(){
 const list=[]
 for(let n=0;n<4;n++){
  const p=await plate(n)
  const data=await sharp(print(p,n),{raw:{width:w,height:h,channels:4}}).resize(910,1120).png().toBuffer()
  list.push({input:data,left:n%2*910,top:(n>>1)*1120})
 }
 let series=sharp({create:{width:1820,height:2240,channels:4,background:'#00000000'}}).composite(list)
 const b=await series.webp({quality:91,alphaQuality:88,effort:4}).toBuffer()
 const path='../public/letter/media/'
 fs.writeFileSync(path+'private-post.webp',b)


}
run().catch(e=>{console.log(e);process.exitCode=1})
