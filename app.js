import {cells,sections,lines,total,chant,measure,paginate,render} from './layout.js';
import * as snd from './sound.js';

const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem('jg.'+k))??d}catch{return d}};
const save=(k,v)=>{try{localStorage.setItem('jg.'+k,JSON.stringify(v))}catch{}};
const still=matchMedia('(prefers-reduced-motion:reduce)');

const SIZES=[21,25,29,34,40];
const set=Object.assign({size:2,zhuyin:true,theme:'auto',speed:140,auto:true,fish:false,bell:false,music:'none',vol:.5,breath:3},load('set',{}));
const main={from:sections.findIndex(s=>s.g==='正'),to:sections.findLastIndex(s=>s.g==='正')};
let mark=load('mark',null);          // {pos,mode}
let mode='full',pos=0,m,spreads=[],at=0,layers=[],playing=null,lock=null,busy=false;

const range=()=>mode==='full'?[0,sections.length-1]:[main.from,main.to];
const show=id=>{$$('.screen').forEach(s=>s.hidden=s.id!==id)};
const NUM='〇一二三四五六七八九';
const han=n=>n<10?NUM[n]:n<20?'十'+(n%10?NUM[n%10]:''):n<100?NUM[n/10|0]+'十'+(n%10?NUM[n%10]:''):[...String(n)].map(d=>NUM[d]).join('');
const place=s=>s.g==='正'?s.t.split('分第')[0]:s.t;

/* ── 首頁 ── */
$('.title').innerHTML=[...'金剛般若波羅蜜經'].map((c,i)=>`<span style="--i:${i}" aria-hidden="true">${c}</span>`).join('');
function home(){
  stop();release();snd.ambient('none',0);show('home');
  const g=$('.gate');g.innerHTML='';
  const add=(t,fn,cls,sub)=>{const b=document.createElement('button');b.textContent=t;if(cls)b.className=cls;if(sub){const s=document.createElement('small');s.textContent=sub;b.append(s)}b.onclick=fn;g.append(b)};
  add('設定',()=>sheet('settings'));add('誦經紀錄',()=>sheet('log'));add('目錄',()=>sheet('toc'));
  add('只誦正文',()=>begin('main',sections[main.from].start),mark?'':'main');
  add('從頭誦起',()=>begin('full',0),mark?'':'main');
  if(mark&&cells[mark.pos])add('續誦　',()=>begin(mark.mode,mark.pos,true),'main',place(sections[cells[mark.pos].s]));
  const ios=/iPhone|iPad/.test(navigator.userAgent),alone=navigator.standalone||matchMedia('(display-mode:standalone)').matches;
  $('.install').hidden=!ios||alone;
}

/* ── 靜心 ── */
let breathing=0;
async function begin(md,p,resume){
  mode=md;pos=p;snd.wake();snd.ambient(set.music,set.vol);hold();
  if(set.breath&&!resume){
    show('breath');const me=++breathing,d=$('.drop'),w=$('#breath .word');d.className='drop';w.textContent='';
    const nap=t=>new Promise(r=>setTimeout(r,t));
    $('.skip').onclick=()=>{breathing++;enter()};
    await nap(900);
    for(let i=0;i<set.breath;i++){
      if(me!==breathing)return;d.className='drop in';w.textContent='吸';await nap(4000);
      if(me!==breathing)return;d.className='drop out';w.textContent='呼';await nap(6000);
    }
    if(me!==breathing)return;breathing++;
  }
  enter();
}
function enter(){
  show('reader');layout();chrome(false);
  if(set.bell)snd.bell(200);
  if(!load('hinted')){chrome(true);save('hinted',1);$('#where').textContent='左側往下誦，右側往回，中間開關選單'}
}

/* ── 經頁 ── */
function safe(){const c=getComputedStyle($('#safe')),f=k=>parseFloat(c[k])||0;return{t:f('paddingTop'),r:f('paddingRight'),b:f('paddingBottom'),l:f('paddingLeft')}}
function layout(){
  const r=$('#reader');if(r.hidden)return;
  m=measure(r.clientWidth,r.clientHeight,safe(),SIZES[set.size],set.zhuyin);
  r.classList.toggle('two',m.two);
  spreads=paginate(m,...range());
  at=find(pos);busy=false;paint();
}
const find=p=>{let i=spreads.findIndex(s=>p<=s.end);return i<0?spreads.length-1:i};
function paint(){
  const st=$('#stage');st.innerHTML='';layers=[-1,0,1].map(d=>{
    const s=spreads[at+d];if(!s)return null;
    const el=render(s,m,set.zhuyin);el.style.transform=`translateX(${-d*100}%)`;
    if(d)el.setAttribute('aria-hidden','true');st.append(el);return el});
  if(playing)$$('.cell.t',layers[1]).forEach(e=>{if(+e.dataset.i<playing.cell&&+e.dataset.i>=playing.from)e.classList.add('past')});
  const s=sections[cells[Math.max(pos,spreads[at].start)].s];$('#where').textContent=s.t;
}
function shift(px,anim){
  const w=$('#stage').clientWidth;
  layers.forEach((el,i)=>{if(!el)return;el.style.transition=anim?'transform .42s cubic-bezier(.3,.1,.2,1)':'none';el.style.transform=`translateX(${-(i-1)*w+px}px)`});
}
function turn(d,follow){
  if(busy)return;
  if(at+d>=spreads.length)return finish();
  if(at+d<0){shift(0,true);return}
  if(!follow&&playing)stop();
  const go=()=>{busy=false;at+=d;if(!follow)pos=spreads[at].start;remember();paint()};
  if(still.matches)return go();
  busy=true;shift(d*$('#stage').clientWidth,true);const a=at;setTimeout(()=>{if(busy&&a===at)go()},430);
}
function remember(){mark={pos,mode};save('mark',mark)}
const chrome=on=>{const r=$('#reader');r.classList.toggle('chrome',on??!r.classList.contains('chrome'));controls()};
function controls(){$('#speed').textContent=`每分鐘 ${set.speed} 字`;$('.play').textContent=playing?'停':'隨誦'}

/* 手勢：經本向左展開，所以往右撥是下一頁 */
let drag=null;const stage=$('#stage');
stage.addEventListener('pointerdown',e=>{if(busy||!e.isPrimary)return;drag={x:e.clientX,y:e.clientY,t:performance.now(),on:false}});
addEventListener('pointermove',e=>{
  if(!drag||!e.isPrimary)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.on&&Math.abs(dx)>9&&Math.abs(dx)>Math.abs(dy))drag.on=true;
  if(drag.on){const edge=(dx<0&&at===0);shift(edge?dx*.2:dx,false)}
});
const end=e=>{
  if(!drag||!e.isPrimary)return;const d=drag,dx=e.clientX-d.x,w=stage.clientWidth;drag=null;
  if(d.on){const fast=Math.abs(dx)/(performance.now()-d.t)>.35;
    if(e.type!=='pointercancel'&&(Math.abs(dx)>w*.22||(fast&&Math.abs(dx)>24)))turn(dx>0?1:-1);else shift(0,true);return}
  if(e.type==='pointercancel'||Math.abs(e.clientY-d.y)>12)return;
  const f=e.clientX/w;
  if(playing||(f>.33&&f<.67))chrome();else turn(f<=.33?1:-1);
};
stage.addEventListener('touchend',e=>{if(e.cancelable)e.preventDefault()},{passive:false});   // 避免翻完最後一頁時點擊穿透到迴向頁
addEventListener('pointerup',end);addEventListener('pointercancel',end);
addEventListener('keydown',e=>{
  if($('#reader').hidden||$('#sheet').open)return;
  if(e.key==='ArrowLeft')turn(1);else if(e.key==='ArrowRight')turn(-1);
  else if(e.key===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();toggle()}
  else if(e.key==='Escape')chrome();
});

/* ── 隨誦：一字一拍，木魚與墨色同一個時鐘 ── */
function toggle(){playing?stop():play()}
function play(){
  snd.wake();const [a,b]=range(),last=sections[b+1]?sections[b+1].start:total;
  let k=chant.findIndex(i=>i>=pos);if(k<0||chant[k]>=last)return finish();
  // 三稱：從句中開始時只補完該句
  playing={k,cell:chant[k],from:spreads[at].start,next:performance.now()+700,round:1,last,timers:new Set()};
  const me=playing;
  me.tick=setInterval(()=>{
    const now=performance.now();
    if(me.next<now-1500)me.next=now+100;               // 從背景回來
    while(playing===me&&me.next<now+160){
      const wait=me.next-now;if(set.fish)snd.woodfish(wait);
      if(set.auto||!set.fish){
        if(me.k>=chant.length||chant[me.k]>=me.last){me.done=true;clearInterval(me.tick);me.timers.add(setTimeout(()=>finish(),wait+1200));return}
        const i=chant[me.k];me.timers.add(setTimeout(()=>{if(playing===me)touch(i)},wait));
        const c=cells[i],nx=cells[chant[me.k+1]];
        if(c.ln.rep>1&&(!nx||nx.ln!==c.ln)&&me.round<c.ln.rep){me.round++;me.k=chant.indexOf(c.ln.items[0].i)}
        else{if(!nx||nx.ln!==c.ln)me.round=1;me.k++}
      }
      me.next+=60000/set.speed;
    }
  },50);
  chrome(false);controls();
}
function touch(i){
  const back=i<playing.cell;playing.cell=i;pos=i;
  if(back)$$('.past',layers[1]).forEach(e=>{if(+e.dataset.i>=i)e.classList.remove('past')});
  const n=find(i);
  if(n!==at&&!busy){if(n===at+1)turn(1,true);else{at=n;paint()}setTimeout(()=>{if(playing)ink(playing.cell)},still.matches?0:440)}
  ink(i);
  if(i%12===0)remember();
}
function ink(i){
  $$('.now',stage).forEach(e=>{if(+e.dataset.i!==i){e.classList.remove('now');e.classList.add('past')}});
  const e=layers.map(l=>l&&$(`[data-i="${i}"]`,l)).find(Boolean);if(e){e.classList.remove('past');e.classList.add('now')}
  const t=sections[cells[i].s].t,w=$('#where');if(w.textContent!==t)w.textContent=t;
}
function stop(){
  if(!playing)return;clearInterval(playing.tick);playing.timers.forEach(clearTimeout);playing=null;
  $$('.now,.past',stage).forEach(e=>e.classList.remove('now','past'));remember();controls();
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else if(!$('#reader').hidden)hold()});

/* 誦經時不讓螢幕暗掉 */
async function hold(){try{if(!lock&&navigator.wakeLock){lock=await navigator.wakeLock.request('screen');lock.addEventListener('release',()=>lock=null)}}catch{}}
function release(){lock?.release().catch(()=>{});lock=null}

/* ── 迴向與紀錄 ── */
function finish(){stop();busy=false;show('finish');$('#to').value='';if(set.bell)[0,2600,5200].forEach(t=>snd.bell(t+300,.9))}
function close(){mark=null;save('mark',null);home()}
$('#finish form').onsubmit=e=>{e.preventDefault();const l=load('log',[]);l.unshift({d:Date.now(),to:$('#to').value.trim(),mode});save('log',l);navigator.storage?.persist?.().catch(()=>{});$('#to').blur();close()};
$('[data-act=nolog]').onclick=close;
$('[data-act=back]').onclick=()=>{show('reader');layout()};

/* ── 目錄、設定、紀錄 ── */
const dlg=$('#sheet');
$('.close').onclick=()=>dlg.close();
dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
const LINKS=[
  ['https://ddc.shengyen.org/?doc=07-02-001','聖嚴法師《福慧自在》','金剛經講記與金剛經生活，法鼓全集'],
  ['https://cbetaonline.dila.edu.tw/zh/Y0001','印順法師《般若經講記》','含金剛般若波羅蜜經講記，CBETA'],
  ['https://books.masterhsingyun.org/ArticleDetail/artcle1','星雲大師《金剛經講話》','星雲大師全集，在第一類經義'],
];
const VIEWS={
  toc(b){
    $('#sheet-title').textContent='目錄';b.className='sheet-body toc';const cur=mark?cells[mark.pos]?.s:-1;
    [['前','誦經前'],['正','金剛般若波羅蜜經'],['後','誦經後']].forEach(([g,t])=>{
      b.insertAdjacentHTML('beforeend',`<h3>${t}</h3>`);
      sections.forEach((s,i)=>{if(s.g!==g)return;const x=document.createElement('button');
        x.innerHTML=s.n?`<span class="no">第${han(s.n)}</span>${place(s)}`:s.t;if(i===cur)x.setAttribute('aria-current','true');
        x.onclick=()=>{dlg.close();stop();const inMain=i>=main.from&&i<=main.to;
          if($('#reader').hidden)begin('full',s.start,true);
          else{if(mode==='main'&&!inMain)mode='full';pos=s.start;layout();remember();chrome(false)}};
        b.append(x)})});
    b.insertAdjacentHTML('beforeend',`<h3>想懂經義，請讀法師的講記</h3><div class="links">${LINKS.map(([u,t,d])=>`<a href="${u}" target="_blank" rel="noopener noreferrer">${t}<span>${d}</span></a>`).join('')}</div>
    <h3>經文來源</h3><p class="fine">經文、讀音與句讀依<a href="https://sutra.ddm.org.tw/ebook/10/" target="_blank" rel="noopener noreferrer" style="color:inherit">法鼓山網路電子經書</a>的課誦本逐頁校對，底本為 Project Gutenberg 流通本，並與 CBETA《大正藏》第八冊 No. 235 全文比對，兩者相異處從課誦本。CBETA 資料採 CC BY-NC-SA 4.0，本 app 不作營利使用。版面為重新排版，與法鼓山無隸屬關係。字型為思源宋體（SIL OFL 1.1）。</p>`);
    requestAnimationFrame(()=>$('[aria-current]',b)?.scrollIntoView({block:'center'}));
  },
  settings(b){
    $('#sheet-title').textContent='設定';b.className='sheet-body';
    const h=t=>b.insertAdjacentHTML('beforeend',`<h3>${t}</h3>`);
    const pick=(label,key,opts,fn)=>{const r=document.createElement('div');r.className='row';r.innerHTML=`<span>${label}</span><div class="pick" role="group" aria-label="${label}"></div>`;
      opts.forEach(([v,t])=>{const x=document.createElement('button');x.textContent=t;x.setAttribute('aria-pressed',set[key]===v);x.onclick=()=>{set[key]=v;save('set',set);$$('button',r).forEach(y=>y.setAttribute('aria-pressed',y===x));fn?.()};$('.pick',r).append(x)});b.append(r)};
    const sw=(label,key,sub,fn)=>{const id='s-'+key,r=document.createElement('div');r.className='row';r.innerHTML=`<label for="${id}">${label}${sub?`<small>${sub}</small>`:''}</label><input type="checkbox" id="${id}">`;
      const i=$('input',r);i.checked=set[key];i.onchange=()=>{set[key]=i.checked;save('set',set);fn?.()};b.append(r)};
    h('經文');
    pick('字級','size',[[0,'小'],[1,'中小'],[2,'中'],[3,'大'],[4,'特大']],layout);
    sw('注音','zhuyin','',layout);
    pick('明暗','theme',[['auto','隨系統'],['day','日'],['night','夜']],theme);
    h('誦經前');
    pick('靜心','breath',[[0,'不用'],[3,'三息'],[7,'七息']]);
    h('隨誦');
    const r=document.createElement('div');r.className='row';r.innerHTML=`<label for="s-speed">速度<small></small></label><input type="range" id="s-speed" min="60" max="300" step="10">`;
    const ri=$('input',r),rs=$('small',r),lab=()=>{const n=chant.length;rs.textContent=`每分鐘 ${set.speed} 字，全部約 ${Math.round(n/set.speed)} 分鐘`};ri.value=set.speed;lab();
    ri.oninput=()=>{set.speed=+ri.value;save('set',set);lab();controls()};b.append(r);
    sw('自動前進','auto','隨速度逐字前進並翻頁');
    sw('木魚','fish','一字一聲',()=>{snd.wake();if(set.fish)snd.woodfish()});
    sw('引磬','bell','開始與圓滿時',()=>{snd.wake();if(set.bell)snd.bell()});
    h('背景聲音');
    const mus=()=>{snd.wake();snd.ambient(set.music,set.vol)};
    pick('聲音','music',[['none','無'],['pine','松風'],['rain','夜雨'],['bowl','空谷']],mus);
    const v=document.createElement('div');v.className='row';v.innerHTML='<label for="s-vol">音量</label><input type="range" id="s-vol" min="0" max="1" step=".05">';
    $('input',v).value=set.vol;$('input',v).oninput=e=>{set.vol=+e.target.value;save('set',set);mus()};b.append(v);
  },
  log(b){
    const l=load('log',[]);$('#sheet-title').textContent='誦經紀錄';b.className='sheet-body log';
    if(!l.length){b.innerHTML='<p class="fine">誦完一部後，可以在迴向時記下來。</p>';return}
    b.innerHTML=`<p>共誦 ${l.length} 部</p><ul></ul><p class="fine">紀錄只存在這支手機裡。刪除 app 或清除網站資料時會一併消失。</p>`;
    l.forEach((x,i)=>{const li=document.createElement('li'),d=document.createElement('div'),t=document.createElement('time'),p=document.createElement('p'),del=document.createElement('button');
      t.textContent=new Date(x.d).toLocaleDateString('zh-TW',{year:'numeric',month:'long',day:'numeric'})+(x.mode==='main'?'，正文':'');
      p.textContent=x.to?'迴向'+x.to:'普及於一切';del.textContent='刪除';del.setAttribute('aria-label','刪除這筆紀錄');
      del.onclick=()=>{if(confirm('刪除這筆紀錄？刪除後無法復原。')){l.splice(i,1);save('log',l);b.innerHTML='';VIEWS.log(b)}};
      d.append(t,p);li.append(d,del);$('ul',b).append(li)});
  }
};
function sheet(v){stop();const b=$('.sheet-body');b.innerHTML='';VIEWS[v](b);dlg.showModal();b.scrollTop=0}
dlg.addEventListener('close',()=>{if(!$('#home').hidden){snd.ambient('none',0);home()}});

function theme(){
  const r=document.documentElement;if(set.theme==='auto')delete r.dataset.theme;else r.dataset.theme=set.theme;
  $('meta[name=theme-color]').content=getComputedStyle(r).getPropertyValue('--stone').trim();
}
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',theme);

$('#reader').addEventListener('click',e=>{
  const a=e.target.dataset?.act;if(!a)return;
  if(a==='home')home();else if(a==='toc'||a==='settings')sheet(a);else if(a==='play')toggle();
  else{set.speed=Math.max(60,Math.min(300,set.speed+(a==='faster'?10:-10)));save('set',set);controls()}
});

/* 開合、旋轉：重新排版，停在同一個字 */
let lastW=0,lastH=0;
function refit(){const r=$('#reader'),w=r.clientWidth,h=r.clientHeight;if(!w||(w===lastW&&h===lastH))return;lastW=w;lastH=h;layout()}
new ResizeObserver(refit).observe($('#reader'));
addEventListener('resize',refit);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refit()});

theme();controls();home();
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').catch(()=>{});
