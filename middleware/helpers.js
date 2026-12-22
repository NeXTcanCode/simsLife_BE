export const wrap=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
export function fail(status,message){throw Object.assign(new Error(message),{status});}
export function clean(value,max){
  if(typeof value!=='string'||!value.trim()||value.length>max) fail(400,'Invalid text input');
  return value.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').trim();
}
export function id(value){if(!/^[a-f\d]{24}$/i.test(value||'')) fail(400,'Invalid ID');return value;}
