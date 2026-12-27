const { chromium } = require('playwright');
/** In the page, before the game: once `__fast()` is called, time is counted in frames and frames follow each other at once. */
function clock() {
    const real = performance.now.bind(performance), later = window.setTimeout.bind(window), frame = window.requestAnimationFrame.bind(window), forget = window.clearTimeout.bind(window);
    let now = 0, on = false, frames = [], id = 1e6; const due = [], ch = new MessageChannel();
    performance.now = () => on ? now : real();
    ch.port1.onmessage = () => { now += 1000 / 60; for (const t of due.filter(t => t.at <= now)) { due.splice(due.indexOf(t), 1); t.f(); } const run = frames; frames = []; for (const f of run) f(now); if (due.length || frames.length) ch.port2.postMessage(0); };
    window.requestAnimationFrame = f => { if (!on) return frame(f); frames.push(f); ch.port2.postMessage(0); return ++id; };
    window.setTimeout = (f, ms = 0, ...a) => { if (!on) return later(f, ms, ...a); due.push({ at: now + ms, f: () => f(...a), id: ++id }); return id; };
    window.clearTimeout = i => { const k = due.findIndex(t => t.id === i); if (k >= 0) due.splice(k, 1); else forget(i); };
    window.__fast = () => { now = real(); on = true; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'bufferSubData', 'texSubImage2D']) WebGL2RenderingContext.prototype[k] = () => {}; };
}


(async()=>{ const b=await chromium.launch({args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await (await b.newContext({viewport:{width:500,height:280},hasTouch:true,isMobile:true,deviceScaleFactor:1})).newPage();
p.on('pageerror',e=>console.log('ERR',e.stack.slice(0,600)));
await p.addInitScript(clock); await p.goto('http://127.0.0.1:8140/index.html?scene=training',{waitUntil:'domcontentloaded'}); await p.waitForFunction(()=>window.__EL?.lab&&window.__EL.ready,null,{timeout:90000});
const [kind,N,skill]=[process.argv[2],+process.argv[3],process.argv[4]||'normal'];
await p.evaluate(async([skill])=>{ const L=__EL.lab; window.C=await import('./src/data/cup.js'); window.tick=()=>new Promise(r=>setTimeout(r,16)); window.T=()=>performance.now()/1000;
  await L.tourney?.(); const cup=L.cup; cup.wall; __EL.vitals.invulnerable=true; __fast();
  window.bout=async(whos,me,secs=200)=>{ const n=whos.length, seats=whos.map((w,i)=>({bot:true,auto:true,who:w,here:true,wins:0,losses:me?1:0,place:0,ready:true,els:[],look:null,name:''})); const you=me?0:n;
    if(me) seats[0]={bot:false,auto:false,here:true,wins:0,losses:1,place:0,els:['fire','earth','water','air'],look:null,name:'You'}; else seats.push({bot:false,auto:false,here:true,wins:0,losses:2,place:7,els:['fire','earth','water','air'],look:null,name:'You'});
    const bt={id:Math.random()*1e9|0,seats:whos.map((_,i)=>i),out:[],by:[],over:false,won:-1,owner:you,watch:me?[]:[you],live:true}, S={k:'cup',age:0,phase:'fight',stage:n>2?4:1,skill,host:0,bouts:[bt],done:[],seats,you,token:''};
    cup._reset(); cup.S=null; const outs=[]; cup.local={message(){}}; cup.send=m=>{ if(m.k!=='down'||bt.out.includes(m.seat))return; bt.out.push(m.seat); bt.by.push(m.by); outs.push([+cup.t.toFixed(1),m.seat,m.by]); if(bt.out.length>=n-1){ bt.over=true; bt.won=bt.seats.find(i=>!bt.out.includes(i)); } cup._hear({...S,bouts:[{...bt,out:[...bt.out],by:[...bt.by]}]}); };
    cup._hear(S); const on=Array(n).fill(0).map(()=>[0,0,0,0]); let w=0; const casts={}, cast=L.moves.cast; L.moves.cast=function(by,mv,t,...r){ if(t){ const k=by.seat+'>'+t.seat; casts[k]=(casts[k]||0)+1; } return cast.call(this,by,mv,t,...r); };
    let died=0; const hp=[]; while(w<secs*60&&!bt.over){ await tick(); w++; if(cup.waiting)continue; if(w%30===0) for(let i=0;i<n;i++){ const f=L.fighters.find(f=>f.seat===i); if(!f?.alive)continue; on[i][Math.min(3,L.fighters.filter(q=>q!==f&&!q.hero&&q.alive&&q.c?.foe===f).length)]++; } }
    L.moves.cast=cast; const r={t:+cup.t.toFixed(1),won:bt.won,outs,on,casts}; cup.ended||0; await new Promise(r=>setTimeout(r,200)); clearTimeout(cup.T); return r; };
},[skill]);
const pickN=(k)=>{const a=[...Array(14).keys()].sort(()=>Math.random()-0.5);return a.slice(0,k)}; const rows=[];
for(let i=0;i<N;i++){ const who=kind==='duel'?pickN(2):kind==='equal'?[11,11,11,11]:pickN(4); const r=await p.evaluate(([w,me])=>bout(w,me),[who,kind==='me']); rows.push({who,...r}); console.log(kind,JSON.stringify(who),r.t,'won',r.won,JSON.stringify(r.outs),JSON.stringify(r.on),kind==='me'?JSON.stringify(r.casts):''); }
const l=rows.map(r=>r.t).sort((a,b)=>a-b); console.log('SUM',kind,skill,'median',l[l.length>>1],'min',l[0],'max',l.at(-1),'past ring',rows.filter(r=>r.t>(kind==='duel'?55:45)).length+'/'+N,'by ring',rows.flatMap(r=>r.outs).filter(o=>o[2]<0).length,'wins by place',[0,1,2,3].map(k=>rows.filter(r=>r.won===k).length).join());
await b.close(); })().catch(e=>{console.log(e.stack);process.exit(1)});
