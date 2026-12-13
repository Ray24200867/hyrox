'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
let introStage=-1;
const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
const compactLayout=matchMedia('(max-width: 780px), (max-width: 1024px) and (pointer: coarse)');
let motion=!motionPreference.matches;
function syncMotion(){
 motion=!motionPreference.matches;
 document.body.classList.toggle('no-motion',!motion);
 if(introStage>=0)setIntroStage(introStage,true);
}
syncMotion();
const introNames=['滑雪机 / SkiErg','推雪橇 / Sled Push','拉雪橇 / Sled Pull','波比跳远 / Burpee Broad Jump','划船机 / Rowing','农夫行走 / Farmers Carry','沙袋弓步 / Sandbag Lunges','墙球 / Wall Balls'];
function introStageImage(index, animated){
 const variant=animated?'':'-still';
 const version=animated&&(index===1||index===6)?'?v=2':'';
 return `assets/intro/solo-stage-${index+1}${variant}.webp${version}`;
}
function setIntroStage(index,force=false){
 if(index===introStage&&!force)return;
 introStage=index;
 const image=$('#intro-race-image');
 image.src=introStageImage(index,motion);
 image.parentElement.dataset.stage=String(index+1);
 image.alt=`第${index+1}站：${introNames[index]}；对应的轨道亮起绿色。`;
 $('#intro-counter').textContent=String(index+1).padStart(2,'0')+' / 08';
 $('#intro-station-name').textContent=introNames[index];
 $$('.intro-stage-bars i').forEach((b,i)=>b.classList.toggle('filled',i<=index));
 if(index<7&&motion){const preload=new Image();preload.src=introStageImage(index+1,true)}
}
function updateIntro(){
 const steps=$$('.format-step');if(!steps.length)return;
 let current;
 if(compactLayout.matches){
   const chartBottom=$('.format-visual').getBoundingClientRect().bottom;
   const readingLine=Math.min(innerHeight*.65,Math.max(innerHeight*.35,chartBottom+32));
   current=steps.find(step=>step.getBoundingClientRect().bottom>readingLine)??steps.at(-1);
 }else{
   current=steps.reduce((best,el)=>{
     const bounds=el.getBoundingClientRect();
     const dist=Math.abs(bounds.top+bounds.height/2-innerHeight*.63);
     return !best||dist<best.dist?{el,dist}:best;
   },null).el;
 }
 steps.forEach(el=>el.classList.toggle('active',el===current));
 setIntroStage(+current.dataset.introStage);
}
// Natural scrolling: reveal each character by the position of its passage.
$$('.scroll-reveal').forEach(el=>{const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);nodes.forEach(n=>{if(!n.textContent.trim())return;let f=document.createDocumentFragment();[...n.textContent].forEach(c=>{let s=document.createElement('span');s.className='reveal-char';s.textContent=c;f.append(s)});n.replaceWith(f)});el.setAttribute('aria-label',el.textContent)});
const reveals=$$('.scroll-reveal').map(el=>({el,chars:[...el.querySelectorAll('.reveal-char')]}));
const io=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting)e.target.classList.add('visible')}),{threshold:.15});$$('.reveal').forEach(el=>io.observe(el));
let scheduled=false;function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(onScroll)}}
const coverScene=$('.cover-scene');
const coverHero=$('.hero-unified');
const openingScene=$('.opening');
const openingTrendClip=$('#opening-trend-clip');
const openingTrend=$('.opening-trend');
const openingRaceCard=$('.opening-race-card');

function scrollPhase(progress,start,end){
 return Math.max(0,Math.min(1,(progress-start)/(end-start)));
}

function updateOpening(viewportHeight){
 if(compactLayout.matches){
   const media=openingVideo.parentElement.getBoundingClientRect();
   setOpeningVideoPhase(media.top<viewportHeight*.85&&media.bottom>60);
   openingRaceCard.inert=false;
   openingTrendClip.setAttribute('width',568);
   openingTrend.classList.add('trend-inspectable');
   return;
 }
 const coverBounds=coverScene.getBoundingClientRect();
 const headerHeight=$('.race-progress').offsetHeight;
 const runway=Math.max(1,coverBounds.height-coverHero.offsetHeight);
 const coverProgress=scrollPhase(headerHeight-coverBounds.top,0,runway);
 const coverY=scrollPhase(coverProgress,.08,.40);
 const coverX=scrollPhase(coverProgress,.37,.61);
 const coverOff=scrollPhase(coverProgress,.59,.70);
 coverScene.style.setProperty('--cover-y-cut',`${49.82*coverY+.18*coverOff}%`);
 coverScene.style.setProperty('--cover-x-cut',`${49.9*coverX+.1*coverOff}%`);
 coverScene.style.setProperty('--cover-signal',scrollPhase(coverProgress,.30,.40)*(1-coverOff));

 const openingBounds=openingScene.getBoundingClientRect();
 const p=scrollPhase(-openingBounds.top,0,Math.max(1,openingBounds.height-viewportHeight));
 const videoPhase=p>=.006&&p<.483;
 setOpeningVideoPhase(videoPhase);
 const entryX=scrollPhase(p,.004,.025);
 const entryY=scrollPhase(p,.023,.084);
 const trend=scrollPhase(p,.492,.648);
 const exit=scrollPhase(p,.795,.852);
 const race=scrollPhase(p,.884,.946);
 openingScene.style.setProperty('--opening-x-cut',`${50*(1-entryX)}%`);
 openingScene.style.setProperty('--opening-y-cut',`${49.83*(1-entryY)}%`);
 openingScene.style.setProperty('--opening-signal',scrollPhase(p,.008,.023)*(1-scrollPhase(p,.025,.055)));
 openingScene.style.setProperty('--opening-intro',scrollPhase(p,.060,.127));
 openingScene.style.setProperty('--opening-copy-first',1-scrollPhase(p,.183,.258));
 openingScene.style.setProperty('--opening-copy-second',scrollPhase(p,.231,.319));
 openingScene.style.setProperty('--opening-black',scrollPhase(p,.418,.483));
 openingScene.style.setProperty('--opening-figure',scrollPhase(p,.489,.536));
 openingScene.style.setProperty('--opening-peak',scrollPhase(trend,.945,1));
 openingScene.style.setProperty('--opening-data',scrollPhase(p,.665,.741));
 openingScene.style.setProperty('--opening-data-scene',1-exit);
 openingScene.style.setProperty('--opening-map',scrollPhase(p,.83,.891));
 openingScene.style.setProperty('--opening-race',race);
 openingRaceCard.inert=motion&&race<.85;
 openingTrendClip.setAttribute('width',motion?568*trend:568);
 openingTrend.classList.toggle('trend-inspectable',!motion||(trend>=1&&p<.81));
}

function onScroll(){
 scheduled=false;
 const H=innerHeight;
 updateRaceProgress(scrollY/Math.max(1,document.documentElement.scrollHeight-H));
 updateOpening(H);
 updateIntro();
reveals.forEach(({el,chars})=>{const b=el.getBoundingClientRect();const progress=scrollPhase(H*.9-b.top,0,H*.58);chars.forEach((c,i)=>c.classList.toggle('lit',!motion||i<progress*chars.length))});
}
const openingVideo=$('#opening-video');
let openingInView=false,openingVideoPhase=false;
function setOpeningVideoPhase(active){
 if(openingVideoPhase===active)return;
 openingVideoPhase=active;
 syncOpeningVideo();
}
function syncOpeningVideo(){
 if(motion&&openingInView&&openingVideoPhase&&!document.hidden){
   openingVideo.play().catch(()=>{});
 }else{
   openingVideo.pause();
 }
}
const openingVisibility=new IntersectionObserver(([entry])=>{
 openingInView=entry.isIntersecting;
 syncOpeningVideo();
},{threshold:.15});
openingVisibility.observe($('.opening-sticky'));
document.addEventListener('visibilitychange',syncOpeningVideo);
motionPreference.addEventListener('change',()=>{syncMotion();syncOpeningVideo();schedule()});
addEventListener('scroll',schedule,{passive:true});
addEventListener('resize',schedule);
compactLayout.addEventListener('change',schedule);
schedule();

// Reading pulls the sled from the left towards the same athlete on the right.
let pullReadingBucket=-1;
function updateRaceProgress(raw){
 const p=Math.max(0,Math.min(1,raw));
 const scene=$('#sled-progress-scene'), w=scene.getBoundingClientRect().width;
 if(!w)return;
 const compact=w<600, scale=.75, baseline=90*scale;
 const personSize=(compact?80:92)*scale, sledW=(compact?65:80)*scale, sledH=sledW*1199/1312;
 const px=w-personSize, end=Math.max(0,px-sledW-14*scale), sx=p*end, sy=baseline-sledH;
 const pose=motion&&p>0&&p<.9999?Math.floor(p*120)%2:0;
 scene.setAttribute('viewBox',`0 0 ${w} ${98*scale}`);scene.setAttribute('preserveAspectRatio','none');
 const sled=$('#reading-sled');sled.setAttribute('x',sx);sled.setAttribute('y',sy);sled.setAttribute('width',sledW);sled.setAttribute('height',sledH);sled.setAttribute('transform',`translate(${2*sx+sledW} 0) scale(-1 1)`);
 const person=$('#reading-puller');person.setAttribute('href',`assets/progress-sled/puller-${pose+1}.webp`);person.setAttribute('x',px);person.setAttribute('y',baseline-personSize);person.setAttribute('width',personSize);person.setAttribute('height',personSize);person.setAttribute('transform',`translate(${2*px+personSize} 0) scale(-1 1)`);
 const hands=pose?[356,347]:[470,270];
 const handX=px+personSize*(1-hands[0]/724),handY=baseline-personSize+personSize*hands[1]/724;
 const eyeX=sx+sledW*.63,eyeY=sy+sledH*.875;
 ['#sled-reading-rope','#sled-rope-shadow'].forEach(id=>{const r=$(id);r.setAttribute('x1',eyeX);r.setAttribute('y1',eyeY);r.setAttribute('x2',handX);r.setAttribute('y2',handY)});
 const finished=p>=.9999;$('.sled-progress').classList.toggle('is-finished',finished);
 $('#race-distance').textContent=`阅读进度 · ${Math.round(p*100)}%`;
 scene.setAttribute('aria-label',`阅读进度${Math.round(p*100)}%，雪橇${finished?'已到达人物前方':'正沿绿色绳索向右侧的人物靠近'}`);
 const bucket=Math.floor(p*4);if(bucket!==pullReadingBucket){$('#race-announcement').textContent=finished?'阅读完成，雪橇已经拉到面前':`阅读进度${Math.round(p*100)}%`;pullReadingBucket=bucket}
}
