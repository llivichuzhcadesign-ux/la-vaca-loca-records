/* Private Home Screen icon manager. Generates portable PNG sizes locally; no Gallery integration. */
(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const mainInput=$('appIconMainFile'),iosInput=$('appIconIosFile');
 if(!mainInput||!iosInput)return;
 const fallback='/assets/brand/lvl-app-icon.svg';
 const slots={ios180:180,pwa192:192,pwa512:512,maskable512:512};
 const inputs={
  x:$('appIconFocusX'),y:$('appIconFocusY'),zoom:$('appIconZoom'),bg:$('appIconBgColor')
 };
 const outputs={x:$('appIconFocusXValue'),y:$('appIconFocusYValue'),zoom:$('appIconZoomValue')};
 const imgs={ios:$('appIconPreviewIos'),android:$('appIconPreviewAndroid'),maskable:$('appIconPreviewMaskable')};
 const getConnected=()=>!!window.LVLAdminCloud?.cloudAdminKey?.();
 const canManage=()=>getConnected()&&window.LVLAdminCloud?.getRole?.()!=='editor';
 let main=null,ios=null,custom=false,currentVersion=null,busy=false,renderQueued=false;
 const maxSource=8*1024*1024;
 const clamp=(v,min,max)=>Math.min(max,Math.max(min,Number(v)||0));
 function status(message,kind=''){
  const node=$('appIconStatus');node.textContent=message;node.dataset.state=kind;
 }
 function setBusy(value){
  busy=value;
  $('appIconPublish').disabled=value||!main||!canManage();
  $('appIconRestore').disabled=value||!canManage();
  [mainInput,iosInput,...Object.values(inputs),$('appIconResetCrop')].forEach(el=>el.disabled=value);
 }
 function params(){
  return {
   x:clamp(inputs.x.value,0,100)/100,
   y:clamp(inputs.y.value,0,100)/100,
   zoom:clamp(inputs.zoom.value,100,200)/100,
   bg:/^#[\da-f]{6}$/i.test(inputs.bg.value)?inputs.bg.value:'#090907'
  };
 }
 function setFileLabel(){
  $('appIconMainFileName').textContent=main?.name||'No new file selected';
  $('appIconIosFileName').textContent=ios?.name||'Using main icon';
  $('appIconPublish').disabled=busy||!main||!canManage();
 }
 function draw(image,size,maskable=false){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)throw new Error('Canvas images are unavailable in this browser.');
  const {x,y,zoom,bg}=params();
  ctx.fillStyle=bg;ctx.fillRect(0,0,size,size);
  if(!image)return canvas;
  // An adaptive Android icon keeps its important content inside the safe area.
  const inset=maskable?size*.22:0;
  const target=size-inset*2;
  const sw=image.naturalWidth||image.width,sh=image.naturalHeight||image.height;
  const scale=Math.max(target/sw,target/sh)*zoom;
  const width=sw*scale,height=sh*scale;
  const dx=inset+(target-width)*x,dy=inset+(target-height)*y;
  ctx.drawImage(image,dx,dy,width,height);
  return canvas;
 }
 function displayCurrent(){
  const v=currentVersion?'&v='+encodeURIComponent(currentVersion):'';
  imgs.ios.src=custom?'/api/app-icon?size=180'+v:fallback;
  imgs.android.src=custom?'/api/app-icon?size=192'+v:fallback;
  imgs.maskable.src=custom?'/api/app-icon?size=maskable'+v:fallback;
  $('appIconCurrentLabel').textContent=custom?'Custom app icon':'Built-in app icon';
 }
 function preview(){
  outputs.x.textContent=inputs.x.value+'%';
  outputs.y.textContent=inputs.y.value+'%';
  outputs.zoom.textContent=inputs.zoom.value+'%';
  if(!main&&!ios){displayCurrent();return}
  if(main){
   imgs.android.src=draw(main,192).toDataURL('image/png');
   imgs.maskable.src=draw(main,192,true).toDataURL('image/png');
  }else{
   const v=currentVersion?'&v='+encodeURIComponent(currentVersion):'';
   imgs.android.src=custom?'/api/app-icon?size=192'+v:fallback;
   imgs.maskable.src=custom?'/api/app-icon?size=maskable'+v:fallback;
  }
  imgs.ios.src=draw(ios||main,180).toDataURL('image/png');
  $('appIconCurrentLabel').textContent='New icon preview';
 }
 function schedulePreview(){
  if(renderQueued)return;
  renderQueued=true;
  requestAnimationFrame(()=>{renderQueued=false;try{preview()}catch(error){status(error.message,'error')}});
 }
 async function decodeFile(file){
  if(!file||(!/^image\/(png|jpe?g|webp|heic|heif|avif)$/i.test(file.type)&&!/\.(png|jpe?g|webp|heic|heif|avif)$/i.test(file.name)))throw new Error('Choose a PNG, JPG, WebP or compatible phone image.');
  if(file.size>maxSource)throw new Error('Choose an image under 8 MB.');
  if(!file.size)throw new Error('The image is empty.');
  const url=URL.createObjectURL(file);
  const image=new Image();
  try{
   await new Promise((resolve,reject)=>{
    image.onload=resolve;image.onerror=()=>reject(new Error('This image could not be opened.'));
    image.src=url;
   });
   if(image.naturalWidth<96||image.naturalHeight<96)throw new Error('Use an image at least 96 × 96 pixels. 512 × 512 or larger looks best.');
   return image;
  }finally{URL.revokeObjectURL(url)}
 }
 async function choose(file,device){
  if(!file)return;
  try{
   const image=await decodeFile(file);
   if(device==='ios')ios=image;else main=image;
   image.name=file.name;
   setFileLabel();
   schedulePreview();
   status((device==='ios'?'iPhone image':'Main image')+' ready. Check previews, then Save App Icon.');
  }catch(error){status(error.message,'error')}
 }
 function hookDrop(label,input,device){
  label.addEventListener('dragover',event=>{
   if(!Array.from(event.dataTransfer?.types||[]).includes('Files'))return;
   event.preventDefault();event.dataTransfer.dropEffect='copy';label.classList.add('is-dragover');
  });
  label.addEventListener('dragleave',event=>{if(!label.contains(event.relatedTarget))label.classList.remove('is-dragover')});
  label.addEventListener('drop',event=>{
   event.preventDefault();label.classList.remove('is-dragover');
   if(busy)return;
   choose(Array.from(event.dataTransfer?.files||[])[0],device);
  });
  input.addEventListener('change',()=>{const file=input.files?.[0];input.value='';choose(file,device)});
 }
 const blobFor=(canvas)=>new Promise((resolve,reject)=>{
  canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Could not export the icon as PNG.')),'image/png');
 });
 async function save(){
  if(busy)return;
  if(!main){status('Choose a main icon first.','error');return}
  if(!canManage()){status('Only owners and administrators can change the app icon.','error');return}
  setBusy(true);status('Preparing 180, 192 and 512 pixel icons…','busy');
  try{
   const form=new FormData();
   for(const [slot,size] of Object.entries(slots)){
    const image=slot==='ios180'?(ios||main):main;
    const png=await blobFor(draw(image,size,slot==='maskable512'));
    if(png.size>3*1024*1024)throw new Error('The '+size+'px PNG exceeds 3 MB. Try a simpler image.');
    form.append(slot,new File([png],slot+'.png',{type:'image/png'}));
   }
   status('Publishing new app icons to Cloudflare…','busy');
   const response=await fetch('../api/admin/app-icon',{method:'POST',body:form,cache:'no-store'});
   const data=await response.json().catch(()=>null);
   if(!response.ok||!data?.ok)throw new Error(data?.error||'Could not publish the icon.');
   custom=true;currentVersion=data.version;
   main=null;ios=null;setFileLabel();
   displayCurrent();
   status('App icon saved. New home-screen installations will use the updated image.','success');
   window.LVLAdminCloud?.showToast?.('App icon updated');
  }catch(error){status(error.message||'Upload failed. The current app icon is unchanged.','error')}
  finally{setBusy(false)}
 }
 async function restore(){
  if(busy)return;
  if(!canManage()){status('Only owners and administrators can restore the app icon.','error');return}
  if(!confirm('Restore the built-in app icon for future home-screen installations?'))return;
  setBusy(true);status('Restoring the built-in app icon…','busy');
  try{
   const response=await fetch('../api/admin/app-icon',{method:'DELETE',cache:'no-store'});
   const data=await response.json().catch(()=>null);
   if(!response.ok||!data?.ok)throw new Error(data?.error||'Could not restore the icon.');
   main=null;ios=null;custom=false;currentVersion=null;
   setFileLabel();displayCurrent();
   status('Built-in app icon restored for new installations.','success');
  }catch(error){status(error.message||'Reset failed.','error')}
  finally{setBusy(false)}
 }
 async function refresh(){
  if(busy||main)return;
  try{
   const response=await fetch('../api/admin/app-icon',{cache:'no-store'});
   const data=await response.json().catch(()=>null);
   if(!response.ok||!data?.ok)throw new Error(data?.error||'Unable to read the current app icon.');
   if(main||ios)return; // Preserve a newly selected local image while a status request finishes.
   custom=!!data.custom;currentVersion=data.version||null;displayCurrent();
   status(custom?'Custom app icon active'+(data.updatedAt?' · Last updated '+new Date(data.updatedAt).toLocaleString():'')+'.':'Built-in app icon active.');
  }catch(error){status(error.message,'error')}
  finally{
   setFileLabel();
   $('appIconRestore').disabled=busy||!canManage();
  }
 }
 hookDrop($('appIconMainDrop'),mainInput,'main');
 hookDrop($('appIconIosDrop'),iosInput,'ios');
 for(const input of Object.values(inputs))input.addEventListener('input',schedulePreview);
 $('appIconResetCrop').addEventListener('click',()=>{
  inputs.x.value=50;inputs.y.value=50;inputs.zoom.value=100;inputs.bg.value='#090907';schedulePreview();
 });
 $('appIconPublish').addEventListener('click',save);
 $('appIconRestore').addEventListener('click',restore);
 document.querySelectorAll('[data-panel="app-icon"]').forEach(tab=>tab.addEventListener('click',refresh));
 setFileLabel();refresh();
})();
