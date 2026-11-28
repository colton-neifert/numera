#!/bin/bash
# Run 335 HOPPER_LOOK shots: freeze one hopper at home and frame it. Usage: bash screenshots/_shot335-hoppers.sh
cd /workspace/numera
export OUT=${OUT:-screenshots/run335/hoppers}
# i = index in REGION_FOES, (hx,hz) home, yaw = facing, cam from the front-left.
mk() { # name i hx hz yaw hop camDist camUp
  local n=$1 i=$2 hx=$3 hz=$4 yaw=$5 hop=$6 cd=$7 cu=$8
  local cx=$(python3 -c "import math;print($hx+math.sin($yaw+0.5)*$cd)") cz=$(python3 -c "import math;print($hz+math.cos($yaw+0.5)*$cd)")
  echo "{\"name\":\"$n\",\"x\":$(python3 -c "print($hx+16)"),\"z\":$hz,\"yaw\":0,\"camX\":$cx,\"camY\":\"g+$cu\",\"camZ\":$cz,\"lx\":$hx,\"ly\":\"g+0.35\",\"lz\":$hz,\"day\":0.25,\"wait\":5000,\"eval\":\"(()=>{const f=window.__regionFoes;const s=f.states[$i];const t=()=>{s.x=$hx;s.z=$hz;s.tx=$hx;s.tz=$hz;s.wait=999;s.yaw=$yaw;s.hop=$hop;s.alive=true;if(window.__hold330)requestAnimationFrame(t)};t();})()\"}"
}
export SHOTS="[$(mk ember 0 -700 700 0.3 0 2.4 0.9),$(mk ember-hop 0 -700 700 1.2 0.9 2.8 0.7),$(mk frost 2 -140 925 0.3 0 2.4 0.9),$(mk marsh 4 -790 -840 0.3 0 2.4 0.9),$(mk dunes 6 925 -440 0.3 0 2.4 0.9),$(mk pine 8 -975 -120 0.3 0 2.4 0.9)]"
node scripts/_shot330.mjs
