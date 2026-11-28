#!/bin/bash
# Run 334 VOLCANO_LOOK shots. Usage: OUT=screenshots/run334/volcano bash screenshots/_shot334-volcano.sh
cd /workspace/numera
export OUT=${OUT:-screenshots/run334/volcano}
export SHOTS='[
 {"name":"wide","x":-560,"z":600,"yaw":-0.9,"camX":-520,"camY":"g+45","camZ":560,"lx":-900,"ly":150,"lz":870,"wait":9000},
 {"name":"flow","x":-640,"z":700,"yaw":-0.9,"camX":-610,"camY":"g+18","camZ":670,"lx":-780,"ly":"g+30","lz":790},
 {"name":"pool","x":-800,"z":540,"yaw":-0.9,"camX":-790,"camY":"g+10","camZ":520,"lx":-834,"ly":"g+14","lz":580},
 {"name":"mid","x":-770,"z":700,"yaw":-0.9,"camX":-760,"camY":"g+22","camZ":690,"lx":-900,"ly":160,"lz":870},
 {"name":"rim","x":-640,"z":700,"yaw":-0.9,"camX":-820,"camY":220,"camZ":780,"lx":-900,"ly":185,"lz":870}
]'
node scripts/_shot330.mjs
