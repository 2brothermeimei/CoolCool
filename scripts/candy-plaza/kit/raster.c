/* Nearest-surface rasteriser. tri: n*9 floats (x, y in pixels, depth, larger is nearer).
   Writes the triangle number (or -1) and two barycentric weights per pixel. */
#include <math.h>
void raster(const float *tri, int n, int w, int h, int *id, float *z, float *ba) {
    for (int i = 0; i < w * h; i++) { id[i] = -1; z[i] = -1e30f; }
    for (int t = 0; t < n; t++) {
        const float *p = tri + t * 9;
        float d = (p[3] - p[0]) * (p[7] - p[1]) - (p[6] - p[0]) * (p[4] - p[1]);
        if (fabsf(d) < 1e-9f) continue;
        float lx = fminf(p[0], fminf(p[3], p[6])), hx = fmaxf(p[0], fmaxf(p[3], p[6]));
        float ly = fminf(p[1], fminf(p[4], p[7])), hy = fmaxf(p[1], fmaxf(p[4], p[7]));
        int x0 = (int)fmaxf(0, ceilf(lx - .5f)), x1 = (int)fminf(w - 1, floorf(hx - .5f));
        int y0 = (int)fmaxf(0, ceilf(ly - .5f)), y1 = (int)fminf(h - 1, floorf(hy - .5f));
        for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) {
            float X = x + .5f - p[0], Y = y + .5f - p[1];
            float b = (X * (p[7] - p[1]) - (p[6] - p[0]) * Y) / d, c = ((p[3] - p[0]) * Y - X * (p[4] - p[1])) / d, a = 1 - b - c;
            if (a < -1e-5f || b < -1e-5f || c < -1e-5f) continue;
            float q = a * p[2] + b * p[5] + c * p[8]; int k = y * w + x;
            if (q > z[k]) { z[k] = q; id[k] = t; ba[k * 2] = b; ba[k * 2 + 1] = c; }
        }
    }
}
