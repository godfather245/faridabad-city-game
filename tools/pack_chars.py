# Repack Quaternius CC0 glTF assets into small GLB files for the game.
import json, struct, sys, os, numpy as np
# usage: python3 tools/pack_chars.py assets/chars <folder with the downloaded Quaternius files>
OUT = sys.argv[1]
SRC = sys.argv[2] if len(sys.argv) > 2 else 'chars'

def load(path):
    if path.endswith('.glb'):
        b = open(path, 'rb').read(); L = struct.unpack('<I', b[12:16])[0]
        g = json.loads(b[20:20 + L]); o = 20 + L; L2 = struct.unpack('<I', b[o:o + 4])[0]
        return g, b[o + 8:o + 8 + L2]
    g = json.load(open(path)); return g, open(os.path.join(os.path.dirname(path), g['buffers'][0]['uri']), 'rb').read()

CT = {5120: 'b', 5121: 'B', 5122: 'h', 5123: 'H', 5125: 'I', 5126: 'f'}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def read(g, bin, i):
    a = g['accessors'][i]; bv = g['bufferViews'][a['bufferView']]
    n = NC[a['type']]; dt = np.dtype(CT[a['componentType']]); off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    stride = bv.get('byteStride', 0) or n * dt.itemsize
    raw = np.frombuffer(bin, dtype=np.uint8, count=stride * (a['count'] - 1) + n * dt.itemsize, offset=off)
    out = np.lib.stride_tricks.as_strided(raw, shape=(a['count'], n * dt.itemsize), strides=(stride, 1)).copy().view(dt).reshape(a['count'], n)
    return out, a

class W:
    def __init__(s): s.g = {'asset': {'version': '2.0', 'generator': 'ncr-sim pack'}, 'accessors': [], 'bufferViews': [], 'buffers': []}; s.bin = bytearray()
    def add(s, arr, typ, ctype, target=None, normalized=False, minmax=False):
        while len(s.bin) % 4: s.bin += b'\0'
        data = np.ascontiguousarray(arr).tobytes()
        bv = {'buffer': 0, 'byteOffset': len(s.bin), 'byteLength': len(data)}
        if target: bv['target'] = target
        s.bin += data; s.g['bufferViews'].append(bv)
        acc = {'bufferView': len(s.g['bufferViews']) - 1, 'componentType': ctype, 'count': len(arr), 'type': typ}
        if normalized: acc['normalized'] = True
        if minmax: acc['min'] = arr.min(0).astype(float).tolist(); acc['max'] = arr.max(0).astype(float).tolist()
        s.g['accessors'].append(acc); return len(s.g['accessors']) - 1
    def save(s, path):
        while len(s.bin) % 4: s.bin += b'\0'
        s.g['buffers'] = [{'byteLength': len(s.bin)}]
        j = json.dumps(s.g, separators=(',', ':')).encode()
        while len(j) % 4: j += b' '
        out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(j) + 8 + len(s.bin)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(s.bin), 0x004E4942) + bytes(s.bin)
        open(path, 'wb').write(out); print(path, len(out))

def copy_nodes(w, g, keep_mesh_names):
    # nodes keep their names, transforms and children; meshes only for the kept ones
    w.g['nodes'] = []
    for n in g['nodes']:
        m = {k: v for k, v in n.items() if k in ('name', 'children', 'translation', 'rotation', 'scale', 'matrix')}
        w.g['nodes'].append(m)
    w.g['scenes'] = [{'nodes': g['scenes'][g.get('scene', 0)]['nodes']}]; w.g['scene'] = 0

def decimate(pos, tris, cell):
    # vertex clustering: every 'cell'-sized box of vertices collapses to the vertex nearest its centre
    key = np.floor(pos / cell).astype(np.int64); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.reshape(-1)
    k = inv.max() + 1; cen = np.zeros((k, 3)); np.add.at(cen, inv, pos); cen /= np.bincount(inv, minlength=k)[:, None]
    d = np.linalg.norm(pos - cen[inv], axis=1); rep = np.full(k, -1); best = np.full(k, 1e9)
    for i in range(len(pos)):
        c = inv[i]
        if d[i] < best[c]: best[c] = d[i]; rep[c] = i
    t = inv[tris]; ok = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2]); t = t[ok]
    _, first = np.unique(np.sort(t, 1), axis=0, return_index=True); t = t[np.sort(first)]
    return rep, t

def mesh_file(src, dst, rename, lod_cell=None):
    g, bin = load(src); w = W(); copy_nodes(w, g, None)
    w.g['meshes'] = []; w.g['materials'] = []; lod_meshes = []
    for ni, n in enumerate(g['nodes']):
        if 'mesh' not in n: continue
        me = g['meshes'][n['mesh']]; p = me['primitives'][0]
        pos, _ = read(g, bin, p['attributes']['POSITION'])
        attrs = {'POSITION': w.add(pos.astype(np.float32), 'VEC3', 5126, 34962, minmax=True)}
        nor, _ = read(g, bin, p['attributes']['NORMAL']); attrs['NORMAL'] = w.add(nor.astype(np.float32), 'VEC3', 5126, 34962)
        uv, _ = read(g, bin, p['attributes']['TEXCOORD_0']); attrs['TEXCOORD_0'] = w.add(uv.astype(np.float32), 'VEC2', 5126, 34962)
        j, ja = read(g, bin, p['attributes']['JOINTS_0']); attrs['JOINTS_0'] = w.add(j.astype(np.uint8 if j.max() < 256 else np.uint16), 'VEC4', 5121 if j.max() < 256 else 5123, 34962)
        wt, wa = read(g, bin, p['attributes']['WEIGHTS_0'])
        if wa['componentType'] != 5126: wt = wt / {5121: 255., 5123: 65535.}[wa['componentType']]
        wt = wt.astype(np.float32); wt /= np.maximum(wt.sum(1, keepdims=True), 1e-6)
        attrs['WEIGHTS_0'] = w.add(wt, 'VEC4', 5126, 34962)
        idx, _ = read(g, bin, p['indices'])
        if rename.get(n.get('name')) == 'Body' and lod_cell:
            lod_meshes.append((ni, decimate(pos, idx.reshape(-1, 3), lod_cell), (pos, nor, uv, j, wt)))
        prim = {'attributes': attrs, 'indices': w.add(idx.astype(np.uint16 if idx.max() < 65536 else np.uint32).reshape(-1), 'SCALAR', 5123 if idx.max() < 65536 else 5125, 34963), 'material': len(w.g['materials'])}
        nm = rename.get(n.get('name'), n.get('name'))
        w.g['materials'].append({'name': nm})
        w.g['meshes'].append({'name': nm, 'primitives': [prim]})
        w.g['nodes'][ni]['mesh'] = len(w.g['meshes']) - 1; w.g['nodes'][ni]['name'] = nm
        if 'skin' in n: w.g['nodes'][ni]['skin'] = 0
    for ni, (rep, t), (pos, nor, uv, j, wt) in lod_meshes:
        attrs = {'POSITION': w.add(pos[rep].astype(np.float32), 'VEC3', 5126, 34962, minmax=True), 'NORMAL': w.add(nor[rep].astype(np.float32), 'VEC3', 5126, 34962),
                 'TEXCOORD_0': w.add(uv[rep].astype(np.float32), 'VEC2', 5126, 34962), 'JOINTS_0': w.add(j[rep].astype(np.uint8), 'VEC4', 5121, 34962), 'WEIGHTS_0': w.add(wt[rep], 'VEC4', 5126, 34962)}
        w.g['materials'].append({'name': 'BodyLod'})
        w.g['meshes'].append({'name': 'BodyLod', 'primitives': [{'attributes': attrs, 'indices': w.add(t.astype(np.uint16).reshape(-1), 'SCALAR', 5123, 34963), 'material': len(w.g['materials']) - 1}]})
        w.g['nodes'].append({'name': 'BodyLod', 'mesh': len(w.g['meshes']) - 1, 'skin': 0})
        nid = len(w.g['nodes']) - 1
        parent = next((k for k, nn in enumerate(w.g['nodes']) if ni in nn.get('children', [])), None)
        if parent is None: w.g['scenes'][0]['nodes'].append(nid)
        else: w.g['nodes'][parent]['children'].append(nid)
        print('  lod', len(rep), 'verts', len(t), 'tris')
    sk = g['skins'][0]; ibm, _ = read(g, bin, sk['inverseBindMatrices'])
    w.g['skins'] = [{'joints': sk['joints'], 'inverseBindMatrices': w.add(ibm.astype(np.float32), 'MAT4', 5126), **({'skeleton': sk['skeleton']} if 'skeleton' in sk else {})}]
    w.save(dst)

def anim_file(src, dst, keep, fps=None):
    g, bin = load(src); w = W(); copy_nodes(w, g, None)
    names = [n.get('name') for n in g['nodes']]
    w.g['animations'] = []
    for a in g['animations']:
        if a['name'] not in keep: continue
        A = {'name': keep[a['name']], 'channels': [], 'samplers': []}
        for ch in a['channels']:
            t = ch['target']; path = t['path']; nn = names[t['node']]
            if path == 'scale': continue
            if path == 'translation' and nn not in ('pelvis', 'root'): continue
            s = a['samplers'][ch['sampler']]
            ti, _ = read(g, bin, s['input']); vo, _ = read(g, bin, s['output'])
            ti = ti.reshape(-1)
            # drop keys that interpolation would reproduce (constant tracks become 1 key)
            if np.allclose(vo, vo[0], atol=1e-4): ti, vo = ti[:1], vo[:1]
            elif fps:  # resample to a lower key rate
                step = max(1, int(round((len(ti) - 1) / max(1, (ti[-1] - ti[0]) * fps))))
                sel = list(range(0, len(ti), step));
                if sel[-1] != len(ti) - 1: sel.append(len(ti) - 1)
                ti, vo = ti[sel], vo[sel]
            ii = w.add(ti.astype(np.float32).reshape(-1, 1), 'SCALAR', 5126, minmax=True)
            if path == 'rotation':
                vo = vo.astype(np.float32); vo /= np.linalg.norm(vo, axis=1, keepdims=True)
                oi = w.add(np.round(vo * 32767).astype(np.int16), 'VEC4', 5122, normalized=True)
            else: oi = w.add(vo.astype(np.float32), 'VEC3', 5126)
            A['samplers'].append({'input': ii, 'output': oi, 'interpolation': s.get('interpolation', 'LINEAR')})
            A['channels'].append({'sampler': len(A['samplers']) - 1, 'target': {'node': t['node'], 'path': path}})
        w.g['animations'].append(A)
    print('kept', [a['name'] for a in w.g['animations']])
    w.save(dst)

os.makedirs(OUT, exist_ok=True)
mesh_file(f'{SRC}/Regular_Male_FullBody.gltf', f'{OUT}/male.glb', {'RegularMale': 'Body', 'Eyebrows': 'Brows', 'Eyes': 'Eyes'}, lod_cell=0.04)
mesh_file(f'{SRC}/Regular_Female_FullBody.gltf', f'{OUT}/female.glb', {'Female_Regular': 'Body', 'Eyebrows': 'Brows', 'Eyes': 'Eyes'}, lod_cell=0.04)
for h in ['SimpleParted', 'Buzzed', 'Long', 'Buns', 'Beard']:
    mesh_file(f'{SRC}/hair/Hair_{h}.gltf', f'{OUT}/hair_{h.lower()}.glb', {f'Hair_{h}': 'Hair', 'Plane.002': 'Hair'})
keep = {'Idle_Loop': 'idle', 'Walk_Loop': 'walk', 'Walk_Formal_Loop': 'walkFormal', 'Jog_Fwd_Loop': 'jog', 'Sprint_Loop': 'sprint',
        'Sitting_Idle_Loop': 'sit', 'Sitting_Talking_Loop': 'sitTalk', 'Sitting_Enter': 'sitDown', 'Sitting_Exit': 'standUp', 'Idle_Talking_Loop': 'talk',
        'Swim_Fwd_Loop': 'swim', 'Swim_Idle_Loop': 'tread', 'Jump_Start': 'jumpStart', 'Jump_Loop': 'jump', 'Jump_Land': 'land',
        'Punch_Jab': 'jab', 'Punch_Cross': 'cross', 'Hit_Chest': 'hitChest', 'Hit_Head': 'hitHead', 'Death01': 'knockout', 'Dance_Loop': 'dance',
        'Interact': 'interact', 'PickUp_Table': 'pickup', 'Roll': 'roll', 'Crouch_Idle_Loop': 'crouch', 'Crouch_Fwd_Loop': 'crouchWalk', 'Push_Loop': 'push', 'Driving_Loop': 'drive', 'Fixing_Kneeling': 'kneel'}
anim_file(f'{SRC}/UAL1.glb', f'{OUT}/anims.glb', keep, fps=24)
