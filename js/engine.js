const FILES='abcdefgh';
const ND=[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
const KD=[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
const BD=[[-1,-1],[-1,1],[1,-1],[1,1]],RD=[[-1,0],[1,0],[0,-1],[0,1]];
const V={p:100,n:320,b:330,r:500,q:900,k:0};
const PST={
p:[0,0,0,0,0,0,0,0,50,50,50,50,50,50,50,50,10,10,20,30,30,20,10,10,5,5,10,25,25,10,5,5,0,0,0,20,20,0,0,0,5,-5,-10,0,0,-10,-5,5,5,10,10,-20,-20,10,10,5,0,0,0,0,0,0,0,0],
n:[-50,-40,-30,-30,-30,-30,-40,-50,-40,-20,0,0,0,0,-20,-40,-30,0,10,15,15,10,0,-30,-30,5,15,20,20,15,5,-30,-30,0,15,20,20,15,0,-30,-30,5,10,15,15,10,5,-30,-40,-20,0,5,5,0,-20,-40,-50,-40,-30,-30,-30,-30,-40,-50],
b:[-20,-10,-10,-10,-10,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,10,10,5,0,-10,-10,5,5,10,10,5,5,-10,-10,0,10,10,10,10,0,-10,-10,10,10,10,10,10,10,-10,-10,5,0,0,0,0,5,-10,-20,-10,-10,-10,-10,-10,-10,-20],
r:[0,0,0,0,0,0,0,0,5,10,10,10,10,10,10,5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,0,0,0,5,5,0,0,0],
q:[-20,-10,-10,-5,-5,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,5,5,5,0,-10,-5,0,5,5,5,5,0,-5,0,0,5,5,5,5,0,-5,-10,5,5,5,5,5,0,-10,-10,0,5,0,0,0,0,-10,-20,-10,-10,-5,-5,-10,-10,-20],
k:[-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-20,-30,-30,-40,-40,-30,-30,-20,-10,-20,-20,-20,-20,-20,-20,-10,20,20,0,0,0,0,20,20,20,30,10,0,0,10,30,20]};
const KE=[];for(let i=0;i<64;i++)KE.push(20-Math.round((Math.abs(3.5-(i>>3))+Math.abs(3.5-(i&7)))*10));
function colorOf(p){return p?(p<'a'?'w':'b'):null}
function sqName(i){return FILES[i&7]+(8-(i>>3))}
function startState(){const b=[],rows=['rnbqkbnr','pppppppp','','','','','PPPPPPPP','RNBQKBNR'];for(const r of rows)for(let c=0;c<8;c++)b.push(r[c]||'');return{b,t:'w',c:{K:1,Q:1,k:1,q:1},ep:-1,h:0,f:1}}
function attacked(b,sq,by){
  const r=sq>>3,c=sq&7,w=by==='w';
  const P=w?'P':'p',Nn=w?'N':'n',K=w?'K':'k',Bb=w?'B':'b',Rr=w?'R':'r',Q=w?'Q':'q';
  const pr=w?r+1:r-1;
  if(pr>=0&&pr<8){if(c>0&&b[pr*8+c-1]===P)return true;if(c<7&&b[pr*8+c+1]===P)return true}
  for(const[dr,dc]of ND){const rr=r+dr,cc=c+dc;if(rr>=0&&rr<8&&cc>=0&&cc<8&&b[rr*8+cc]===Nn)return true}
  for(const[dr,dc]of KD){const rr=r+dr,cc=c+dc;if(rr>=0&&rr<8&&cc>=0&&cc<8&&b[rr*8+cc]===K)return true}
  for(const[dr,dc]of BD){let rr=r+dr,cc=c+dc;while(rr>=0&&rr<8&&cc>=0&&cc<8){const p=b[rr*8+cc];if(p){if(p===Bb||p===Q)return true;break}rr+=dr;cc+=dc}}
  for(const[dr,dc]of RD){let rr=r+dr,cc=c+dc;while(rr>=0&&rr<8&&cc>=0&&cc<8){const p=b[rr*8+cc];if(p){if(p===Rr||p===Q)return true;break}rr+=dr;cc+=dc}}
  return false;
}
function pseudo(s){
  const b=s.b,t=s.t,ms=[],o=t==='w'?'b':'w';
  for(let i=0;i<64;i++){
    const p=b[i];if(!p||colorOf(p)!==t)continue;
    const r=i>>3,c=i&7,k=p.toLowerCase();
    if(k==='p'){
      const d=t==='w'?-1:1,sr=t==='w'?6:1,lr=t==='w'?0:7;
      const add=(to,x,fl)=>{if((to>>3)===lr){for(const q of'qrbn')ms.push({f:i,t:to,p,x,pr:t==='w'?q.toUpperCase():q,fl})}else ms.push({f:i,t:to,p,x,fl})};
      const r1=r+d;
      if(r1>=0&&r1<8){
        const to=r1*8+c;
        if(!b[to]){add(to,'');if(r===sr&&!b[(r+2*d)*8+c])ms.push({f:i,t:(r+2*d)*8+c,p,x:'',fl:'d'})}
        for(const dc of[-1,1]){const cc=c+dc;if(cc<0||cc>7)continue;const t2=r1*8+cc;
          if(b[t2]&&colorOf(b[t2])===o)add(t2,b[t2]);else if(t2===s.ep)add(t2,t==='w'?'p':'P','e')}
      }
    }else if(k==='n'||k==='k'){
      for(const[dr,dc]of k==='n'?ND:KD){const rr=r+dr,cc=c+dc;if(rr<0||rr>7||cc<0||cc>7)continue;const to=rr*8+cc;if(colorOf(b[to])!==t)ms.push({f:i,t:to,p,x:b[to]})}
      if(k==='k'){
        if(t==='w'&&i===60){
          if(s.c.K&&!b[61]&&!b[62]&&b[63]==='R'&&!attacked(b,60,o)&&!attacked(b,61,o)&&!attacked(b,62,o))ms.push({f:60,t:62,p,x:'',fl:'k'});
          if(s.c.Q&&!b[59]&&!b[58]&&!b[57]&&b[56]==='R'&&!attacked(b,60,o)&&!attacked(b,59,o)&&!attacked(b,58,o))ms.push({f:60,t:58,p,x:'',fl:'q'});
        }
        if(t==='b'&&i===4){
          if(s.c.k&&!b[5]&&!b[6]&&b[7]==='r'&&!attacked(b,4,o)&&!attacked(b,5,o)&&!attacked(b,6,o))ms.push({f:4,t:6,p,x:'',fl:'k'});
          if(s.c.q&&!b[3]&&!b[2]&&!b[1]&&b[0]==='r'&&!attacked(b,4,o)&&!attacked(b,3,o)&&!attacked(b,2,o))ms.push({f:4,t:2,p,x:'',fl:'q'});
        }
      }
    }else{
      const dirs=k==='b'?BD:k==='r'?RD:BD.concat(RD);
      for(const[dr,dc]of dirs){let rr=r+dr,cc=c+dc;while(rr>=0&&rr<8&&cc>=0&&cc<8){const to=rr*8+cc,q=b[to];if(!q)ms.push({f:i,t:to,p,x:''});else{if(colorOf(q)===o)ms.push({f:i,t:to,p,x:q});break}rr+=dr;cc+=dc}}
    }
  }
  return ms;
}
function make(s,m){
  const b=s.b.slice(),t=s.t;
  b[m.t]=m.pr||m.p;b[m.f]='';
  if(m.fl==='e')b[m.t+(t==='w'?8:-8)]='';
  if(m.fl==='k'){b[m.t-1]=b[m.t+1];b[m.t+1]=''}
  if(m.fl==='q'){b[m.t+1]=b[m.t-2];b[m.t-2]=''}
  const c={K:s.c.K,Q:s.c.Q,k:s.c.k,q:s.c.q};
  if(m.p==='K'){c.K=0;c.Q=0}if(m.p==='k'){c.k=0;c.q=0}
  for(const q of[m.f,m.t]){if(q===63)c.K=0;if(q===56)c.Q=0;if(q===7)c.k=0;if(q===0)c.q=0}
  return{b,t:t==='w'?'b':'w',c,ep:m.fl==='d'?(m.f+m.t)/2:-1,h:(m.p==='P'||m.p==='p'||m.x)?0:s.h+1,f:s.f+(t==='b'?1:0)};
}
function kingSq(b,t){return b.indexOf(t==='w'?'K':'k')}
function legal(s){const o=s.t==='w'?'b':'w';return pseudo(s).filter(m=>{const n=make(s,m);return!attacked(n.b,kingSq(n.b,s.t),o)})}
function inCheck(s){return attacked(s.b,kingSq(s.b,s.t),s.t==='w'?'b':'w')}
function uci(m){return sqName(m.f)+sqName(m.t)+(m.pr?m.pr.toLowerCase():'')}
function fromUci(s,u){return legal(s).find(m=>uci(m)===u)||null}
function posKey(s){return s.b.map(p=>p||'.').join('')+s.t+(s.c.K?'K':'')+(s.c.Q?'Q':'')+(s.c.k?'k':'')+(s.c.q?'q':'')+s.ep}
function insufficient(b){const ps=b.filter(p=>p&&p!=='K'&&p!=='k');return!ps.length||(ps.length===1&&'NnBb'.includes(ps[0]))}
function san(s,m,all){
  let t;
  if(m.fl==='k')t='O-O';else if(m.fl==='q')t='O-O-O';else{
    const k=m.p.toUpperCase(),to=sqName(m.t);
    if(k==='P')t=(m.x?FILES[m.f&7]+'x':'')+to+(m.pr?'='+m.pr.toUpperCase():'');
    else{const amb=all.filter(o=>o.p===m.p&&o.t===m.t&&o.f!==m.f);let d='';
      if(amb.length){if(!amb.some(o=>(o.f&7)===(m.f&7)))d=FILES[m.f&7];else if(!amb.some(o=>(o.f>>3)===(m.f>>3)))d=String(8-(m.f>>3));else d=sqName(m.f)}
      t=k+d+(m.x?'x':'')+to}
  }
  const n=make(s,m);if(inCheck(n))t+=legal(n).length?'+':'#';return t;
}
function evaluate(b){
  let mat=0,sc=0;
  for(let i=0;i<64;i++){const p=b[i];if(p&&p!=='K'&&p!=='k'&&p!=='P'&&p!=='p')mat+=V[p.toLowerCase()]}
  const end=mat<=2600;
  for(let i=0;i<64;i++){const p=b[i];if(!p)continue;const k=p.toLowerCase(),w=p!==k,idx=w?i:i^56;
    const v=V[k]+(k==='k'&&end?KE[idx]:PST[k][idx]);sc+=w?v:-v}
  return sc;
}
function evalSide(s){const e=evaluate(s.b);return s.t==='w'?e:-e}
const INF=1e9,STOP={};let NODES=0,DL=Infinity;
function order(ms){return ms.map(m=>[m,(m.x?1000+10*V[m.x.toLowerCase()]-V[m.p.toLowerCase()]:0)+(m.pr?V[m.pr.toLowerCase()]:0)+Math.random()]).sort((a,b)=>b[1]-a[1]).map(a=>a[0])}
function qs(s,a,b,qd){
  if((++NODES&1023)===0&&Date.now()>DL)throw STOP;
  const sp=evalSide(s);if(sp>=b)return sp;if(sp>a)a=sp;if(qd>5)return sp;
  for(const m of order(legal(s).filter(m=>m.x||m.pr))){const v=-qs(make(s,m),-b,-a,qd+1);if(v>=b)return v;if(v>a)a=v}
  return a;
}
function search(s,d,a,b,ply){
  if((++NODES&1023)===0&&Date.now()>DL)throw STOP;
  if(s.h>=100)return 0;
  if(d<=0)return qs(s,a,b,0);
  const ms=legal(s);
  if(!ms.length)return inCheck(s)?-100000+ply:0;
  let best=-INF;
  for(const m of order(ms)){const v=-search(make(s,m),d-1,-b,-a,ply+1);if(v>best)best=v;if(v>a)a=v;if(a>=b)break}
  return best;
}
function think(s,lvl,ms){
  const all=legal(s);if(!all.length)return null;if(all.length===1)return uci(all[0]);
  const pick=a=>a[Math.floor(Math.random()*a.length)];
  if(lvl<=1){const caps=all.filter(m=>m.x);return uci(caps.length&&Math.random()<.5?pick(caps):pick(all))}
  if(lvl===2&&Math.random()<.2)return uci(pick(all));
  NODES=0;
  if(lvl<=3){
    DL=Date.now()+4000;const d=lvl===2?1:2,noise=lvl===2?90:30;let best=all[0],bs=-INF;
    try{for(const m of order(all)){const v=-search(make(s,m),d-1,-INF,INF,1)+(Math.random()*2-1)*noise;if(v>bs){bs=v;best=m}}}catch(e){if(e!==STOP)throw e}
    return uci(best);
  }
  DL=Date.now()+(lvl===4?Math.max(ms,4000):ms);
  const maxD=lvl===4?3:7;let best=order(all)[0];
  for(let d=1;d<=maxD;d++){
    try{let a=-INF,bm=null;const list=[best].concat(order(all.filter(m=>m!==best)));
      for(const m of list){const v=-search(make(s,m),d-1,-INF,-a,1);if(bm===null||v>a){a=v;bm=m}}
      best=bm;if(a>90000)break;
      if(lvl===5&&Date.now()>DL-ms*0.55)break;
    }catch(e){if(e!==STOP)throw e;break}
  }
  return uci(best);
}
