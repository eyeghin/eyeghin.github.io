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
      if(t.note==='Activity within monitoring alert scope')scope=true;
      else assert.ok(!scope,`${c.id}: historical activity follows alert scope`);
    }
    assert.equal(c.transactions.filter(t=>t.note==='Activity within monitoring alert scope').length,9,c.id);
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
