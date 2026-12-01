/* Generated manifest reads only private app-icon configuration, not website gallery. */
const NAME='La Vaca Loca Records';
export async function onRequestGet({env}){
 let version=null;
 if(env.MEDIA)try{
  const object=await env.MEDIA.get('__app-icons/config.json');
  if(object){
   const config=JSON.parse(await object.text());
   if(config?.version&&config?.icons?.pwa192&&config?.icons?.pwa512)version=config.version;
  }
 }catch(error){console.error('Unable to read app manifest icons',error?.name||'error')}
 const suffix=version?'&v='+encodeURIComponent(version):'';
 const icons=version?[
  {src:'/api/app-icon?size=192'+suffix,sizes:'192x192',type:'image/png',purpose:'any'},
  {src:'/api/app-icon?size=512'+suffix,sizes:'512x512',type:'image/png',purpose:'any'},
  {src:'/api/app-icon?size=maskable'+suffix,sizes:'512x512',type:'image/png',purpose:'maskable'}
 ]:[
  {src:'/assets/brand/lvl-app-icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any maskable'}
 ];
 return new Response(JSON.stringify({
  id:'/',name:NAME,short_name:'LVL Records',lang:'es',
  description:'Discos, sonido, sesiones y cultura desde Gualaceo, Ecuador.',
  start_url:'/',scope:'/',display:'standalone',
  background_color:'#090907',theme_color:'#090907',icons
 }),{headers:{
  'content-type':'application/manifest+json; charset=utf-8',
  'cache-control':'no-store',
  'x-content-type-options':'nosniff'
 }});
}