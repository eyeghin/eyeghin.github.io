/* Deterministic educational QA. Structured factual checks, not semantic or human review. */
(function(root){
'use strict';
const version='evidence-v3',max=[25,20,20,15,10,10],labels=['Disposition and evidence fit','Ledger evidence accuracy','Case-specific analysis','Workpaper completeness','Chronology and coverage','Uncertainty and next action'];
const policies={
 'Rapid P2P pass-through':{groups:[['incoming P2P',t=>t.direction==='Credit'&&t.method==='P2P'],['outgoing payments',t=>t.direction==='Debit']],fact:'unverified',gap:'purpose',actions:['escalate','rfi'],note:'Compare incoming transfers with outgoing payments and the missing commercial purpose.'},
 'Weekend ticket collections':{groups:[['ticket receipts',t=>t.note==='Ticket order'],['event expenses',t=>t.direction==='Debit']],fact:'reconciled',gap:'verification',actions:['close','rfi'],note:'Reconcile ticket receipts and venue or supplies expenses; distinguish document consistency from independent verification.'},
 'New-beneficiary wire':{groups:[['new wire',t=>t.method==='Wire'&&t.direction==='Debit'],['other account activity',t=>t.method!=='Wire']],fact:'security',gap:'authorization',actions:['rfi','escalate'],note:'Compare the new wire with ordinary activity; assess the access event and unresolved authorization.'},
 'Business cash deposits':{groups:[['cash receipts',t=>t.method==='Cash deposit'],['operating expenses',t=>t.direction==='Debit']],fact:'reconciled',gap:'verification',actions:['close','rfi'],note:'Reconcile cash deposits to register records and operating expenses; amounts alone do not prove intent.'},
 'Dormant account reactivation':{groups:[['pre-dormancy activity',t=>t.scope==='history'],['resumed credits',t=>t.scope==='alert'&&t.direction==='Credit'],['resumed outflows',t=>t.scope==='alert'&&t.direction==='Debit']],fact:'unverified',gap:'purpose',actions:['rfi','escalate'],note:'Compare pre-dormancy activity with resumed receipts and payments; clarify source and purpose.'},
 'Third-party settlements':{groups:[['third-party receipts',t=>t.note==='Third-party receipt'],['unverified settlement',t=>t.note==='Outgoing settlement']],fact:'unverified',gap:'purpose',actions:['escalate','rfi'],note:'Compare third-party receipts and outgoing settlements with established trading relationships.'},
 'Payroll correction batch':{groups:[['returned items',t=>t.note==='Returned payroll item'],['replacement funding',t=>t.note==='Corrected payroll funding']],fact:'reconciled',gap:'verification',actions:['close','rfi'],note:'Compare returned payroll items with matching corrected funding; check the processor register.'},
 'Refund destination changes':{groups:[['changed refunds',t=>t.note==='Changed destination'],['original processor activity',t=>t.note==='Original payment refund'||t.note==='Sales settlement']],fact:'unverified',gap:'authorization',actions:['rfi','escalate'],note:'Compare changed destinations with original processor activity; verify order linkage and authorization.'}
};
const facts={reconciled:'Supplied records reconcile the material activity',unverified:'Material source or payment purpose remains unverified',security:'Access/beneficiary change leaves authorization unresolved',proven:'Alert alone establishes criminal intent'};
const gaps={verification:'Independent verification of supplied records or remaining inconsistencies',purpose:'Source of funds, relationship or economic purpose',authorization:'Customer authorization or original transaction linkage',none:'No further question or limitation identified'};
const nextActions={close:'Document supported closure and remaining limitations',rfi:'Request targeted information and reassess',escalate:'Refer unresolved material risk for appropriate review'};
const tokens=s=>String(s||'').toUpperCase().match(/\b(?:TX-\d+|AR-\d+-DOC-\d+)\b/g)||[];
const uniq=a=>[...new Set(a)];
const words=s=>String(s||'').trim().split(/\s+/).filter(Boolean).length;
const validAmount=s=>/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(s)?Number(s.replace(/,/g,'')):NaN;
function groupRows(c,match){return c.transactions.filter(t=>match(t)&&(c.kind==='Dormant account reactivation'||t.scope==='alert'));}
function groupNames(c){return (policies[c.kind]?.groups||[]).map(([name])=>name);}
function score(c,d){
 const p=policies[c.kind],ledger=new Map(c.transactions.map(t=>[t.id,t])),documents=new Map((c.documents||[]).map(x=>[x.id,x]));
 if(!p)throw Error('No QA policy for '+c.kind);
 const findings=[],add=(a,b)=>findings.push([a,b]);
 const narrative=String(d.narrative||''),context=String(d.context||''),rfi=String(d.rfi||''),rationale=String(d.rationale||'');
 const cited=uniq(tokens(narrative).filter(id=>id.startsWith('TX-'))),selected=uniq(Array.isArray(d.evidence)?d.evidence:[]);
 const rationaleTokens=tokens(rationale);
 const unknown=uniq([...selected,...cited,...rationaleTokens.filter(id=>id.startsWith('TX-'))].filter(id=>!ledger.has(id)));
 const unselected=cited.filter(id=>ledger.has(id)&&!selected.includes(id));
 const verified=new Map(),seen=new Set(),errors=[];
 for(const line of String(d.claims||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean)){
  const parts=line.split('|').map(s=>s.trim());const id=(parts[0]||'').toUpperCase(),t=ledger.get(id);
  if(parts.length!==4||!t||!selected.includes(id)||!cited.includes(id)){errors.push(id+': use a selected, narrative-cited ledger ID and four fields');continue}
  if(seen.has(id)){errors.push(id+': duplicate claim');continue}seen.add(id);
  const [,date,amount,dir]=parts;
  if(date!==t.date||validAmount(amount)!==t.amount||dir.toLowerCase()!==t.direction.toLowerCase()){errors.push(id+': expected '+t.date+' | '+t.amount+' | '+t.direction);continue}
  verified.set(id,t);
 }
 const docRefs=uniq(tokens(String(d.sourceRefs||'')).filter(id=>id.includes('-DOC-')));
 const unknownDocs=uniq([...docRefs,...tokens(narrative).filter(id=>id.includes('-DOC-')),...rationaleTokens.filter(id=>id.includes('-DOC-'))].filter(id=>!documents.has(id)));
 const validDocs=docRefs.filter(id=>documents.has(id)),linkedDocs=validDocs.filter(id=>{const doc=documents.get(id);return doc.transactionIds.length===0||doc.transactionIds.some(t=>verified.has(t))});
 const rows=[...verified.values()],matched=p.groups.filter(([_,match])=>rows.some(t=>match(t)&&(c.kind==='Dormant account reactivation'||t.scope==='alert')));
 const missing=p.groups.filter(x=>!matched.includes(x)).map(x=>x[0]);
 const totals=p.groups.map(([name,match],i)=>{const expected=groupRows(c,match).reduce((sum,t)=>sum+t.amount,0);const given=validAmount(String(d['group'+i]||'').trim());return {name,expected,correct:given===expected};});
 const totalsOK=totals.every(t=>t.correct);
 const alertCount=rows.filter(t=>t.scope==='alert').length,historyCount=rows.filter(t=>t.scope==='history').length;
 const factual=d.assessment===p.fact,gap=d.gap===p.gap,action=d.nextAction===d.decision;
 const allowed=p.actions.includes(d.decision),alternative=d.decision!==c.outcome;
 const rationaleOK=words(rationale)>=12&&rationaleTokens.length>0&&rationaleTokens.every(id=>verified.has(id)||linkedDocs.includes(id));
 const rfiOK=words(rfi)>=8,contextOK=words(context)>=12,narrativeOK=words(narrative)>=25;
 const factIntegrity=!unknown.length&&!unselected.length&&!errors.length&&!unknownDocs.length;
 const sourceOK=documents.size>0&&linkedDocs.length===documents.size;
 const fit=allowed&&factual&&gap&&action&&rationaleOK&&(!alternative||rfiOK)&&missing.length===0&&sourceOK&&totalsOK;
 const scores=[(allowed?8:0)+(factual?7:0)+(action?4:0)+(rationaleOK?6:0),Math.min(15,verified.size*5)+(factIntegrity&&verified.size>=3?5:0),(factual?6:0)+(gap?4:0)+(sourceOK?6:0)+Math.round(4*totals.filter(t=>t.correct).length/totals.length),(contextOK?5:0)+(narrativeOK?5:0)+(rationaleOK?5:0),Math.round(7*matched.length/p.groups.length)+(alertCount>=2?3:0),(gap?5:0)+(rfiOK?5:0)];
 const total=scores.reduce((a,b)=>a+b,0),passed=total>=78&&fit&&factIntegrity&&verified.size>=3&&alertCount>=2&&contextOK&&narrativeOK&&rfiOK;
 if(unknown.length)add('Unknown transaction references',unknown.join(', '));
 if(unselected.length)add('Citations not selected in ledger',unselected.join(', '));
 if(errors.length)add('Ledger claim corrections',errors.join('; '));
 if(verified.size<3)add('Verify three ledger claims','Enter distinct selected and cited transaction IDs with exact ISO date, USD amount and direction.');
 if(unknownDocs.length)add('Unknown source references',unknownDocs.join(', '));
 if(!sourceOK)add('Source record coverage','Reference both relevant source records; link transaction-backed records to verified claims, including incomplete or missing records where present.');
 if(!totalsOK)add('Reconcile the activity totals',totals.filter(t=>!t.correct).map(t=>t.name+': expected USD '+t.expected).join('; '));
 if(missing.length)add('Missing material evidence',missing.join('; ')+'. '+p.note);
 if(!factual)add('Reconsider the observed facts',p.note);
 if(!gap||!rfiOK)add('Clarify the outstanding question','Identify a case-specific gap and describe a targeted next check in your own words.');
 if(!allowed)add('Disposition not supported by this exercise','The documented facts do not support this recommendation under the published scenario policy. '+p.note);
 if(!action||!rationaleOK)add('Link the decision to evidence','Select a consistent next action and explain why, citing at least one verified transaction or linked source record.');
 if(!contextOK||!narrativeOK)add('Workpaper completeness','Provide your customer assessment and a chronological narrative; word counts check completeness, not correctness.');
 if(alertCount<2)add('Alert-window coverage','Verify at least two alert-window ledger records, not only background activity.');
 if(alternative&&passed)add('Alternative disposition accepted','Your recommendation differs from the reference but satisfies the published evidence, uncertainty and action criteria.');
 if(passed)add('Automated evidence checks satisfied','The structured claims reconcile to this ledger. A human must still assess the narrative, competing explanations and professional judgment.');
 add('Case-specific review guidance',p.note);
 return {version,labels:labels.slice(),max:max.slice(),total,scores,passed,findings,expected:c.outcome,reason:c.why,citations:verified.size,verifiedIds:[...verified.keys()],linkedDocs,alternative,historyCount,alertCount,groupTotals:totals,criteria:{allowed,factual,gap,action,rationaleOK,sourceOK,factIntegrity,missing,totalsOK}};
}
root.AR_QA=Object.freeze({version,max,labels,facts,gaps,nextActions,groupNames,score});
})(typeof window==='object'?window:globalThis);
