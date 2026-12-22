import {test} from 'node:test';
import assert from 'node:assert/strict';
import {candidates,applyReaction,normalizeProfile} from '../services/gameEngine.js';
const sim=()=>({_id:'one',name:'Shivam',backstory:'Lives in Hauz Khas',activeDomains:['finance'],baseline:{financialSecurity:50,debtStress:50},meters:{financialSecurity:50,debtStress:50},relationships:[]});
test('rent event reaches a small roster without character or domain names',()=>{
 assert.equal(candidates('rent of hauz khas skyrocketed 10x', [sim()]).length,1);
});
test('large roster prioritizes rent-related profiles and remains capped',()=>{
 const roster=Array.from({length:12},(_,i)=>({...sim(),_id:String(i),activeDomains:['growth'],backstory:'Unrelated story'}));
 roster.push(sim());
 assert.equal(candidates('rent of hauz khas skyrocketed 10x',roster)[0]._id,'one');
 assert.equal(candidates('rent of hauz khas skyrocketed 10x',roster).length,8);
});
test('flat or nested numeric deltas update the meters returned to clients',()=>{
 const s=sim();
 const result=applyReaction(s,{financialSecurity:'-30',finance:{debtStress:25}});
 assert.equal(s.meters.financialSecurity,20);
 assert.equal(s.meters.debtStress,75);
 assert.equal(result.before.financialSecurity,50);
 assert.equal(result.after.financialSecurity,20);
});
test('nested baselines preserve inferred values',()=>{
 assert.equal(normalizeProfile({activeDomains:['finance'],baseline:{finance:{financialSecurity:'72'}}}).meters.financialSecurity,72);
});
test('deceased Sims are excluded from all candidate selection',()=>{
 const dead={...sim(),lifeStatus:'deceased'};
 const alive={...sim(),_id:'two',name:'Maya',lifeStatus:'alive'};
 assert.deepEqual(candidates('Shivam starts dating',[dead,alive]).map(s=>s._id),['two']);
 assert.deepEqual(candidates('Shivam starts dating',[dead]),[]);
});
