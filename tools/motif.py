"""Rasterise a қошқар мүйіз (ram horn) ornament onto pixel grids.
Usage: python motif.py <out_dir>
Writes motifs.json (grids for the page), logo.svg, icon-512.png, icon-192.png."""
import json, math, os, struct, sys, zlib

def spiral(turn_end, r0, r1, cx, cy, steps=400):
    pts = []
    for i in range(steps + 1):
        f = turn_end * i / steps
        r = r0 + (r1 - r0) * (f / turn_end)
        pts.append((cx + r * math.cos(f), cy - r * math.sin(f)))
    return pts

def seg_dist(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    L = dx * dx + dy * dy
    t = 0 if L == 0 else max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / L))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))

def make_shape(turn_end, w, ball):
    left = spiral(turn_end, 0.5, 0.5 - 0.36 * turn_end / (2.25 * math.pi), -0.5, 0.02)
    end = left[-1]
    def inside(x, y):
        ax = -abs(x)  # mirror: test the left half only
        # stem, slightly flared at the base
        hw = 0.075 + 0.2 * max(0.0, (y - 0.55) / 0.25)
        if abs(x) <= hw and -0.6 <= y <= 0.82:
            return True
        # spear tip on top
        if abs(x) + abs(y + 0.66) <= 0.17:
            return True
        # base bar
        if 0.74 <= y <= 0.82 and abs(x) <= 0.36:
            return True
        if math.hypot(ax - end[0], y - end[1]) <= ball:
            return True
        best = min(seg_dist(ax, y, *left[i], *left[i + 1]) for i in range(0, len(left) - 1, 2))
        return best <= w
    return inside

def raster(n, inside, ss=3):
    rows = []
    for j in range(n):
        row = ''
        for i in range(n):
            hits = 0
            for sj in range(ss):
                for si in range(ss):
                    x = -1 + 2 * (i + (si + .5) / ss) / n
                    y = -1 + 2 * (j + (sj + .5) / ss) / n
                    hits += inside(x * 1.02, y * 1.02)
            row += '#' if hits * 2 > ss * ss else '.'
        rows.append(row)
    return rows

def png(path, size, cells, palette):
    n = len(cells); k = size // n
    raw = b''
    for y in range(size):
        raw += b'\x00'
        cy = min(y // k, n - 1)
        for x in range(size):
            raw += bytes(palette[cells[cy][min(x // k, n - 1)]])
    def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0)) \
        + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    open(path, 'wb').write(data)

def main(out):
    logo_motif = raster(32, make_shape(2.25 * math.pi, 0.085, 0.1))
    small = raster(16, make_shape(1.8 * math.pi, 0.11, 0.0))
    # icon: 40x40 cells: stepped red tile, ochre frame, cream ornament
    N = 40
    cells = [['bg'] * N for _ in range(N)]
    def corner_cut(i, j, s=3):
        for (a, b) in ((i, j), (N - 1 - i, j), (i, N - 1 - j), (N - 1 - i, N - 1 - j)):
            pass
        di, dj = min(i, N - 1 - i), min(j, N - 1 - j)
        return di + dj < s
    for j in range(N):
        for i in range(N):
            if corner_cut(i, j): cells[j][i] = 'clear'
            elif min(i, j, N - 1 - i, N - 1 - j) == 2 and not corner_cut(i, j, 6): cells[j][i] = 'frame'
    for j, row in enumerate(logo_motif):
        for i, c in enumerate(row):
            if c == '#': cells[j + 4][i + 4] = 'orn'
    pal = {'clear': (0, 0, 0, 0), 'bg': (181, 55, 31, 255), 'frame': (233, 162, 59, 255), 'orn': (255, 241, 212, 255)}
    png(os.path.join(out, 'icon-512.png'), 520, cells, pal)  # 13px per cell
    png(os.path.join(out, 'icon-192.png'), 200, cells, pal)  # 5px per cell
    hexes = {'bg': '#B5371F', 'frame': '#E9A23B', 'orn': '#FFF1D4'}
    rects = ''.join(f'<rect x="{i}" y="{j}" width="1.02" height="1.02" fill="{hexes[c]}"/>'
                    for j in range(N) for i, c in enumerate(cells[j]) if c != 'clear')
    open(os.path.join(out, 'logo.svg'), 'w', encoding='utf-8').write(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {N} {N}" shape-rendering="crispEdges">'
        f'<title>Оқи бер</title>{rects}</svg>')
    json.dump({'logo': logo_motif, 'small': small}, open(os.path.join(out, 'motifs.json'), 'w'))
    print('\n'.join(logo_motif)); print(); print('\n'.join(small))

main(sys.argv[1])
