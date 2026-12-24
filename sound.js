// 所有聲音都由裝置即時合成，沒有音檔，離線可用、無版權問題。
let ctx,out,bgGain,rev,bg=null;
export function wake(){
  if(!ctx){
    try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
    ctx=new (window.AudioContext||window.webkitAudioContext)();
    out=ctx.createDynamicsCompressor();out.connect(ctx.destination);
    bgGain=ctx.createGain();bgGain.gain.value=0;bgGain.connect(out);
    const n=ctx.sampleRate*3.2,b=ctx.createBuffer(2,n,ctx.sampleRate);
    for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,3.2)}
    rev=ctx.createConvolver();rev.buffer=b;rev.connect(out);
  }
  if(ctx.state!=='running')ctx.resume();
  return ctx;
}
const at=ms=>ctx.currentTime+Math.max(0,ms)/1000;
function partial(f,t,a,d,dest,type='sine',glide){
  const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(f,t);
  if(glide)o.frequency.exponentialRampToValueAtTime(f*glide,t+d*.5);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(a,t+.002);g.gain.exponentialRampToValueAtTime(.0001,t+d);
  o.connect(g).connect(dest);o.start(t);o.stop(t+d+.05);
}
export function woodfish(ms=0){
  if(!ctx)return;const t=at(ms);
  partial(430,t,.5,.13,out,'sine',.86);partial(655,t,.2,.07,out,'sine',.9);partial(1180,t,.07,.03,out,'triangle');
}
export function bell(ms=0,soft=1){          // 引磬
  if(!ctx)return;const t=at(ms),f=1174;
  [[1,.2,5],[2.74,.09,3.2],[5.3,.04,1.6],[1.004,.12,5.2]].forEach(([r,a,d])=>{partial(f*r,t,a*soft,d,out);partial(f*r,t,a*.3*soft,d,rev)});
}
function noise(sec=6){
  const n=ctx.sampleRate*sec,b=ctx.createBuffer(1,n,ctx.sampleRate),d=b.getChannelData(0);let p=0;
  for(let i=0;i<n;i++){const w=Math.random()*2-1;p=.96*p+.04*w;d[i]=w*.25+p*2.2}
  const f=ctx.sampleRate*.5|0;for(let i=0;i<f;i++){const k=i/f;d[i]=d[i]*k+d[n-f+i]*(1-k)}
  const s=ctx.createBufferSource();s.buffer=b;s.loop=true;s.loopEnd=sec-.5;return s;
}
function filt(type,f,q=.7){const x=ctx.createBiquadFilter();x.type=type;x.frequency.value=f;x.Q.value=q;return x}
function lfo(param,rate,depth,nodes){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=rate;g.gain.value=depth;o.connect(g).connect(param);o.start();nodes.push(o)}
const SCENES={
  pine(g,n){const s=noise(9),b=filt('bandpass',520,.6),v=ctx.createGain();v.gain.value=.5;s.connect(b).connect(v).connect(g);s.start();n.push(s);
    lfo(v.gain,.07,.3,n);lfo(v.gain,.113,.14,n);lfo(b.frequency,.05,190,n)},
  rain(g,n,live){const s=noise(7),h=filt('highpass',900),l=filt('lowpass',5200),v=ctx.createGain();v.gain.value=.34;s.connect(h).connect(l).connect(v).connect(g);s.start();n.push(s);
    const drip=()=>{if(!live.on)return;partial(900+Math.random()*1300,ctx.currentTime+.02,.03+Math.random()*.04,.07,g,'sine',1.5);live.t=setTimeout(drip,120+Math.random()*900)};drip()},
  bowl(g,n,live){const wet=ctx.createConvolver();wet.buffer=rev.buffer;wet.connect(g);
    [146.8,220,293.9].forEach((f,i)=>{const o=ctx.createOscillator(),v=ctx.createGain();o.frequency.value=f;v.gain.value=.05/(i+1);o.connect(v).connect(g);o.start();n.push(o);lfo(v.gain,.04+i*.017,.03/(i+1),n)});
    const notes=[220,261.6,293.7,329.6,392];let last=-1;
    const ring=()=>{if(!live.on)return;let k;do{k=Math.random()*5|0}while(k===last);last=k;const f=notes[k],t=ctx.currentTime+.05;
      [[1,.2,13],[2.71,.07,8],[5.2,.02,4],[1.003,.13,13]].forEach(([r,a,d])=>{partial(f*r,t,a,d,g);partial(f*r,t,a*.25,d,wet)});
      live.t=setTimeout(ring,9000+Math.random()*6000)};ring()}
};
export function ambient(name,vol){
  if(!ctx)return;
  if(bg&&bg.name===name){bgGain.gain.setTargetAtTime(vol,ctx.currentTime,.3);return}
  if(bg){const o=bg;o.live.on=false;clearTimeout(o.live.t);o.g.gain.setTargetAtTime(0,ctx.currentTime,.5);setTimeout(()=>{o.nodes.forEach(n=>{try{n.stop()}catch{}});o.g.disconnect()},2500);bg=null}
  if(!SCENES[name])return;
  const g=ctx.createGain();g.gain.value=0;g.connect(bgGain);g.gain.setTargetAtTime(1,ctx.currentTime,1.6);
  bgGain.gain.setTargetAtTime(vol,ctx.currentTime,.3);
  bg={name,g,nodes:[],live:{on:true}};SCENES[name](g,bg.nodes,bg.live);
}
