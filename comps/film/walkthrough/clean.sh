cd /tmp/w/walk; export CLEAN=1 CVT=1 PRE=veryfast CRF=9
for r in "k1 0 700" "k2 700 1400" "k3 1400 2100" "k4 2100 2800" "k5 2800 3400" "k6 3400 3945"; do python3 walk.py part $r >> clean.log 2>&1; done; echo ALLDONE >> clean.log
