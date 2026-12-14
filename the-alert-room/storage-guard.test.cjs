const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const window={};for(const f of ['data.js','academy-curriculum.js','storage-guard.js'])vm.runInNewContext(fs.readFileSync(path.join(__dirname,f),'utf8'),{window});
const restore=o=>window.AR_STORAGE.restore(o,{session:1},window.AR_COURSES,window.AR_CASES);
test('malformed records cannot poison state, inject object keys or create unknown cases',()=>{
 const raw=JSON.parse('{"__proto__":{"polluted":true},"lessons":{"invalid":true,"foundations-0":true},"casework":{"__proto__":{"notes":"bad"},"AR-9999":{},"AR-3002":{"evidence":["bad"],"checks":"bad","audit":{},"reviewMs":-1}},"submissions":[null,{"caseId":"AR-9999"}],"quizHistory":{},"sarHistory":[{"at":1,"total":0,"correct":99}]}');
 const s=restore(raw);assert.equal(s.lessons['foundations-0'],true);assert.equal(s.lessons.invalid,undefined);assert.equal(s.casework['AR-9999'],undefined);assert.equal(s.casework['AR-3002'].evidence.length,0);assert.equal(s.casework['AR-3002'].reviewMs,0);assert.equal(s.submissions.length,0);assert.equal(s.quizHistory.length,0);assert.equal(s.sarHistory.length,0);assert.equal({}.polluted,undefined);
});
test('valid records retain workpapers, ledger evidence, dates and review scores',()=>{
 const c=window.AR_CASES.find(x=>x.id==='AR-3002'),id=c.transactions[0].id;
 const s=restore({lessons:{'foundations-0':true},lessonDates:{'foundations-0':123},notes:{'foundations-0':'fictional note'},casework:{[c.id]:{narrative:'fictional workpaper',evidence:[id],checks:{kyc:true},reviewMs:1000}},submissions:[{id:'QA-test-1',caseId:c.id,created:123,cycle:1,score:90,outcome:'passed',evidence:[id],review:{version:'evidence-v3',scores:[23,18,18,13,9,9],verifiedIds:[id]},manual:{scores:[20,15,15,10,8,7],total:75,comments:'training'}}]});
 assert.equal(s.lessonDates['foundations-0'],123);assert.equal(s.notes['foundations-0'],'fictional note');assert.equal(s.casework[c.id].narrative,'fictional workpaper');assert.equal(s.casework[c.id].evidence[0],id);assert.equal(s.submissions[0].score,90);assert.equal(s.submissions[0].review.verifiedIds[0],id);assert.equal(s.submissions[0].manual.total,75);
});
