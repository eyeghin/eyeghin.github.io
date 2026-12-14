/* Analyst supports hosted AI, plus a free local case coach for every browser. */
(()=>{'use strict';
const $=s=>document.querySelector(s),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const config=window.AR_HOSTED_ANALYST||{},endpoint=config.endpoint||'';
const prompts=['Help me investigate this alert.','What makes transaction evidence strong?','Challenge my investigation rationale.'];
let rendered=[],history=[],caseId='',attach=false,hostConsent=false,accessToken='',busy=false,controller=null,version=0,lastStatus='',root=null;
function status(text){lastStatus=text;const el=$('#analyst-load-status');if(el)el.textContent=text;}
function markup(){return `<div class="ag-chat"><div class="ag-conversation" id="analyst-messages" role="log" aria-label="Analyst conversation" aria-live="polite"></div><div class="ag-quick">${['Investigate an alert','Choose evidence','Challenge my rationale'].map((t,i)=>`<button data-analyst-quick="${i}">${t}</button>`).join('')}</div><div class="ag-context"><label id="analyst-context-label" hidden><input id="analyst-attach" type="checkbox"> Include fictional case <strong id="analyst-case-id"></strong></label>${endpoint?`<details><summary>Private preview access</summary><label><input id="analyst-host-consent" type="checkbox"> Allow hosted responses to this chat</label><label>Preview token<input id="analyst-access-token" type="password" autocomplete="off" maxlength="256"></label></details>`:''}</div><div class="ag-compose"><form id="analyst-chat-form"><label class="sr-only" for="analyst-input">Message Analyst</label><textarea id="analyst-input" rows="1" maxlength="3000" aria-label="Message Analyst" placeholder="Ask Analyst…" autocomplete="off"></textarea><button id="analyst-send" type="submit" aria-label="Send to Analyst">↑</button></form><div class="ag-composer-foot"><span id="analyst-load-status" role="status"></span><button id="analyst-clear" type="button">Clear chat</button></div><p class="ag-disclosure">Fictional data only. ${endpoint?'Private hosted preview is optional. ':'Local, rule-based answers. '}Chat clears on close.</p></div></div>`}
function resizeInput(){const input=$('#analyst-input');if(!input)return;input.style.height='auto';input.style.height=Math.min(120,Math.max(30,input.scrollHeight))+'px';const button=$('#analyst-send');if(button)button.disabled=!busy&&!input.value.trim();}
function messageNode(m){const node=document.createElement('div');node.className='analyst-message '+m.role;node.innerHTML='<div class="analyst-bubble"><div class="who"></div><div class="content"></div></div>';node.querySelector('.who').textContent=m.role==='user'?'YOU':m.role==='error'?'CHAT ERROR':'ANALYST';node.querySelector('.content').textContent=m.content;return node;}
function render(){trimHistory();const el=$('#analyst-messages');if(!el)return;
el.querySelector('.analyst-pending')?.remove();
if(!history.length){rendered=[];el.innerHTML=`<div class="analyst-welcome"><span class="analyst-welcome-mark">A<span>.</span></span><h2>How can I help?</h2><p>Ask about AML, compare transactions, or examine the evidence in a fictional case.</p></div>`;}else{if(!rendered.length||rendered.some((m,i)=>m!==history[i])){el.replaceChildren();rendered=[];}for(const m of history.slice(rendered.length)){el.append(messageNode(m));rendered.push(m);}}
const topics=$('.ag-quick');if(topics)topics.hidden=history.length>0;
if(busy)el.insertAdjacentHTML('beforeend','<div class="analyst-pending" role="status"><span></span> Analyst is thinking…</div>');
const button=$('#analyst-send');if(button){button.textContent=busy?'■':'↑';button.setAttribute('aria-label',busy?'Stop generating':'Send to Analyst');}
resizeInput();el.scrollTop=el.scrollHeight;}
function context(){return attach?JSON.stringify(window.AR_ANALYST_CONTEXT.snapshot(caseId)||null):'';}
function hosted(){return Boolean(endpoint&&hostConsent);}
function trimHistory(){if(history.length>40)history=history.slice(-40);}
async function ask(value){if(busy){controller?.abort();return;}if(!value.trim())return;
if(!hosted()){
 const question=value.trim().slice(0,3000),shared=context();
 const prior=history.filter(x=>x.role==='user').at(-1)?.content||'';
 history.push({role:'user',content:question});$('#analyst-input').value='';
 const contextualQuestion=window.AR_CASE_COACH?.followUp?.(question,prior)||question;
 const answer=window.AR_CASE_COACH?.respond(contextualQuestion,shared)||'I could not answer that question. Try again.';
 history.push({role:'coach',content:answer.trim()});
 status('Ready');render();$('#analyst-input')?.focus({preventScroll:true});return;
}
if(accessToken.length<32){status('Private hosted preview requires an access token. Local Case Coach remains available.');return;}
let url;try{url=new URL(endpoint,location.href);if(url.protocol!=='https:'&&url.origin!==location.origin)throw Error()}catch{status('Live chat is unavailable. Please try again later.');return;}
const requestVersion=version;busy=true;controller=new AbortController();const active=controller;
history.push({role:'user',content:value.slice(0,3000)});$('#analyst-input').value='';status('Generating a response…');render();
const timeout=setTimeout(()=>active.abort('timeout'),45000);
let list=history.filter(x=>['user','assistant'].includes(x.role)).slice(-12).map(x=>({role:x.role,content:x.content.slice(0,3000)}));
const attached=attach?window.AR_ANALYST_CONTEXT.snapshot(caseId):null;
const payload=()=>JSON.stringify({messages:list,caseId:attached?.id||'',revision:attached?.revision||''});while(new TextEncoder().encode(payload()).length>18000&&list.length>1)list.shift();
try{const response=await fetch(url.href,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+accessToken},signal:active.signal,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',body:payload()});
let data;try{data=await response.json()}catch{throw Error('Analyst is temporarily unavailable. Your question has been kept.')}
if(!response.ok)throw Error(response.status===429?'Too many questions right now. Wait a moment and try again.':response.status===503?'Live AI is temporarily unavailable. You can still use local Analyst guidance.':'Analyst could not answer. Please try again.');
if(typeof data.answer!=='string'||!data.answer.trim())throw Error('No response was returned. Please try again.');
if(requestVersion!==version)return;history.push({role:'assistant',content:data.answer.slice(0,12000)});status('Response complete');
}catch(error){if(requestVersion!==version)return;const message=active.signal.aborted?(active.signal.reason==='timeout'?'The response took too long. Please try again.':'Response stopped.'):error.message;history.push({role:'error',content:message});status(message);
}finally{clearTimeout(timeout);if(requestVersion===version){busy=false;controller=null;render();}}}
function setCaseContext(id){const next=(window.AR_CASES||[]).some(c=>c.id===id)?id:'';if(next!==caseId){resetThread();attach=false;}caseId=next;const label=$('#analyst-context-label'),check=$('#analyst-attach');if(label)label.hidden=!caseId;if(check)check.checked=attach;const name=$('#analyst-case-id');if(name)name.textContent=caseId;}
function resetThread(){version++;controller?.abort();controller=null;busy=false;history=[];const input=$('#analyst-input');if(input)input.value='';status('Ready');render();}
function clearConversation(){attach=false;hostConsent=false;accessToken='';const token=$('#analyst-access-token');if(token)token.value='';resetThread();const check=$('#analyst-attach');if(check)check.checked=false;const host=$('#analyst-host-consent');if(host)host.checked=false;status('Ready');render();}
function mount(){const next=$('#analyst-root');if(!next||next===root)return;root=next;rendered=[];root.innerHTML=markup();setCaseContext(caseId);status('Ready');render();}
window.AlertAnalyst={setCaseContext,clearConversation,available:()=>Boolean(endpoint||window.AR_CASE_COACH),generativeAvailable:()=>Boolean(hosted()),isLoading:()=>busy};
document.addEventListener('submit',e=>{if(e.target.id!=='analyst-chat-form')return;e.preventDefault();ask($('#analyst-input')?.value||'')});
document.addEventListener('click',e=>{const topic=e.target.closest('[data-analyst-quick]');if(topic){$('#analyst-input').value=prompts[Number(topic.dataset.analystQuick)]||'';resizeInput();ask($('#analyst-input').value);return}if(e.target.closest('#analyst-clear'))clearConversation();});
document.addEventListener('change',e=>{if(e.target.id==='analyst-attach'){attach=e.target.checked;resetThread();}if(e.target.id==='analyst-host-consent'){hostConsent=e.target.checked;if(!hostConsent){accessToken='';const token=$('#analyst-access-token');if(token)token.value='';}resetThread();}if(e.target.id==='analyst-access-token'){accessToken=e.target.value.slice(0,256);resetThread();}});
document.addEventListener('input',e=>{if(e.target.id==='analyst-input')resizeInput();});
document.addEventListener('keydown',e=>{if(e.target.id==='analyst-input'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('#analyst-chat-form')?.requestSubmit()}});
window.addEventListener('hashchange',()=>requestAnimationFrame(mount));document.addEventListener('DOMContentLoaded',mount);mount();
})();
