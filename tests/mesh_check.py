import trimesh, glob, sys
ok = True
for f in sorted(glob.glob(sys.argv[1] + '/*.stl')):
    m = trimesh.load(f)
    sh = m.split(only_watertight=False)
    good = m.is_watertight and all(b.is_watertight for b in sh) and m.volume > 0
    ok &= good
    print(f.split('/')[-1].ljust(22), 'OK ' if good else 'ERRO', 'shells', len(sh), 'vol', round(m.volume / 1000, 1), 'cm3', 'tam', [round(v, 1) for v in m.extents])
print('TODAS OK' if ok else 'HA ERROS')
