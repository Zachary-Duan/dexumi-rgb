"use strict";

// All cameras are baked into a single presentation stream per task.
// The small views are cut from its right column, never independently clocked.
const tasks = [
  ['水果装袋|Bagging fruit','分两趟取回四件水果，双手分别把它们装进纸袋。|Pick up four pieces of fruit in two trips and place each in a paper bag.',
    1402,[11,14,22.4,33.4,38,46.2],'取水果,第一趟搬运,第一次装袋,取剩余两件,第二趟搬运,装袋结束|Pick fruit,First trip,First drop,Pick remaining fruit,Second trip,Finish bagging'],
  ['超市取货|Grocery picking','往返货架与木桌，分三趟取放瓶装和盒装商品。|Move bottles and boxes from the shelves to the table in three trips.',
    2075,[9.4,17.2,31,37.6,54,60.8],'第一趟取货,第一次放下,第二趟搬运,第二次放下,第三趟搬运,最后放下|Pick items,First drop,Second trip,Second drop,Third trip,Final drop'],
  ['买书|Book checkout','逐本翻面，做扫码动作，再将四本书转移到木柜。|Turn each book over, present it to the scanner, then move it to the cabinet.',
    5178,[10.2,34.4,74.4,121.2,164.2,172],'扫码动作,转移第一本,放下第二本,放下第三本,放下第四本,白桌清空|Scan gesture,Move first book,Second book,Third book,Fourth book,Table cleared'],
  ['冰箱收纳|Fridge storage','给食物盒盖上盖子，放进冰箱，再将两盒饮品放入门架。|Close the food container, put it in the fridge and place two drinks in the door shelf.',
    2100,[8,28,36,51.6,63.2,65.6],'装盒,合上盒盖,放进冰箱,第一盒饮品,第二盒饮品,关门|Pack the food,Close lid,Place in fridge,First drink,Second drink,Close door'],
  ['铲猫砂|Litter scooping','在砂盘中反复筛找，用小碗盛放拾取物并送至木柜。|Sift through the litter, collect material in a small bowl and carry it to the cabinet.',
    2940,[12,31,46,59,79.4,90],'铲取,空铲,筛找,查看砂盘,端起小碗,放到木柜|Scoop,Empty scoop,Sift,Check tray,Lift bowl,Set down bowl'],
  ['洗衣机|Laundry','把散放的物品收进提篮，提起篮子，送到洗衣机前。|Collect loose items in a basket, lift it and carry it to the washer.',
    2422,[4,16,21,39,58,79],'取提篮,到达床前,取物,收集物品,提起篮子,送至洗衣机|Take basket,Reach bed,Pick up items,Collect items,Lift basket,Reach washer'],
  ['衣帽架|Coat rack','把物品从床上移到衣帽架，最后一件在松手后滑落。|Move items from the bed to the rack. The last item slips off after release.',
    1124,[4,10,18,29.4,33.6,37.2],'取物,挂第一件,挂第二件,对准挂架,松手,物品滑落|Pick up,First item,Second item,Aim,Release,Item drops'],
  ['拧绿瓶盖|Bottle opening','左手稳住瓶身，右手抓住瓶盖，旋转并取下。|Steady the green bottle with the left hand. Grasp, turn and remove the cap with the right.',
    714,[4,8,13.3,19.4,22],'靠近瓶身,抬起瓶子,旋拧瓶盖,分离瓶盖,放下瓶盖|Reach,Lift bottle,Turn cap,Remove cap,Set cap down'],
  ['扫桌面垃圾|Sweeping the table','左手用刷子将纸屑扫入右手握住的簸箕。|Hold a dustpan in the right hand and sweep the scraps into it with the left.',
    612,[2,7,10,14,18],'取用工具,放好簸箕,扫入纸屑,收拢余屑,放下工具|Take tools,Place dustpan,Sweep,Collect scraps,Set tools down']
];
const cameras=['头部相机|Head camera','左腕相机|Left wrist','右腕相机|Right wrist'];
const $=id=>document.getElementById(id), all=sel=>Array.from(document.querySelectorAll(sel));
const clamp=(v,a,b)=>Math.min(b,Math.max(v,a)), pad=v=>String(v).padStart(2,'0');
const time=(s,decimal=false)=>{
  const value=Math.floor((Math.max(0,s)+1e-5)*10);
  return pad(Math.floor(value/600))+':'+pad(Math.floor(value%600/10))+(decimal?'.'+value%10:'');
};
const video=$('stream'), dialog=$('overlay'), modal=$('modalBody');
const feeds=all('.feed'), contexts=feeds.map(el=>el.querySelector('canvas').getContext('2d',{alpha:false}));
const crops=[[0,0,960,540],[960,0,480,270],[960,270,480,270]];
let order=[0,1,2], lang=0, current=0, frame=0, cover=null, shownCover=true, feedId=0, animId=0;
let restorePlay=false,drag=false,playAfter=false,bufferTimeout,requestVersion=0;
const translate=text=>text.split('|')[lang];
const label=(el,text)=>{el.title=text;el.setAttribute('aria-label',text)};
const icon=(target,name)=>target.querySelector('use').setAttribute('href','#s-'+name);
const frameCount=()=>tasks[current][2];
const position=()=>frame/30;
function fullLabel(){
  const on=document.body.classList.contains('theater');
  icon($('fullscreen'),on?'collapse':'full');
  $('fullscreen').querySelector('span').textContent=translate(on?'退出|Exit':'全屏|Full');
  label($('fullscreen'),translate(on?'退出全屏|Exit full screen':'全屏播放|Full screen'));
}
function syncLabels(){
  const playing=!video.paused&&!video.ended;
  const verb=translate(playing?'暂停|Pause':'播放|Play');
  document.body.classList.toggle('playing',playing);
  label($('play'),verb);icon($('play'),playing?'pause':'play');
  feeds.forEach((el,index)=>{
    const name=translate(cameras[order[index]]);
    el.querySelector('.tag span').textContent=name;
    el.dataset.camera=order[index];
    label(el,index===0?verb+' · '+name:translate('切换主视角|Set primary view')+' · '+name);
  });
  fullLabel();
}
function populate(){
  const t=tasks[current];
  $('number').textContent=pad(current+1);
  $('name').textContent=translate(t[0]);
  $('brief').textContent=translate(t[1]);
  $('total').textContent=time(Math.round(frameCount()/30));
  $('seek').max=frameCount()-1;
  $('chapters').replaceChildren(...t[3].map(s=>{
    const marker=document.createElement('span');marker.style.left=s*30/(frameCount()-1)*100+'%';return marker;
  }));
  document.title=translate(t[0])+' · DexUMI RGB';
  all('#tray .task').forEach((b,i)=>b.setAttribute('aria-current',String(i===current)));
  syncLabels();
}
function draw(){
  const image=shownCover?cover:video;
  if(!image||(shownCover?(!image.complete||!image.naturalWidth):video.readyState<2))return;
  contexts.forEach((ctx,i)=>ctx.drawImage(image,...crops[order[i]].map(v=>Math.round(v*(shownCover?image.naturalWidth:image.videoWidth)/1440)),0,0,ctx.canvas.width,ctx.canvas.height));
}
function setTime(n){
  frame=clamp(Math.round(n),0,frameCount()-1);
  $('time').textContent=time(position());
  $('clock').textContent=time(position(),true);
  $('clock').parentNode.hidden=shownCover;
  $('seek').value=frame;
  $('seek').setAttribute('aria-valuetext',time(position(),true));
  $('past').style.width=frame*100/(frameCount()-1)+'%';
}
function progress(n){
  if(shownCover||drag||video.seeking||video.readyState<2)return;
  setTime(n);draw();
}
function launchFrames(){
  const id=++animId;
  function render(ts,meta){
    if(id!==animId||video.paused)return;
    const n=meta?Math.round(meta.mediaTime*30):Math.floor(video.currentTime*30);
    if(n!==frame||meta)progress(n);
    next();
  }
  function next(){
    if(video.requestVideoFrameCallback)video.requestVideoFrameCallback(render);
    else requestAnimationFrame(render);
  }
  next();
}
function waitIndicator(on){
  clearTimeout(bufferTimeout);
  if(on)bufferTimeout=setTimeout(()=>document.body.classList.add('buffering'),320);
  else document.body.classList.remove('buffering');
}
function fail(){
  waitIndicator(false);$('error').hidden=false;
}
async function play(){
  const id=feedId;
  if(video.ended||frame>=frameCount()-1)seekTo(0);
  waitIndicator(true);
  try{await video.play()}catch(e){
    if(id!==feedId||e.name==='AbortError')return;
    waitIndicator(false);
    if(e.name!=='NotAllowedError')fail();
  }
}
function toggle(){if(video.paused)play();else video.pause()}
function switchView(i){
  if(!i){toggle();return}
  [order[0],order[i]]=[order[i],order[0]];
  syncLabels();draw();
}
function seekTo(n){
  const j=clamp(Math.round(n),0,frameCount()-1);
  shownCover=false;setTime(j);
  const id=++requestVersion, episode=feedId;
  const seek=()=>{
    if(id!==requestVersion||episode!==feedId)return;
    video.currentTime=(j+.15)/30;
  };
  if(video.readyState>=1)seek();
  else video.addEventListener('loadedmetadata',seek,{once:true});
}
function step(n){video.pause();seekTo(frame+n)}
function setTask(n,start=false,writeHash=true){
  current=(n+tasks.length)%tasks.length;
  const id=++feedId;
  animId++;requestVersion++;drag=false;playAfter=false;
  video.pause();shownCover=true;waitIndicator(false);
  $('error').hidden=true;$('hint').hidden=true;
  contexts.forEach(ctx=>ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height));
  const prefix='assets/'+pad(current+1);
  cover=new Image();cover.onload=()=>{if(id===feedId&&shownCover)draw()};cover.src=prefix+'.jpg';
  video.src=prefix+'.mp4';video.load();video.playbackRate=+$('speed').value;
  populate();setTime(0);
  if(writeHash&&location.hash!=='#'+pad(current+1)){
    try{history.replaceState(null,'','#'+pad(current+1))}catch{}
  }
  if(start)play();
}
function addTask(i,large){
  const t=tasks[i],b=document.createElement('button');
  b.className='task';b.type='button';
  b.setAttribute('aria-current',String(i===current));
  const preview=document.createElement('span');preview.className='thumb';
  const img=document.createElement('img');img.src='assets/'+pad(i+1)+'.webp';img.alt='';img.width=448;img.height=252;
  const length=document.createElement('time');length.textContent=time(Math.round(t[2]/30));
  preview.append(img,length);
  const title=document.createElement('span');title.className='task-title';title.textContent=translate(t[0]);
  b.append(preview,title);
  label(b,pad(i+1)+' · '+title.textContent+' · '+length.textContent);
  if(large){
    const p=document.createElement('small');p.textContent=translate(t[1]);b.append(p);
  }
  b.onclick=()=>{
    const resume=large?restorePlay:!video.paused;
    if(large){restorePlay=false;dialog.close()}
    setTask(i,resume);
    if(large||innerWidth<741)window.scrollTo({top:0,behavior:'instant'});
  };
  return b;
}
function setLanguage(i){
  lang=i;
  document.documentElement.lang=i?'en':'zh-CN';
  all('.languages button').forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)));
  all('[data-i18n]').forEach(el=>el.textContent=translate(el.dataset.i18n));
  all('[data-label]').forEach(el=>label(el,translate(el.dataset.label)));
  $('tray').replaceChildren(...tasks.map((_,i)=>addTask(i,false)));
  populate();
}
function openPanel(list){
  restorePlay=!video.paused;video.pause();
  modal.replaceChildren();modal.classList.toggle('list',list);
  $('modalTitle').textContent=translate(list?'任务库|All tasks':'数据说明|About these recordings');
  if(list)modal.append(...tasks.map((_,i)=>addTask(i,true)));
  else {
    const notes=[
      ['九项双手操作|Nine bimanual tasks','每项选取一条真实操作记录，头部相机展示整体动作，左右腕相机展示手与物体的接触细节。前七项来自移动操作采集，最后两项选自拧瓶盖和清扫桌面的训练记录。|One recording per task. The head camera captures the overall action, while wrist cameras show each grasp. Seven mobile tasks are followed by two examples from training data.'],
      ['三路 RGB 回放|Three RGB views','原片是每路 1280 × 720、30 帧每秒。网页将三路同步封装为一条 30 帧每秒的展示视频，头部画面 640 × 360，左右腕各 320 × 180。三路按各自录像起点同时播放，截取共同长度，独立相机之间可能存在时间差。|Sources were recorded at 1280 × 720 and 30 fps per camera. Web previews use a 640 × 360 head view and two 320 × 180 wrist views. They share a 30 fps presentation clock and run from the start of each recording to the shortest stream. Small camera timing differences may remain.'],
      ['如何观看|Controls','点击副画面可将它切到主视角。时间轴的菱形标出关键动作。空格键播放或暂停，左右方向键逐帧查看，按住 Shift 可跳转一秒。|Select a smaller view to promote it. Diamonds mark key moments. Space toggles playback. Use the arrow keys to step one frame, or hold Shift to step a second.'],
      ['样本说明|Recording notes','买书片段可看见扫码动作，无法确认读码结果。铲猫砂有多次空铲，洗衣机片段在约 21 秒处有一次迟帧，衣帽架最后一件物品滑落。|The book clip shows a scanning gesture without a confirmed read. The litter clip includes empty scoops, the laundry clip has one delayed frame near 21 seconds, and the last item slips off the rack.'],
      ['隐私处理|Privacy','公开预览已对识别到的人脸和部分背景做遮挡处理。原始视频和其他传感器数据未随网页发布。|Detected faces and portions of the background are obscured. Only processed previews are included. Original files and other sensor data remain private.']
    ];
    for(const [title,desc] of notes){
      const head=document.createElement('h3'),p=document.createElement('p');head.textContent=translate(title);p.textContent=translate(desc);modal.append(head,p);
    }
  }
  dialog.showModal();dialog.scrollTop=0;
}
function goFull(){
  if(document.fullscreenElement){document.exitFullscreen().catch(()=>{});return}
  const active=document.body.classList.toggle('theater');
  if(active&&document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>{});
  fullLabel();window.scrollTo(0,0);
}
function hashIndex(){
  const val=Number(location.hash.slice(1));
  return Number.isInteger(val)&&val>=1&&val<=9?val-1:0;
}
document.addEventListener('fullscreenchange',()=>{document.body.classList.toggle('theater',!!document.fullscreenElement);fullLabel()});
video.addEventListener('play',syncLabels);
video.addEventListener('playing',()=>{
  shownCover=false;waitIndicator(false);syncLabels();progress(Math.floor(video.currentTime*30));launchFrames();
});
video.addEventListener('pause',()=>{animId++;syncLabels();waitIndicator(false);if(!shownCover)progress(Math.floor(video.currentTime*30))});
video.addEventListener('waiting',()=>{if(!shownCover&&!video.paused)waitIndicator(true)});
video.addEventListener('seeked',()=>{
  if(!shownCover&&drag)draw();
  if(!shownCover&&!drag){waitIndicator(false);progress(Math.floor(video.currentTime*30));if(!video.paused)launchFrames()}
});
video.addEventListener('loadeddata',()=>{if(!shownCover)draw()});
video.addEventListener('error',()=>{if(video.error)fail()});
video.addEventListener('ended',()=>{
  const choice=$('loop').value;
  if(choice==='all')setTask(current+1,true);
  else if(choice==='one'){seekTo(0);play()}
  else{setTime(frameCount()-1);syncLabels()}
});
$('retry').onclick=()=>setTask(current,true);
$('prev').onclick=()=>setTask(current-1,!video.paused);
$('next').onclick=()=>setTask(current+1,!video.paused);
$('play').onclick=toggle;$('stepBack').onclick=()=>step(-1);$('stepNext').onclick=()=>step(1);
$('speed').onchange=e=>video.playbackRate=Number(e.target.value);
$('fullscreen').onclick=goFull;
$('gallery').onclick=$('openAll').onclick=()=>openPanel(true);$('info').onclick=()=>openPanel(false);
$('close').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()}};
dialog.onclose=()=>{if(restorePlay)play();restorePlay=false};
$('toPlayer').onclick=e=>{e.preventDefault();window.scrollTo(0,0);$('play').focus({preventScroll:true})};
feeds.forEach((el,i)=>el.onclick=()=>switchView(i));
all('.languages button').forEach((el,i)=>el.onclick=()=>setLanguage(i));
window.addEventListener('hashchange',()=>setTask(hashIndex(),false,false));
function pointerFrame(e){
  const rect=$('track').getBoundingClientRect(),pct=clamp((e.clientX-rect.left)/rect.width,0,1);
  const at=(frameCount()-1)*pct, marks=tasks[current][3];
  const nearest=marks.findIndex(t=>Math.abs(t*30-at)*rect.width/(frameCount()-1)<6);
  const target=Math.round(nearest<0?at:marks[nearest]*30);
  const hint=$('hint');hint.hidden=false;
  hint.textContent=time(target/30,true)+(nearest<0?'':' · '+translate(tasks[current][4]).split(',')[nearest]);
  const x=Math.min(hint.offsetWidth/2,rect.width/2);
  hint.style.left=clamp(pct*rect.width,x,rect.width-x)+'px';
  return target;
}
const range=$('seek');
range.onpointerdown=e=>{
  if(e.button!==0)return;
  e.preventDefault();range.setPointerCapture(e.pointerId);
  playAfter=!video.paused;drag=true;video.pause();seekTo(pointerFrame(e));
};
range.onpointermove=e=>{const f=pointerFrame(e);if(drag&&f!==frame)seekTo(f)};
function finishSeek(e){
  if(!drag)return;
  drag=false;const pos=e.type==='pointerup'?pointerFrame(e):frame;
  $('hint').hidden=true;seekTo(pos);draw();
  if(playAfter)play();playAfter=false;
}
range.onpointerup=range.onpointercancel=range.onlostpointercapture=finishSeek;
range.onpointerleave=()=>{if(!drag)$('hint').hidden=true};
range.oninput=()=>{if(!drag)seekTo(+range.value)};
document.addEventListener('keydown',e=>{
  if(dialog.open||e.altKey||e.ctrlKey||e.metaKey||e.target.tagName==='SELECT')return;
  if(e.key==='Escape'&&document.body.classList.contains('theater')&&!document.fullscreenElement)goFull();
  if(e.key===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();toggle()}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step((e.key==='ArrowRight'?1:-1)*(e.shiftKey?30:1))}
});
setLanguage(0);setTask(hashIndex(),false,false);
