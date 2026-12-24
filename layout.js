// 直排版面：把經文排進「欄 × 字格」。字的全域序號固定，換機型、開合、改字級都能回到同一個字。
import {SUTRA} from './data.js';

export const cells=[];     // {c 字, z 注音, p 句讀, s 段, k 類型, ln 行, rep}
export const sections=[];  // {t,g,n,start}
export const lines=[];     // 排版單位

const push=(ln,o)=>{o.i=cells.length;cells.push(o);ln.items.push(o)};
SUTRA.forEach((s,si)=>{
  sections.push({t:s.t,g:s.g,n:s.n,start:cells.length});
  const head={k:'h',s:si,items:[]};lines.push(head);
  for(const c of s.t)push(head,{c,s:si,k:'h'});
  if(s.nt){head.items.push({gap:1});for(const c of `（${s.nt}）`)push(head,{c,s:si,k:'nt'})}
  s.b.forEach(b=>{
    const ln={k:b.k,s:si,items:[],rep:b.rep||1};lines.push(ln);
    const z=b.z.split(' ');let zi=0;
    for(const c of b.x){
      if(c===' ')ln.items.push({gap:1});
      else if(c==='。')ln.items[ln.items.length-1].p=1;
      else push(ln,{c,z:z[zi++],s:si,k:'t',ln});
    }
    const tail=b.note?`（${b.note}）`:b.rep===3?'（三稱）':'';
    if(tail){ln.items.push({gap:1});for(const c of tail.match(/[ㄅ-ㄩ][ㄅ-ㄩˊˇˋ]*|[^\s]/g))push(ln,{c,s:si,k:'nt'})}
  });
});
export const total=cells.length;
export const chant=cells.filter(c=>c.k==='t').map(c=>c.i);

/** 每段切成欄：欄＝{off 起始格, items} */
function columns(rows,from,to){
  const out=[];
  for(const ln of lines){
    if(ln.s<from||ln.s>to)continue;
    const it=ln.items,ind=(ln.k!=='f'&&rows>=12)?Math.min(2,Math.max(0,rows-it.length)):0;
    if(it.length<=rows-ind){out.push({k:ln.k,off:ind,items:it});continue}
    if(ln.k==='h'&&it.length*.62<=rows){out.push({k:'h',off:0,items:it,sq:rows/it.length});continue}   // 長標題縮小，不折欄
    if(ln.k==='v'){            // 偈：在停頓處折欄
      const parts=[[]];
      for(const x of it){if(x.gap)parts.push([]);else parts[parts.length-1].push(x)}
      let cur=[];
      const flush=()=>{while(cur.length){out.push({k:'v',off:0,items:cur.splice(0,rows)})}};
      for(const p of parts){
        if(cur.length&&cur.length+1+p.length>rows)flush();
        if(cur.length)cur.push({gap:1});
        cur.push(...p);
      }
      flush();continue;
    }
    let col=[];                // 連續文
    for(const x of it){
      if(x.gap&&!col.length)continue;
      col.push(x);
      if(col.length===rows){out.push({k:ln.k,off:0,items:col});col=[]}
    }
    if(col.length)out.push({k:ln.k,off:0,items:col});
  }
  return out;
}

export function measure(W,H,safe,size,zhuyin){
  const two=W>=640&&W>H;                       // 展開（或橫放）：左右兩頁
  const side=Math.max(18,Math.min(W*.045,40)),gut=two?Math.max(24,W*.032):0;
  const top=Math.max(safe.t+14,24),bot=safe.b+38;
  const h=H-top-bot;
  const boxes=two
    ?[{x:W/2+gut,w:W/2-gut-Math.max(side,safe.r+10)},{x:Math.max(side,safe.l+10),w:W/2-gut-Math.max(side,safe.l+10)}]
    :[{x:Math.max(side,safe.l+8),w:W-Math.max(side,safe.l+8)-Math.max(side,safe.r+8)}];
  const w=Math.min(...boxes.map(b=>b.w));
  let g=size;
  const rows=Math.max(4,Math.min(18,Math.floor(h/(g*1.27))));
  const cols=Math.max(2,Math.floor(w/(g*(zhuyin?1.72:1.62))));
  const ch=Math.min(h/rows,g*1.5),cw=w/cols;
  return {two,rows,cols,ch,cw,g,top:top+(h-ch*rows)/2,boxes:boxes.map(b=>({x:b.x+(b.w-w)/2,w}))};
}

export function paginate(m,from,to){
  const cs=columns(m.rows,from,to),pages=[];let cur=[];
  cs.forEach((c,i)=>{
    if(cur.length===m.cols){pages.push(cur);cur=[]}
    if(c.k==='h'&&cur.length===m.cols-1&&cur.length){pages.push(cur);cur=[]}   // 標題不落單
    cur.push(c);
  });
  if(cur.length)pages.push(cur);
  const per=m.two?2:1,spreads=[];
  for(let i=0;i<pages.length;i+=per){
    const ps=pages.slice(i,i+per),ids=ps.flat().flatMap(c=>c.items).filter(x=>!x.gap).map(x=>x.i);
    spreads.push({pages:ps,start:ids[0],end:ids[ids.length-1]});
  }
  return spreads;
}

const TONES='ˊˇˋ';
export function render(spread,m,zhuyin){
  const root=document.createElement('div');root.className='spread';
  const {g,cw}=m,zf=g*.33,gx=zhuyin?(cw-g*1.58)/2:(cw-g*1.12)/2;
  spread.pages.forEach((pg,pi)=>{
    const p=document.createElement('div'),box=m.boxes[pi];p.className='page';
    p.style.cssText=`left:${box.x}px;top:${m.top}px;width:${box.w}px;height:${m.ch*m.rows}px`;
    p.setAttribute('role','text');
    p.setAttribute('aria-label',pg.map(c=>c.items.map(x=>x.gap?' ':x.c+(x.p?'。':'')).join('')).join(''));
    let html='';
    for(const col of pg){
      html+=`<div class="col" style="width:${cw}px;padding-top:${col.off*m.ch}px" aria-hidden="true">`;
      const q=col.sq||1,ch=m.ch*q;
      for(const x of col.items){
        if(x.gap){html+=`<i class="cell" style="height:${ch}px"></i>`;continue}
        const nt=x.k==='nt',zn=nt&&x.c>='ㄅ'&&x.c<='ㄯ'?x.c.length:0,fs=zn?g*.36:nt?g*.66:x.k==='h'?Math.min(g*1.04,ch*.94):g,y=(ch-fs*(zn||1))/2;
        const left=gx+(g-fs)/2;
        const paren=x.c==='（'||x.c==='）';
        html+=`<span class="cell ${x.k}" data-i="${x.i}" style="height:${ch}px"><b style="left:${left}px;top:${y}px;width:${fs}px;font-size:${fs}px${paren?';transform:rotate(90deg)':''}">${zn?[...x.c].join('<br>'):x.c}</b>`;
        if(x.z&&zhuyin){
          const tone=TONES.includes(x.z.slice(-1))?x.z.slice(-1):'',b=tone?x.z.slice(0,-1):x.z,n=b.length;
          const zx=gx+g*1.05,zy=(ch-n*zf*1.02)/2;
          html+=`<i class="zy" style="left:${zx}px;top:${zy}px;width:${zf}px;font-size:${zf}px">${[...b].map(q=>`<span>${q}</span>`).join('')}${tone?`<u style="left:${zf*.93}px;top:${(n-1)*zf*1.02-zf*.32}px;font-size:${zf*1.02}px">${tone}</u>`:''}</i>`;
        }
        if(x.p){const d=g*.15;html+=`<i class="dot" style="width:${d}px;height:${d}px;left:${gx+g*(zhuyin?1.12:1.02)}px;top:${ch-d*.62}px"></i>`}
        html+='</span>';
      }
      html+='</div>';
    }
    p.innerHTML=html;root.append(p);
  });
  return root;
}
