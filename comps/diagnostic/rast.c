// orthographic z-buffer: gcc -O3 -march=native -ffast-math -shared -fPIC rast.c -o rast.so
#include <math.h>
#include <stdint.h>
// V: n*3 screen x,y and depth z (bigger = nearer), N: n*3 view-space normals, F: m*3, id: m
void rast(const float*V,const float*N,const int32_t*F,const int32_t*id,int m,int W,int H,int far,float*Z,float*Nx,int32_t*I){
  for(int t=0;t<m;t++){int a=F[t*3],b=F[t*3+1],c=F[t*3+2];
    float x0=V[a*3],y0=V[a*3+1],x1=V[b*3],y1=V[b*3+1],x2=V[c*3],y2=V[c*3+1];
    float A=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0); if(fabsf(A)<1e-9f)continue; float k=1/A;
    int mx=(int)floorf(fminf(x0,fminf(x1,x2))),Mx=(int)ceilf(fmaxf(x0,fmaxf(x1,x2))),my=(int)floorf(fminf(y0,fminf(y1,y2))),My=(int)ceilf(fmaxf(y0,fmaxf(y1,y2)));
    if(mx<0)mx=0;if(my<0)my=0;if(Mx>W-1)Mx=W-1;if(My>H-1)My=H-1;
    for(int y=my;y<=My;y++)for(int x=mx;x<=Mx;x++){float px=x+.5f,py=y+.5f;
      float w0=((x1-px)*(y2-py)-(x2-px)*(y1-py))*k,w1=((x2-px)*(y0-py)-(x0-px)*(y2-py))*k,w2=1-w0-w1;
      if(w0<-1e-5f||w1<-1e-5f||w2<-1e-5f)continue; float z=w0*V[a*3+2]+w1*V[b*3+2]+w2*V[c*3+2]; int64_t i=(int64_t)y*W+x;
      if(far? z<Z[i]:z>Z[i]){Z[i]=z;I[i]=id[t];for(int q=0;q<3;q++)Nx[i*3+q]=w0*N[a*3+q]+w1*N[b*3+q]+w2*N[c*3+q];}}}
}
