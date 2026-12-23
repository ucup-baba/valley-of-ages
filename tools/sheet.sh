#!/bin/sh
# sheet.sh out.png a.png b.png ... : tiles pictures two across
out=$1; shift; n=$#; i=""; for f in "$@"; do i="$i -i $f"; done
ffmpeg -loglevel error -y $i -filter_complex "$(k=0; for f in "$@"; do printf "[$k]scale=800:-2[s$k];" ; k=$((k+1)); done; k=0; l=""; while [ $k -lt $n ]; do l="$l$( [ $((k%2)) = 0 ] && echo 0 || echo w0 )_$( r=$((k/2)); [ $r = 0 ] && echo 0 || { s="h0"; j=1; while [ $j -lt $r ]; do s="$s+h0"; j=$((j+1)); done; echo $s; } )|"; k=$((k+1)); done; k=0; while [ $k -lt $n ]; do printf "[s$k]"; k=$((k+1)); done; echo "xstack=inputs=$n:layout=${l%|}")" $out
