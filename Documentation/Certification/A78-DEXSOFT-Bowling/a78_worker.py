import bpy, sys, os, json, re, traceback
import numpy as np
import mathutils

A = sys.argv[sys.argv.index('--') + 1:]
MAP, PREFAB, SRC, DEST, REPORT, TEXDIR = A[:6]
MAXTEX = int(A[6]) if len(A) > 6 else 2048
warnings, stats, built = [], {}, {}
M = {}

def base_name(n):
    return re.sub(r'\.\d{3}$', '', n)

def load_img(rel, colorspace, size, tag):
    if not rel:
        return None
    if rel.startswith('MISSING:'):
        warnings.append('missing texture %s %s' % (tag, rel)); return None
    p = os.path.join(SRC, rel)
    if not os.path.isfile(p):
        warnings.append('texture file not found ' + rel); return None
    im = bpy.data.images.load(p, check_existing=False)
    im.colorspace_settings.name = colorspace
    w, h = im.size
    if w == 0 or h == 0:
        warnings.append('unreadable texture ' + rel); return None
    if max(w, h) > size:
        s = size / max(w, h)
        im.scale(max(1, int(w * s)), max(1, int(h * s)))
    return im

def save_png(im, name):
    os.makedirs(TEXDIR, exist_ok=True)
    out = os.path.join(TEXDIR, name + '.png')
    im.filepath_raw = out
    im.file_format = 'PNG'
    im.save()
    return im

def mr_image(rel, smooth, size, matname):
    im = load_img(rel, 'Non-Color', size, 'metallic')
    if im is None:
        return None
    w, h = im.size
    px = np.empty(w * h * 4, dtype=np.float32)
    im.pixels.foreach_get(px)
    px = px.reshape(-1, 4)
    stats[matname] = {k: round(float(v), 3) for k, v in (
        ('R', px[:, 0].mean()), ('G', px[:, 1].mean()), ('B', px[:, 2].mean()),
        ('A', px[:, 3].mean()), ('Amin', px[:, 3].min()), ('Amax', px[:, 3].max()))}
    out = np.ones_like(px)
    out[:, 1] = np.clip(1.0 - px[:, 3] * smooth, 0.0, 1.0)   # roughness from Unity smoothness (alpha)
    out[:, 2] = px[:, 0]                                    # metallic from Unity red
    new = bpy.data.images.new(matname + '_MR', w, h, alpha=False, float_buffer=False)
    new.colorspace_settings.name = 'Non-Color'
    new.pixels.foreach_set(out.ravel())
    bpy.data.images.remove(im)
    return save_png(new, matname + '_MR')

def build(name, size):
    if name in built:
        return built[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    N, L = mat.node_tree.nodes, mat.node_tree.links
    bsdf = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    built[name] = mat
    d = M.get(name)
    if d is None:
        warnings.append('material not in map ' + name); return mat
    T, F, C, K = d.get('textures', {}), d.get('floats', {}), d.get('colors', {}), d.get('keywords', [])
    if d.get('shader') != 'URP/Lit':
        warnings.append('non-Lit shader %s: %s' % (name, d.get('shader')))
    transparent = F.get('_Surface', 0) == 1
    bc = C.get('_BaseColor', [1, 1, 1, 1])
    base = load_img(T.get('_BaseMap'), 'sRGB', size, 'base')
    if base is not None:
        save_png(base, name + '_Base')
        tn = N.new('ShaderNodeTexImage'); tn.image = base
        if any(abs(c - 1) > 0.01 for c in bc[:3]):
            mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
            mix.inputs[0].default_value = 1.0
            L.new(tn.outputs['Color'], mix.inputs[6])
            mix.inputs[7].default_value = (bc[0], bc[1], bc[2], 1)
            L.new(mix.outputs[2], bsdf.inputs['Base Color'])
        else:
            L.new(tn.outputs['Color'], bsdf.inputs['Base Color'])
        if transparent:
            L.new(tn.outputs['Alpha'], bsdf.inputs['Alpha'])
    else:
        bsdf.inputs['Base Color'].default_value = (bc[0], bc[1], bc[2], 1)
        if transparent:
            bsdf.inputs['Alpha'].default_value = bc[3]
    mr_rel = T.get('_MetallicGlossMap')
    mr = None
    if mr_rel and mr_rel.startswith('MISSING:'):
        warnings.append('missing metallic map %s (using plain values)' % name)
    elif mr_rel:
        mr = mr_image(mr_rel, F.get('_Smoothness', 1.0), size, name)
    if mr is not None:
        tn = N.new('ShaderNodeTexImage'); tn.image = mr
        sep = N.new('ShaderNodeSeparateColor')
        L.new(tn.outputs['Color'], sep.inputs['Color'])
        L.new(sep.outputs['Green'], bsdf.inputs['Roughness'])
        L.new(sep.outputs['Blue'], bsdf.inputs['Metallic'])
    else:
        bsdf.inputs['Metallic'].default_value = F.get('_Metallic', 0.0)
        bsdf.inputs['Roughness'].default_value = 1.0 - F.get('_Smoothness', 0.5)
    nm = load_img(T.get('_BumpMap'), 'Non-Color', size, 'normal')
    if nm is not None:
        save_png(nm, name + '_Normal')
        tn = N.new('ShaderNodeTexImage'); tn.image = nm
        nn = N.new('ShaderNodeNormalMap'); nn.inputs['Strength'].default_value = F.get('_BumpScale', 1.0)
        L.new(tn.outputs['Color'], nn.inputs['Color'])
        L.new(nn.outputs['Normal'], bsdf.inputs['Normal'])
    ec = C.get('_EmissionColor', [0, 0, 0, 1]); emx = max(ec[:3])
    if '_EMISSION' in K and emx > 0.001:
        em = load_img(T.get('_EmissionMap'), 'sRGB', size, 'emission')
        if em is not None:
            save_png(em, name + '_Emission')
            tn = N.new('ShaderNodeTexImage'); tn.image = em
            L.new(tn.outputs['Color'], bsdf.inputs['Emission Color'])
        else:
            bsdf.inputs['Emission Color'].default_value = (ec[0] / emx, ec[1] / emx, ec[2] / emx, 1)
        bsdf.inputs['Emission Strength'].default_value = emx
    if transparent:
        for attr, val in (('surface_render_method', 'BLENDED'), ('blend_method', 'BLEND')):
            if hasattr(mat, attr):
                try: setattr(mat, attr, val)
                except Exception: pass
    return mat

def run():
    global M
    with open(MAP, encoding='utf-8-sig') as f:
        m = json.load(f)
    M = m['materials']
    P = m['prefabs'].get(PREFAB)
    if P is None: raise RuntimeError('prefab not in map: ' + PREFAB)
    if len(P['fbx']) != 1: raise RuntimeError('expected 1 FBX, got %d' % len(P['fbx']))
    fbx = os.path.join(SRC, P['fbx'][0])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=fbx)
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    if not meshes: raise RuntimeError('No imported mesh objects')
    kept, excluded = [], []
    for o in meshes:
        if re.search(r'convexhulls?', o.name, re.I):
            excluded.append({'name': o.name, 'why': 'collision'}); continue
        lm = re.search(r'_LOD(\d+)(\.\d+)?$', o.name)
        if lm and lm.group(1) != '0':
            excluded.append({'name': o.name, 'why': 'lod' + lm.group(1)}); continue
        kept.append(o)
    if not kept: raise RuntimeError('No visual meshes remain after exclusion')
    pts = [o.matrix_world @ mathutils.Vector(c) for o in kept for c in o.bound_box]
    lo = [min(p[i] for p in pts) for i in range(3)]
    hi = [max(p[i] for p in pts) for i in range(3)]
    dims = [round(hi[i] - lo[i], 3) for i in range(3)]
    size = 1024 if max(dims) < 0.6 else MAXTEX
    blocks = P.get('materialBlocks', [])
    if len(blocks) > 1: warnings.append('multiple material blocks; using first')
    block = blocks[0].split(' | ') if blocks else []
    assigned = []
    for o in kept:
        for i, s in enumerate(o.material_slots):
            fbxname = base_name(s.material.name) if s.material else ''
            if len(kept) == 1 and len(o.material_slots) == len(block):
                target, how = block[i], 'prefab-order'
            elif fbxname in M:
                target, how = fbxname, 'name'
            elif i < len(block):
                target, how = block[i], 'prefab-order-fallback'
                warnings.append('fallback slot %s[%d] %s -> %s' % (o.name, i, fbxname, target))
            else:
                warnings.append('unresolved slot %s[%d] %s' % (o.name, i, fbxname)); continue
            s.material = build(target, size)
            assigned.append({'object': o.name, 'slot': i, 'fbxMaterial': fbxname, 'material': target, 'how': how})
    bpy.ops.object.select_all(action='DESELECT')
    for o in kept: o.select_set(True)
    bpy.context.view_layer.objects.active = kept[0]
    bpy.ops.export_scene.gltf(filepath=DEST, export_format='GLB', use_selection=True,
                              export_materials='EXPORT', export_animations=False,
                              export_image_format='WEBP', export_image_quality=85, export_lights=False)
    if not os.path.isfile(DEST) or os.path.getsize(DEST) == 0:
        raise RuntimeError('Empty or missing GLB')
    with open(REPORT, 'w', encoding='utf-8') as f:
        json.dump({'prefab': PREFAB, 'source': fbx, 'output': DEST, 'dims': dims, 'textureSize': size,
                   'kept': [o.name for o in kept], 'excluded': excluded, 'assigned': assigned,
                   'channelStats': stats, 'warnings': warnings,
                   'status': 'EXPORTED_VISUAL_VALIDATION_PENDING'}, f, indent=2)

try:
    run()
except Exception:
    traceback.print_exc()
    sys.exit(1)