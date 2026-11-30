(function(){
 'use strict';
 const MAX_UPLOAD_BYTES=50*1024*1024;
 const Dialog=()=>document.getElementById('recordAudioEditDialog');
 const AudioContextClass=window.AudioContext||window.webkitAudioContext;
 const OfflineContextClass=window.OfflineAudioContext||window.webkitOfflineAudioContext;
 const get=id=>document.getElementById(id);
 const formatTime=time=>{
  const seconds=Math.max(0,Number(time)||0);
  const minutes=Math.floor(seconds/60);
  return minutes+':'+String(Math.floor(seconds%60)).padStart(2,'0')+'.'+String(Math.floor((seconds%1)*10));
 };
 const limit=(value,min,max)=>Math.max(min,Math.min(max,value));
 const defaultEQ=()=>({low:0,mid:0,high:0});
 let state=null;
 let generation=0;
 function createEQ(context,values){
  const low=context.createBiquadFilter(),mid=context.createBiquadFilter(),high=context.createBiquadFilter();
  low.type='lowshelf';low.frequency.value=180;low.gain.value=values.low;
  mid.type='peaking';mid.frequency.value=1100;mid.Q.value=.8;mid.gain.value=values.mid;
  high.type='highshelf';high.frequency.value=4500;high.gain.value=values.high;
  low.connect(mid);mid.connect(high);
  return {input:low,output:high,low,mid,high};
 }
 function applyEQ(){
  if(!state)return;
  ['low','mid','high'].forEach(band=>{
   const slider=get('audioEdit'+band[0].toUpperCase()+band.slice(1));
   const value=limit(Number(slider.value)||0,-12,12);
   state.eq[band]=value;
   get('audioEdit'+band[0].toUpperCase()+band.slice(1)+'Value').textContent=(value>0?'+':'')+value+' dB';
   if(state.filters)state.filters[band].gain.setTargetAtTime(state.bypass?0:value,state.context.currentTime,.012);
  });
 }
 function stopPreview(preserve=true){
  const current=state;
  if(!current)return;
  if(current.playing&&preserve)current.playhead=limit(current.from+(current.context.currentTime-current.startedAt),current.start,current.end);
  const source=current.source;
  current.source=null;current.playing=false;
  if(current.frame)cancelAnimationFrame(current.frame);
  current.frame=0;
  if(source){try{source.stop()}catch{}try{source.disconnect()}catch{}}
  if(current.filters){try{current.filters.output.disconnect()}catch{}current.filters=null}
  const button=get('audioEditPlay');
  if(button)button.textContent='Play selection';
  if(current.buffer)drawWaveform();
 }
 function updateTimeUI(){
  if(!state?.buffer)return;
  const duration=state.buffer.duration;
  get('audioEditStart').max=String(duration);
  get('audioEditEnd').max=String(duration);
  get('audioEditStart').value=String(state.start);
  get('audioEditEnd').value=String(state.end);
  get('audioEditStartValue').textContent=formatTime(state.start);
  get('audioEditEndValue').textContent=formatTime(state.end);
  get('audioEditDuration').textContent='Selection '+formatTime(state.end-state.start)+' / '+formatTime(duration);
  get('audioEditPosition').textContent=formatTime(state.playhead);
  drawWaveform();
 }
 function trim(start,end){
  if(!state?.buffer)return;
  stopPreview(false);
  const duration=state.buffer.duration;
  state.start=limit(start,0,Math.max(0,duration-.05));
  state.end=limit(end,state.start+.05,duration);
  state.playhead=state.start;
  updateTimeUI();
 }
 function drawWaveform(){
  const current=state;
  if(!current?.buffer)return;
  const canvas=get('audioEditWaveform');
  if(!canvas)return;
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const bounds=canvas.getBoundingClientRect();
  const width=Math.max(100,Math.round(bounds.width||700));
  const height=Math.max(80,Math.round(bounds.height||150));
  const scale=Math.min(2,window.devicePixelRatio||1);
  const pixelsX=Math.round(width*scale),pixelsY=Math.round(height*scale);
  if(canvas.width!==pixelsX||canvas.height!==pixelsY){canvas.width=pixelsX;canvas.height=pixelsY}
  ctx.setTransform(scale,0,0,scale,0,0);
  ctx.clearRect(0,0,width,height);
  const duration=current.buffer.duration;
  const left=width*current.start/duration,right=width*current.end/duration;
  ctx.fillStyle='#10100f';ctx.fillRect(0,0,width,height);
  ctx.fillStyle='rgba(205,166,108,.13)';ctx.fillRect(left,0,right-left,height);
  ctx.strokeStyle='rgba(238,229,211,.1)';ctx.beginPath();ctx.moveTo(0,height/2);ctx.lineTo(width,height/2);ctx.stroke();
  const data=current.buffer.getChannelData(0),step=Math.max(1,Math.floor(data.length/Math.max(150,width)));
  const barCount=Math.ceil(width/2);
  for(let x=0;x<barCount;x++){
   const pos=Math.floor(x/barCount*data.length);
   let peak=0;
   for(let i=pos;i<Math.min(data.length,pos+step);i+=Math.max(1,Math.floor(step/35))){peak=Math.max(peak,Math.abs(data[i]))}
   const barHeight=Math.max(1,peak*(height-16)*.5);
   const barX=x*2;
   ctx.fillStyle=(barX>=left&&barX<=right)?'#d4b68c':'#60584f';
   ctx.fillRect(barX,(height/2)-barHeight,1.5,barHeight*2);
  }
  ctx.fillStyle='rgba(0,0,0,.56)';
  ctx.fillRect(0,0,left,height);ctx.fillRect(right,0,width-right,height);
  for(const x of [left,right]){
   ctx.strokeStyle='#efb4a4';ctx.lineWidth=2;
   ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,height);ctx.stroke();
   ctx.fillStyle='#efb4a4';ctx.fillRect(x-4,0,8,10);ctx.fillRect(x-4,height-10,8,10);
  }
  const playX=width*current.playhead/duration;
  ctx.strokeStyle='#fff4e0';ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(playX,0);ctx.lineTo(playX,height);ctx.stroke();
 }
 function animate(){
  const current=state;if(!current?.playing)return;
  current.playhead=limit(current.from+(current.context.currentTime-current.startedAt),current.start,current.end);
  get('audioEditPosition').textContent=formatTime(current.playhead);
  drawWaveform();
  current.frame=requestAnimationFrame(animate);
 }
 async function preview(){
  if(!state?.buffer)return;
  if(state.playing){stopPreview();return}
  const current=state;
  try{
   if(current.context.state==='suspended')await current.context.resume();
   if(state!==current)return;
   if(current.playhead>=current.end-.02)current.playhead=current.start;
   const offset=limit(current.playhead,current.start,current.end-.01);
   const filters=createEQ(current.context,current.bypass?defaultEQ():current.eq);
   const source=current.context.createBufferSource();
   source.buffer=current.buffer;
   source.connect(filters.input);filters.output.connect(current.context.destination);
   current.filters=filters;current.source=source;
   current.from=offset;current.startedAt=current.context.currentTime;
   current.playing=true;
   source.onended=()=>{
    if(state!==current||current.source!==source)return;
    current.playhead=current.end;
    stopPreview(false);
    updateTimeUI();
   };
   source.start(0,offset,current.end-offset);
   get('audioEditPlay').textContent='Pause';
   animate();
  }catch(error){
   stopPreview(false);
   setStatus('Preview unavailable: '+(error.message||'audio playback failed'),'error');
  }
 }
 function setStatus(message,kind=''){
  const node=get('audioEditStatus');
  if(node){node.textContent=message||'';node.dataset.state=kind}
 }
 function setBusy(busy){
  const dialog=Dialog();if(!dialog)return;
  dialog.dataset.busy=busy?'true':'false';
  dialog.querySelectorAll('button,input').forEach(control=>{
   if(control.dataset.audioEditClose!==undefined||control.id==='audioEditSave'||control.id==='audioEditPlay'||control.id==='audioEditBypass'||control.id==='audioEditReset'||control.matches('input[type=range]'))control.disabled=busy;
  });
 }
 function cleanName(name){
  return (String(name||'track').replace(/\.[^.]+$/,'').replace(/[^a-zA-Z0-9._-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,78)||'track')+'-edit.wav';
 }
 function encodeWAV(buffer,sourceName){
  const channels=Math.min(2,buffer.numberOfChannels);
  const frames=buffer.length,sampleRate=buffer.sampleRate;
  const byteCount=44+frames*channels*2;
  if(byteCount>MAX_UPLOAD_BYTES)throw new Error('The edited WAV would exceed 50 MB. Shorten the selection and try again.');
  const pcm=new ArrayBuffer(byteCount),view=new DataView(pcm);
  const str=(pos,value)=>{for(let i=0;i<value.length;i++)view.setUint8(pos+i,value.charCodeAt(i))};
  str(0,'RIFF');view.setUint32(4,byteCount-8,true);str(8,'WAVE');str(12,'fmt ');
  view.setUint32(16,16,true);view.setUint16(20,1,true);
  view.setUint16(22,channels,true);view.setUint32(24,sampleRate,true);
  view.setUint32(28,sampleRate*channels*2,true);view.setUint16(32,channels*2,true);
  view.setUint16(34,16,true);str(36,'data');view.setUint32(40,frames*channels*2,true);
  const samples=Array.from({length:channels},(_,index)=>buffer.getChannelData(index));
  let peak=0;
  for(let channel=0;channel<channels;channel++){
   const data=samples[channel];
   for(let frame=0;frame<frames;frame++)peak=Math.max(peak,Math.abs(data[frame]));
  }
  const multiplier=peak>.98?.98/peak:1;
  let ptr=44;
  for(let frame=0;frame<frames;frame++){
   for(let channel=0;channel<channels;channel++){
    const value=limit(samples[channel][frame]*multiplier,-1,1);
    view.setInt16(ptr,value<0?Math.round(value*32768):Math.round(value*32767),true);
    ptr+=2;
   }
  }
  return new File([pcm],cleanName(sourceName),{type:'audio/wav',lastModified:Date.now()});
 }
 async function renderEdit(current){
  const channels=Math.min(2,current.buffer.numberOfChannels);
  const rate=current.buffer.sampleRate,duration=current.end-current.start;
  const frames=Math.max(1,Math.ceil(rate*duration));
  if(44+frames*channels*2>MAX_UPLOAD_BYTES)throw new Error('This edit would be larger than 50 MB as a WAV. Please trim a shorter section.');
  const context=new OfflineContextClass(channels,frames,rate);
  const source=context.createBufferSource(),eq=createEQ(context,current.eq);
  source.buffer=current.buffer;source.connect(eq.input);eq.output.connect(context.destination);
  source.start(0,current.start,duration);
  const rendered=await context.startRendering();
  return encodeWAV(rendered,current.name);
 }
 async function save(){
  const current=state;
  if(!current?.buffer||current.busy||!current.onSave)return;
  stopPreview(false);
  current.busy=true;
  setBusy(true);
  setStatus('Rendering selected audio with EQ…','busy');
  const details={trimStart:current.start,trimEnd:current.end,sourceDuration:current.buffer.duration,eq:{...current.eq},format:'wav',sourceFileName:current.name};
  try{
   const edited=await renderEdit(current);
   if(state!==current)return;
   setStatus('Uploading edited audio ('+(edited.size/1024/1024).toFixed(2)+' MB)…','busy');
   await current.onSave(edited,details);
   if(state!==current)return;
   setStatus('Edited track saved successfully.','success');
   Dialog().close();
  }catch(error){
   if(state===current)setStatus(error.message||'Could not save edited audio. Your existing track was not changed.','error');
  }finally{
   current.busy=false;
   if(state===current)setBusy(false);
  }
 }
 function connectEvents(){
  const dialog=Dialog();if(!dialog||dialog.dataset.editorReady)return;
  dialog.dataset.editorReady='true';
  dialog.querySelectorAll('[data-audio-edit-close]').forEach(button=>button.addEventListener('click',()=>{if(dialog.dataset.busy!=='true')dialog.close()}));
  dialog.addEventListener('cancel',event=>{if(dialog.dataset.busy==='true')event.preventDefault()});
  dialog.addEventListener('close',()=>cleanup());
  get('audioEditStart').addEventListener('input',event=>{if(state)trim(Number(event.target.value),state.end)});
  get('audioEditEnd').addEventListener('input',event=>{if(state)trim(state.start,Number(event.target.value))});
  ['low','mid','high'].forEach(band=>get('audioEdit'+band[0].toUpperCase()+band.slice(1)).addEventListener('input',applyEQ));
  get('audioEditReset').addEventListener('click',()=>{
   ['Low','Mid','High'].forEach(band=>get('audioEdit'+band).value=0);
   if(state)state.bypass=false;
   get('audioEditBypass').setAttribute('aria-pressed','false');
   get('audioEditBypass').textContent='Bypass EQ';
   applyEQ();
   if(state?.buffer)trim(0,state.buffer.duration);
  });
  get('audioEditPlay').addEventListener('click',preview);
  get('audioEditBypass').addEventListener('click',()=>{
   if(!state?.buffer)return;
   state.bypass=!state.bypass;
   get('audioEditBypass').setAttribute('aria-pressed',String(state.bypass));
   get('audioEditBypass').textContent=state.bypass?'EQ bypassed':'Bypass EQ';
   applyEQ();
   setStatus(state.bypass?'Playing without EQ for comparison. The saved edit still uses your EQ settings.':'EQ active for preview.');
  });
  get('audioEditSave').addEventListener('click',save);
  const canvas=get('audioEditWaveform');
  let pointerHandle=null;
  canvas.addEventListener('pointerdown',event=>{
   if(!state?.buffer||state.busy)return;
   const box=canvas.getBoundingClientRect(),seconds=(event.clientX-box.left)/box.width*state.buffer.duration;
   pointerHandle=Math.abs(seconds-state.start)<=Math.abs(seconds-state.end)?'start':'end';
   canvas.setPointerCapture(event.pointerId);
   event.preventDefault();
  });
  canvas.addEventListener('pointermove',event=>{
   if(!pointerHandle||!state?.buffer)return;
   const box=canvas.getBoundingClientRect(),seconds=limit((event.clientX-box.left)/box.width*state.buffer.duration,0,state.buffer.duration);
   if(pointerHandle==='start')trim(Math.min(seconds,state.end-.05),state.end);
   else trim(state.start,Math.max(seconds,state.start+.05));
  });
  ['pointerup','pointercancel','lostpointercapture'].forEach(type=>canvas.addEventListener(type,()=>pointerHandle=null));
  window.addEventListener('resize',()=>{if(state?.buffer)drawWaveform()});
 }
 function cleanup(){
  const current=state;generation++;
  if(!current)return;
  stopPreview(false);
  state=null;
  current.abort?.abort();
  try{current.context?.close()}catch{}
  get('audioEditWorkspace').hidden=true;
  get('audioEditLoading').hidden=false;
  setBusy(false);
 }
 async function open({file,url,name,title,onSave}){
  if(!AudioContextClass||!OfflineContextClass)throw new Error('This browser does not support audio editing with Web Audio.');
  if(!onSave||(!file&&!url))throw new Error('No source audio was selected.');
  const dialog=Dialog();if(!dialog)throw new Error('The audio editor is not available on this page.');
  connectEvents();
  if(dialog.open)throw new Error('Close the open audio editor before editing another track.');
  const id=++generation;
  const current={
   file:file||null,url:url||'',name:name||file?.name||'audio.mp3',
   title:title||name||file?.name||'Track',onSave,
   context:new AudioContextClass(),abort:new AbortController(),
   buffer:null,eq:defaultEQ(),bypass:false,filters:null,
   start:0,end:0,playhead:0,from:0,startedAt:0,
   source:null,playing:false,frame:0,busy:false
  };
  state=current;
  get('audioEditTitle').textContent=current.title;
  get('audioEditSave').textContent=file?'Save & add edited track':'Replace with edited audio';
  get('audioEditBypass').setAttribute('aria-pressed','false');
  get('audioEditBypass').textContent='Bypass EQ';
  get('audioEditLoading').textContent='Reading and decoding audio…';
  get('audioEditLoading').hidden=false;
  get('audioEditWorkspace').hidden=true;
  setStatus('');
  if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
  try{
   let bytes;
   if(file){
    if(file.size>MAX_UPLOAD_BYTES)throw new Error('Source exceeds the 50 MB upload limit.');
    bytes=await file.arrayBuffer();
   }else{
    const response=await fetch(url,{signal:current.abort.signal});
    if(!response.ok)throw new Error('Could not load the existing track ('+response.status+').');
    const length=Number(response.headers.get('content-length')||0);
    if(length>MAX_UPLOAD_BYTES)throw new Error('Existing audio is larger than the 50 MB editor limit.');
    const blob=await response.blob();
    if(blob.size>MAX_UPLOAD_BYTES)throw new Error('Existing audio is larger than the 50 MB editor limit.');
    bytes=await blob.arrayBuffer();
   }
   if(state!==current||generation!==id)return;
   try{current.buffer=await current.context.decodeAudioData(bytes)}catch{throw new Error('This audio format could not be decoded in your browser. Try MP3, WAV or M4A.')}
   if(state!==current||generation!==id)return;
   if(!current.buffer?.length||current.buffer.duration<.06)throw new Error('The selected audio is too short to edit.');
   current.end=current.buffer.duration;current.playhead=0;
   ['Low','Mid','High'].forEach(band=>get('audioEdit'+band).value=0);
   get('audioEditWorkspace').hidden=false;get('audioEditLoading').hidden=true;
   applyEQ();updateTimeUI();
   setStatus('Drag the waveform edges or adjust Start / End; EQ changes are audible in Play selection.');
  }catch(error){
   if(state===current)setStatus(error.message||'Could not open the audio file.','error');
   get('audioEditLoading').textContent=error.name==='AbortError'?'':'Unable to load audio.';
  }
 }
 window.LVLRecordAudioEditor={open,formatTime};
})();