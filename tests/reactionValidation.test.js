import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateReactions} from '../services/reactionValidation.js';
const sims=[{_id:'one',activeDomains:['finance']}];
test('recovers a valid domain from known meter names',()=>{
 const result=validateReactions({reactions:[{simId:'one',domain:'money',meterDeltas:{debtStress:5},narrative:'Rent increased.'}]},sims);
 assert.equal(result.malformed,false);
 assert.equal(result.valid[0].domain,'finance');
});
test('rejects unknown characters and accepts an empty reaction list for policy evaluation',()=>{
 assert.equal(validateReactions({reactions:[{simId:'other'}]},sims).malformed,true);
 assert.deepEqual(validateReactions({reactions:[]},sims),{valid:[],malformed:false});
});
