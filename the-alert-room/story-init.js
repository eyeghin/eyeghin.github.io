/* Theme preference is tab-memory only. The public opening is an editorial story. */
(function(){
 'use strict';
 const view=document.getElementById('view'),root=document.documentElement;
 if(!view)throw new Error('The Alert Room home mount is missing');
 const home=view.innerHTML,reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const toggle=document.getElementById('ar-theme-toggle');
 function updateChrome(){
  const color=getComputedStyle(document.body).getPropertyValue('--ar-canvas').trim();
  document.querySelector('meta[name="theme-color"]').content=color||'#080A1A';
 }
 function setTheme(mode){
  root.dataset.theme=['studio','light','dark'].includes(mode)?mode:'studio';
  toggle.value=root.dataset.theme;
  updateChrome();
 }
 toggle.addEventListener('change',()=>setTheme(toggle.value));
 new MutationObserver(updateChrome).observe(document.body,{attributes:true,attributeFilter:['data-ar-route']});
 setTheme('studio');
 let cleanup=()=>{};
 function mountOpening(){
  cleanup();
  const page=view.querySelector('.ar-editorial-home');
  if(!page)return;
  const cases=window.AR_CASES||[],courses=window.AR_COURSES||[];
  const totals={cases:cases.length,lessons:courses.reduce((n,c)=>n+c.lessons.length,0),records:cases.reduce((n,c)=>n+c.transactions.length,0),p1:cases.filter(c=>c.priority===1).length,p2:cases.filter(c=>c.priority===2).length,p3:cases.filter(c=>c.priority===3).length};
  for(const [key,value] of Object.entries(totals)){const el=page.querySelector('[data-ar-home-stat="'+key+'"]');if(el)el.textContent=value.toLocaleString('en-US')}
  const ring=page.querySelector('.ar-risk-ring');if(ring&&totals.cases){ring.querySelector('span').textContent=String(totals.cases);ring.style.background='conic-gradient(#7447cd 0 '+(100*totals.p1/totals.cases)+'%,#9a79e0 '+(100*totals.p1/totals.cases)+'% '+(100*(totals.p1+totals.p2)/totals.cases)+'%,#dcd5f6 0)';}
  const hero=page.querySelector('.ar-home-hero');
  const control=document.createElement('button');control.type='button';control.className='ar-hero-motion';hero.append(control);
  function pause(paused){
   hero.dataset.motion=paused?'paused':'playing';
   const orb=page.querySelector('.ar-orb');if(orb)orb.style.animationPlayState=paused?'paused':'running';
   control.textContent=paused?'Play animation':'Pause animation';
   control.setAttribute('aria-pressed',String(paused));
  }
  pause(reduce.matches);
  control.addEventListener('click',()=>pause(hero.dataset.motion!=='paused'));
  const onPreference=()=>pause(reduce.matches);
  reduce.addEventListener('change',onPreference);
  let observer;
  if('IntersectionObserver'in window&&!reduce.matches){
   observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
    if(entry.isIntersecting){entry.target.classList.add('ar-reveal-enter');observer.unobserve(entry.target)}
   }),{threshold:.1});
   page.querySelectorAll('.ar-editorial-chapter,.ar-editorial-principle,.ar-home-contact').forEach(node=>observer.observe(node));
  }
  if(!reduce.matches&&(!location.hash||location.hash==='#home'))page.classList.add('ar-animate');
  cleanup=()=>{observer?.disconnect();reduce.removeEventListener('change',onPreference)};
 }
 window.addEventListener('hashchange',()=>{if(!location.hash.startsWith('#home'))cleanup()});
 window.addEventListener('pagehide',()=>cleanup());
 window.ARStory={home:()=>home,afterRender(){
  mountOpening();
  const anchor=location.hash.split('/')[1];
  if(!['about','contact','contact-details'].includes(anchor)){
   if(!anchor||anchor==='home')requestAnimationFrame(()=>window.scrollTo({top:0,behavior:'instant'}));return;
  }
  requestAnimationFrame(()=>requestAnimationFrame(()=>{if(location.hash.split('/')[1]!==anchor||document.body.dataset.arRoute!=='home')return;const node=document.getElementById(anchor);if(!node)return;node.tabIndex=-1;node.focus({preventScroll:true});node.scrollIntoView({block:'start',behavior:'instant'}); }));
 }};
})();
