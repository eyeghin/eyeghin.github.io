/* Original local film; no third-party player or network dependency. */
(function(){
'use strict';
let current=null,cleanup=()=>{};
const preference=matchMedia('(prefers-reduced-motion: reduce)');
const chapters=[
 {time:0,text:'A signal raises a question. The records supply context.'},
 {time:4,text:'Look beyond the first pattern. Compare what the customer and records tell you.'},
 {time:8,text:'Trace the relationships. A decision needs evidence, not assumptions.'}
];
function mount(){
 const stage=document.getElementById('ar-film-home');
 if(stage===current)return;
 cleanup();current=stage;if(!stage)return;
 const video=stage.querySelector('video'),play=stage.querySelector('.ar-film-play'),label=stage.querySelector('.ar-film-play-label'),icon=stage.querySelector('.ar-film-icon'),seek=stage.querySelector('.ar-film-seek'),time=stage.querySelector('.ar-film-time'),status=stage.querySelector('.ar-film-status'),caption=stage.querySelector('.ar-film-caption-text'),skip=stage.querySelector('.ar-film-skip'),buttons=[...stage.querySelectorAll('[data-film-chapter]')];
 let alive=true,visible=false,wanted=!preference.matches&&!navigator.connection?.saveData&&!location.hash.includes('/'),sourcePromise=null,mediaURL='',pendingSeek=null,failed=false;
 const mediaAbort=new AbortController();
 const fmt=n=>'0:'+String(Math.max(0,Math.floor(n||0))).padStart(2,'0');
 function sync(){
  const playing=!video.paused&&!video.ended;
  label.textContent=playing?'Pause film':video.ended?'Replay film':'Play film';
  icon.textContent=playing?'Ⅱ':'▶';
  play.setAttribute('aria-label',playing?'Pause opening film':video.ended?'Replay opening film':'Play opening film');
  stage.dataset.playing=String(playing);
  const duration=Number.isFinite(video.duration)?video.duration:12,position=video.currentTime||0;
  seek.max=String(duration);seek.value=String(position);seek.disabled=video.readyState<1||failed;
  time.textContent=fmt(position)+' / '+fmt(duration);
  const chapter=Math.min(2,Math.floor(position/4));
  caption.textContent=chapters[chapter].text;
  buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===chapter)));
 }
 function source(){
  if(failed||!alive)return Promise.resolve(false);
  if(!sourcePromise){
   // The original film is 2.33 MB. Buffer it once on demand for reliable local seeking,
   // including static hosts without HTTP byte-range support. No third-party media calls.
   sourcePromise=(async()=>{
    try{
     const response=await fetch('./assets/opening-film.mp4',{signal:mediaAbort.signal,credentials:'omit',redirect:'error'});
     if(!response.ok)throw Error('Film request failed');
     const blob=await response.blob();if(!alive)return false;
     if(blob.size<1000||blob.size>5*1024*1024)throw Error('Unexpected film size');
     mediaURL=URL.createObjectURL(new Blob([blob],{type:'video/mp4'}));
     video.preload='auto';video.src=mediaURL;video.muted=true;video.load();return true;
    }catch{if(alive&&!mediaAbort.signal.aborted)onError();return false;}
   })();
  }
  return sourcePromise;
 }
 function stop(){video.pause();sync();}
 async function requestPlay(){
  if(!alive||failed||!wanted||!visible||document.hidden)return;
  if(!await source()||!alive||!wanted||!visible||document.hidden)return;
  if(video.ended)video.currentTime=0;
  try{await video.play();if(!alive||!wanted||!visible||document.hidden){video.pause();return;}status.textContent='Film playing · silent';}
  catch{if(alive&&wanted&&!failed){wanted=false;status.textContent='Press play to start the film.';}}
  if(alive)sync();
 }
 function toggle(){if(failed)return;if(!video.paused&&!video.ended||wanted){wanted=false;stop();status.textContent='Film paused.';}else{wanted=true;visible=true;requestPlay();}}
 function onSkip(){wanted=false;stop();status.textContent='Film skipped. Start investigating whenever you are ready.';const headline=stage.querySelector('h1');headline.tabIndex=-1;headline.focus({preventScroll:true});}
 function choose(n){
  if(failed)return;wanted=false;stop();pendingSeek=chapters[n].time;source().then(ok=>{if(ok&&alive&&pendingSeek!==null&&video.readyState>=1){video.currentTime=Math.min(pendingSeek,video.duration||12);pendingSeek=null;sync();}});status.textContent='Chapter '+(n+1)+' selected. Press play to continue.';
 }
 function onMetadata(){if(pendingSeek!==null){video.currentTime=Math.min(pendingSeek,video.duration||12);pendingSeek=null;}sync();}
 function onEnded(){wanted=false;status.textContent='Film complete. Explore the investigation lab.';sync();}
 function onError(){failed=true;wanted=false;stop();play.disabled=true;buttons.forEach(b=>b.disabled=true);seek.disabled=true;status.textContent='Film unavailable. The investigation desk remains open.';}
 function onVisibility(){if(document.hidden)stop();else requestPlay();}
 function onPreference(){if(preference.matches){wanted=false;stop();status.textContent='Motion preference respected. Play is optional.';}}
 function onSeek(){const target=Number(seek.value);wanted=false;video.pause();video.currentTime=target;sync();status.textContent='Film position selected. Press play to continue.';}
 function onChapter(e){const button=e.target.closest('[data-film-chapter]');if(button)choose(Number(button.dataset.filmChapter));}
 const events=[['loadedmetadata',onMetadata],['timeupdate',sync],['play',sync],['pause',sync],['ended',onEnded],['error',onError]];
 events.forEach(([event,fn])=>video.addEventListener(event,fn));play.addEventListener('click',toggle);skip.addEventListener('click',onSkip);seek.addEventListener('input',onSeek);stage.addEventListener('click',onChapter);document.addEventListener('visibilitychange',onVisibility);preference.addEventListener('change',onPreference);
 const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)requestPlay();else stop();},{threshold:.15});observer.observe(video);
 if(!wanted)status.textContent=preference.matches?'Motion preference respected. Play is optional.':'Film ready to play.';
 sync();cleanup=()=>{alive=false;wanted=false;observer.disconnect();mediaAbort.abort();video.pause();if(mediaURL){video.removeAttribute('src');video.load();URL.revokeObjectURL(mediaURL);}events.forEach(([event,fn])=>video.removeEventListener(event,fn));play.removeEventListener('click',toggle);skip.removeEventListener('click',onSkip);seek.removeEventListener('input',onSeek);stage.removeEventListener('click',onChapter);document.removeEventListener('visibilitychange',onVisibility);preference.removeEventListener('change',onPreference);};
}
function boot(){mount();const view=document.getElementById('view');if(view)new MutationObserver(mount).observe(view,{childList:true});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
window.ARHomeFilm={mount};
})();
