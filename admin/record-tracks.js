(function(){
 'use strict';
 const ROOT='[data-record-track-editor]';
 const AUDIO_EXT=/\\.(mp3|m4a|wav|aac|ogg|flac)$/i;
 const MAX_BYTES=50*1024*1024;
 const api=()=>window.LVLAdminCloud||null;
 const escapeText=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[char]));
 const formatBytes=value=>{const n=Number(value)||0;if(n<1024)return n+' B';if(n<1024*1024)return (n/1024).toFixed(1)+' KB';return (n/1024/1024).toFixed(2)+' MB'};
 const resolvedUrl=value=>{try{return new URL(String(value||''),new URL('../',document.baseURI)).href}catch{return String(value||'')}};
 function currentIndex(root){
  const cloud=api();if(!cloud?.getValue)return Number(root.dataset.recordTrackEditor);
  const id=root.dataset.recordId;
  const records=cloud.getValue('records')||[];
  const found=id?records.findIndex(record=>String(record.id)===id):-1;
  return found>=0?found:Number(root.dataset.recordTrackEditor);
 }
 function recordAt(index){return api()?.getValue?.('records.'+index)||null}
 function tracksFor(record){
  if(Array.isArray(record?.tracks))return record.tracks.filter(track=>track&&track.url).map((track,index)=>({...track,id:track.id||'track-'+(index+1),title:track.title||'Track '+(index+1)}));
  const legacy=record?.audioPreview||record?.media?.audio?.url||record?.media?.audio?.path||'';
  return legacy?[{id:'legacy-'+(record.id||'record'),title:record.media?.audio?.title||record.title||'Audio preview',fileName:'Existing audio preview',url:legacy,size:0}]:[];
 }
 function editorTracks(root){const index=currentIndex(root);return tracksFor(recordAt(index))}
 function trackRow(track,index,total){
  const url=resolvedUrl(track.url),title=track.title||'Track '+(index+1);
  const filename=track.fileName||String(track.url||'').split('/').pop()?.split('?')[0]||'Audio file';
  return '<li class="record-track-row" data-track-row="'+index+'">'+
   '<span class="record-track-number">'+String(index+1).padStart(2,'0')+'</span>'+
   '<div class="record-track-main">'+
    '<label class="record-track-title-label">Track title<input type="text" data-record-track-title="'+index+'" value="'+escapeText(title)+'" maxlength="100" aria-label="Track '+(index+1)+' title"></label>'+
    '<small class="record-track-file">'+escapeText(filename)+(track.size?' · '+formatBytes(track.size):'')+'</small>'+
    '<audio controls preload="none" src="'+escapeText(url)+'" aria-label="Preview '+escapeText(title)+'"></audio>'+
   '</div><div class="record-track-actions">'+
    '<button type="button" class="admin-action secondary record-track-edit-button" data-record-track-edit="'+index+'" aria-label="Edit audio for '+escapeText(title)+'">Edit audio</button>'+
    '<button type="button" class="admin-action secondary" data-record-track-move="up" data-track-index="'+index+'" aria-label="Move track up" '+(index===0?'disabled':'')+'>↑</button>'+
    '<button type="button" class="admin-action secondary" data-record-track-move="down" data-track-index="'+index+'" aria-label="Move track down" '+(index===total-1?'disabled':'')+'>↓</button>'+
    '<button type="button" class="admin-action danger" data-record-track-remove="'+index+'">Remove</button>'+
   '</div></li>';
 }
 function renderList(root){
  const tracks=editorTracks(root),list=root.querySelector('[data-record-track-list]');
  const count=root.querySelector('[data-record-track-count]');
  if(count)count.textContent=tracks.length+' '+(tracks.length===1?'track':'tracks');
  if(!list)return;
  list.innerHTML=tracks.length?tracks.map((track,index)=>trackRow(track,index,tracks.length)).join(''):'<li class="record-track-empty">No tracks yet. Add one track or select several files together.</li>';
 }
 function scan(scope=document){
  if(scope.matches?.(ROOT)&&!scope.dataset.trackManagerReady){scope.dataset.trackManagerReady='true';renderList(scope)}
  scope.querySelectorAll?.(ROOT).forEach(root=>{if(root.dataset.trackManagerReady)return;root.dataset.trackManagerReady='true';renderList(root)});
 }
 function saveTracks(index,tracks){
  const cloud=api();if(!cloud?.setValue||!cloud?.saveDraft)throw new Error('The admin draft is not ready. Refresh the page and try again.');
  cloud.setValue('records.'+index+'.tracks',tracks);
  cloud.saveDraft(false,false);
 }
 function setProgress(root,message,state=''){
  const node=root.querySelector('[data-record-track-progress]');
  if(node){node.textContent=message||'';node.dataset.state=state}
 }
 function makeTrackId(){
  try{return 'trk-'+crypto.randomUUID()}catch{return 'trk-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9)}
 }
 function titleFromFilename(name){return String(name||'').replace(/\\.[^.]+$/,'').replace(/[_-]+/g,' ').replace(/\\s+/g,' ').trim()||'Untitled track'}

 async function openAudioEdit(root,{file=null,track=null}={}){
  const editor=window.LVLRecordAudioEditor;
  if(!editor){setProgress(root,'Audio editor is unavailable. Reload the admin page.','error');return}
  if(root.dataset.uploading==='true'){setProgress(root,'Finish the current upload before editing audio.','error');return}
  const index=currentIndex(root),record=recordAt(index);
  if(!record){setProgress(root,'The selected record could not be found.','error');return}
  const name=file?.name||track?.fileName||track?.title||'track.mp3';
  const title=track?.title||titleFromFilename(name);
  root.querySelectorAll('audio').forEach(player=>player.pause());
  try{
   await editor.open({
    file,
    url:track?resolvedUrl(track.url):null,
    name,title,
    onSave:async(processed,details)=>{
     const cloud=api();
     if(!cloud?.cloudAdminKey?.())throw new Error('Connect Cloudflare to save the edited track.');
     root.dataset.uploading='true';
     root.classList.add('is-uploading');
     const picker=root.querySelector('[data-record-track-upload]');
     if(picker)picker.disabled=true;
     try{
      // Do not change a record until its newly rendered file was uploaded successfully.
      const result=await cloud.uploadOriginalToCloudflare(processed,'records-audio');
      const currentRecordIndex=currentIndex(root),current=recordAt(currentRecordIndex);
      if(!current)throw new Error('This record was removed while the editor was open.');
      const tracks=tracksFor(current);
      const replacement=track?tracks.findIndex(item=>item.id===track.id):-1;
      if(track&&replacement<0)throw new Error('The original track no longer exists in this record.');
      const next={
       ...(track||{}),
       id:track?.id||makeTrackId(),
       title:track?.title||titleFromFilename(name),
       fileName:result.name||processed.name,
       url:result.url,
       size:Number(result.size)||processed.size,
       type:'audio/wav',
       provider:'cloudflare',
       edited:{...details,editedAt:new Date().toISOString()}
      };
      if(replacement>=0)tracks[replacement]=next;else tracks.push(next);
      saveTracks(currentRecordIndex,tracks);
      renderList(root);
      setProgress(root,track?'Edited track updated. Original recording was preserved.':'Edited track added to this record.','success');
      cloud.showToast?.(track?'Track audio updated':'Edited track added');
     }finally{
      root.dataset.uploading='false';root.classList.remove('is-uploading');
      if(picker)picker.disabled=false;
     }
    }
   });
  }catch(error){setProgress(root,error.message||'Audio editor could not open.','error')}
 }

 async function uploadFiles(root,fileList){
  const files=Array.from(fileList||[]).filter(Boolean);if(!files.length)return;
  if(root.dataset.uploading==='true')return;
  const cloud=api(),index=currentIndex(root);
  if(!cloud?.cloudAdminKey?.()){cloud?.showToast?.('Connect Cloudflare before uploading tracks');setProgress(root,'Cloudflare connection required.','error');return}
  if(index<0||!recordAt(index)){setProgress(root,'This record could not be found. Refresh the admin and try again.','error');return}
  root.dataset.uploading='true';
  const picker=root.querySelector('[data-record-track-upload]');if(picker)picker.disabled=true;
  root.classList.add('is-uploading');
  let tracks=editorTracks(root),uploadedCount=0;const failures=[];
  for(let i=0;i<files.length;i++){
   const file=files[i];
   setProgress(root,'Uploading '+(i+1)+' of '+files.length+': '+file.name+'…','uploading');
   if((!file.type.startsWith('audio/')&&!AUDIO_EXT.test(file.name))){failures.push(file.name+' — unsupported audio format');continue}
   if(file.size>MAX_BYTES){failures.push(file.name+' — exceeds the 50 MB limit');continue}
   try{
    const result=await cloud.uploadOriginalToCloudflare(file,'records-audio');
    tracks.push({id:makeTrackId(),title:titleFromFilename(file.name),fileName:result.name||file.name,url:result.url,size:Number(result.size)||file.size,type:file.type||'audio/mpeg',provider:'cloudflare'});
    saveTracks(index,tracks);uploadedCount++;
    renderList(root);
   }catch(error){failures.push(file.name+' — '+(error.message||'upload failed'))}
  }
  root.dataset.uploading='false';root.classList.remove('is-uploading');
  if(picker){picker.disabled=false;picker.value=''}
  const summary=uploadedCount+' of '+files.length+' track'+(files.length===1?'':'s')+' uploaded.';
  setProgress(root,summary+(failures.length?' '+failures.join(' · '):'') ,failures.length?'error':'success');
  if(uploadedCount)cloud.showToast?.(summary);
  if(failures.length)cloud.showToast?.(uploadedCount?summary+' Some files could not be uploaded.':'No tracks were uploaded. Check the track list for details.');
 }
 document.addEventListener('change',event=>{
  const editInput=event.target.closest?.('[data-record-track-edit-file]');
  if(editInput){
   const root=editInput.closest(ROOT),file=editInput.files?.[0];
   editInput.value='';
   if(root&&file)openAudioEdit(root,{file});
   return;
  }
  const input=event.target.closest?.('[data-record-track-upload]');if(!input)return;
  const root=input.closest(ROOT);if(root)uploadFiles(root,input.files);
 });
 document.addEventListener('input',event=>{
  const input=event.target.closest?.('[data-record-track-title]');if(!input)return;
  const root=input.closest(ROOT);if(!root)return;
  const index=currentIndex(root),record=recordAt(index);if(!record)return;
  const tracks=tracksFor(record),trackIndex=Number(input.dataset.recordTrackTitle);
  if(!tracks[trackIndex])return;
  tracks[trackIndex].title=input.value.trim()||'Track '+(trackIndex+1);
  try{saveTracks(index,tracks)}catch(error){setProgress(root,error.message,'error')}
 });
 document.addEventListener('click',event=>{
  const root=event.target.closest?.(ROOT);if(!root)return;
  const editBefore=event.target.closest('[data-record-track-edit-select]');
  if(editBefore){
   root.querySelector('[data-record-track-edit-file]')?.click();
   return;
  }
  const editExisting=event.target.closest('[data-record-track-edit]');
  if(editExisting){
   const tracks=editorTracks(root),track=tracks[Number(editExisting.dataset.recordTrackEdit)];
   if(track)openAudioEdit(root,{track});
   return;
  }
  const move=event.target.closest('[data-record-track-move]');
  const remove=event.target.closest('[data-record-track-remove]');
  if(!move&&!remove)return;
  const index=currentIndex(root),record=recordAt(index);if(!record)return;
  const tracks=tracksFor(record);
  if(move){
   const from=Number(move.dataset.trackIndex),to=from+(move.dataset.recordTrackMove==='up'?-1:1);
   if(to<0||to>=tracks.length)return;
   [tracks[from],tracks[to]]=[tracks[to],tracks[from]];
   try{saveTracks(index,tracks);renderList(root);root.querySelector('[data-record-track-title="'+to+'"]')?.focus();setProgress(root,'Track order updated.','success')}catch(error){setProgress(root,error.message,'error')}
   return;
  }
  const trackIndex=Number(remove.dataset.recordTrackRemove);
  if(!tracks[trackIndex])return;
  if(!confirm('Remove “'+(tracks[trackIndex].title||'this track')+'” from this record?'))return;
  tracks.splice(trackIndex,1);
  try{saveTracks(index,tracks);renderList(root);setProgress(root,'Track removed from this record.','success')}catch(error){setProgress(root,error.message,'error')}
 });
 document.addEventListener('dragover',event=>{
  const zone=event.target.closest?.('[data-record-track-drop]');if(!zone)return;
  event.preventDefault();if(!zone.closest(ROOT)?.classList.contains('is-uploading'))zone.classList.add('is-dragging');
 });
 document.addEventListener('dragleave',event=>{
  const zone=event.target.closest?.('[data-record-track-drop]');if(zone&&!zone.contains(event.relatedTarget))zone.classList.remove('is-dragging');
 });
 document.addEventListener('drop',event=>{
  const zone=event.target.closest?.('[data-record-track-drop]');if(!zone)return;
  event.preventDefault();zone.classList.remove('is-dragging');
  const root=zone.closest(ROOT);if(root)uploadFiles(root,event.dataTransfer?.files);
 });
 document.addEventListener('keydown',event=>{
  const zone=event.target.closest?.('[data-record-track-drop]');if(!zone||!['Enter',' '].includes(event.key))return;
  if(event.target!==zone)return;
  event.preventDefault();zone.querySelector('input[type="file"]')?.click();
 });
 const observer=new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{if(node.nodeType===1)scan(node)})));
 observer.observe(document.body,{childList:true,subtree:true});
 scan();
})();