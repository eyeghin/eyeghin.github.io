/* Canonical fictional context. No workpapers, reference answers or browser storage. */
(function(root){
'use strict';
const get=id=>(root.AR_CASES||[]).find(c=>c.id===id)||null;
const sum=(rows,direction)=>rows.filter(t=>t.direction===direction).reduce((n,t)=>n+t.amount,0);
function snapshot(id){
 const c=get(id);if(!c)return null;
 return {id:c.id,revision:c.dataRevision,customer:c.reference,sector:c.sector,expected:c.expected,baseline:c.baseline,trigger:c.trigger,opened:c.opened,
 transactions:c.transactions.map(({id,date,time,direction,method,counterparty,amount,note,scope})=>({id,date,time,direction,method,counterparty,amount,note,scope})),
 documents:c.documents.map(({id,title,status,dated,summary,transactionIds})=>({id,title,status,dated,summary,transactionIds:[...transactionIds]}))};
}
function compact(id,maxBytes=12000){
 const c=snapshot(id);if(!c)return '';
 const {transactions,...meta}=c;
 const columns=['id','date','time','direction','method','counterparty','amount','note','scope'];
 const history=transactions.filter(t=>t.scope==='history'),alert=transactions.filter(t=>t.scope==='alert');
 const base={...meta,columns,historySummary:{count:history.length,credits:sum(history,'Credit'),debits:sum(history,'Debit'),first:history[0]?.date,last:history.at(-1)?.date}};
 // Preserve full, parseable records. Keep alert rows first in a constrained context.
 for(let keep=history.length;keep>=0;keep--){
  const rows=[...history.slice(history.length-keep),...alert];
  const payload=JSON.stringify({...base,omittedHistoricalRecords:history.length-keep,rows:rows.map(t=>columns.map(k=>t[k]))});
  if(new TextEncoder().encode(payload).length<=maxBytes)return payload;
 }
 return ''; // Never send malformed or silently incomplete alert evidence.
}
function totals(c,scope='all'){
 const rows=c.transactions.filter(t=>scope==='all'||t.scope===scope);
 return {count:rows.length,credits:sum(rows,'Credit'),debits:sum(rows,'Debit'),net:sum(rows,'Credit')-sum(rows,'Debit')};
}
root.AR_ANALYST_CONTEXT=Object.freeze({get,snapshot,compact,totals});
})(typeof window==='object'?window:globalThis);
