/* Per ~120 m cell: samples and, for each network (3UK, EE, O2, VF), the median-ish typical RSRP (mean of samples, no-signal counted as -140). */
#include <stdio.h>
#include <stdlib.h>
#define W 0.002
#define Hh 0.001
#define X0 -6.6
#define Y0 56.6
#define NX 1950
#define NY 2150
static int cnt[NX*NY]; static float s[4][NX*NY];
int main(void){
  static char line[1<<16];
  if(!fgets(line,sizeof line,stdin)) return 1;
  int C[4]={8,48,88,128};
  while(fgets(line,sizeof line,stdin)){
    char *p=line; double lat=strtod(p,&p); if(*p!=',') continue; p++; double lon=strtod(p,&p);
    if(lat<56.6||lat>58.75||lon<-6.6||lon>-2.7) continue;
    int col=1, op=0; char *f=p; float v[4]={-140,-140,-140,-140};
    while(*f && op<4){ if(*f==','){ col++; f++;
        if(col==C[op]){ if(*f!=','&&*f!='"'&&!(f[0]=='-'&&(f[1]==','||f[1]=='\n'))&&*f!='\n'&&*f!='\r'){ float x=strtof(f,NULL); if(x<-30&&x>-160) v[op]=x; } op++; }
        continue; }
      f++; }
    int ix=(int)((lon-X0)/W), iy=(int)((lat-Y0)/Hh); if(ix<0||iy<0||ix>=NX||iy>=NY) continue;
    int k=iy*NX+ix; cnt[k]++; for(int o=0;o<4;o++) s[o][k]+=v[o];
  }
  printf("lon,lat,n,three,ee,o2,vf\n");
  for(int iy=0;iy<NY;iy++) for(int ix=0;ix<NX;ix++){ int k=iy*NX+ix; if(!cnt[k]) continue;
    printf("%.4f,%.4f,%d,%.0f,%.0f,%.0f,%.0f\n", X0+(ix+0.5)*W, Y0+(iy+0.5)*Hh, cnt[k], s[0][k]/cnt[k], s[1][k]/cnt[k], s[2][k]/cnt[k], s[3][k]/cnt[k]); }
  return 0;
}
