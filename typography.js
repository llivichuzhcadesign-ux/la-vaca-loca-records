/* Shared, allowlisted public typography. No arbitrary CSS from published content. */
(function(root){
 const sans={Arial:{stack:'Arial,Helvetica,sans-serif'},'Instrument Sans':{stack:'"Instrument Sans",Arial,sans-serif',query:'Instrument+Sans:wght@400;500;600;700'},'Space Grotesk':{stack:'"Space Grotesk",Arial,sans-serif',query:'Space+Grotesk:wght@400;500;600;700'},Manrope:{stack:'Manrope,Arial,sans-serif',query:'Manrope:wght@400;500;600;700'},'DM Sans':{stack:'"DM Sans",Arial,sans-serif',query:'DM+Sans:wght@400;500;600;700'}};
 const serif={Georgia:{stack:'Georgia,"Times New Roman",serif'},'Instrument Serif':{stack:'"Instrument Serif",Georgia,serif',query:'Instrument+Serif:ital@0;1'},'Bodoni Moda':{stack:'"Bodoni Moda",Georgia,serif',query:'Bodoni+Moda:ital,wght@0,400;1,400'},'Cormorant Garamond':{stack:'"Cormorant Garamond",Georgia,serif',query:'Cormorant+Garamond:ital,wght@0,400;1,400'},Newsreader:{stack:'Newsreader,Georgia,serif',query:'Newsreader:ital,wght@0,400;1,400'}};
 Object.assign(sans,{
  'Inter':{stack:'Inter,Arial,sans-serif',query:'Inter:wght@400;500;600;700'},
  'Geist':{stack:'Geist,Arial,sans-serif',query:'Geist:wght@400;500;600;700'},
  'IBM Plex Sans':{stack:'"IBM Plex Sans",Arial,sans-serif',query:'IBM+Plex+Sans:wght@400;500;600;700'},
  'Public Sans':{stack:'"Public Sans",Arial,sans-serif',query:'Public+Sans:wght@400;500;600;700'},
  'Sora':{stack:'Sora,Arial,sans-serif',query:'Sora:wght@400;500;600;700'}
 });
 Object.assign(serif,{
  'IBM Plex Mono':{stack:'"IBM Plex Mono",monospace',query:'IBM+Plex+Mono:ital,wght@0,400;1,400'},
  'Courier Prime':{stack:'"Courier Prime","Courier New",monospace',query:'Courier+Prime:ital@0;1'},
  'DM Mono':{stack:'"DM Mono",monospace',query:'DM+Mono:ital,wght@0,400;1,400'},
  'Space Mono':{stack:'"Space Mono",monospace',query:'Space+Mono:ital@0;1'},
  'Literata':{stack:'Literata,Georgia,serif',query:'Literata:ital,wght@0,400;1,400'},
  'Source Serif 4':{stack:'"Source Serif 4",Georgia,serif',query:'Source+Serif+4:ital,wght@0,400;1,400'}
 });
 const pairs=[['Original','Arial','Georgia'],['Instrument','Instrument Sans','Instrument Serif'],['Experimental','Space Grotesk','Bodoni Moda'],['Analog','Manrope','Cormorant Garamond'],['Editorial','DM Sans','Newsreader'],['Quiet archive','Geist','IBM Plex Mono'],['Analog notes','Instrument Sans','Courier Prime'],['Minimal mono','Inter','DM Mono'],['Studio index','IBM Plex Sans','IBM Plex Mono'],['Modern archive','Public Sans','Literata'],['Quiet editorial','Geist','Source Serif 4'],['Experimental mono','Sora','Space Mono']];
 function normalize(value){return {sans:Object.hasOwn(sans,value?.sans)?value.sans:'Arial',serif:Object.hasOwn(serif,value?.serif)?value.serif:'Georgia'}}
 function apply(value,target=document.documentElement){
  const choice=normalize(value),a=sans[choice.sans],b=serif[choice.serif],queries=[a.query,b.query].filter(Boolean);
  let link=document.getElementById('lvlTypographyFonts');
  const url=queries.length?'https://fonts.googleapis.com/css2?'+queries.map(q=>'family='+q).join('&')+'&display=swap':'';
  if(url){if(!link){link=document.createElement('link');link.id='lvlTypographyFonts';link.rel='stylesheet';document.head.appendChild(link)}if(link.getAttribute('href')!==url)link.setAttribute('href',url)}else link?.remove();
  target.style.setProperty('--lvl-font-ui',a.stack);target.style.setProperty('--lvl-font-editorial',b.stack);
  return choice;
 }
 const api={sans,serif,pairs,normalize,apply};
 if(typeof module!=='undefined')module.exports=api;
 root.LVLTypography=api;
 if(typeof document!=='undefined'&&!document.getElementById('typographyForm'))apply(root.SITE_CONTENT?.settings?.typography);
})(typeof window==='undefined'?globalThis:window);
