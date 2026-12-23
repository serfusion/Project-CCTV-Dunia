#!/usr/bin/env python3
"""
tempat-osm.py: jalan, perumahan, mal, pasar, stasiun, tempat wisata, dan simpang di Indonesia untuk pencarian, dari OpenStreetMap,
sekaligus membetulkan kabupaten yang salah di GeoNames (hampir seluruh Tangerang di sana tercatat sebagai Kabupaten Bogor).

  Hasilnya lapisan/pelayan/tempat-id.gz, dibaca src/cctv-dunia/kampung.ts bersama kampung-id.gz (alat/daerah.mjs).

    pip install osmium shapely numpy
    # semua *-latest.osm.pbf dari download.openstreetmap.fr/extracts/asia/indonesia/ di satu folder, dan ID.txt dari GeoNames
    python3 alat/tempat-osm.py baca <folder osm> <folder kerja>        # ±2 menit; provinsi yang sudah ada dilewati
    python3 alat/tempat-osm.py kabupaten <folder kerja> ID.txt         # menulis <folder kerja>/kabupaten.txt
    node alat/daerah.mjs ID.txt <folder kerja>/kabupaten.txt
    python3 alat/tempat-osm.py gabung <folder kerja>

Datanya milik kontributor OpenStreetMap (ODbL, disebut di panel Tentang). Cukup diperbarui sesekali.
"""
import gzip, json, math, os, re, sys, unicodedata
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor

AKAR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
KELUAR = os.path.join(AKAR, 'lapisan/pelayan/tempat-id.gz')
KAMPUNG = os.path.join(AKAR, 'lapisan/pelayan/kampung-id.gz')

SIMPANG = re.compile(r'^(?:simpang|perempatan|pertigaan|prapatan|persimpangan|bundaran|bunderan)\b', re.I)
JALAN = re.compile(r'^(?:jalan|jln?|jl)[\s.]+(?=\S)', re.I)
JALAN_BESAR = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary'}
JALAN_KECIL = {'unclassified', 'residential', 'living_street', 'pedestrian'}

ATURAN = {
    'shop': {'mall': 'm', 'department_store': 'm'},
    'amenity': {'marketplace': 'm', 'bus_station': 't', 'ferry_terminal': 't', 'university': 'g', 'hospital': 'g', 'townhall': 'g'},
    'railway': {'station': 't', 'halt': 't'}, 'aeroway': {'aerodrome': 't'}, 'barrier': {'toll_booth': 't'}, 'harbour': {'yes': 't'},
    'highway': {'motorway_junction': 't', 'services': 't', 'rest_area': 't'}, 'public_transport': {'station': 't'},
    'tourism': dict.fromkeys(['attraction', 'theme_park', 'zoo', 'museum', 'viewpoint', 'aquarium', 'picnic_site', 'camp_site'], 'w'),
    'natural': dict.fromkeys(['beach', 'peak', 'volcano', 'hot_spring', 'cave_entrance', 'bay', 'cape', 'spring'], 'w'),
    'waterway': {'waterfall': 'w', 'dam': 'w'}, 'water': dict.fromkeys(['lake', 'reservoir', 'lagoon'], 'w'),
    'leisure': dict.fromkeys(['park', 'stadium', 'water_park', 'nature_reserve', 'garden', 'golf_course', 'marina', 'resort'], 'w'),
    'historic': dict.fromkeys(['monument', 'memorial', 'castle', 'archaeological_site', 'ruins', 'fort', 'temple', 'palace'], 'w'),
    'place': {**dict.fromkeys(['suburb', 'quarter', 'neighbourhood', 'locality', 'city_block', 'borough', 'town', 'village', 'hamlet'], 'r'), 'island': 'w', 'square': 'w'},
    'landuse': dict.fromkeys(['residential', 'commercial', 'industrial', 'retail'], 'r'),
}


def jenis(t, nama):
    if JALAN.match(nama): return None
    if SIMPANG.match(nama) and ('junction' in t or t.get('highway') in ('traffic_signals', 'crossing', 'motorway_junction') or 'place' in t): return 'x'
    for k, nilai in ATURAN.items():
        v = t.get(k)
        if v in nilai: return nilai[v]
    # Masjid, gereja, pura, dan candi terkenal; bukan ratusan ribu musala kampung.
    if t.get('amenity') == 'place_of_worship' and ('wikidata' in t or 'wikipedia' in t or 'tourism' in t): return 'w'
    return None


def terkenal(t):
    return 1 if 'wikidata' in t or 'wikipedia' in t else 0


def sebutan(t):
    """Nama resminya, lalu nama lain yang dipakai orang."""
    ada = []
    for k in ('name', 'alt_name', 'old_name', 'loc_name', 'short_name', 'name:id'):
        for n in (t.get(k) or '').split(';'):
            n = re.sub(r'\s+', ' ', n).strip()
            if n and n not in ada: ada.append(n)
    return ada


def provinsi(berkas, keluar):
    import osmium
    from osmium.filter import KeyFilter
    pabrik = osmium.geom.WKBFactory()
    from shapely import from_wkb
    hasil, batas = [], []
    for o in osmium.FileProcessor(berkas).with_locations('flex_mem').with_areas(KeyFilter('name')).with_filter(KeyFilter('name')):
        t = o.tags
        if o.is_area():
            if o.from_way() and t.get('boundary') != 'administrative': continue
            if t.get('boundary') == 'administrative':
                if t.get('admin_level') == '5':
                    try: batas.append((t['name'], pabrik.create_multipolygon(o)))
                    except RuntimeError: pass
                continue
            j = jenis(t, t['name'])
            if j:
                try: p = from_wkb(bytes.fromhex(pabrik.create_multipolygon(o))).representative_point()
                except (RuntimeError, ValueError): continue
                hasil += [(j, n, round(p.y, 5), round(p.x, 5), terkenal(t)) for n in sebutan(t)]
        elif o.is_node():
            j = jenis(t, t['name'])
            if j: hasil += [(j, n, round(o.lat, 5), round(o.lon, 5), terkenal(t)) for n in sebutan(t)]
        elif o.is_way():
            hw = t.get('highway')
            titik = [(n.lat, n.lon) for n in o.nodes if n.location.valid()]
            if not titik: continue
            if hw in JALAN_BESAR or hw in JALAN_KECIL:
                kx = math.cos(math.radians(titik[0][0]))
                panjang = sum(math.hypot(a[0] - b[0], (a[1] - b[1]) * kx) for a, b in zip(titik, titik[1:])) * 111.2
                a = titik[len(titik) // 2]
                bobot = panjang if hw in JALAN_BESAR else -panjang
                nama = [n for n in sebutan(t) if JALAN.match(n) or n == t['name']]
                if t.get('junction') == 'roundabout' and SIMPANG.match(t['name']): hasil.append(('x', t['name'], round(a[0], 5), round(a[1], 5), 0))
                else: hasil += [('j', n, round(a[0], 5), round(a[1], 5), round(bobot, 3)) for n in nama]
                continue
            j = jenis(t, t['name'])
            if j:
                isi = titik[:-1] or titik
                hasil += [(j, n, round(sum(p[0] for p in isi) / len(isi), 5), round(sum(p[1] for p in isi) / len(isi), 5), terkenal(t)) for n in sebutan(t)]
    with gzip.open(keluar + '.baru', 'wt', encoding='utf-8', compresslevel=3) as f: json.dump({'hasil': hasil, 'batas': batas}, f)
    os.replace(keluar + '.baru', keluar)
    return f'{os.path.basename(berkas)}: {len(hasil)} butir, {len(batas)} batas'


def bersih(nama):
    """Seperti di daerah.mjs: huruf biasa saja, satu spasi."""
    n = re.sub(r'\s+', ' ', re.sub(r'[^\x20-\x7e]', '', ''.join(c for c in unicodedata.normalize('NFD', nama) if not unicodedata.combining(c)))).strip(' ,.;-')
    return n if re.search(r'[A-Za-z]{2}', n) and 3 <= len(n) <= 56 else ''


def tengah(isi):
    """Letak yang mewakili sekumpulan potongan jalan: di jalannya sendiri, dan di bagian besarnya bila ada."""
    berat = [abs(x[2]) + 0.01 for x in isi]; b = sum(berat)
    ty, tx = sum(x[0] * w for x, w in zip(isi, berat)) / b, sum(x[1] * w for x, w in zip(isi, berat)) / b
    return min(isi, key=lambda x: (x[2] <= 0, (x[0] - ty) ** 2 + (x[1] - tx) ** 2))[:2]


def ruas(isi):
    """Potongan jalan senama di satu kabupaten disatukan bila berdekatan; tiap jalan memberi (panjang, panjang sebagai jalan besar, letak-letaknya)."""
    petak = defaultdict(list)
    for a in isi: petak[int(a[0] * 45), int(a[1] * 45)].append(a)
    while petak:
        k, kumpul = petak.popitem(); antre, isinya = [k], list(kumpul)
        while antre:
            i, j = antre.pop()
            for u in [(x, y) for x in (i - 1, i, i + 1) for y in (j - 1, j, j + 1) if (x, y) in petak]: isinya += petak.pop(u); antre.append(u)
        b = sum(abs(x[2]) for x in isinya)
        # Jalan panjang diwakili beberapa titik, supaya pencariannya mendarat di bagian yang ada kameranya.
        bagian = defaultdict(list)
        lebar = max(max(x[i] for x in isinya) - min(x[i] for x in isinya) for i in (0, 1))
        for x in isinya: bagian[(int(x[0] / 0.035), int(x[1] / 0.035)) if lebar > 0.05 else 0].append(x)
        yield b, sum(max(0, x[2]) for x in isinya), [tengah(x) for x in bagian.values()]


def semua_batas(kerja):
    """Batas tiap kabupaten dan kota: (nama, bentuk yang sudah siap dipakai)."""
    import shapely
    for f in sorted(os.listdir(kerja)):
        if not f.endswith('.json.gz'): continue
        for nama, w in json.load(gzip.open(os.path.join(kerja, f), 'rt', encoding='utf-8'))['batas']:
            g = shapely.make_valid(shapely.simplify(shapely.from_wkb(bytes.fromhex(w)), 0.0004)); shapely.prepare(g)
            yield nama, g


def di_dalam(g, lat, lng, boleh=None):
    """Nomor titik yang ada di dalam satu batas."""
    import numpy as np
    import shapely
    x0, y0, x1, y1 = g.bounds; k = (lng >= x0) & (lng <= x1) & (lat >= y0) & (lat <= y1)
    k = np.nonzero(k if boleh is None else k & boleh)[0]
    return k[shapely.contains_xy(g, lng[k], lat[k])]


def kabupaten(kerja, geonames):
    """Baris GeoNames yang kode kabupatennya tidak sesuai dengan batasnya di OpenStreetMap."""
    import numpy as np
    baris = [c for c in (l.rstrip('\n').split('\t') for l in open(geonames, encoding='utf-8')) if len(c) > 14]
    lat, lng = np.array([float(c[4]) for c in baris]), np.array([float(c[5]) for c in baris])
    kode = [f'{c[10]} {c[11]}' if c[11] else '' for c in baris]; nomor = {k: i for i, k in enumerate(sorted(set(kode)))}; milik = np.array([nomor[k] for k in kode])
    dasar = lambda n: re.sub(r'[^a-z]', '', re.sub(r'\b(?:kabupaten|kab|kota|administrasi|regency|city)\b', '', n.lower()))
    adm = defaultdict(list)
    for c in baris:
        if c[7] == 'ADM2' and c[11]:
            lain = [c[1], *c[3].split(',')]; kota = re.match(r'kota\b', c[1], re.I) is not None
            for n in {dasar(n) for n in lain} - {''}: adm[n].append((f'{c[10]} {c[11]}', kota, float(c[4]), float(c[5])))
    import shapely
    ubah, aneh = {}, []
    for nama, g in semua_batas(kerja):
        k = di_dalam(g, lat, lng)
        if len(k) < 5: continue
        x0, y0, x1, y1 = g.bounds
        calon = [c for c in adm.get(dasar(nama), []) if x0 - 0.3 < c[3] < x1 + 0.3 and y0 - 0.3 < c[2] < y1 + 0.3]
        if len({c[0] for c in calon}) > 1:
            # Kota Bogor atau Kabupaten Bogor: dari namanya, atau dari letak kotanya.
            kota = bool(re.match(r'kota\b', nama, re.I)) or (not re.match(r'kab', nama, re.I) and any(c[1] and shapely.contains_xy(g, c[3], c[2]) for c in calon))
            calon = [c for c in calon if c[1] == kota]
        if len({c[0] for c in calon}) == 1: benar = calon[0][0]
        else:
            isi = milik[k][milik[k] != nomor['']]; suara = np.bincount(isi, minlength=1); benar = sorted(nomor)[int(suara.argmax())]
            if len(isi) < 3 or suara.max() < 0.6 * len(isi): aneh.append(nama); continue
        for i in k:
            if kode[i] != benar and baris[i][7] not in ('ADM1', 'ADM2', 'PPLC', 'PPLA', 'PPLA2'): ubah[baris[i][0]] = benar
    with open(os.path.join(kerja, 'kabupaten.txt'), 'w') as f: f.writelines(f'{i} {k}\n' for i, k in ubah.items())
    salah = sum(bool(kode[i]) for i in range(len(baris)) if baris[i][0] in ubah)
    print(f'{salah} baris salah kabupaten dan {len(ubah) - salah} tanpa kabupaten dibetulkan; tidak dikenali: {", ".join(aneh) or "tidak ada"}')


def gabung(kerja):
    import numpy as np
    import shapely
    b = gzip.open(KAMPUNG).read(); p = b.index(b'\n') + 1; kepala = json.loads(b[:p]); n = kepala['n']; awal = p
    for _ in range(n): p = b.index(b'\n', p) + 1
    namaK = [x.lower() for x in b[awal:p].decode('latin1').split('\n')[:-1]]
    kolom = np.frombuffer(b[p:p + 6 * n], '<u2').reshape(3, n); latK, lngK, indukK = kolom[0] / 1000 - 12, kolom[1] / 1000 + 94, kolom[2].astype(int)
    adaK = defaultdict(list)
    for i, x in enumerate(namaK): adaK[x].append(i)

    butir = set()
    for f in sorted(os.listdir(kerja)):
        if not f.endswith('.json.gz'): continue
        butir.update(('x' if h[0] == 's' else h[0], *h[1:]) for h in json.load(gzip.open(os.path.join(kerja, f), 'rt', encoding='utf-8'))['hasil'])
    butir = sorted(butir); lat = np.array([x[2] for x in butir]); lng = np.array([x[3] for x in butir]); induk = np.full(len(butir), -1)

    # Kabupatennya: batas di OpenStreetMap, dinamai menurut desa-desa di dalamnya supaya sama dengan kampung-id.gz.
    for _, g in semua_batas(kerja):
        k = di_dalam(g, latK, lngK)
        if len(k) < 5: continue
        suara = np.bincount(indukK[k]); milik = int(suara.argmax())
        if suara[milik] >= 0.5 * len(k): induk[di_dalam(g, lat, lng, induk < 0)] = milik
    sisa = np.nonzero(induk < 0)[0]
    pohon = shapely.STRtree(shapely.points(lngK, latK)); a, k = pohon.query_nearest(shapely.points(lng[sisa], lat[sisa]), max_distance=0.12, all_matches=False); induk[sisa[a]] = indukK[k]
    print(f'{len(butir)} butir, {len(sisa)} di luar batas, {int((induk < 0).sum())} dibuang', flush=True)

    hasil, jalan = [], defaultdict(list)
    dekat = lambda a, b, c, d, km: math.hypot(a - c, (b - d) * math.cos(math.radians(a))) * 111.2 < km
    urut = {'w': 0, 'm': 1, 't': 2, 'x': 3, 'g': 4, 'r': 5}; tempat = defaultdict(list)
    for i, (j, nama, la, ln, v) in enumerate(butir):
        if induk[i] < 0: continue
        if j == 'j':
            m = JALAN.match(nama); n = bersih(nama[m.end():] if m else nama)
            if n: jalan[n.lower(), int(induk[i]), bool(m)].append((la, ln, v, n))
        else:
            n = bersih(nama)
            if n: tempat[n.lower()].append((urut[j], -v, la, ln, j, n, int(induk[i])))
    for kunci, isi in tempat.items():
        pakai = []
        for _, v, la, ln, j, n, d in sorted(isi):
            if any(dekat(la, ln, x[0], x[1], 1.5) for x in pakai) or any(dekat(la, ln, latK[k], lngK[k], 2.5) for k in adaK.get(kunci, ())): continue
            pakai.append((la, ln)); hasil.append((n, la, ln, d, j, 4 if v < 0 else 0))
    for (kunci, d, pakaiJalan), isi in jalan.items():
        nama = max({x[3] for x in isi}, key=lambda n: sum(abs(x[2]) for x in isi if x[3] == n))
        for panjang, besar, letak in sorted(ruas(isi), reverse=True)[:3]:
            if besar < 0.3 and panjang < 0.6: continue
            hasil += [(nama, la, ln, d, 'j' if pakaiJalan else 'n', min(9, round(2 * math.log2(1 + besar)))) for la, ln in letak]
    hasil.sort(key=lambda x: (x[0], x[3], x[1]))
    di = sorted({x[3] for x in hasil}); nomor = {d: i for i, d in enumerate(di)}
    kol = lambda f: np.array([f(x) for x in hasil], '<u2').tobytes()
    # Kolomnya sama dengan kampung-id.gz (alat/daerah.mjs), ditambah bobot 0 sampai 9: jalan besar yang panjang, dan tempat yang dikenal luas.
    isi = b''.join([json.dumps({'v': 1, 'n': len(hasil), 'induk': [kepala['induk'][d] for d in di]}, ensure_ascii=False, separators=(',', ':')).encode() + b'\n', ''.join(x[0] + '\n' for x in hasil).encode('latin1'),
                    kol(lambda x: round((x[1] + 12) * 1000)), kol(lambda x: round((x[2] - 94) * 1000)), kol(lambda x: nomor[x[3]]), ''.join(x[4] for x in hasil).encode(), ''.join(str(x[5]) for x in hasil).encode()])
    with open(KELUAR, 'wb') as f: f.write(gzip.compress(isi, 9, mtime=0))
    jumlah = defaultdict(int)
    for x in hasil: jumlah[x[4]] += 1
    print(f'{len(hasil)} tempat ({", ".join(f"{j} {n}" for j, n in sorted(jumlah.items()))}) di {len(di)} kabupaten, padat {os.path.getsize(KELUAR) // 1024} KB, terurai {len(isi) // 1024} KB')


def baca(masuk, kerja):
    os.makedirs(kerja, exist_ok=True)
    ke = lambda f: os.path.join(kerja, re.sub(r'(?:-latest)?\.osm\.pbf$', '', f) + '.json.gz')
    berkas = sorted((f for f in os.listdir(masuk) if f.endswith('.osm.pbf') and not os.path.exists(ke(f))), key=lambda f: -os.path.getsize(os.path.join(masuk, f)))
    with ProcessPoolExecutor(max_workers=int(os.environ.get('SERENTAK', '3'))) as kolam:
        for k in [kolam.submit(provinsi, os.path.join(masuk, f), ke(f)) for f in berkas]: print(k.result(), flush=True)


if __name__ == '__main__':
    langkah = {'baca': (baca, 2), 'kabupaten': (kabupaten, 2), 'gabung': (gabung, 1)}.get(sys.argv[1] if len(sys.argv) > 1 else '')
    if not langkah or len(sys.argv) != 2 + langkah[1]: sys.exit(__doc__)
    langkah[0](*sys.argv[2:])
