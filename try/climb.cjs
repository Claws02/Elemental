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

const floors=process.argv[2].split(',').map(Number), N=+process.argv[3], proxy=process.argv[4]||'normal';
await p.evaluate(async([proxy])=>{ const L=__EL.lab, C=await import('./src/data/climb.js'), T=await import('./src/data/training.js'), {CAST}=await import('./src/data/cup.js'), {CUP}=await import('./src/net/Cup.js'); window.tick=()=>new Promise(r=>setTimeout(r,16));
  L.tourney(); const cup=L.cup; __EL.vitals.invulnerable=true; __fast(); const sk=cup._skill; cup._climbed=()=>{}; cup._keepClimb=()=>{};
  window.climbBout=async(floor)=>{ const F=C.floorAt(floor), top=C.CLIMB.cast.findIndex(n=>floor<=n), most=top<0?2:top, least=floor>C.CLIMB.cast[1]?1:0, all=[...Array(14).keys()].filter(i=>i!==11&&+CUP.cast[i]<=most&&+CUP.cast[i]>=least).sort(()=>Math.random()-0.5).slice(0,F.foes), whos=[11,...all], n=whos.length;
    const seats=whos.map((w,i)=>({bot:true,auto:true,who:w,here:true,wins:0,losses:0,place:0,els:['fire','earth','water','air'],look:null,name:''})); seats.push({bot:false,auto:false,here:true,wins:0,losses:0,place:0,els:['fire','earth','water','air'],look:null,name:'You'});
    const bt={id:Math.random()*1e9|0,seats:whos.map((_,i)=>i),out:[],by:[],over:false,won:-1,owner:n,watch:[n],live:true}, S={k:'cup',climb:{floor,hp:100,kind:F.kind},age:0,phase:'fight',stage:0,skill:'normal',rule:F.rule,host:0,bouts:[bt],done:[],seats,you:n};
    cup._skill=(w,b)=>w===11?{...T.SKILL[proxy],like:[6,10],dmg:T.SKILL[proxy].dmg*(F.rule==='glass'?2:1),hp:T.SKILL.normal.hp/(F.rule==='glass'?2:1)}:sk.call(cup,w,b);
    cup._reset(); cup.S=null; cup.local={message(){}}; const bot=cup._bot; cup._bot=function(i,...a){ const f=bot.call(this,i,...a); if(i===0) f.side='seat0'; return f; };
    cup.send=m=>{ if(m.k!=='down'||bt.out.includes(m.seat))return; bt.out.push(m.seat); bt.by.push(m.by); if(m.seat===0||bt.out.length>=n-1){ bt.over=true; bt.won=m.seat===0?1:0; } cup._hear({...S,bouts:[{...bt,out:[...bt.out],by:[...bt.by]}]}); };
    cup._hear(S); let w=0; while(w<200*60&&!bt.over){ await tick(); w++; } const me=L.fighters.find(f=>f.seat===0), r={won:bt.won===0,left:bt.won===0?Math.round(me.hp*100):0,t:Math.round(cup.t),ticks:w,outs:bt.out.join(),ended:cup.ended,fight:cup.fighting,wait:cup.waiting,f:L.fighters.map(f=>[f.seat,f.c?.state,+(f.hp||0).toFixed(2)].join('/')).join(' ')}; delete cup._bot; clearTimeout(cup.T); return r; };
},[proxy]);
for(const f of floors){ const R=[]; for(let i=0;i<N;i++) { const t0=Date.now(), r=await p.evaluate(f=>climbBout(f),f); R.push(r); console.log('  ',f,JSON.stringify(r),((Date.now()-t0)/1000).toFixed(0)+' s real'); } console.log('floor',f,proxy,'won',R.filter(r=>r.won).length+'/'+N,'left',R.map(r=>r.left).join(),'t',R.map(r=>r.t).join()); }
await b.close(); })().catch(e=>{console.log(e.stack);process.exit(1)});
