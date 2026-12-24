const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const icons=$('#icons').content.querySelectorAll('svg')
$('#menu').onclick=()=>$('#menu').setAttribute('aria-expanded',$('#nav').classList.toggle('show'))
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#nav').classList.contains('show')){$('#menu').click();$('#menu').focus()}})
const fmt=n=>String(Math.floor(n)).padStart(2,'0')
let cam=$('#record')
if(cam){
 let paused=reduced,elapsed=0,last=performance.now()
 function flip(){cam.parentElement.classList.toggle('paused',paused);cam.querySelector('svg').replaceWith(icons[paused?0:1].cloneNode(true));cam.setAttribute('aria-label',paused?'Resume camera motion':'Pause camera motion')}
 flip()
 if(reduced){cam.disabled=true;cam.querySelector('svg').remove();cam.removeAttribute('aria-label')}
 cam.onclick=()=>{paused=!paused;flip()}
 setInterval(()=>{let now=performance.now();if(!paused&&!document.hidden){elapsed+=Math.min(150,now-last);cam.querySelector('time').textContent=fmt(elapsed/60000)+':'+fmt(elapsed/1000%60)+':'+fmt(elapsed/40%25)}last=now},80)
}
const player=$('.player')
if(player){
 const slides=all('.scene'),segments=all('.segment'),toggle=$('.toggle')
 let current=-1,ms=0,playing=false,last=0,raf,started=false,visible=false,manual=false
 function draw(){
 let step=Math.min(2,Math.floor(ms/6000))
 if(step!==current){
 player.classList.remove('settled')
 slides.forEach((el,i)=>el.hidden=i!==step)
 segments.forEach((el,i)=>{el.classList.toggle('active',i===step);el.setAttribute('aria-pressed',i===step)})
 all(".equation a,.equation b").forEach((e,i)=>e.classList.toggle("lit",i===step))
 current=step
 }
 segments.forEach((el,i)=>el.querySelector('i').style.transform='scaleX('+Math.min(1,Math.max(0,ms/6000-i))+')')
 $('.controls time').textContent='00:'+fmt(ms/1000)+' / 00:18'
 }
 function tick(t){
 ms=Math.min(18000,ms+Math.max(0,t-last));last=t;draw()
 if(ms===18000)run(false);else raf=requestAnimationFrame(tick)
 }
 function run(state){
 cancelAnimationFrame(raf);playing=state
 if(playing&&ms>=18000){ms=0;draw()}
 player.classList.toggle('paused',!state)
 if(!state && manual)player.classList.add('settled')
 if(state && ms===0)player.classList.remove('settled')
 $(".equation")?.classList.toggle('still',!state)
 toggle.innerHTML=icons[state?1:0].outerHTML
 toggle.setAttribute('aria-label',state?'Pause animation':ms===18000?'Replay animation':'Play animation')
 if(state){started=true;last=performance.now();raf=requestAnimationFrame(tick)}
 }
 toggle.onclick=()=>{manual=playing;run(!playing)}
 segments.forEach((el,i)=>el.onclick=()=>{ms=i*6000;draw();manual=reduced;run(!reduced)})
 draw()
 new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible&&!manual&&!reduced&&ms<18000)run(true);else if(!visible&&playing)run(false)},{threshold:0.5}).observe(player)
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)run(false);else if(!document.hidden&&visible&&started&&!manual&&ms<18000)run(true)})
 const watch=$('a[href="#formula"]')
 if(watch)watch.onclick=e=>{e.preventDefault();manual=false;player.scrollIntoView({block:'center',behavior:reduced?'instant':'smooth'});ms=0;draw();run(true);toggle.focus({preventScroll:true})}
 if(location.hash==='#formula')player.scrollIntoView({block:'center'})
}
const form=$('form')
if(form){
 let goal=form.elements.goal,draft=$('#draft'),preview=$('#draft textarea')
 const questions={creators:'What do you make? Include typical views and audience location.',brands:'Who do you want to reach? Include timing and budget if known.',search:'Which buyer question would you like us to test?',both:'Which product are you promoting and what do buyers ask?',other:'What can we help you with?'}
 const key=new URLSearchParams(location.search).get('goal')
 if(Object.hasOwn(questions,key))goal.value=key
 function update(){$('#ask').textContent=questions[goal.value];$('#subject').textContent=goal.value==='creators'?'Channel link or @handle':'Brand or website'}
 update();goal.onchange=update;form.oninput=()=>{draft.hidden=true}
 form.onsubmit=e=>{e.preventDefault();const vals=new FormData(form),subject=goal.selectedOptions[0].text
 preview.value=['Hello ContentFellow,',({brands:'I’m looking for creators for a campaign.',creators:'I’d like to apply for a free channel review and discuss potential sponsors.',both:'I’d like to combine a creator campaign with an AI visibility audit.',search:'I’d like to request a visibility audit for Google and ChatGPT.',other:'I have a question about your services.'})[goal.value],vals.get('brand'),vals.get('brief'),'Best wishes,\n'+vals.get('person')].join('\n\n')
 $('#draft a').href='mailto:info@contentfellow.com?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(preview.value)
 draft.hidden=false;$('#copy').textContent='Copy';draft.scrollIntoView({block:'center'})}
 $('#copy').onclick=async()=>{try{await navigator.clipboard.writeText(preview.value);$('#copy').textContent='Copied'}catch{preview.select();$('#copy').textContent='Select and copy'}}
}
