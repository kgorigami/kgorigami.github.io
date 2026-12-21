(() => {
const $ = id => document.getElementById(id);
const store = {get(k,d){try{const v=localStorage.getItem('cma.'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('cma.'+k,JSON.stringify(v))}catch(e){}}};
const rnd = n => Math.floor(Math.random()*n);
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const PN = {k:'king',q:'queen',r:'rook',b:'bishop',n:'knight',p:'pawn'};
const pcls = p => colorOf(p) + p.toUpperCase();
const other = c => c==='w'?'b':'w';

const S = Object.assign({sound:true,anim:true,dots:true,coords:true,theme:'walnut',autoFlip:false,liveAna:false,botSide:'w',botTc:'0',localTc:'0',onTc:'300+0',onSide:'r',lvl:2,nick:''}, store.get('settings',{}));
const saveS = () => store.set('settings',S);
const THEMES = {walnut:['#efd9b4','#a8694a'],green:['#eeeed2','#769656'],blue:['#dee3e6','#8ca2ad'],rose:['#f3e1e4','#b87885'],slate:['#d9d9d9','#7b7b85']};
const TCS = [['0','No clock'],['60+0','1 min'],['180+2','3 | 2'],['300+0','5 min'],['600+0','10 min'],['900+10','15 | 10'],['1800+0','30 min']];
const tcLabel = v => (TCS.find(t=>t[0]===v)||TCS[0])[1];
const validTc = v => TCS.some(t=>t[0]===v) ? v : '0';
function applyTheme(){const t=THEMES[S.theme]||THEMES.walnut;document.documentElement.style.setProperty('--lt',t[0]);document.documentElement.style.setProperty('--dk',t[1])}
applyTheme();

/* ---------- sounds ---------- */
const Sfx = (() => {
  let ac=null,nb=null;
  function ctx(){if(!ac){try{ac=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return null}}if(ac.state==='suspended')ac.resume().catch(()=>{});return ac}
  addEventListener('pointerdown',()=>{if(S.sound)ctx()},true);addEventListener('keydown',()=>{if(S.sound)ctx()},true);
  function noise(a){if(!nb){nb=a.createBuffer(1,Math.floor(a.sampleRate*.5),a.sampleRate);const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}return nb}
  function tock(t,f,v,dur){const a=ctx();if(!a)return;const s=a.createBufferSource(),bp=a.createBiquadFilter(),g=a.createGain(),T=a.currentTime+t;s.buffer=noise(a);bp.type='bandpass';bp.frequency.value=f;bp.Q.value=4;g.gain.setValueAtTime(v,T);g.gain.exponentialRampToValueAtTime(.001,T+dur);s.connect(bp);bp.connect(g);g.connect(a.destination);s.start(T);s.stop(T+dur+.05)}
  function tone(t,f,dur,v,type,f2){const a=ctx();if(!a)return;const o=a.createOscillator(),g=a.createGain(),T=a.currentTime+t;o.type=type||'sine';o.frequency.setValueAtTime(f,T);if(f2)o.frequency.exponentialRampToValueAtTime(f2,T+dur);g.gain.setValueAtTime(.0001,T);g.gain.exponentialRampToValueAtTime(v,T+.01);g.gain.exponentialRampToValueAtTime(.0001,T+dur);o.connect(g);g.connect(a.destination);o.start(T);o.stop(T+dur+.05)}
  const X = {
    move(){tock(0,1100,1.2,.09);tone(0,180,.06,.15)},
    capture(){tock(0,800,1.6,.12);tock(.06,550,1.1,.12);tone(0,140,.09,.2)},
    castle(){tock(0,1100,1.1,.08);tock(.11,950,1.1,.08)},
    check(){tone(0,660,.12,.12,'triangle');tone(.11,990,.18,.12,'triangle')},
    start(){tone(0,523,.14,.12,'triangle');tone(.1,784,.22,.12,'triangle')},
    win(){[523,659,784,1047].forEach((f,i)=>tone(i*.11,f,.25,.13,'triangle'))},
    lose(){[392,330,262,196].forEach((f,i)=>tone(i*.13,f,.28,.12,'triangle'))},
    draw(){tone(0,523,.22,.12,'triangle');tone(.18,523,.3,.12,'triangle')},
    pre(){tone(0,1500,.05,.06,'square')},
    cancel(){tone(0,320,.12,.07,'square',220)},
    tick(){tock(0,3000,.5,.03)},
    click(){tock(0,2000,.6,.04)}
  };
  return {play(k){if(S.sound&&X[k])try{X[k]()}catch(e){}}};
})();
function sndUI(){$('snd').setAttribute('aria-pressed',S.sound);$('sndTxt').textContent=S.sound?'Sound on':'Sound off';$('sndWave').classList.toggle('hide',!S.sound);$('sndX').classList.toggle('hide',S.sound);$('sSound').checked=S.sound}
$('snd').onclick=()=>{S.sound=!S.sound;saveS();sndUI();Sfx.play('click')};

/* ---------- engine (worker with fallback) ---------- */
let W=null,wid=0;const wcb={},wjobs={};
function runMain(id){const j=wjobs[id];if(!j)return;delete wjobs[id];const f=wcb[id];delete wcb[id];setTimeout(()=>f(think(j.s,j.l,j.ms)),20)}
try{W=new Worker('js/worker.js');W.onmessage=e=>{const id=e.data.id,f=wcb[id];delete wcb[id];delete wjobs[id];f&&f(e.data.mv)};W.onerror=()=>{W=null;Object.keys(wjobs).forEach(runMain)}}catch(e){W=null}
function askEngine(s,l,ms,cb){const id=++wid;wcb[id]=cb;wjobs[id]={s,l,ms};if(W){try{W.postMessage({id,s,l,ms})}catch(e){W=null;runMain(id)}}else runMain(id)}

/* ---------- bots + rating ---------- */
const BOTS=[
  {n:'Pip',elo:400,d:'Moves almost at random and grabs any piece it sees.',g:'bP',c:'#7fd6a8'},
  {n:'Rookie Rex',elo:800,d:'Looks one move ahead, then gets distracted.',g:'bR',c:'#7fb8ff'},
  {n:'Sir Knightly',elo:1200,d:'Thinks two moves deep and punishes blunders.',g:'bN',c:'#ffd166'},
  {n:'Bishop Byte',elo:1600,d:'Calculates three moves deep. Rarely slips.',g:'bB',c:'#ff9f6b'},
  {n:'The Grandmaster',elo:2000,d:'Searches as deep as its clock allows.',g:'bQ',c:'#ff5d73'}];
let beaten=store.get('beaten',[]),myElo=store.get('elo',800);
function eloUI(){$('sbElo').textContent=myElo;$('setElo').textContent=myElo}

/* ---------- Stockfish analysis ---------- */
function toFEN(s){let f='';for(let r=0;r<8;r++){let e=0;for(let c=0;c<8;c++){const p=s.b[r*8+c];if(!p)e++;else{if(e){f+=e;e=0}f+=p}}if(e)f+=e;if(r<7)f+='/'}
  const cs=(s.c.K?'K':'')+(s.c.Q?'Q':'')+(s.c.k?'k':'')+(s.c.q?'q':'')||'-';return f+' '+s.t+' '+cs+' '+(s.ep>=0?sqName(s.ep):'-')+' '+s.h+' '+s.f}
const SF={w:null,ready:false,failed:false,q:[],cur:null,
  init(){if(this.w||this.failed)return;try{this.w=new Worker('engine/stockfish-19-lite-single.js');this.w.onmessage=e=>this.on(String(e.data));this.w.onerror=()=>this.fail();this.send('uci');this.send('setoption name Hash value 32');this.send('isready')}catch(e){this.fail()}},
  fail(){this.failed=true;this.w=null;this.q.forEach(j=>j.done(null));this.q=[];if(this.cur){this.cur.done(null);this.cur=null}},
  send(c){if(this.w)this.w.postMessage(c)},
  run(fen,go,onInfo,tag,mpv){return new Promise(done=>{this.init();if(this.failed)return done(null);this.q.push({fen,go,onInfo,done,tag,mpv:mpv||1,lines:{}});this.next()})},
  next(){if(!this.ready||this.cur||!this.q.length)return;const j=this.cur=this.q.shift();this.send('setoption name MultiPV value '+j.mpv);this.send('position fen '+j.fen);this.send('go '+j.go)},
  on(l){
    if(l==='readyok'){this.ready=true;this.next();return}
    const j=this.cur;if(!j)return;
    if(l.startsWith('info ')&&l.includes(' pv ')&&l.includes(' score ')&&!l.includes('bound')){const t=l.split(' '),si=t.indexOf('score'),kind=t[si+1],v=+t[si+2],mi=t.indexOf('multipv'),k=mi>=0?+t[mi+1]:1;
      j.lines[k]={depth:+t[t.indexOf('depth')+1],cp:kind==='cp'?v:null,mate:kind==='mate'?v:null,best:t[t.indexOf('pv')+1]};if(k===1&&j.onInfo&&!j.cancel)j.onInfo(j.lines[1])}
    else if(l.startsWith('bestmove')){const bm=l.split(' ')[1];this.cur=null;const r=j.lines[1]||null;if(r){if(bm&&bm!=='(none)')r.best=bm;r.second=j.lines[2]||null}j.done(j.cancel?null:r);this.next()}
  },
  cancelAll(tag){this.q=this.q.filter(j=>{if(!tag||j.tag===tag){j.done(null);return false}return true});if(this.cur&&(!tag||this.cur.tag===tag)&&!this.cur.cancel){this.cur.cancel=true;this.send('stop')}}
};
const toE=(res,turn)=>{if(!res)return null;const v=res.mate!=null?(res.mate>0?10000-res.mate:-10000-res.mate):res.cp;return turn==='w'?v:-v};
const winPct=e=>50+50*(2/(1+Math.exp(-0.00368208*Math.max(-4000,Math.min(4000,e))))-1);
const fmtE=e=>e==null?'…':Math.abs(e)>=9000?(e>0?'M':'-M')+(10000-Math.abs(e)):(e>0?'+':'')+(e/100).toFixed(1);
const CLS={brilliant:['Brilliant','!!','#2fd3e8'],great:['Great','!','#6aa8ff'],best:['Best','★','#5fe0b5'],excellent:['Excellent','✓','#8bd17c'],good:['Good','','#c9a7b4'],inaccuracy:['Inaccuracy','?!','#ffd166'],mistake:['Mistake','?','#ff9f4a'],blunder:['Blunder','??','#ff4d5e'],forced:['Forced','','#c9a7b4']};
const R={on:false,E:[],E2:[],B:[],cls:[],acc:[],done:false,fail:false,gen:0};
const L={key:null,e:null,best:null};
const posAt=i=>i===0?(G.hist.length?G.hist[0].prev:G.s):G.hist[i-1].after;
function stopAnalysis(){R.on=false;R.gen++;L.key=null;L.e=L.best=null;SF.cancelAll()}
async function startReview(){
  if(!G.hist.length)return;
  SF.cancelAll();R.on=true;const gen=++R.gen;R.E=[];R.E2=[];R.B=[];R.cls=[];R.acc=[];R.done=false;R.fail=false;
  hide('banner');render();
  const n=G.hist.length;
  for(let i=0;i<=n;i++){
    if(gen!==R.gen)return;
    const s=posAt(i);
    if(!legal(s).length){R.E[i]=inCheck(s)?(s.t==='w'?-10000:10000):0;R.B[i]=null}
    else{const res=await SF.run(toFEN(s),'depth 13',null,'rev',2);if(gen!==R.gen)return;if(!res){R.fail=true;render();return}R.E[i]=toE(res,s.t);R.E2[i]=res.second?toE(res.second,s.t):null;R.B[i]=res.best}
    if(i>0)classify(i);
    render();
  }
  R.done=true;render();
}
function classify(i){
  const s=posAt(i-1),m=G.hist[i-1].m,sg=s.t==='w'?1:-1;
  const loss=Math.max(0,winPct(sg*R.E[i-1])-winPct(sg*R.E[i]));
  R.acc[i]=Math.max(0,Math.min(100,103.1668*Math.exp(-0.04354*loss)-3.1669));
  let c=legal(s).length===1?'forced':R.B[i-1]===uci(m)?'best':loss<2?'excellent':loss<5?'good':loss<10?'inaccuracy':loss<20?'mistake':'blunder';
  const wBefore=winPct(sg*R.E[i-1]),wAfter=winPct(sg*R.E[i]);
  if((c==='best'||c==='excellent')&&wAfter>=50&&wBefore<98&&sacrificed(i)>=2)c='brilliant';
  else if(c==='best'&&wBefore<97&&R.E2[i-1]!=null&&wBefore-winPct(sg*R.E2[i-1])>=15&&!isRecapture(i))c='great';
  R.cls[i]=c;
}
/* material the mover gives up if the opponent grabs everything they can (captures only) */
const MV={p:1,n:3,b:3,r:5,q:9,k:0};
function matOf(b,side){let x=0;for(const p of b)if(p){const v=MV[p.toLowerCase()];x+=colorOf(p)===side?v:-v}return x}
function qsMat(s,a,b,d){const sp=matOf(s.b,s.t);if(sp>=b)return sp;if(sp>a)a=sp;if(d>=6)return a;
  for(const m of legal(s).filter(m=>m.x).sort((x,y)=>MV[y.x.toLowerCase()]-MV[x.x.toLowerCase()])){const v=-qsMat(make(s,m),-b,-a,d+1);if(v>=b)return v;if(v>a)a=v}return a}
function sacrificed(i){const before=posAt(i-1),after=posAt(i),mover=before.t;if(!legal(after).length)return 0;
  return matOf(before.b,mover)-(-qsMat(after,-99,99,0))}
function isRecapture(i){if(i<2)return false;const m=G.hist[i-1].m,prev=G.hist[i-2].m;return!!m.x&&!!prev.x&&m.t===prev.t}
function liveAnalyze(){
  if(!(G.mode==='local'&&G.liveAna&&!R.on&&!G.over))return;
  const k=posKey(G.s);if(L.key===k)return;
  L.key=k;L.e=L.best=null;SF.cancelAll('live');const s=G.s;
  const upd=res=>{if(res&&L.key===k){L.e=toE(res,s.t);L.best=res.best;drawAna()}};
  SF.run(toFEN(s),'depth 16',upd,'live').then(upd);
}
function sqOf(u){return (8-(+u[1]))*8+(u.charCodeAt(0)-97)}
function drawAna(){
  const on=R.on||(G.mode==='local'&&G.liveAna);$('evbar').classList.toggle('hide',!on);const svg=$('arrows');svg.innerHTML='';if(!on)return;
  const fl=orient();$('evbar').classList.toggle('flip',fl);
  let e=null,arrow=null;
  if(R.on){const v=G.view===null?G.hist.length:G.view;e=R.E[v]??null;const c=R.cls[v];if(v>0&&R.B[v-1]&&c&&!['best','forced','brilliant','great'].includes(c))arrow=R.B[v-1]}
  else{e=L.e;if(isLive()&&!G.over)arrow=L.best}
  const pct=e==null?50:winPct(e);$('evW').style.height=pct+'%';const t=$('evT');t.textContent=fmtE(e).replace('+','');t.classList.toggle('blk',e!=null&&e<0);
  if(!arrow||arrow.length<4)return;
  const ctr=i=>{const r=i>>3,c=i&7;return[(fl?7-c:c)+.5,(fl?7-r:r)+.5]};
  const[a,b]=[ctr(sqOf(arrow)),ctr(sqOf(arrow.slice(2)))],dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy),x2=b[0]-dx/d*.32,y2=b[1]-dy/d*.32;
  svg.innerHTML=`<defs><marker id="ah" viewBox="0 0 4 4" refX="1.2" refY="2" markerWidth="3" markerHeight="3" orient="auto"><path d="M0,0 L4,2 L0,4z" fill="#3fc99a" stroke="none"/></marker></defs><line x1="${a[0]}" y1="${a[1]}" x2="${x2}" y2="${y2}" stroke="#3fc99a" stroke-opacity=".85" stroke-width=".17" stroke-linecap="round" marker-end="url(#ah)"/>`;
}
function renderReview(){
  const on=R.on&&G.hist.length;$('rev').classList.toggle('hide',!on);
  $('revB').classList.toggle('hide',!(G.over&&!R.on&&G.hist.length));
  if(!on)return;
  const n=G.hist.length,got=R.E.length;
  $('revProg').textContent=R.fail?'Analysis couldn’t load':R.done?'Stockfish 19':'Analyzing… '+Math.max(0,got-1)+'/'+n;
  for(const side of['w','b']){const a=[];for(let i=1;i<=n;i++)if(R.acc[i]!=null&&posAt(i-1).t===side)a.push(R.acc[i]);$(side==='w'?'accW':'accB').textContent=R.done&&a.length?(a.reduce((x,y)=>x+y,0)/a.length).toFixed(1):'–'}
  const v=G.view===null?n:G.view;
  let pts=[];for(let i=0;i<got;i++)if(R.E[i]!=null)pts.push([i/Math.max(1,n)*300,64*(1-winPct(R.E[i])/100)]);
  let g='<line x1="0" y1="32" x2="300" y2="32" stroke="#ffffff33" stroke-width="1"/>';
  if(pts.length>1)g+=`<path d="M0,64 L${pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' L')} L${pts[pts.length-1][0].toFixed(1)},64 Z" fill="#f4ece6" stroke="none"/>`;
  for(let i=1;i<=n;i++){const c=R.cls[i];if(c==='mistake'||c==='blunder'||c==='inaccuracy'||c==='brilliant'||c==='great'){const x=i/n*300;g+=`<line x1="${x}" y1="0" x2="${x}" y2="64" stroke="${CLS[c][2]}" stroke-width="2" stroke-opacity=".8"/>`}}
  g+=`<line x1="${v/Math.max(1,n)*300}" y1="0" x2="${v/Math.max(1,n)*300}" y2="64" stroke="#5fe0b5" stroke-width="2"/>`;
  $('graph').innerHTML=g;
  let note='';
  if(v===0)note='Starting position.';
  else if(R.cls[v]){const h=G.hist[v-1],c=CLS[R.cls[v]];note=`${h.san} is ${{brilliant:'brilliant — a sacrifice that works',great:'a great move — the only move that works here',best:'the best move',excellent:'an excellent move',good:'a good move',inaccuracy:'an inaccuracy',mistake:'a mistake',blunder:'a blunder',forced:'the only legal move'}[R.cls[v]]}.`;if(!['best','forced','brilliant','great'].includes(R.cls[v])&&R.B[v-1]){const s=posAt(v-1),m=fromUci(s,R.B[v-1]);if(m)note+=' Best was '+san(s,m,legal(s))+'.'}note+=' Eval '+fmtE(R.E[v])+'.'}
  else note='Analyzing this move…';
  $('revNote').textContent=note;
  const cnt=k=>side=>{let x=0;for(let i=1;i<=n;i++)if(R.cls[i]===k&&posAt(i-1).t===side)x++;return x};
  $('ctab').innerHTML='<span></span><b>White</b><b>Black</b>'+['brilliant','great','best','excellent','good','inaccuracy','mistake','blunder'].map(k=>`<span style="color:${CLS[k][2]}">${CLS[k][1]?CLS[k][1]+' ':''}${CLS[k][0]}</span><b>${cnt(k)('w')}</b><b>${cnt(k)('b')}</b>`).join('');
}
$('graph').addEventListener('click',e=>{const r=$('graph').getBoundingClientRect();setView(Math.round((e.clientX-r.left)/r.width*G.hist.length))});
$('bReview').onclick=()=>startReview();
$('revB').onclick=()=>startReview();
$('revClose').onclick=()=>{stopAnalysis();render()};

/* ---------- game state ---------- */
const G={mode:'bot',lvl:2,me:'w',tcv:'0',tc:null,s:startState(),hist:[],keys:[],over:null,sel:-1,flip:false,flipTurn:'w',autoFlip:false,clk:null,think:0,busy:0,pre:[],view:null,started:false,anim:null};
function parseTc(v){if(!v||v==='0')return null;const[a,b]=v.split('+').map(Number);return{base:a*1000,inc:(b||0)*1000}}
function remaining(c){if(!G.clk)return 0;let t=G.clk[c];if(G.clk.run&&!G.over&&G.s.t===c)t-=Date.now()-G.clk.at;return Math.max(0,t)}
function fmt(ms){if(ms<10000&&ms>0)return(ms/1000).toFixed(1);const s=Math.ceil(ms/1000),m=Math.floor(s/60);return m+':'+String(s%60).padStart(2,'0')}
function resetBoard(){cancelThink();G.s=startState();G.hist=[];G.keys=[posKey(G.s)];G.over=null;G.sel=-1;G.pre=[];G.view=null;G.flipTurn='w';G.resignAsk=G.drawAsk=false;stopAnalysis();G.tc=parseTc(G.tcv);G.clk=G.tc?{w:G.tc.base,b:G.tc.base,run:false,at:0}:null;hide('banner');hide('promo')}
const hide=id=>$(id).classList.add('hide'),show=id=>$(id).classList.remove('hide');

function startGame(mode){
  if(G.mode==='online'&&mode!=='online')Online.leave();
  G.mode=mode;G.flip=false;
  if(mode==='bot'){G.lvl=S.lvl;G.tcv=S.botTc;resetBoard();G.me=S.botSide==='r'?(rnd(2)?'w':'b'):S.botSide}
  else{G.tcv=S.localTc;G.autoFlip=S.autoFlip;G.liveAna=S.liveAna;resetBoard();G.me='w';if(G.liveAna)SF.init()}
  G.started=true;save();go('game');render();Sfx.play('start');maybeBot();
}
function clockMove(side){if(!G.clk)return;const now=Date.now();if(G.clk.run)G.clk[side]=Math.max(0,G.clk[side]-(now-G.clk.at))+G.tc.inc;G.clk.run=true;G.clk.at=now}
function doMove(m,src){
  const s=G.s,sn=san(s,m,legal(s));
  clockMove(s.t);
  G.s=make(s,m);G.hist.push({m,san:sn,prev:s,after:G.s});G.keys.push(posKey(G.s));G.sel=-1;G.view=null;G.drawAsk=false;
  G.anim=S.anim&&src!=='drag'?{f:m.f,t:m.t}:null;
  Sfx.play(m.fl==='k'||m.fl==='q'?'castle':m.x?'capture':'move');
  if(inCheck(G.s)&&legal(G.s).length)setTimeout(()=>Sfx.play('check'),70);
  checkEnd();render();save();
  if(G.mode==='local'&&G.autoFlip&&!G.over)setTimeout(()=>{G.flipTurn=G.s.t;render()},450);
  if(G.mode==='online'&&src!=='net')Online.push();
  if(!G.over)maybeBot();
  if(!G.over&&G.mode!=='local'&&G.s.t===G.me&&G.pre.length)setTimeout(runPre,40);
}
function checkEnd(){
  const s=G.s,ms=legal(s);
  if(!ms.length)return inCheck(s)?endGame(other(s.t),'by checkmate'):endGame('d','by stalemate');
  if(s.h>=100)return endGame('d','by the 50-move rule');
  const k=G.keys[G.keys.length-1];if(G.keys.filter(x=>x===k).length>=3)return endGame('d','by threefold repetition');
  if(insufficient(s.b))return endGame('d','— not enough pieces left to checkmate');
}
function endGame(w,why){
  if(G.over)return;
  if(G.clk&&G.clk.run){G.clk[G.s.t]=remaining(G.s.t);G.clk.run=false}
  G.over={w,why};G.pre=[];cancelThink();
  const t=w==='d'?'Draw':G.mode==='local'?(w==='w'?'White':'Black')+' wins!':w===G.me?'You win!':'You lost';
  let extra='';
  if(G.mode==='bot'&&G.hist.length>=2){
    if(w===G.me&&!beaten.includes(G.lvl)){beaten.push(G.lvl);store.set('beaten',beaten)}
    const ex=1/(1+Math.pow(10,(BOTS[G.lvl].elo-myElo)/400)),sc=w==='d'?.5:w===G.me?1:0,d=Math.round(32*(sc-ex));
    myElo=Math.max(100,myElo+d);store.set('elo',myElo);eloUI();renderBots();extra=' · Your rating: '+myElo+' ('+(d>=0?'+':'')+d+')';
  }
  $('bTitle').textContent=t;$('bSub').textContent=(w==='d'?'Draw '+why:(w==='w'?'White':'Black')+' won '+why)+extra;
  $('bAgain').textContent=G.mode==='online'?'Rematch':'Play again';
  show('banner');save();
  setTimeout(()=>Sfx.play(w==='d'?'draw':(G.mode==='local'||w===G.me)?'win':'lose'),250);
}
function cancelThink(){G.think++;G.busy=0}
function maybeBot(){
  if(G.mode!=='bot'||G.over||G.s.t===G.me||G.busy)return;
  const id=++G.think;G.busy=id;render();
  let ms=2500;if(G.clk)ms=Math.max(150,Math.min(2500,remaining(G.s.t)/30));
  const lvl=G.lvl+1,t0=Date.now(),minDelay=lvl<5?450:150;
  askEngine(G.s,lvl,ms,mv=>{setTimeout(()=>{if(id!==G.think||G.over)return;G.busy=0;const m=mv&&fromUci(G.s,mv);if(m)doMove(m,'bot');else render()},Math.max(0,minDelay-(Date.now()-t0)))});
}
const isLive=()=>G.view===null;
function myTurn(){return isLive()&&!G.over&&!G.busy&&(G.mode==='local'||G.s.t===G.me)&&(G.mode!=='online'||Online.live())}

/* ---------- premoves ---------- */
function canPre(){return isLive()&&!G.over&&!!G.me&&G.s.t!==G.me&&(G.mode==='bot'||(G.mode==='online'&&Online.live()))}
function vBoard(){
  const b=G.s.b.slice();
  for(const p of G.pre){const pc=b[p.f];if(!pc)continue;b[p.t]=pc;b[p.f]='';
    if(pc==='P'&&p.t<8)b[p.t]='Q';if(pc==='p'&&p.t>=56)b[p.t]='q';
    if((pc==='K'||pc==='k')&&Math.abs(p.t-p.f)===2){if(p.t>p.f){b[p.t-1]=b[p.t+1];b[p.t+1]=''}else{b[p.t+1]=b[p.t-2];b[p.t-2]=''}}}
  return b;
}
function preTargets(b,i){
  const p=b[i];if(!p||colorOf(p)!==G.me)return[];
  const r=i>>3,c=i&7,k=p.toLowerCase(),out=[],own=j=>colorOf(b[j])===G.me;
  const add=(rr,cc)=>{if(rr>=0&&rr<8&&cc>=0&&cc<8&&!own(rr*8+cc))out.push(rr*8+cc)};
  if(k==='p'){const d=G.me==='w'?-1:1;add(r+d,c);if(r===(G.me==='w'?6:1))add(r+2*d,c);add(r+d,c-1);add(r+d,c+1)}
  else if(k==='n')ND.forEach(([a,e])=>add(r+a,c+e));
  else if(k==='k'){KD.forEach(([a,e])=>add(r+a,c+e));const home=G.me==='w'?60:4,cr=G.s.c;
    if(i===home&&!G.pre.some(x=>x.f===home)){if(G.me==='w'?cr.K:cr.k)out.push(home+2);if(G.me==='w'?cr.Q:cr.q)out.push(home-2)}}
  else for(const[a,e]of k==='b'?BD:k==='r'?RD:BD.concat(RD)){let rr=r+a,cc=c+e;while(rr>=0&&rr<8&&cc>=0&&cc<8&&!own(rr*8+cc)){out.push(rr*8+cc);rr+=a;cc+=e}}
  return out;
}
function addPre(f,t){G.pre.push({f,t});G.sel=-1;Sfx.play('pre');render()}
function clearPre(){if(!G.pre.length&&G.sel<0)return;if(G.pre.length)Sfx.play('cancel');G.pre=[];G.sel=-1;render()}
function runPre(){
  if(!G.pre.length||G.over||G.s.t!==G.me||G.busy)return;
  const p=G.pre.shift(),m=legal(G.s).filter(x=>x.f===p.f&&x.t===p.t).find(x=>!x.pr||x.pr.toLowerCase()==='q');
  if(m)doMove(m,'me');else{G.pre=[];Sfx.play('cancel');render();$('status').textContent='A premove wasn’t legal anymore, so your queue was cleared.'}
}
function attempt(f,t,src){
  if(myTurn())return tryMove(f,t,src);
  if(canPre()&&preTargets(vBoard(),f).includes(t)){addPre(f,t);return true}
  return false;
}
function tryMove(f,t,src){
  const c=legal(G.s).filter(m=>m.f===f&&m.t===t);if(!c.length)return false;
  if(c.length>1){
    const col=G.s.t;
    $('promoBtns').innerHTML='qrbn'.split('').map(k=>`<button data-k="${k}" aria-label="${PN[k]}"><span class="pc ${col}${k.toUpperCase()}"></span></button>`).join('');
    show('promo');
    $('promoBtns').onclick=e=>{const b=e.target.closest('button');if(!b)return;hide('promo');const m=c.find(x=>x.pr.toLowerCase()===b.dataset.k);if(m&&myTurn())doMove(m,src)};
    return true;
  }
  doMove(c[0],src);return true;
}

/* ---------- rendering ---------- */
function orient(){let f=G.flip;if(G.mode==='local'){if(G.autoFlip&&G.flipTurn==='b')f=!f}else if(G.me==='b')f=!f;return f}
function dispState(){return G.view===null?G.s:G.view===0?G.hist[0].prev:G.hist[G.view-1].after}
function capsFor(side,b){
  const start={q:1,r:2,b:2,n:2,p:8},cnt={q:0,r:0,b:0,n:0,p:0},opp=other(side);
  for(const p of b)if(p&&colorOf(p)===opp&&p.toLowerCase()!=='k')cnt[p.toLowerCase()]++;
  let out='';for(const k of'qrbnp'){for(let i=0;i<Math.max(0,start[k]-cnt[k]);i++)out+=`<span class="pc ${opp}${k.toUpperCase()}"></span>`}
  let sc=0;for(const p of b){if(!p)continue;const v={p:1,n:3,b:3,r:5,q:9,k:0}[p.toLowerCase()];sc+=colorOf(p)===side?v:-v}
  return out+(sc>0?`<em>+${sc}</em>`:'');
}
function render(){
  if(!G.started)return;
  const live=isLive(),ds=dispState(),fl=orient();
  const last=live?(G.hist.length?G.hist[G.hist.length-1].m:null):(G.view>0?G.hist[G.view-1].m:null);
  const preMode=live&&canPre(),vb=live&&G.pre.length?vBoard():ds.b;
  const tg=(!live||G.sel<0||!S.dots&&!preMode)?[]:preMode?preTargets(vb,G.sel).map(t=>({t})):legal(ds).filter(m=>m.f===G.sel);
  const preSq=new Set();if(live)G.pre.forEach(p=>{preSq.add(p.f);preSq.add(p.t)});
  const chk=inCheck(ds)?kingSq(ds.b,ds.t):-1;
  let h='';
  for(let k=0;k<64;k++){
    const i=fl?63-k:k,r=i>>3,c=i&7,p=vb[i],cls=['sq',((r+c)&1)?'d':'l'];
    if(last&&(i===last.f||i===last.t))cls.push('last');
    if(preSq.has(i))cls.push('pre');if(live&&i===G.sel)cls.push('sel');if(i===chk)cls.push('chk');
    const t=tg.find(m=>m.t===i);if(t)cls.push(p||t.fl==='e'?'cap':'tgt');
    const bottom=fl?r===0:r===7,left=fl?c===7:c===0;
    h+=`<div class="${cls.join(' ')}" data-sq="${i}" role="gridcell" aria-label="${sqName(i)}${p?' '+(colorOf(p)==='w'?'white ':'black ')+PN[p.toLowerCase()]:''}">${p?`<span class="pc ${pcls(p)}"></span>`:''}${S.coords&&left?`<i class="rk">${8-r}</i>`:''}${S.coords&&bottom?`<i class="fl">${FILES[c]}</i>`:''}</div>`;
  }
  const board=$('board');board.innerHTML=h;
  if(G.anim&&live){
    const a=G.anim,toEl=board.querySelector(`[data-sq="${a.t}"] .pc`),fromSq=board.querySelector(`[data-sq="${a.f}"]`);
    if(toEl&&fromSq){const A=fromSq.getBoundingClientRect(),B=toEl.parentElement.getBoundingClientRect();toEl.style.transform=`translate(${A.left-B.left}px,${A.top-B.top}px)`;toEl.style.zIndex=4;
      requestAnimationFrame(()=>requestAnimationFrame(()=>{toEl.style.transition='transform .16s ease-out';toEl.style.transform=''}))}
  }
  G.anim=null;
  // players
  const bottomSide=fl?'b':'w',bot=BOTS[G.lvl];
  const info=side=>{
    if(G.mode==='bot')return side===G.me?{n:'You',e:myElo,g:'wK',c:'#efd9b4'}:{n:bot.n,e:bot.elo,g:bot.g,c:bot.c};
    if(G.mode==='online')return side===G.me?{n:(S.nick||'You')+' (you)',g:side+'K',c:'#efd9b4'}:{n:(Online.opp&&String(Online.opp.nm||'').slice(0,16))||'Friend',g:side+'K',c:'#9ec5ff'};
    return{n:side==='w'?'White':'Black',g:side+'K',c:'#efd9b4'};
  };
  for(const[pos,side]of[['top',other(bottomSide)],['bot',bottomSide]]){
    const I=info(side),av=$(pos+'Av');av.style.background=I.c;av.firstChild.className='pc '+I.g;
    $(pos+'Name').textContent=I.n+(I.e?' ('+I.e+')':'');
    $(pos+'Cap').innerHTML=capsFor(side,ds.b);
    const ck=$(pos+'Clk');ck.classList.toggle('hide',!G.clk);ck.dataset.side=side;
  }
  drawClocks();
  // panel
  $('gTitle').textContent=G.mode==='bot'?'vs '+bot.n:G.mode==='local'?'Pass & play':'Online game';
  $('gSub').textContent=(G.mode==='bot'?bot.elo+' Elo · ':G.mode==='online'&&Online.code?'Code '+Online.code.toUpperCase()+' · ':'')+tcLabel(G.tcv)+(G.mode==='local'&&G.autoFlip?' · auto-flip':'');
  let mh='';const cur=G.view===null?G.hist.length:G.view;
  for(let i=0;i<G.hist.length;i+=2){mh+=`<span class="n">${i/2+1}.</span><button data-p="${i+1}"${i+1===cur?' class="now"':''}>${esc(G.hist[i].san)}${badge(i+1)}</button>${G.hist[i+1]?`<button data-p="${i+2}"${i+2===cur?' class="now"':''}>${esc(G.hist[i+1].san)}${badge(i+2)}</button>`:'<span></span>'}`}
  const mv=$('moves');mv.innerHTML=mh||'<span class="empty">Moves will show up here.</span>';
  const nowB=mv.querySelector('.now');if(nowB&&live)mv.scrollTop=mv.scrollHeight;else if(nowB)nowB.scrollIntoView({block:'nearest'});
  let st='';
  if(!live)st=R.on?'Move '+G.view+' of '+G.hist.length+'. Use the arrows or click the graph.':'Reviewing move '+G.view+' of '+G.hist.length+'. Press ▶| to go back to the game.';
  else if(G.over)st=(G.over.w==='d'?'Game drawn':'Game over')+(R.on?'':' — try Game review to see your best and worst moves.');
  else if(G.pre.length)st=G.pre.length+' premove'+(G.pre.length>1?'s':'')+' queued. Tap an empty square or right-click to cancel.';
  else if(G.mode==='online'&&!Online.live())st='Waiting for your friend…';
  else if(G.busy)st=bot.n+' is thinking… (you can premove)';
  else{const lt=G.mode==='local'?(G.s.t==='w'?'White to move':'Black to move'):(G.s.t===G.me?'Your move':'Their move');st=lt+(inCheck(G.s)?' — check!':'')}
  $('status').textContent=st;
  $('nFirst').disabled=$('nPrev').disabled=cur===0;$('nNext').disabled=$('nLast').disabled=live;
  $('undo').disabled=G.mode==='online'||!G.hist.length;
  $('resign').disabled=!!G.over||(G.mode==='online'&&!Online.live())||(!G.hist.length&&G.mode!=='online');
  $('drawB').disabled=!!G.over||(G.mode==='online'&&!Online.live());
  const offer=G.mode==='online'&&Online.opp&&Online.opp.dr===G.hist.length+1&&Online.dr!==G.hist.length+1;
  $('drawB').textContent=offer?'Accept draw':G.drawAsk?'Sure?':'Draw';
  $('resign').textContent=G.resignAsk?'Sure?':'Resign';
  Online.overlay();
  $('navGame').classList.remove('hide');
  renderReview();liveAnalyze();drawAna();
}
function badge(p){const c=R.on&&R.cls[p];if(!c||!CLS[c][1])return'';return`<sup style="color:${CLS[c][2]}">${CLS[c][1]}</sup>`}
function drawClocks(){
  if(!G.clk)return;
  for(const pos of['top','bot']){const ck=$(pos+'Clk'),side=ck.dataset.side,r=remaining(side);ck.textContent=fmt(r);
    const on=G.clk.run&&!G.over&&G.s.t===side;ck.classList.toggle('on',on&&r>=10000);ck.classList.toggle('low',r<10000&&(on||r===0))}
}
let lastTick=-1;
setInterval(()=>{
  if(!G.started||!G.clk||G.over||!G.clk.run)return;
  const t=G.s.t;
  if(G.mode==='local'||t===G.me){const sec=Math.ceil(remaining(t)/1000);if(sec<=10&&sec>0&&sec!==lastTick){lastTick=sec;Sfx.play('tick')}}
  if(remaining(t)<=0){G.clk[t]=0;if(G.mode!=='online'||t===G.me){endGame(other(t),'on time');if(G.mode==='online'){Online.res='flag';Online.push()}render()}}
  drawClocks();
},100);

/* ---------- game controls ---------- */
$('moves').addEventListener('click',e=>{const b=e.target.closest('button[data-p]');if(!b)return;setView(+b.dataset.p)});
function setView(p){p=Math.max(0,Math.min(G.hist.length,p));G.view=p>=G.hist.length?null:p;G.sel=-1;render()}
$('nFirst').onclick=()=>setView(0);
$('nPrev').onclick=()=>setView((G.view===null?G.hist.length:G.view)-1);
$('nNext').onclick=()=>setView((G.view===null?G.hist.length:G.view)+1);
$('nLast').onclick=()=>setView(G.hist.length);
addEventListener('keydown',e=>{if(document.body.dataset.view!=='game'||e.target.closest('input'))return;if(e.key==='ArrowLeft'){e.preventDefault();$('nPrev').click()}else if(e.key==='ArrowRight'){e.preventDefault();$('nNext').click()}});
$('flipB').onclick=()=>{G.flip=!G.flip;render()};
$('undo').onclick=()=>{
  if(G.mode==='online'||!G.hist.length)return;
  cancelThink();stopAnalysis();G.pre=[];G.view=null;const n=G.mode==='bot'&&G.s.t===G.me&&G.hist.length>1?2:1;
  for(let i=0;i<n&&G.hist.length;i++){G.s=G.hist.pop().prev;G.keys.pop()}
  G.over=null;G.sel=-1;G.flipTurn=G.s.t;if(G.clk)G.clk.at=Date.now();hide('banner');hide('promo');render();save();maybeBot();
};
$('resign').onclick=()=>{
  if(G.over)return;
  if(!G.resignAsk){G.resignAsk=true;render();setTimeout(()=>{G.resignAsk=false;render()},3000);return}
  G.resignAsk=false;
  if(G.mode==='local')endGame(other(G.s.t),'— '+(G.s.t==='w'?'White':'Black')+' resigned');
  else if(G.mode==='bot')endGame(other(G.me),'— you resigned');
  else{Online.res='resign';Online.push();endGame(other(G.me),'— you resigned')}
  render();
};
$('drawB').onclick=()=>{
  if(G.over)return;
  if(G.mode==='online'){Online.dr=G.hist.length+1;Online.push();Online.check();render();if(!G.over)$('status').textContent='Draw offered. Waiting for your friend…';return}
  if(!G.drawAsk){G.drawAsk=true;render();setTimeout(()=>{G.drawAsk=false;render()},3000);return}
  G.drawAsk=false;
  if(G.mode==='local'){endGame('d','by agreement');return render()}
  const sc=evaluate(G.s.b)*(G.me==='w'?1:-1);
  if(sc>150||(G.hist.length<20&&sc>-50)){endGame('d','— '+BOTS[G.lvl].n+' accepted');render()}
  else{render();$('status').textContent=BOTS[G.lvl].n+' says no thanks. Keep playing!'}
};
const again=()=>{if(G.mode==='online')Online.rematch();else startGame(G.mode)};
$('bAgain').onclick=again;
$('bView').onclick=()=>hide('banner');
const setupOf=()=>G.mode==='bot'?'bots':G.mode==='local'?'local':'online';
$('bNew').onclick=()=>go(setupOf());
$('newG').onclick=()=>go(setupOf());

/* board input: click or drag */
const board=$('board'),ghost=$('ghost');let drag=null;
board.addEventListener('pointerdown',e=>{
  const el=e.target.closest('.sq');if(!el||e.button>0)return;
  if(!isLive()){setView(G.hist.length);return}
  const i=+el.dataset.sq;
  if(G.sel>=0&&G.sel!==i&&attempt(G.sel,i,'click'))return;
  const vb=canPre()?vBoard():G.s.b,p=vb[i];
  const mine=p&&(canPre()?colorOf(p)===G.me:(colorOf(p)===G.s.t&&myTurn()));
  if(mine){G.sel=i;render();drag={i,p,x:e.clientX,y:e.clientY,on:false};try{board.setPointerCapture(e.pointerId)}catch(_){}}
  else if(canPre())clearPre();
  else if(G.sel>=0){G.sel=-1;render()}
});
board.addEventListener('pointermove',e=>{
  if(!drag)return;
  if(!drag.on&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6){
    drag.on=true;ghost.className='ghost pc '+pcls(drag.p);const sz=board.clientWidth/8;ghost.style.width=ghost.style.height=sz+'px';
    const sq=board.querySelector(`[data-sq="${drag.i}"]`);sq&&sq.classList.add('lift');
  }
  if(drag.on)ghost.style.transform=`translate(${e.clientX}px,${e.clientY}px) translate(-50%,-50%)`;
});
function endDrag(e,cancel){
  if(!drag)return;const d=drag;drag=null;ghost.className='ghost pc hide';
  if(!d.on)return;
  if(!cancel){const t=document.elementFromPoint(e.clientX,e.clientY),sq=t&&t.closest&&t.closest('.sq'),j=sq?+sq.dataset.sq:-1;if(j>=0&&j!==d.i&&attempt(d.i,j,'drag'))return}
  render();
}
board.addEventListener('pointerup',e=>endDrag(e,false));
board.addEventListener('pointercancel',e=>endDrag(e,true));
board.addEventListener('contextmenu',e=>{e.preventDefault();clearPre()});

/* ---------- save / restore (bot + pass & play) ---------- */
function save(){
  if(G.mode==='online')return;
  store.set('game',{mode:G.mode,lvl:G.lvl,me:G.me,tcv:G.tcv,autoFlip:G.autoFlip,liveAna:!!G.liveAna,over:!!G.over,mv:G.hist.map(h=>uci(h.m)),clk:G.clk?{w:remaining('w'),b:remaining('b'),run:G.clk.run}:null});
}
function restore(){
  const d=store.get('game',null);if(!d||d.over||(d.mode!=='bot'&&d.mode!=='local'))return;
  G.mode=d.mode;G.lvl=Math.min(4,Math.max(0,d.lvl|0));G.tcv=validTc(d.tcv);G.autoFlip=!!d.autoFlip;G.liveAna=!!d.liveAna;resetBoard();G.me=d.me==='b'?'b':'w';
  for(const u of d.mv||[]){const m=fromUci(G.s,u);if(!m)break;const prev=G.s,sn=san(prev,m,legal(prev));G.s=make(prev,m);G.hist.push({m,san:sn,prev,after:G.s});G.keys.push(posKey(G.s))}
  if(G.clk&&d.clk){G.clk.w=d.clk.w;G.clk.b=d.clk.b;G.clk.run=!!d.clk.run;G.clk.at=Date.now()}
  G.flipTurn=G.s.t;G.started=true;
}

/* ---------- online (PeerJS) ---------- */
const genCode=()=>{const a='abcdefghjkmnpqrstuvwxyz23456789';let c='';for(let i=0;i<5;i++)c+=a[rnd(a.length)];return c};
const Online={peer:null,conn:null,code:'',g:0,host:false,opp:null,res:null,dr:0,rm:0,state:'idle',err:'',
  live(){return!!(this.conn&&this.opp&&G.me&&this.opp.c===other(G.me)&&(this.opp.g|0)===this.g&&this.g>0)},
  lib(){return new Promise((res,rej)=>{if(window.Peer)return res();const s=document.createElement('script');s.src='https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js';s.onload=res;s.onerror=rej;document.head.appendChild(s)})},
  async start(host,code){
    this.leave();
    G.mode='online';G.flip=false;this.host=host;this.code=code;this.res=null;this.dr=0;this.rm=0;this.opp=null;this.g=host?1:0;
    G.tcv=S.onTc;resetBoard();G.me=host?(S.onSide==='r'?(rnd(2)?'w':'b'):S.onSide):null;G.started=true;
    this.state=host?'starting':'joining';go('game');render();
    try{await this.lib()}catch(e){return this.fail('Couldn’t load the online service. Check your internet and try again.')}
    const P=window.Peer;
    try{this.peer=host?new P('cma-'+code):new P()}catch(e){return this.fail('Couldn’t start an online game here.')}
    const peer=this.peer;
    peer.on('open',()=>{if(host){this.state='waiting';render()}else this.attach(peer.connect('cma-'+code,{reliable:true}))});
    peer.on('connection',c=>{if(this.conn){try{this.conn.close()}catch(e){}}this.attach(c)});
    peer.on('error',e=>{const t=e&&e.type;
      if(t==='unavailable-id'&&host)return this.start(true,genCode());
      if(t==='peer-unavailable')return this.fail('No game found with code '+code.toUpperCase()+'. Check the code and try again.');
      if(this.live())return;
      this.fail('Connection problem ('+(t||'unknown')+'). Try again.')});
    peer.on('disconnected',()=>{try{if(!peer.destroyed)peer.reconnect()}catch(e){}});
  },
  attach(c){
    c.on('open',()=>{this.conn=c;this.state='connected';this.push();render()});
    c.on('data',d=>this.recv(d));
    c.on('close',()=>{if(this.conn===c){this.conn=null;this.opp=null;this.state=this.host?'waiting':'lost';render()}});
    c.on('error',()=>{});
  },
  fail(msg){this.leave();this.state='error';this.err=msg;render()},
  leave(){try{this.conn&&this.conn.close()}catch(e){}try{this.peer&&this.peer.destroy()}catch(e){}this.conn=null;this.peer=null;this.opp=null;this.state='idle'},
  push(){if(!this.conn||!this.conn.open)return;try{this.conn.send({app:'cma',c:G.me||null,tc:G.tcv,g:this.g,mv:G.hist.map(h=>uci(h.m)).join(' '),ck:G.clk?[Math.round(remaining('w')),Math.round(remaining('b'))]:null,res:this.res,dr:this.dr,rm:this.rm,nm:(S.nick||'').slice(0,16)})}catch(e){}},
  recv(P){
    if(!P||typeof P!=='object'||P.app!=='cma')return;
    const was=this.live();this.opp=P;
    if(!this.host&&(P.c==='w'||P.c==='b')&&(G.me!==other(P.c)||(P.g|0)!==this.g)){
      G.tcv=validTc(P.tc);resetBoard();G.me=other(P.c);this.g=P.g|0;this.res=null;this.dr=0;this.rm=0;this.push();
    }
    if(P.rm&&P.rm===this.rm&&P.rm>this.g){this.g=P.rm;const nc=other(G.me);resetBoard();G.me=nc;this.res=null;this.dr=0;this.push();Sfx.play('start');render();return}
    if(!this.live()){render();return}
    if(!was)Sfx.play('start');
    const theirs=String(P.mv||'').split(' ').filter(Boolean),mine=G.hist.map(h=>uci(h.m));
    if(theirs.length>mine.length&&mine.every((u,i)=>theirs[i]===u)){
      for(let i=mine.length;i<theirs.length&&!G.over;i++){const m=fromUci(G.s,theirs[i]);if(!m)break;doMove(m,'net')}
      if(Array.isArray(P.ck)&&G.clk&&!G.over){const oc=other(G.me),v=+P.ck[oc==='w'?0:1];if(isFinite(v)&&v>=0)G.clk[oc]=v}
    }
    if(P.res&&!G.over)endGame(G.me,P.res==='flag'?'on time':'— your friend resigned');
    if(P.rm&&P.rm>this.g&&!this.rm&&G.over)$('bSub').textContent='Your friend wants a rematch!';
    this.check();render();
  },
  check(){const P=this.opp;if(!P||G.over)return;if(this.dr&&P.dr===this.dr&&this.dr===G.hist.length+1)endGame('d','by agreement')},
  rematch(){if(!this.conn){go('online');return}this.rm=this.g+1;this.push();$('bSub').textContent='Rematch asked. Waiting for your friend…';if(this.opp&&this.opp.rm===this.rm)this.recv(this.opp)},
  overlay(){
    const on=G.mode==='online'&&!this.live()&&!G.over;$('wait').classList.toggle('hide',!on);if(!on)return;
    const st=this.state,code=this.code.toUpperCase();let t='',s='';
    $('wCode').classList.toggle('hide',!(this.host&&st==='waiting'));$('wCode').textContent=code;
    $('wCopy').classList.toggle('hide',!(this.host&&st==='waiting'));$('wRetry').classList.toggle('hide',!(st==='error'||st==='lost'));
    if(st==='starting'){t='Starting game…'}
    else if(st==='waiting'){t=G.hist.length?'Your friend left':'Waiting for your friend';s=G.hist.length?'They can rejoin with this code:':'Send them this code. They pick Play online → Join a game.'}
    else if(st==='joining'||st==='connected'){t='Connecting…';s='Joining game '+code}
    else if(st==='lost'){t='Connection lost';s='Press Try again to rejoin game '+code+'.'}
    else if(st==='error'){t='Couldn’t connect';s=this.err}
    $('wTitle').textContent=t;$('wSub').textContent=s;
  }
};
$('wCopy').onclick=async()=>{try{await navigator.clipboard.writeText(Online.code.toUpperCase());$('wCopy').textContent='Copied!'}catch(e){$('wCopy').textContent='Copy didn’t work — read it out'}setTimeout(()=>$('wCopy').textContent='Copy code',1800)};
$('wRetry').onclick=()=>Online.start(Online.host,Online.code);
$('wCancel').onclick=()=>{Online.leave();G.started=false;$('navGame').classList.add('hide');go('online')};
$('create').onclick=()=>Online.start(true,genCode());
$('joinB').onclick=()=>{const c=$('joinCode').value.trim().toLowerCase();if(!/^[a-z0-9]{5}$/.test(c)){$('joinErr').textContent='Codes are 5 letters or numbers.';return}$('joinErr').textContent='';Online.start(false,c)};
$('joinCode').addEventListener('keydown',e=>{if(e.key==='Enter')$('joinB').click()});
$('nick').value=S.nick;$('nick').addEventListener('input',()=>{S.nick=$('nick').value.trim();saveS();Online.push()});

/* ---------- setup screens ---------- */
function renderBots(){
  $('botGrid').innerHTML=BOTS.map((b,i)=>`<button class="bot" data-l="${i}" aria-pressed="${i===S.lvl}"><span class="bpic" style="background:${b.c}"><span class="pc ${b.g}"></span>${beaten.includes(i)?'<span class="won">✓ beaten</span>':''}</span><span class="bi"><span class="bn">${esc(b.n)}<em>${b.elo}</em></span><small>${esc(b.d)}</small></span></button>`).join('');
}
$('botGrid').addEventListener('click',e=>{const b=e.target.closest('.bot');if(!b)return;S.lvl=+b.dataset.l;saveS();renderBots()});
function seg(id,key){const el=$(id);const upd=()=>el.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===S[key]));el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;S[key]=b.dataset.v;saveS();upd()});upd()}
function chips(id,key){const el=$(id);el.innerHTML=TCS.map(t=>`<button data-v="${t[0]}">${t[1]}</button>`).join('');seg(id,key)}
seg('botSide','botSide');seg('onSide','onSide');chips('botTc','botTc');chips('localTc','localTc');chips('onTc','onTc');
$('autoFlip').checked=S.autoFlip;$('autoFlip').onchange=()=>{S.autoFlip=$('autoFlip').checked;saveS()};
$('liveAna').checked=S.liveAna;$('liveAna').onchange=()=>{S.liveAna=$('liveAna').checked;saveS()};
$('botStart').onclick=()=>startGame('bot');
$('localStart').onclick=()=>startGame('local');

/* settings */
for(const[id,key]of[['sSound','sound'],['sAnim','anim'],['sDots','dots'],['sCoords','coords']]){$(id).checked=S[key];$(id).onchange=()=>{S[key]=$(id).checked;saveS();if(key==='sound')sndUI();render()}}
$('themes').innerHTML=Object.entries(THEMES).map(([k,c])=>`<button data-t="${k}" aria-label="${k} board" aria-pressed="${S.theme===k}"><i style="background:${c[0]}"></i><i style="background:${c[1]}"></i><i style="background:${c[1]}"></i><i style="background:${c[0]}"></i></button>`).join('');
$('themes').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;S.theme=b.dataset.t;saveS();applyTheme();$('themes').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b))});
$('resetElo').onclick=()=>{if($('resetElo').dataset.sure!=='1'){$('resetElo').dataset.sure='1';$('resetElo').textContent='Tap again to reset';setTimeout(()=>{$('resetElo').dataset.sure='';$('resetElo').textContent='Reset rating and badges'},3000);return}myElo=800;beaten=[];store.set('elo',myElo);store.set('beaten',beaten);eloUI();renderBots();$('resetElo').textContent='Reset done'};

/* ---------- navigation ---------- */
const VIEWS=['home','bots','local','online','game','settings'];
function go(v){if(location.hash==='#'+v)route();else location.hash=v}
function route(){
  let v=location.hash.slice(1);if(!VIEWS.includes(v))v='home';if(v==='game'&&!G.started)v='home';
  VIEWS.forEach(x=>$('v-'+x).classList.toggle('hide',x!==v));
  document.body.dataset.view=v;
  document.querySelectorAll('#nav a').forEach(a=>a.setAttribute('aria-current',a.dataset.v===v?'page':'false'));
  $('navGame').classList.toggle('hide',!G.started);
  $('sb').classList.remove('open');$('scrim').classList.remove('on');
  if(v==='game'){render();maybeBot()}
  if(v==='home'){const on=G.started&&!G.over;$('cont').classList.toggle('hide',!on);if(on)$('contTxt').textContent=(G.mode==='bot'?'vs '+BOTS[G.lvl].n:G.mode==='local'?'Pass & play':'Online game')+' · move '+(Math.floor(G.hist.length/2)+1)}
  window.scrollTo(0,0);
}
addEventListener('hashchange',route);
$('menuB').onclick=()=>{$('sb').classList.add('open');$('scrim').classList.add('on')};
$('scrim').onclick=()=>{$('sb').classList.remove('open');$('scrim').classList.remove('on')};

/* ---------- boot ---------- */
sndUI();eloUI();renderBots();restore();route();
if(G.started&&location.hash==='#game'){render();maybeBot()}
})();
