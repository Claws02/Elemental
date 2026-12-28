# the same part of the probe on a machine made slow: every picture takes 140 ms
f=$1; python3 - "$f" <<'P'
import sys
p=sys.argv[1]; s=open(p).read(); a="    if (want('ways')) {\n        await ev(() => setup());\n"; assert s.count(a)==1
b=a+"        await ev(() => { const r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => r(t => { const e = performance.now() + 140; while (performance.now() < e); f(t); }); });\n        for (let i = 0; i < 8; i++) { const q = await ev(() => does('fire.tap.split')); console.log('SPLIT', q.shots, q.hit); } process.exit(0);\n"
open(p,'w').write(s.replace(a,b))
P
node -r ./qa/thin.js $f ways | grep -E "SPLIT|rror"
