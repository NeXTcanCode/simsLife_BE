import {test} from 'node:test';
import assert from 'node:assert/strict';
import {evolvePersonality} from '../services/personalityEvolution.js';
test('significant experiences change bounded traits and record their history',()=>{
 const sim={traits:{optimism:9,resilience:4,ambition:10}};
 const change=evolvePersonality(sim,{optimism:5,resilience:-1,ambition:1},'A difficult business sale shaped their outlook.');
 assert.equal(sim.traits.optimism,10);
 assert.equal(sim.traits.resilience,3);
 assert.equal(sim.traits.ambition,10);
 assert.equal(change.before.resilience,4);
 assert.equal(change.after.resilience,3);
 assert.equal(evolvePersonality(sim,{},''),null);
});
