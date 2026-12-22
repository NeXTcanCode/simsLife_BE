import {test} from 'node:test';
import assert from 'node:assert/strict';
import EventLog from '../models/EventLog.js';
import {history} from '../controllers/event.js';

test('journal pagination enables Next only when an extra event exists',async()=>{
 const original=EventLog.find;
 try{
  for(const [count,page,hasNext,visible] of [[0,1,false,0],[9,1,false,9],[10,1,true,9],[18,2,false,9],[19,2,true,9]]){
   let skip=0,limit=0;
   EventLog.find=filter=>{
    assert.equal(filter.owner,'owner');
    return {sort(){return this;},skip(value){skip=value;return this;},limit(value){limit=value;return Promise.resolve(Array.from({length:count},(_,id)=>({id})).slice(skip,skip+value));}};
   };
   let result;
   await history({userId:'owner',query:{page:String(page),limit:'9'}},{json(value){result=value;}});
   assert.equal(limit,10);
   assert.equal(result.hasNext,hasNext);
   assert.equal(result.logs.length,visible);
   assert.equal(result.page,page);
  }
 }finally{EventLog.find=original;}
});
