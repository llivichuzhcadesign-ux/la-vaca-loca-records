/* Dedicated app-icon storage. Never writes under uploads/, so the public photo gallery stays untouched. */
const CONFIG_KEY='__app-icons/config.json';
const SLOTS={
  ios180:180,
  pwa192:192,
  pwa512:512,
  maskable512:512
};
const SIZE_LIMIT=3*1024*1024;
const headers={'cache-control':'no-store','x-content-type-options':'nosniff'};
const json=(value,status=200)=>Response.json(value,{status,headers});
const isPng=(bytes,side)=>{
 if(bytes.length<33)return false;
 const signature=[137,80,78,71,13,10,26,10];
 if(signature.some((n,i)=>bytes[i]!==n))return false;
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const width=view.getUint32(16),height=view.getUint32(20);
 return width===side&&height===side&&String.fromCharCode(...bytes.slice(12,16))==='IHDR';
};
async function currentConfig(env){
 const item=await env.MEDIA.get(CONFIG_KEY);
 if(!item)return null;
 try{
  const config=JSON.parse(await item.text());
  if(!config||!config.version||!config.icons)return null;
  return config;
 }catch{return null}
}
export async function onRequestGet({env}){
 if(!env.MEDIA)return json({ok:false,error:'Cloudflare R2 is not configured.'},503);
 const config=await currentConfig(env);
 return json({ok:true,custom:!!config,version:config?.version||null,updatedAt:config?.updatedAt||null});
}
export async function onRequestPost({env,request}){
 if(!env.MEDIA)return json({ok:false,error:'Cloudflare R2 is not configured.'},503);
 let form;
 try{form=await request.formData()}
 catch{return json({ok:false,error:'Invalid icon upload.'},400)}
 const files={};
 for(const [key,size] of Object.entries(SLOTS)){
  const file=form.get(key);
  if(!file||typeof file==='string'||typeof file.arrayBuffer!=='function')return json({ok:false,error:'Missing '+key+' icon.'},400);
  if(file.size>SIZE_LIMIT||file.size<100)return json({ok:false,error:'Each icon must be a PNG under 3 MB.'},413);
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(!isPng(bytes,size))return json({ok:false,error:key+' must be a '+size+' × '+size+' PNG.'},415);
  files[key]={bytes,file};
 }
 const version=Date.now().toString(36)+'-'+crypto.randomUUID();
 const prefix='__app-icons/versions/'+version+'/';
 const icons={};
 try{
  await Promise.all(Object.entries(files).map(async([key,{bytes}])=>{
   const path=prefix+key+'.png';
   await env.MEDIA.put(path,bytes,{
    httpMetadata:{contentType:'image/png'},
    customMetadata:{purpose:'home-screen-icon',size:String(SLOTS[key])}
   });
   icons[key]=path;
  }));
  const config={version,updatedAt:new Date().toISOString(),icons};
  // Commit configuration last, after every PNG has been stored successfully.
  await env.MEDIA.put(CONFIG_KEY,JSON.stringify(config),{
   httpMetadata:{contentType:'application/json; charset=utf-8'}
  });
  return json({ok:true,custom:true,version,updatedAt:config.updatedAt});
 }catch(error){
  console.error('App icon upload failed',error?.name||'error');
  return json({ok:false,error:'Unable to save app icons. Previous icons remain active.'},503);
 }
}
export async function onRequestDelete({env}){
 if(!env.MEDIA)return json({ok:false,error:'Cloudflare R2 is not configured.'},503);
 await env.MEDIA.delete(CONFIG_KEY);
 // Previous files remain isolated and cannot be reached through the current icon endpoint.
 return json({ok:true,custom:false,version:null,updatedAt:null});
}