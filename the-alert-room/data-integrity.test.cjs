const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const window={};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'data.js'),'utf8'),{window});
const cases=window.AR_CASES;
test('40 unique fictional cases with 24 distinct chronological transactions each',()=>{
  assert.equal(cases.length,40);
  assert.equal(new Set(cases.map(c=>c.id)).size,40);
  const ids=new Set();
  for(const c of cases){
    assert.equal(c.transactions.length,24,c.id);
    let previous='',scope=false;
    for(const t of c.transactions){
      const stamp=t.date+'T'+t.time;
      assert.ok(!Number.isNaN(Date.parse(stamp)),t.id);
      assert.ok(t.date<c.opened,`${c.id}: ${t.id} occurs on or after opening`);
      assert.ok(stamp>previous,`${c.id}: unordered ledger`);
      previous=stamp;
      assert.ok(!ids.has(t.id),t.id); ids.add(t.id);
      assert.ok(Number.isFinite(t.amount)&&t.amount>0,t.id);
      assert.ok(['Credit','Debit'].includes(t.direction),t.id);
      if(t.scope==='alert')scope=true;
      else assert.ok(!scope,`${c.id}: historical activity follows alert scope`);
    }
    assert.equal(c.transactions.filter(t=>t.scope==='alert').length,9,c.id);
  }
});
test('first observed and returning counterparty labels agree with ledger history',()=>{
  for(const c of cases){
    const seen=new Set();
    for(const t of c.transactions){
      const [label,name]=t.counterparty.split(' / ');
      if(!['First observed payer','First observed payee','Returning payer','Known payee'].includes(label))continue;
      assert.ok(name,t.id);
      assert.equal(seen.has(name),label==='Returning payer'||label==='Known payee',t.id);
      assert.equal(t.direction==='Credit',label==='First observed payer'||label==='Returning payer',t.id);
      seen.add(name);
    }
  }
});


test('eight distinct scenario patterns with five fictional variants each',()=>{
 const groups=new Map();
 for(const c of cases){
  const list=groups.get(c.kind)||[];list.push(c);groups.set(c.kind,list);
  assert.equal(c.dataRevision,'2026-12-v2');
  assert.equal(c.transactions.filter(t=>t.scope==='history').length,15);
  assert.equal(c.transactions.filter(t=>t.scope==='alert').length,9);
 }
 assert.equal(groups.size,8);
 const signatures=new Set();
 for(const [kind,list] of groups){
  assert.equal(list.length,5,kind);
  const focus=list[0].transactions.filter(t=>t.scope==='alert');
  signatures.add(focus.map(t=>t.direction+' '+t.method).join('|'));
  assert.equal(new Set(list.map(c=>c.reference)).size,5);
 }
 assert.equal(signatures.size,8);
});
test('every case has dated fictional source records with valid ledger references',()=>{
 const docIds=new Set();
 for(const c of cases){
  const tx=new Set(c.transactions.map(t=>t.id));
  assert.equal(c.documents.length,2,c.id);
  for(const d of c.documents){
   assert.ok(!docIds.has(d.id));docIds.add(d.id);
   assert.ok(d.dated<=c.opened && d.summary.length>20,d.id);
   assert.ok(['Available','Incomplete','Missing'].includes(d.status),d.id);
   assert.equal(new Set(d.transactionIds).size,d.transactionIds.length,d.id);
   for(const id of d.transactionIds)assert.ok(tx.has(id),d.id+' '+id);
  }
  if(c.outcome==='close')assert.ok(c.documents.every(d=>d.status==='Available'),c.id);
  else assert.ok(c.documents.some(d=>d.status!=='Available'),c.id);
 }
 assert.equal(docIds.size,80);
});
test('typology-specific reference evidence reconciles to the ledger',()=>{
 for(const c of cases){
  const t=c.transactions.filter(t=>t.scope==='alert'),sum=rows=>rows.reduce((a,x)=>a+x.amount,0);
  const currency=n=>'$'+n.toLocaleString('en-US');
  const doc=c.documents.map(d=>d.summary).join(' ');
  switch(c.kind){
   case 'Rapid P2P pass-through': assert.equal(t.filter(x=>x.direction==='Credit'&&x.method==='P2P').length,6);assert.ok(doc.includes(currency(sum(t.filter(x=>x.direction==='Credit')))));break;
   case 'Weekend ticket collections': assert.equal(t.filter(x=>x.note==='Ticket order').length,7);assert.ok(doc.includes(currency(sum(t.filter(x=>x.note==='Ticket order')))));assert.ok(doc.includes(currency(t[7].amount)));break;
   case 'New-beneficiary wire': assert.equal(t.filter(x=>x.method==='Wire'&&x.direction==='Debit').length,1);assert.ok(doc.includes(currency(t.find(x=>x.method==='Wire').amount)));break;
   case 'Business cash deposits': assert.equal(t.filter(x=>x.method==='Cash deposit').length,3);assert.ok(doc.includes(currency(sum(t.filter(x=>x.method==='Cash deposit')))));break;
   case 'Dormant account reactivation': assert.ok((Date.parse(t[0].date)-Date.parse(c.transactions[14].date))/86400000>240);break;
   case 'Third-party settlements': assert.equal(t.filter(x=>x.note==='Third-party receipt').length,3);assert.ok(doc.includes(currency(sum(t.filter(x=>x.note==='Third-party receipt')))));break;
   case 'Payroll correction batch': {const credits=t.filter(x=>x.note==='Returned payroll item'),debits=t.filter(x=>x.note==='Corrected payroll funding');assert.equal(credits.length,4);assert.equal(debits.length,4);assert.deepEqual(credits.map(x=>x.amount),debits.map(x=>x.amount));assert.ok(doc.includes(currency(sum(credits))));break;}
   case 'Refund destination changes': assert.equal(t.filter(x=>x.note==='Changed destination').length,3);assert.ok(doc.includes(currency(sum(t.filter(x=>x.note==='Changed destination')))));break;
   default: assert.fail(c.kind);
  }
 }
});
