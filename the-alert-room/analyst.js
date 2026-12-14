/* Analyst supports hosted AI, plus a free local case coach for every browser. */
(()=>{'use strict';
const $=s=>document.querySelector(s),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const config=window.AR_HOSTED_ANALYST||{},endpoint=config.endpoint||'';
const prompts=['Help me investigate this alert.','What makes transaction evidence strong?','Challenge my investigation rationale.'];
const guides=[['Review an alert','Compare the customer’s expected activity with the ledger. Test a reasonable legitimate explanation, select relevant transactions, identify missing corroboration, then write your own supported disposition.'],['Select evidence','Use transaction IDs, dates, amounts, direction and counterparties. Cite at least three selected records in your narrative. Include evidence that challenges your initial hypothesis.'],['Understand QA','Training QA uses a deterministic educational rubric. It checks structured ledger facts, group totals, source records and case-specific decision criteria. It is not a professional approval. Revise the work and submit again to create another review cycle.'],['Save and privacy','Casework is stored in this browser only. Export your work to keep a copy. Never enter real customer information, confidential employer material or actual SAR details.']];
let history=[],caseId='',attach=false,hostConsent=false,accessToken='',busy=false,controller=null,version=0,lastStatus='',root=null;
function status(text){lastStatus=text;const el=$('#analyst-load-status');if(el)el.textContent=text;}
function markup(){return `<div class="ag-chat"><div class="ag-conversation" id="analyst-messages" role="log" aria-label="Analyst conversation" aria-live="polite"></div><div class="ag-quick">${['Investigate an alert','Choose evidence','Challenge my rationale'].map((t,i)=>`<button data-analyst-quick="${i}">${t}</button>`).join('')}</div><div class="ag-context"><label id="analyst-context-label" hidden><input id="analyst-attach" type="checkbox"> Attach fictional case <strong id="analyst-case-id"></strong></label>${endpoint?`<label><input id="analyst-host-consent" type="checkbox"> Use hosted AI — send this chat's messages and, if attached, the fictional case ID to the connected service.</label><label>Private preview access<input id="analyst-access-token" type="password" autocomplete="off" maxlength="256" placeholder="Private access token"></label>`:''}</div><div class="ag-compose"><form id="analyst-chat-form"><label class="sr-only" for="analyst-input">Message Analyst</label><textarea id="analyst-input" rows="2" maxlength="3000" aria-label="Message Analyst" placeholder="Ask about the evidence…"></textarea><button id="analyst-send" type="submit" aria-label="Send to Analyst">↑</button></form><div class="ag-composer-foot"><span id="analyst-load-status" role="status"></span><button id="analyst-clear" type="button">Clear chat</button></div><div class="ag-local-setup" id="ag-local-setup"><button id="analyst-load-local" type="button">Enable free on-device AI</button><small id="analyst-local-note">Optional generative AI. First model download is hundreds of MB. Requires WebGPU. No subscription or API key.</small><div class="ag-local-progress" id="analyst-local-progress" hidden><span id="analyst-local-bar"></span></div></div><p class="ag-disclosure">Case Coach uses no API. On-device generative AI is disabled until its runtime is reviewed. Private hosted AI requires separate opt-in and a temporary access token; the service receives chat messages and an optional fictional case ID, then resolves the public synthetic ledger server-side. No saved workpapers are attached. Changing mode, detaching or switching cases clears chat. Never paste real customer data.</p></div><details class="ag-site-guide"><summary>Practice guide</summary><div>${guides.map((g,i)=>`<button data-site-guide="${i}">${g[0]}</button>`).join('')}</div></details></div>`}
function render(){trimHistory();const el=$('#analyst-messages');if(!el)return;el.innerHTML=history.length?history.map(m=>`<div class="analyst-message ${m.role}"><div class="analyst-bubble"><div class="who">${m.role==='user'?'YOU':m.role==='guide'?'PRACTICE GUIDE / PREWRITTEN':m.role==='error'?'CHAT ERROR':m.role==='coach'?'CASE COACH / LOCAL':m.role==='local'?'ON-DEVICE AI':'ANALYST'}</div><div class="content">${esc(m.content)}</div></div></div>`).join(''):`<div class="analyst-welcome"><span class="analyst-welcome-mark">A<span>.</span></span><h2>A clearer view<br>of the evidence.</h2><p>Ask a question, test an explanation, or work through a fictional case. Your judgment stays yours.</p>${endpoint?'':`<div class="ag-availability" role="note">Free Case Coach is available now. Optional local AI runs on compatible devices.</div>`}</div>`;
if(busy)el.insertAdjacentHTML('beforeend','<div class="analyst-pending" role="status"><span></span> Analyst is thinking…</div>');
const button=$('#analyst-send');if(button){button.textContent=busy?'■':'↑';button.setAttribute('aria-label',busy?'Stop generating':'Send to Analyst');}
el.scrollTop=el.scrollHeight;}
function context(){return attach?JSON.stringify(window.AR_ANALYST_CONTEXT.snapshot(caseId)||null):'';}
function hosted(){return Boolean(endpoint&&hostConsent);}
function trimHistory(){if(history.length>40)history=history.slice(-40);}
async function ask(value){if(busy){if(!hosted()){window.AR_FREE_AI?.stop?.();version++;busy=false;status('Generation stopped');render();return;}controller?.abort();return}if(!value.trim())return;
if(!hosted()){
 const question=value.slice(0,3000),shared=context(),startVersion=version;
 history.push({role:'user',content:question});$('#analyst-input').value='';
 if(window.AR_FREE_AI?.active?.()){
   busy=true;status('Generating on this device…');render();
   try{
     const recent=history.filter(x=>['user','local'].includes(x.role)).slice(-8).map(x=>({role:x.role==='local'?'assistant':'user',content:x.content}));
     const compact=attach?window.AR_ANALYST_CONTEXT.compact(caseId,6000):'';
     if(attach&&!compact)throw Error('Case context exceeds model budget');
     const answer=await window.AR_FREE_AI.generate(recent,compact);
     if(version!==startVersion)return;
     history.push({role:'local',content:answer.slice(0,12000)});
     status('On-device AI answered · No API charge');
   }catch{
     if(version!==startVersion)return;
     history.push({role:'coach',content:window.AR_CASE_COACH?.respond(question,shared)||'Case Coach unavailable.'});
     status('Model response failed · Case Coach answered instead');
   }finally{if(version===startVersion){busy=false;render();}}
 }else{
   history.push({role:'coach',content:window.AR_CASE_COACH?.respond(question,shared)||'Case Coach is temporarily unavailable.'});
   status('Local Case Coach answered · No API charge');render();
 }
 return;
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
if(!response.ok)throw Error(response.status===429?'Too many questions right now. Wait a moment and try again.':response.status===503?'Live AI is temporarily unavailable. Your casework and practice guide still work.':'Analyst could not answer. Please try again.');
if(typeof data.answer!=='string'||!data.answer.trim())throw Error('No response was returned. Please try again.');
if(requestVersion!==version)return;history.push({role:'assistant',content:data.answer.slice(0,12000)});status('Response complete');
}catch(error){if(requestVersion!==version)return;const message=active.signal.aborted?(active.signal.reason==='timeout'?'The response took too long. Please try again.':'Response stopped.'):error.message;history.push({role:'error',content:message});status(message);
}finally{clearTimeout(timeout);if(requestVersion===version){busy=false;controller=null;render();}}}
function setCaseContext(id){const next=(window.AR_CASES||[]).some(c=>c.id===id)?id:'';if(next!==caseId){resetThread();attach=false;}caseId=next;const label=$('#analyst-context-label'),check=$('#analyst-attach');if(label)label.hidden=!caseId;if(check)check.checked=attach;const name=$('#analyst-case-id');if(name)name.textContent=caseId;}
function resetThread(){version++;controller?.abort();window.AR_FREE_AI?.stop?.();controller=null;busy=false;history=[];const input=$('#analyst-input');if(input)input.value='';status('New conversation · '+(hosted()?'Hosted AI selected':'Local assistance'));render();}
function clearConversation(){attach=false;hostConsent=false;accessToken='';const token=$('#analyst-access-token');if(token)token.value='';resetThread();const check=$('#analyst-attach');if(check)check.checked=false;const host=$('#analyst-host-consent');if(host)host.checked=false;status('Case Coach ready · Free local replies');render();}
function mount(){const next=$('#analyst-root');if(!next||next===root)return;root=next;root.innerHTML=markup();setCaseContext(caseId);status('Case Coach ready · Free local replies');render();}
window.AlertAnalyst={setCaseContext,clearConversation,available:()=>Boolean(endpoint||window.AR_CASE_COACH),generativeAvailable:()=>Boolean(hosted()||window.AR_FREE_AI?.active?.()),isLoading:()=>busy};
document.addEventListener('submit',e=>{if(e.target.id!=='analyst-chat-form')return;e.preventDefault();ask($('#analyst-input')?.value||'')});
document.addEventListener('click',e=>{const topic=e.target.closest('[data-analyst-quick]');if(topic){$('#analyst-input').value=prompts[Number(topic.dataset.analystQuick)]||'';$('#analyst-input').focus();return}const guide=e.target.closest('[data-site-guide]');if(guide){const g=guides[Number(guide.dataset.siteGuide)];if(g){history.push({role:'guide',content:g[0]+' — '+g[1]});render();}return}if(e.target.closest('#analyst-clear'))clearConversation();});
document.addEventListener('change',e=>{if(e.target.id==='analyst-attach'){attach=e.target.checked;resetThread();}if(e.target.id==='analyst-host-consent'){hostConsent=e.target.checked;if(!hostConsent){accessToken='';const token=$('#analyst-access-token');if(token)token.value='';}resetThread();}if(e.target.id==='analyst-access-token'){accessToken=e.target.value.slice(0,256);resetThread();}});
document.addEventListener('keydown',e=>{if(e.target.id==='analyst-input'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('#analyst-chat-form')?.requestSubmit()}});
window.addEventListener('hashchange',()=>requestAnimationFrame(mount));document.addEventListener('DOMContentLoaded',mount);mount();
})();
