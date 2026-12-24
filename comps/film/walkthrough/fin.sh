cd /tmp/w/walk; export CVT=1
( for r in "z1 0 700" "z3 1400 2100" "z5 2800 3400"; do python3 cap.py part $r >> fina.log 2>&1; done; echo ALLDONE >> fina.log ) &
( for r in "z2 700 1400" "z4 2100 2800" "z6 3400 4095"; do python3 cap.py part $r >> finb.log 2>&1; done; echo ALLDONE >> finb.log ) &
wait
