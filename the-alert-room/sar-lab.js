/* Fictional training lab, not FinCEN Form 111 or a filing integration. */
(function(root){'use strict';
const id='AR-3006',revision='sar-practice-v1';
function scenario(){
 const c=root.AR_CASES.find(x=>x.id===id),rows=c.transactions.filter(t=>t.scope==='alert'),incoming=rows.filter(t=>t.note==='Third-party receipt'),outgoing=rows.filter(t=>t.note==='Outgoing settlement');
 const relevant=[...incoming,...outgoing].sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
 const due=new Date(c.opened+'T00:00:00Z');due.setUTCDate(due.getUTCDate()+30);
 return {id,revision,customer:c.reference,sector:c.sector,baseline:c.expected,rows,documents:c.documents,first:relevant[0].date,last:relevant.at(-1).date,detection:c.opened,due:due.toISOString().slice(0,10),incoming:incoming.reduce((n,t)=>n+t.amount,0),outgoing:outgoing.reduce((n,t)=>n+t.amount,0),requiredIds:relevant.map(t=>t.id),incomingIds:incoming.map(t=>t.id),outgoingIds:outgoing.map(t=>t.id)};
}
function score(d){
 const c=scenario(),ids=Array.isArray(d.ids)?[...new Set(d.ids)]:[],docs=Array.isArray(d.docs)?[...new Set(d.docs)]:[];
 const num=x=>/^\d+(?:\.\d{1,2})?$/.test(String(x??'').trim())?Number(x):NaN;
 const checks=[
 ['Subject and activity window',d.subject===c.customer&&d.first===c.first&&d.last===c.last,'Use the fictional customer alias and the first/last relevant activity dates.'],
 ['Incoming third-party receipts',num(d.incoming)===c.incoming,'Reconcile the third-party receipts separately: USD '+c.incoming.toLocaleString('en-US')+'.'],
 ['Outgoing settlement payments',num(d.outgoing)===c.outgoing,'Reconcile outgoing settlements separately: USD '+c.outgoing.toLocaleString('en-US')+'. Do not treat incoming and outgoing totals as distinct proceeds.'],
 ['Material ledger records',ids.length===c.requiredIds.length&&c.requiredIds.every(x=>ids.includes(x)),'Select the material third-party receipts and outgoing settlements, not unrelated routine entries.'],
 ['Source record coverage',docs.length===c.documents.length&&c.documents.every(x=>docs.includes(x.id)),'Review both source extracts, including the incomplete settlement record.'],
 ['Hypothetical filing clock',d.due===c.due,'Under the stated identified-subject assumption, add 30 calendar days to the exercise detection date: '+c.due+'.'],
 ['Authorized decision pathway',d.decision==='refer','Refer unresolved material risk to the authorized BSA/SAR decision-maker; an alert is not a filed report.'],
 ['Confidential post-review handling',d.followup==='confidential','Keep any SAR-related information confidential and follow authorized retention and continued review procedures.']
 ];
 const narrative=String(d.narrative||''),cited=[...new Set(narrative.toUpperCase().match(/\bTX-\d+\b/g)||[])];
 const complete=narrative.trim().split(/\s+/).filter(Boolean).length>=35;
 const linkage=cited.length>=2&&cited.every(x=>ids.includes(x)&&c.rows.some(t=>t.id===x))&&c.incomingIds.some(x=>cited.includes(x))&&c.outgoingIds.some(x=>cited.includes(x));
 checks.push(['Narrative structure and evidence linkage',complete&&linkage,'Write at least 35 words and cite at least one selected receipt and one selected settlement using exact ledger IDs. This does not validate the meaning or accuracy of prose.']);
 return {revision,correct:checks.filter(x=>x[1]).length,total:checks.length,passed:checks.every(x=>x[1]),checks:checks.map(([label,ok,feedback])=>({label,ok,feedback}))};
}
root.AR_SAR_LAB=Object.freeze({scenario,score,revision});
})(typeof window==='object'?window:globalThis);
