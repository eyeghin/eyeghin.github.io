/* Theme state is intentionally tab-memory only. No storage or new network requests. */
(function(){
 'use strict';
 const view=document.getElementById('view'),root=document.documentElement;
 if(!view)throw new Error('The Alert Room home mount is missing');
 const home=view.innerHTML,reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const toggle=document.getElementById('ar-theme-toggle');
 function setTheme(mode){
  root.dataset.theme=['studio','light','dark'].includes(mode)?mode:'studio';
  toggle.value=root.dataset.theme;
  updateChrome();
 }
 function updateChrome(){
  const color=getComputedStyle(document.body).getPropertyValue('--ar-canvas').trim();
  document.querySelector('meta[name="theme-color"]').content=color||'#080A1A';
 }
 toggle.addEventListener('change',()=>setTheme(toggle.value));
 new MutationObserver(updateChrome).observe(document.body,{attributes:true,attributeFilter:['data-ar-route']});
 setTheme('studio');
 const stages=[
 {name:'Investigation desk',label:'FICTIONAL CASEWORK',desc:'Review the signal. Establish the facts. Record a defensible decision.',stats:[['40','Fictional cases'],['960','Ledger records'],['8','Typology scenarios']],rows:[['AR-3002 · A busy weekend','Payment velocity','case/AR-3002'],['AR-3004 · Follow the cash','Cash activity','case/AR-3004'],['AR-3003 · A new destination','Beneficiary change','case/AR-3003']]},
 {name:'Academy',label:'FREE LEARNING',desc:'Develop AML knowledge and apply it to practical exercises.',stats:[['6','Learning tracks'],['36','Lessons'],['49','Practice questions']],rows:[['Core AML concepts','Learn the foundations','learn'],['Knowledge checks','Test your understanding','quiz'],['SAR preparation','Practice fictional reporting','sar-lab']]},
 {name:'Quality assurance',label:'EVIDENCE-LED REVIEW',desc:'Assess the reasoning and evidence behind a completed investigation. A passing score also requires evidence and integrity checks.',stats:[['100','Rubric points'],['78','Minimum pass score'],['6','Scoring dimensions']],rows:[['Evidence references','Review the facts','qa'],['Investigation reasoning','Assess the decision','reviewer'],['Training rubric','Open quality review','qa']]},
 {name:'Performance',label:'SESSION LEARNING',desc:'Track your own learning and review activity during this visit.',stats:[['0','Initial submissions'],['0','Initial completed lessons'],['2','Export formats']],rows:[['Learning performance','Review session progress','progress'],['PDF and CSV reports','Export your summary','progress'],['Session privacy','Understand data handling','privacy']]}
 ];
 let cleanup=()=>{};
 function mountTour(){
  cleanup();
  const page=view.querySelector('.ar-home'),tour=view.querySelector('.ar-product-tour');
  if(!page||!tour)return;
  const hero=page.querySelector('.ar-home-hero');const heroMotion=document.createElement('button');heroMotion.type='button';heroMotion.className='ar-hero-motion';heroMotion.textContent='Pause animation';heroMotion.setAttribute('aria-pressed','false');hero.append(heroMotion);heroMotion.addEventListener('click',()=>{const paused=hero.dataset.motion!=='paused';hero.dataset.motion=paused?'paused':'playing';heroMotion.textContent=paused?'Play animation':'Pause animation';heroMotion.setAttribute('aria-pressed',String(paused))});
  const panel=tour.querySelector('#ar-tour-panel'),tabs=[...tour.querySelectorAll('[data-tour-step]')],progress=tour.querySelector('.ar-tour-progress'),motion=tour.querySelector('#ar-tour-motion'),next=tour.querySelector('#ar-tour-next'),status=tour.querySelector('#ar-tour-status');
  let index=0,timer=null,paused=reduce.matches,visible=false,hovered=false,observer,sections;
  function stop(){clearTimeout(timer);timer=null;progress.classList.remove('running')}
  function schedule(){
   stop();if(paused||!visible||hovered||document.hidden||tour.contains(document.activeElement)||!tour.isConnected)return;
   progress.classList.add('running');
   timer=setTimeout(()=>{if(!tour.isConnected||document.hidden||tour.contains(document.activeElement))return;index=(index+1)%stages.length;draw(true)},6000);
  }
  function el(tag,text,cls){const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n}
  function draw(animate){
   const d=stages[index],stats=el('div',null,'ar-tour-stats');
   d.stats.forEach(([n,label])=>{const item=el('div');item.append(el('strong',n),el('span',label));stats.append(item)});
   panel.replaceChildren(el('p',d.label,'ar-tour-overline'),el('h2',d.name),el('p',d.desc),stats);
   d.rows.forEach(([title,desc,route])=>{const row=el('div',null,'ar-tour-row'),copy=el('div'),link=el('a','Open ↗');copy.append(el('strong',title),el('small',desc));link.href='#'+route;link.setAttribute('aria-label','Open '+title);row.append(copy,link);panel.append(row)});
   tabs.forEach((tab,i)=>{tab.setAttribute('aria-selected',String(index===i));tab.tabIndex=index===i?0:-1});
   panel.setAttribute('aria-labelledby',tabs[index].id);
   status.textContent=String(index+1).padStart(2,'0')+' / 04 · '+d.name;
   panel.classList.remove('ar-tour-enter');if(animate&&!reduce.matches){void panel.offsetWidth;panel.classList.add('ar-tour-enter')}
   schedule();
  }
  function setPaused(value){paused=value;motion.textContent=paused?'Play tour':'Pause tour';motion.setAttribute('aria-pressed',String(paused));schedule()}
  function select(i){index=i;setPaused(true);draw(true)}
  tabs.forEach((tab,i)=>{
   tab.addEventListener('click',()=>select(i));
   tab.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
    event.preventDefault();
    const target=event.key==='Home'?0:event.key==='End'?tabs.length-1:(i+(['ArrowRight','ArrowDown'].includes(event.key)?1:-1)+tabs.length)%tabs.length;
    select(target);tabs[target].focus();
   });
  });
  next.addEventListener('click',()=>select((index+1)%stages.length));
  motion.addEventListener('click',()=>setPaused(!paused));
  tour.addEventListener('focusin',stop);tour.addEventListener('focusout',()=>queueMicrotask(schedule));
  tour.addEventListener('pointerenter',()=>{hovered=true;stop()});tour.addEventListener('pointerleave',()=>{hovered=false;schedule()});
  const onVisibility=()=>document.hidden?stop():schedule();
  const onPreference=()=>{if(reduce.matches)setPaused(true)};
  document.addEventListener('visibilitychange',onVisibility);reduce.addEventListener('change',onPreference);
  if('IntersectionObserver'in window){
   observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;visible?schedule():stop()},{threshold:.25});observer.observe(tour);
   if(!reduce.matches){sections=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('ar-reveal-enter');sections.unobserve(entry.target)}}),{threshold:.1});page.querySelectorAll('.ar-home-section,.ar-home-about,.ar-home-contact').forEach(x=>sections.observe(x))}
  }else visible=true;
  if(!reduce.matches&&(!location.hash||location.hash==='#home'))page.classList.add('ar-animate');
  setPaused(paused);draw(false);
  cleanup=()=>{stop();observer?.disconnect();sections?.disconnect();document.removeEventListener('visibilitychange',onVisibility);reduce.removeEventListener('change',onPreference)};
 }
 window.addEventListener('hashchange',()=>{if(!view.querySelector('.ar-home')||!location.hash.startsWith('#home'))cleanup()});
 window.addEventListener('pagehide',()=>cleanup());
 window.ARStory={home:()=>home,afterRender(){
  mountTour();
  const anchor=location.hash.split('/')[1];
  if(!['about','contact','contact-details'].includes(anchor)){
   if(!anchor||anchor==='home')requestAnimationFrame(()=>window.scrollTo({top:0,behavior:'instant'}));return;
  }
  requestAnimationFrame(()=>{const node=document.getElementById(anchor);if(!node)return;node.scrollIntoView({block:'start'});node.tabIndex=-1;node.focus({preventScroll:true})});
 }};
})();