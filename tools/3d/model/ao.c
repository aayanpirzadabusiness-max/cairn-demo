// How much open sky each point sees: gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC ao.c -o ao.so -lm
#include <math.h>
#include <stdlib.h>
#include <string.h>
typedef struct { float lo[3], hi[3]; int a, b, n; } Node;
static Node *nd; static int nn; static const float *V; static const int *F; static int *T; static float *C;
static int cmpax; static int cmp(const void *x, const void *y) { float d = C[*(int*)x*3+cmpax] - C[*(int*)y*3+cmpax]; return d < 0 ? -1 : d > 0; }
static int build(int s, int e) { int id = nn++; Node *q = &nd[id]; for (int k = 0; k < 3; k++) { q->lo[k] = 1e9; q->hi[k] = -1e9; }
  for (int i = s; i < e; i++) for (int j = 0; j < 3; j++) for (int k = 0; k < 3; k++) { float v = V[F[T[i]*3+j]*3+k]; if (v < q->lo[k]) q->lo[k] = v; if (v > q->hi[k]) q->hi[k] = v; }
  if (e - s <= 6) { q->a = s; q->n = e - s; return id; } int ax = 0; float w = 0; for (int k = 0; k < 3; k++) { float d = q->hi[k] - q->lo[k]; if (d > w) { w = d; ax = k; } }
  cmpax = ax; qsort(T + s, e - s, 4, cmp); int m = (s + e) / 2; int l = build(s, m), r = build(m, e); nd[id].a = l; nd[id].b = r; nd[id].n = 0; return id; }
static float hit(const float *o, const float *d, float tm) { float inv[3] = {1/d[0], 1/d[1], 1/d[2]}, best = tm; int st[64], sp = 0; st[sp++] = 0;
  while (sp) { Node *q = &nd[st[--sp]]; float t0 = 1e-4f, t1 = best; for (int k = 0; k < 3; k++) { float a = (q->lo[k]-o[k])*inv[k], b = (q->hi[k]-o[k])*inv[k]; if (a > b) { float c = a; a = b; b = c; } if (a > t0) t0 = a; if (b < t1) t1 = b; } if (t0 > t1) continue;
    if (!q->n) { st[sp++] = q->a; st[sp++] = q->b; continue; }
    for (int i = q->a; i < q->a + q->n; i++) { const float *A = V+F[T[i]*3]*3, *B = V+F[T[i]*3+1]*3, *D = V+F[T[i]*3+2]*3; float e1[3], e2[3], p[3], s[3], r[3]; for (int k = 0; k < 3; k++) { e1[k] = B[k]-A[k]; e2[k] = D[k]-A[k]; s[k] = o[k]-A[k]; }
      p[0]=d[1]*e2[2]-d[2]*e2[1]; p[1]=d[2]*e2[0]-d[0]*e2[2]; p[2]=d[0]*e2[1]-d[1]*e2[0]; float det = e1[0]*p[0]+e1[1]*p[1]+e1[2]*p[2]; if (fabsf(det) < 1e-12f) continue; float f = 1/det, u = f*(s[0]*p[0]+s[1]*p[1]+s[2]*p[2]); if (u < 0 || u > 1) continue;
      r[0]=s[1]*e1[2]-s[2]*e1[1]; r[1]=s[2]*e1[0]-s[0]*e1[2]; r[2]=s[0]*e1[1]-s[1]*e1[0]; float v = f*(d[0]*r[0]+d[1]*r[1]+d[2]*r[2]); if (v < 0 || u+v > 1) continue; float t = f*(e2[0]*r[0]+e2[1]*r[1]+e2[2]*r[2]); if (t > 1e-4f && t < best) best = t; } }
  return best; }
void ao(const float *v, const int *f, int nf, const float *p, const float *n, int np, int rays, float reach, float *out) {
  V = v; F = f; T = malloc(nf*4); C = malloc(nf*12); nd = malloc(sizeof(Node)*(2*nf+2)); nn = 0; for (int i = 0; i < nf; i++) { T[i] = i; for (int k = 0; k < 3; k++) C[i*3+k] = (v[f[i*3]*3+k]+v[f[i*3+1]*3+k]+v[f[i*3+2]*3+k])/3; } build(0, nf);
  #pragma omp parallel for schedule(dynamic, 256)
  for (int i = 0; i < np; i++) { const float *N = n+i*3; float a[3], b[3], o[3], s = 0; if (fabsf(N[2]) < .9f) { a[0] = -N[1]; a[1] = N[0]; a[2] = 0; } else { a[0] = 0; a[1] = -N[2]; a[2] = N[1]; } float l = 1/sqrtf(a[0]*a[0]+a[1]*a[1]+a[2]*a[2]+1e-12f); for (int k = 0; k < 3; k++) a[k] *= l;
    b[0]=N[1]*a[2]-N[2]*a[1]; b[1]=N[2]*a[0]-N[0]*a[2]; b[2]=N[0]*a[1]-N[1]*a[0]; for (int k = 0; k < 3; k++) o[k] = p[i*3+k] + N[k]*.004f; float r0 = fmodf(i*.6180339f, 1);
    for (int j = 0; j < rays; j++) { float u = (j+.5f)/rays, t = 6.2831853f*fmodf(j*.6180339f+r0, 1), r = sqrtf(u), z = sqrtf(1-u), d[3]; for (int k = 0; k < 3; k++) d[k] = a[k]*r*cosf(t)+b[k]*r*sinf(t)+N[k]*z+1e-7f; float h = hit(o, d, reach); s += h >= reach ? 1 : .35f*h/reach; } out[i] = s/rays; }
  free(T); free(C); free(nd); }
