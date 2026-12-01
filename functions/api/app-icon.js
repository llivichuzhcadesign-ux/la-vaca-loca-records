/* Public home-screen icon route, independent of normal gallery images. */
const KEY='__app-icons/config.json';
const MAP={'180':'ios180','192':'pwa192','512':'pwa512','maskable':'maskable512'};
export async function onRequestGet({env,request}){
 const requested=new URL(request.url).searchParams.get('size')||'512';
 const slot=MAP[requested];
 if(!slot)return new Response('Invalid icon size',{status:400,headers:{'cache-control':'no-store'}});
 const fallback=()=>Response.redirect(new URL('/assets/brand/lvl-app-icon.svg',request.url),302);
 if(!env.MEDIA)return fallback();
 try{
  const cfgObj=await env.MEDIA.get(KEY);
  if(!cfgObj)return fallback();
  const config=JSON.parse(await cfgObj.text());
  const key=config?.icons?.[slot];
  if(typeof key!=='string'||!key.startsWith('__app-icons/versions/')||!key.endsWith('.png'))return fallback();
  const image=await env.MEDIA.get(key);
  if(!image)return fallback();
  const headers=new Headers({
   'content-type':'image/png',
   'cache-control':'no-store',
   'x-content-type-options':'nosniff'
  });
  headers.set('content-length',String(image.size));
  return new Response(image.body,{headers});
 }catch(error){
  console.error('Failed to load app icon',error?.name||'error');
  return fallback();
 }
}