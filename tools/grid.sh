#!/bin/sh
# grid.sh out.png columns tileWidth files... : simple contact sheet
out=$1; c=$2; w=$3; shift 3; n=$#; i=""; f=""; l=""; k=0
for p in "$@"; do i="$i -i $p"; f="$f[$k]scale=$w:-2,setsar=1[s$k];"; k=$((k+1)); done
k=0; while [ $k -lt $n ]; do x=$((k%c)); y=$((k/c)); xs=0; j=0; while [ $j -lt $x ]; do xs="$xs+w0"; j=$((j+1)); done; ys=0; j=0; while [ $j -lt $y ]; do ys="$ys+h0"; j=$((j+1)); done; l="$l|$xs"_"$ys"; f="$f[s$k]"; k=$((k+1)); done
ffmpeg -loglevel error -y $i -filter_complex "${f}xstack=inputs=$n:layout=${l#|}:fill=black" $out
