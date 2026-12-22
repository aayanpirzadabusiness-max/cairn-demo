#include <stdio.h>
#include <stdlib.h>
#include <math.h>
static float *h;static int W,H;
static inline float at(int x,int y){x=x<0?0:x>=W?W-1:x;y=y<0?0:y>=H?H-1:y;return h[y*W+x];}
static float bil(float x,float y){int i=floorf(x),j=floorf(y);float a=x-i,b=y-j;return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b;}
static float hs(int x,int y){unsigned n=x*374761393u+y*668265263u;n=(n^(n>>13))*1274126177u;return ((n^(n>>16))&0xffff)/65535.f;}
static float nz(float x,float y){int i=floorf(x),j=floorf(y);float a=x-i,b=y-j;a=a*a*(3-2*a);b=b*b*(3-2*b);return (hs(i,j)*(1-a)+hs(i+1,j)*a)*(1-b)+(hs(i,j+1)*(1-a)+hs(i+1,j+1)*a)*b;}
static float fb(float x,float y){float s=0,a=.5;for(int k=0;k<5;k++){s+=a*nz(x,y);x*=2.03f;y*=2.03f;a*=.5f;}return s;}
static float ss(float a,float b,float v){v=(v-a)/(b-a);v=v<0?0:v>1?1:v;return v*v*(3-2*v);}
int main(int c,char**v){W=atoi(v[1]);H=atoi(v[2]);size_t N=(size_t)W*H;h=malloc(N*4);float*wide=malloc(N*4);unsigned char*o=malloc(N*4);
 FILE*f=fopen("clean.f32","rb");fread(h,4,N,f);fclose(f);f=fopen("wide.f32","rb");fread(wide,4,N,f);fclose(f);
 const float px=81.7f,ex=2.1f,az=212*M_PI/180,dx=sinf(az),dy=-cosf(az);
 #pragma omp parallel for schedule(dynamic,16)
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){size_t i=(size_t)y*W+x;float e=h[i];unsigned char*p=o+i*4;
  float gx=(at(x+1,y)-at(x-1,y))*ex/(2*px),gy=(at(x,y+1)-at(x,y-1))*ex/(2*px),l=1/sqrtf(gx*gx+gy*gy+1),nx=-gx*l,ny=-gy*l,nzz=l;
  float se=17*M_PI/180,cs=cosf(se),sn=sinf(se);float nd=nx*dx*cs+ny*dy*cs+nzz*sn;nd=nd<0?0:nd;
  float hor=-1;for(float t=1.5;t<150;t*=1.09f){float a=(bil(x+dx*t,y+dy*t)-e)*ex/(t*px);if(a>hor)hor=a;}
  float sh=1-ss(tanf(8*M_PI/180),tanf(17*M_PI/180),hor);
  float ao=1/(1+expf((wide[i]-e)*ex/170.f));ao=.45f+1.0f*ao;
  float slope=sqrtf(gx*gx+gy*gy)/ex,n=fb(x*.021f,y*.021f),m=fb(x*.11f+9,y*.11f);
  float low[3]={58,70,40},wood[3]={26,40,28},moor[3]={86,66,44},rock[3]={92,90,90},snow[3]={214,222,232},col[3];
  float hm=ss(120,360,e+(n-.5f)*260),wd=ss(.50f,.60f,m)*(1-ss(230,420,e)),rk=ss(.30f,.62f,slope)*ss(200,500,e),sw=ss(560,840,e+(n-.5f)*240-slope*260);
  for(int k=0;k<3;k++){float a=low[k]*(1-hm)+moor[k]*hm;a=a*(1-wd*.75f)+wood[k]*wd*.75f;a=a*(1-rk*.7f)+rock[k]*rk*.7f;a=a*(.78f+.44f*m);col[k]=a*(1-sw)+snow[k]*sw;}
  float sun=nd*sh*2.75f,sky=.34f*ao*(.6f+.4f*nzz);float SC[3]={1.30f,.98f,.62f},KC[3]={.58f,.86f,1.34f};
  for(int k=0;k<3;k++){float a=col[k]/255.f*(sun*SC[k]+sky*KC[k]);a=a*(1.f+a*.35f)/(1+a*.55f);a=powf(a,.88f);a=(sun*SC[k]+sky*KC[k])*.5f;p[k]=a>1?255:(unsigned char)(a*255);}
  p[3]=255;}
 f=fopen("light2.rgba","wb");fwrite(o,4,N,f);fclose(f);return 0;}
