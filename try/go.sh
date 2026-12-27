timeout 600 node try/play.cjs | grep -v toNonIndexed
(timeout 1200 node try/sim.cjs duel 16 > /tmp/out/duel.txt 2>&1 &
timeout 1200 node try/sim.cjs final 10 > /tmp/out/final.txt 2>&1 &
timeout 1200 node try/sim.cjs me 5 > /tmp/out/me.txt 2>&1 & wait)
cat /tmp/out/duel.txt /tmp/out/final.txt /tmp/out/me.txt
