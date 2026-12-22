const intro=$('intro'),app=$('application');let stage=0;
all('[data-intro]').forEach(b=>b.onclick=()=>{menu(false);intro.showModal();go(stage)});
$('dismiss').onclick=()=>intro.close();
let symbol=1
const types=['Wildflowers','Swallow','Notebook','Candle']
const tiles=types.map((name,i)=>{
 const b=document.createElement('button')
 b.type='button';b.className='tile'
 b.dataset.plate=String(i)
 b.setAttribute('aria-label',name)
 b.setAttribute('aria-pressed',String(symbol===i))
 b.onclick=()=>{symbol=i;tiles.forEach((a,j)=>a.setAttribute('aria-pressed',String(i===j)))}
 $('ornaments').appendChild(b);return b
})
intro.addEventListener('click',e=>{
 if(e.target!==intro)return
 const r=intro.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)intro.close()
})
function go(n){
 stage=n;
 [$('answers'),$('details'),$('preview')].forEach((el,i)=>{el.hidden=n!==i;if(i<2)el.disabled=i!==n});
 $('stepLabel').textContent=['Project X   ·   Private draft','Project X   ·   Introduction','Project X   ·   Preview'][n];
 $('modalTitle').textContent=['Introduce yourself.','Your card.','How you’ll appear.'][n];
 if(n===2)drawCard();
 intro.scrollTop=0;$('modalTitle').focus({preventScroll:true})
}
$('example').onclick=()=>{
 const texts={curious:'For six months I’ve been recording the sound of Miami after midnight. I keep going back to a print shop just to hear the press warm up.',question:'If you had to recognize your city with your eyes closed, what sound would give it away?',alias:'Inés',bio:'I record Miami after midnight. My favorite sound so far is a printing press warming up.',meet:'Someone who builds microphones.'};
 for(let [id,s] of Object.entries(texts)){if(!$(id).value.trim())$(id).value=s;$(id).setCustomValidity('')}
}
$('prev').onclick=()=>go(0);$('edit').onclick=()=>go(1);
app.oninput=e=>e.target.setCustomValidity('');
app.onsubmit=e=>{
 e.preventDefault();
 for(const el of app.querySelectorAll(':enabled[required]')){
 if(!el.value.trim()){el.setCustomValidity('Please add your answer.');el.reportValidity();return}
 }
 if(stage<2)go(stage+1)
}
function drawCard(){
 const canvas=$('artcard'),g=canvas.getContext('2d'),name=$('alias').value.trim(),bio=$('bio').value.trim(),meet=$('meet').value.trim();
 $('choice').textContent=$('opt').checked?'Open to introductions. Both people would need to say yes before exchanging contact details.':'Introductions are off. You decide who sees the card.';
 $('cardtext').textContent=[name,bio,meet].join(' ');
 g.fillStyle='#000';g.fillRect(0,0,1400,930);g.fillStyle='#f5f5f5'
 g.save();g.translate(75,70);g.scale(.239,.239);
 paths.forEach(([x,path])=>{g.save();g.translate(x,0);g.fill(path,'evenodd');g.restore()});g.restore()
 const sprite=$('plates')
 if(sprite.naturalWidth){
   g.drawImage(sprite,(symbol%2)*768,Math.floor(symbol/2)*512,768,512,974,30,360,240)
 }else if(!sprite.complete)sprite.addEventListener('load',()=>drawCard(),{once:true})
 function lineWrap(text,maxWidth){
 let lines=[],line='';
 for(const word of text.split(/\s+/u)){
 let test=line?line+' '+word:word;
 if(g.measureText(test).width>maxWidth){
 if(line)lines.push(line);line='';
 for(let c of word){if(g.measureText(line+c).width>maxWidth){lines.push(line);line=''}line+=c}
 }else line=test
 }
 if(line)lines.push(line);
 return lines
 }
 function fit(text,maxHeight,sz,y,font){
 let lines;do{g.font=sz+'px '+font;lines=lineWrap(text,1240);if(lines.length*sz*1.19<=maxHeight)break;sz-=2}while(sz>18)
 lines.forEach((s,i)=>g.fillText(s,78,y+i*sz*1.19,1240));
 }
 fit(name,140,114,312,'"Times New Roman",serif')
 fit(bio,meet?304:408,52,438,'"Times New Roman",serif')
 if(meet){
   g.fillStyle='#bbb';g.font='32px "Helvetica Neue",Arial,sans-serif';g.fillText('I’d love to meet',78,737)
   g.fillStyle='#f7f7f7';fit(meet,118,46,808,'"Times New Roman",serif')
 }
}
function save(blob,name){
 if(!blob)return;
 const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(blob);app.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
$('saveCard').onclick=()=>$('artcard').toBlob(blob=>save(blob,'Project-X-Card.png'),'image/png');
$('saveText').onclick=()=>save(new Blob(['PROJECT X — PRIVATE DRAFT\n\n'+['curious','question','alias','bio','meet'].map(id=>document.querySelector('label[for="'+id+'"]').childNodes[0].textContent.trim()+'\n'+($(id).value.trim()||'—')).join('\n\n')+'\n\nOpen to an introduction if I don’t get a seat? '+($('opt').checked?'Yes':'No')+'\n'],{type:'text/plain;charset=utf-8'}),'Project-X-Answers.txt');
