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

await p.evaluate(()=>{ const L=__EL.lab; L.tourney(); L.cup.climb(true); });
const N=+process.argv[2]||16, fast=process.argv[3]==='fast'; if(fast) await p.evaluate(()=>__fast());
for(let n=1;n<=N;n++){ await p.waitForFunction(()=>__EL.lab.cup.board.view==='board',null,{timeout:60000,polling:30}); await p.evaluate(()=>__EL.lab.cup.pick(true)); await p.waitForFunction(()=>__EL.lab.cup.fighting&&!__EL.lab.cup.waiting,null,{timeout:60000,polling:30});
 const r=await p.evaluate(async()=>{ const L=__EL.lab, R=await import('./src/engine/Renderer.js'), later=window.setTimeout, D=Date.now; __EL.vitals.invulnerable=true; let n=0,ms=0; const u=L.update; L.update=function(dt){ const a=D(); n++; const q=u.call(this,dt); ms+=D()-a; return q; }; const t0=D(); let k=0; while(D()-t0<2500) { await new Promise(r=>later(r,16)); k++; } delete L.update; __EL.vitals.invulnerable=false; let kids=0; const sc=(L.g||__EL).scene; sc.traverse(()=>kids++); const i=R.info?.()||{}; return {floor:L.cup.climbing?.floor, updates:n, per:+(ms/n).toFixed(1), ticks:k, kids, hooks:L.cup.hooks.length, info:JSON.stringify(i).slice(0,160), heap:Math.round((performance.memory?.usedJSHeapSize||0)/1e6), hurt:L.hero.hurt.toString().length, dom:document.querySelectorAll('*').length, creatures:(L.g||__EL).creatures.all.length}; });
 console.log(JSON.stringify(r)); await p.evaluate(()=>{ const L=__EL.lab; for(const f of L.fighters) if(!f.hero&&f.alive) f.hurt(9999,'fire',L.hero); }); await p.waitForFunction(()=>!__EL.lab.cup.fighting,null,{timeout:60000,polling:30}); }
await b.close(); })().catch(e=>{console.log(e.stack);process.exit(1)});
