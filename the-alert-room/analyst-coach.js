/* Free deterministic, case-aware AML practice coach. This is NOT a generative model.
   Uses only fictional case context the learner explicitly chooses to share. */
(function(){
'use strict';
function money(n){return '$'+Number(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});}
function plain(x){return String(x==null?'':x).trim();}
function parse(s){if(typeof s!=='string'||!s.trim())return null;try{const c=JSON.parse(s);return c&&Array.isArray(c.transactions)?c:null;}catch{return null;}}
function record(t){return [t.id||'TX',t.date||'',t.direction||'',money(t.amount),t.method||'',t.counterparty||''].join(' · ');}
function summarize(c){
 const tx=c.transactions||[],credit=tx.filter(x=>String(x.direction).toLowerCase()==='credit'),
 debit=tx.filter(x=>String(x.direction).toLowerCase()==='debit'),
 sum=a=>a.reduce((v,t)=>v+Number(t.amount||0),0),
 ordered=[...tx].sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.time||'').localeCompare(String(b.time||'')));
 const methods={};tx.forEach(t=>{let k=plain(t.method)||'Unspecified';methods[k]=(methods[k]||0)+1;});
 return {tx,credit,debit,inTotal:sum(credit),outTotal:sum(debit),ordered,
  methods:Object.entries(methods).sort((a,b)=>b[1]-a[1]).map(x=>x[0]+': '+x[1]).join(', '),
  parties:new Set(tx.map(t=>plain(t.counterparty)).filter(Boolean)).size,
  large:[...tx].sort((a,b)=>Number(b.amount||0)-Number(a.amount||0)).slice(0,3)};
}
function feedback(q){
 const ids=[...q.matchAll(/\b(?:TX[- ]?\d{4,}|AR-\d{3,})\b/gi)];
 const date=/\b(?:\d{1,2}:\d{2}|2026-\d\d-\d\d|yesterday|today)\b/i.test(q);
 const amount=/\$\s?\d|(?:usd|dollars?|amounts?)\b/i.test(q);
 const absolute=/\b(certainly|definitely|criminal|clearly guilty|money laundering proved|must file a sar)\b/i.test(q);
 return 'Narrative quality check (educational, not a filing decision):\n'+
 '• References: '+(ids.length?'Found '+ids.length+' transaction or case reference(s).':'Add exact synthetic IDs for each key conclusion.')+'\n'+
 '• Chronology: '+(date?'Some dates/timing appear. Confirm order and gaps.':'Add a dated transaction sequence.')+'\n'+
 '• Amounts: '+(amount?'Some amounts are mentioned. Link each to a record.':'Cite exact amounts and directions.')+'\n'+
 '• Neutrality: '+(absolute?'Remove unproven assertions of criminal intent.':'Keep facts separate from hypotheses.')+'\n'+
 '• Revision: state the customer baseline, trigger, IDs, reasonable alternative explanation, uncertainties and justified next action.';
}
function caseQuery(q,c){
 const rows=c.transactions,lower=q.toLowerCase(),ids=[...new Set(q.toUpperCase().match(/\bTX-\d+\b/g)||[])],docs=c.documents||[];
 const requestedDocs=[...new Set(q.toUpperCase().match(/\bAR-\d+-DOC-\d+\b/g)||[])];
 const scope=/\b(alert|trigger|recent|focused)\b/i.test(q)&&!/\b(all|entire|whole)\b/i.test(q)?'alert':/\b(history|historical|baseline|prior)\b/i.test(q)?'history':'all';
 const subset=rows.filter(t=>scope==='all'||t.scope===scope),sum=dir=>subset.filter(t=>t.direction===dir).reduce((n,t)=>n+t.amount,0);
 const lines=['ATTACHED FICTIONAL CASE · '+c.id];
 if(ids.length){for(const id of ids){const t=rows.find(t=>t.id===id);lines.push(t?record(t)+' · '+t.scope+' · '+t.note:id+': not present in this case ledger.');}return lines.join('\n');}
 if(requestedDocs.length||/document|source record|invoice|authorization|supporting record|missing evidence/i.test(lower)){
  for(const d of requestedDocs.length?requestedDocs.map(id=>docs.find(d=>d.id===id)||{id,status:'Not found',summary:'Not supplied for this case.',transactionIds:[]}):docs)lines.push(d.id+' · '+(d.title||'')+' · '+d.status+'\n'+d.summary+(d.transactionIds.length?'\nRelated ledger IDs: '+d.transactionIds.join(', '):''));
  return lines.join('\n')+'\nAn incomplete or missing record is a question to investigate, not proof of crime.';
 }
 if(/total|sum|balance|net|how much|how many|summari|summary|compare/i.test(lower)){
  lines.push(scope+' scope: '+subset.length+' records; credits '+money(sum('Credit'))+'; debits '+money(sum('Debit'))+'; net movement '+money(sum('Credit')-sum('Debit'))+'. Net movement is not the account balance.');
  lines.push('Customer baseline: '+c.expected+'. '+c.baseline+'.');
  const alert=rows.filter(t=>t.scope==='alert'),hist=rows.filter(t=>t.scope==='history');
  for(const [label,set] of [['Historical',hist],['Alert',alert]])lines.push(label+': '+set.length+' records; credits '+money(set.filter(t=>t.direction==='Credit').reduce((n,t)=>n+t.amount,0))+'; debits '+money(set.filter(t=>t.direction==='Debit').reduce((n,t)=>n+t.amount,0)));
  lines.push('Example alert records:\n'+alert.slice(0,3).map(record).join('\n'));
  return lines.join('\n');
 }
 if(/counterpart|beneficiar|payee|payer/i.test(lower)){
  const groups=new Map();for(const t of subset){const name=t.counterparty.split(' / ').at(-1),x=groups.get(name)||{credit:0,debit:0,ids:[]};x[t.direction.toLowerCase()]+=t.amount;x.ids.push(t.id);groups.set(name,x);}
  lines.push(...[...groups].sort((a,b)=>(b[1].credit+b[1].debit)-(a[1].credit+a[1].debit)).slice(0,6).map(([name,x])=>name+' · in '+money(x.credit)+' · out '+money(x.debit)+' · '+x.ids.join(', ')));
  return lines.join('\n');
 }
 if(/chronolog|timeline|sequence|when|first|last/i.test(lower)){
  lines.push(...subset.slice(0,24).map(record));return lines.join('\n');
 }
 return '';
}
function followUp(input,previous){
 const q=plain(input),p=plain(previous);
 if(!p||!/^(and\b|what about\b|how about\b|why\b|explain more\b|tell me more\b|what else\b)/i.test(q))return q;
 // Keep a requested follow-up's own scope and subject rather than concatenating
 // earlier keywords (which could incorrectly select the earlier alert window).
 const scope=/\b(history|historical|baseline|prior)\b/i.test(q)?'historical':/\b(alert|trigger|recent)\b/i.test(q)?'alert':/\b(history|historical|baseline|prior)\b/i.test(p)?'historical':/\b(alert|trigger|recent)\b/i.test(p)?'alert':'';
 if(/\b(total|sum|balance|net|credit|debit|how much|how many)\b/i.test(p)&&/\b(history|historical|baseline|prior|alert|trigger|recent)\b/i.test(q)&&!/\b(document|counterpart|beneficiar|transaction id|timeline)\b/i.test(q))return 'Total credits and debits for '+scope+' transactions';
 if(/^(why|explain more|tell me more|what else)[?.!\s]*$/i.test(q))return 'Explain the next investigative step for '+p.slice(0,250);
 return q;
}
function respond(input,shared){
 const q=plain(input).slice(0,3000),lower=q.toLowerCase(),c=parse(shared),a=c?summarize(c):null;
 if(c){const result=caseQuery(q,c);if(result)return result+'\n\nCalculated from the fictional ledger.';}
 let opening='';
 if(/^(hi|hello|hey|yo|help|what can you do)\W*$/i.test(q)){
  opening='I can help investigate fictional alerts, choose evidence, challenge a rationale and structure a neutral case narrative. Try “What should I review first?” or attach a fictional case for exact transaction IDs.';
 }else if(/\b(kyc|cdd|edd|cip|beneficial ownership|customer due diligence)\b/i.test(lower)){
  opening='KYC establishes who the customer is. CDD establishes expected activity and risk; EDD adds proportionate review for higher-risk situations. Start with the customer profile, identity and ownership evidence, then investigate specific discrepancies. Use the Academy for current U.S. bank-focused references.';
 }else if(/\b(qa|quality assurance|quality review)\b/i.test(lower)){
  opening='QA checks whether your decision follows from the evidence: accurate amounts and dates, relevant ledger IDs, source records, chronological coverage, and a justified next step. A matching disposition alone does not earn a pass.';
 }else if(/\b(thank you|thanks|appreciate it)\b/i.test(lower)&&q.length<40){
  return 'You’re welcome. Ask me about another transaction or the next step whenever you need.';
 }else if(/sanction|ofac|watchlist|screening|pep\b/i.test(lower)){
  opening='Sanctions screening: a preliminary name hit is not a confirmed match. Compare full name, date of birth, entity details and other relevant identifiers using permitted sources. Record discrepancies and escalate by policy. This lab does not access live sanctions lists.';
 }else if(/structur|threshold|reporting limit/i.test(lower)){
  opening='Potential structuring concerns possible intentional evasion of reporting rules. Repeated amounts near a threshold do not alone prove intent. Investigate timing, business purpose, counterparties, channels and alternate explanations.';
 }else if(/sar\b|suspicious activity report|filing/i.test(lower)){
  opening='Actual SAR decisions depend on institution-specific policy and law. For this simulation, separate objective facts from hypotheses; build a timeline with fictional IDs and document what remains unexplained. Never enter real SAR information.';
 }else if(/challenge|critique|grade|review my|narrative|rationale|write.?up|decision\b|disposition/i.test(lower)){
  opening='Challenge the hypothesis: does the evidence support your claim? What contradicts it? Could an ordinary explanation fit? Which records establish the sequence?\n\n'+feedback(q);
 }else if(/evidence|citations?|transaction ids?|records?|select|document/i.test(lower)){
  opening='Evidence should be reproducible: include IDs, dates, amounts, direction, channels and counterparties. Select records that support and challenge your hypothesis, then note information gaps.';
 }else if(/fraud|ato|account takeover|mule|layering|pass.?through/i.test(lower)){
  opening='Look for changes in counterparties, funding origins, transfer pace, beneficiary details or device activity where recorded. Similar patterns can be legitimate; do not turn an alert into a confirmed fraud finding without corroboration.';
 }else if(/why|cause|red flag|alert|risk|investigat|review|pattern|compare|start|next|summari|baseline|profile|explain|recommend|help/i.test(lower)){
  opening='Begin with the trigger and expected activity. Trace the money chronologically, compare new and known counterparties, test a benign explanation, and document unexplained facts.';
 }else{
  opening='Tell me which decision or evidence you want to test. Start with customer baseline → triggering transactions → plausible alternatives → supported disposition.';
 }
 if(!a)return opening+'\n\nTo analyze actual fictional transaction IDs, open an investigation and check “Include fictional case”. I will not assume case data you have not chosen.\n\n';
 const facts='\n\nATTACHED FICTIONAL CASE · '+plain(c.id)+
 (c.sector?'\nSector: '+plain(c.sector):'')+
 (c.expected?'\nExpected activity: '+plain(c.expected):'')+
 (c.trigger?'\nTrigger: '+plain(c.trigger):'')+
 '\nTransactions: '+a.tx.length+
 ' · Credits: '+a.credit.length+' / '+money(a.inTotal)+
 ' · Debits: '+a.debit.length+' / '+money(a.outTotal)+
 (a.methods?'\nPayment channels: '+a.methods:'')+
 (a.ordered.length?'\nPeriod: '+plain(a.ordered[0].date)+' to '+plain(a.ordered[a.ordered.length-1].date):'')+
 '\nDistinct counterparty labels: '+a.parties+
 (a.large.length?'\nLargest transactions (not automatically suspicious):\n'+a.large.map(record).join('\n'):'');
 return opening+facts+
 '\n\nNEXT CHECKS\n1. Compare observed money movement to the expected account purpose.'+
 '\n2. Trace the direction, timing and counterparties of the selected transactions.'+
 '\n3. Test a reasonable legitimate explanation and note missing records.'+
 '\n4. Document a neutral disposition and request training QA.'+
 '\n\n';
}
window.AR_CASE_COACH=Object.freeze({respond,followUp,mode:'deterministic-case-coach',usesNetwork:false});
})();