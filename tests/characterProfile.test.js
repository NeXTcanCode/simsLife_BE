import {test} from 'node:test';
import assert from 'node:assert/strict';
import Sim from '../models/Sim.js';
import {normalizeCharacter} from '../services/characterProfile.js';
test('plain English labels produce a valid Mongoose character',async()=>{
 const profile=normalizeCharacter({skills:[{name:'Teaching',level:'Intermediate'},{name:'Cooking',level:'Beginner'}],politics:{alignment:'moderate',engagement:'low'}});
 assert.equal(profile.skills[0].level,5);
 assert.equal(profile.skills[1].level,2);
 assert.equal(profile.politics.alignment,'centrist');
 assert.equal(profile.politics.engagement,2);
 await new Sim({...profile,owner:'507f1f77bcf86cd799439011',backstory:'A teacher dreams of opening a bakery.'}).validate();
});
test('incomplete and malformed generated fields receive valid defaults',async()=>{
 const profile=normalizeCharacter({age:'unknown',skills:[null,'Cooking'],traits:{optimism:'high',resilience:99},faith:{devoutness:'low'},politics:{alignment:'unknown'}});
 assert.equal(profile.traits.resilience,10);
 assert.equal(profile.traits.optimism,8);
 await new Sim({...profile,owner:'507f1f77bcf86cd799439011',backstory:'A fictional person.'}).validate();
});
