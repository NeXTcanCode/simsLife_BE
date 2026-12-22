import {traitNames} from '../models/domain.js';

const labels = {beginner:2,novice:2,low:2,intermediate:5,moderate:5,medium:5,advanced:8,high:8,expert:10};
const text = (value,fallback,max=300) => typeof value==='string'&&value.trim()?value.trim().slice(0,max):fallback;
function number(value,fallback,min,max) {
 const key=typeof value==='string'?value.trim().toLowerCase():value;
 const parsed=typeof key==='number'?key:typeof key==='string'&&key!==''?(labels[key]??Number(key)):NaN;
 return Number.isFinite(parsed)?Math.min(max,Math.max(min,parsed)):fallback;
}
export function normalizeCharacter(raw={}) {
 const alignment=text(raw.politics?.alignment,'unspecified').toLowerCase();
 const aliases={moderate:'centrist',center:'centrist',centre:'centrist',neutral:'apolitical'};
 const political=aliases[alignment]||alignment;
 return {
  name:text(raw.name,'Alex',100),
  age:Math.round(number(raw.age,30,0,120)),
  traits:Object.fromEntries(traitNames.map(k=>[k,number(raw.traits?.[k],5,1,10)])),
  skills:(Array.isArray(raw.skills)?raw.skills:[]).slice(0,30).map(s=>({
   name:text(typeof s==='string'?s:s?.name,'',100),level:number(s?.level,5,1,10)
  })).filter(s=>s.name),
  politics:{alignment:['progressive','conservative','centrist','apolitical','unspecified'].includes(political)?political:'unspecified',engagement:number(raw.politics?.engagement,5,1,10)},
  faith:{religion:text(raw.faith?.religion,'unspecified'),devoutness:number(raw.faith?.devoutness,5,1,10)},
  biggestFear:text(raw.biggestFear,'',500),
  marketValue:number(raw.marketValue,5,1,10),
  financialCushionMonths:number(raw.financialCushionMonths,3,0,1200)
 };
}
