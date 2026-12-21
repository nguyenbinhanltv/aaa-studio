"""Finish a fresh body rig before spring authoring: local hand heat (with automatic
workarounds when Blender's bone heat cannot solve a hand), the rest pose, and the VRM
rest pose of the hands.

All dimensions come from this rig and its skinned feet. The caller owns the
working copy/checkpoint. Never run this on an already finished spring rig.
"""
import bmesh
import bpy
import importlib.util
import math
from pathlib import Path
from mathutils import Matrix, Vector


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def weights(obj):
    return [{obj.vertex_groups[g.group].name: g.weight for g in v.groups} for v in obj.data.vertices]


# When Blender's bone heat cannot solve a hand (a small hand at real scale, thin shapes,
# separate small pieces such as cuff rings), these are tried in order, per hand. The first
# is the plain solve: when it succeeds nothing else runs and the weights are unchanged.
#   plain          bone heat on the local hand copy at its real size
#   scaled         the same copy and the rig enlarged HEAT_SCALE times in place about the
#                  wrist for the solve only (the heat weights do not depend on the size)
#   scaled+nearest the scaled solve; vertices it still leaves empty take the weights of the
#                  nearest solved vertex (along the surface first, else the nearest in space)
#   plain+nearest  the same fill on the plain solve
# Only when all of them fail does the job stop (the agent then asks the user).
HEAT_SCALE = 10.0
HAND_ATTEMPTS = (('plain', 1.0, False), ('scaled', HEAT_SCALE, False),
                 ('scaled+nearest', HEAT_SCALE, True), ('plain+nearest', 1.0, True))
# The fill borrows weights for a minority of the hand only; beyond this the hand is unsolved.
FILL_LIMIT = .3


def solved(row):
    total = sum(row.values())
    return total > 1e-8 and math.isfinite(total)


def heat_rows(rig, coords, ids, faces, names, scale, pivot):
    """Bone heat rows (bone -> weight above 1e-8, limited to names) of a local hand copy.

    scale != 1: the copy and the rig are enlarged in place about the wrist (pivot) for the
    solve only. Enlarging about the world origin moves a hand far away, and moving it
    elsewhere changed which hands Blender could solve in tests; in place was the reliable one.
    """
    move = Matrix.Translation(pivot) @ Matrix.Scale(scale, 4) @ Matrix.Translation(-pivot)
    data = bpy.data.meshes.new('HandHeat')
    data.from_pydata([move @ coords[i] for i in ids] if scale != 1 else [coords[i] for i in ids], [], faces)
    scratch = bpy.data.objects.new('HandHeat', data)
    bpy.context.scene.collection.objects.link(scratch)
    matrix = rig.matrix_world.copy()
    try:
        bm=bmesh.new();bm.from_mesh(data)
        bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
        bm.to_mesh(data);bm.free()
        if len(data.vertices) != len(ids):
            raise ValueError('Hand cut changed vertex correspondence')
        for b in rig.data.bones:
            b.use_deform = b.name in names
        if scale != 1:
            rig.matrix_world = move @ matrix
            bpy.context.view_layer.update()
        bpy.ops.object.select_all(action='DESELECT')
        scratch.select_set(True);rig.select_set(True);bpy.context.view_layer.objects.active=rig
        try:
            bpy.ops.object.parent_set(type='ARMATURE_AUTO')
        finally:
            if scale != 1:
                rig.matrix_world = matrix
                bpy.context.view_layer.update()
        return [{n:w for n,w in row.items() if n in names and w>1e-8} for row in weights(scratch)]
    finally:
        bpy.data.objects.remove(scratch, do_unlink=True)
        if not data.users:
            bpy.data.meshes.remove(data)


def nearest_solved(coords, ids, faces, missing, good):
    """Each missing local vertex -> (solved local vertex, distance m, found along the surface)."""
    import heapq
    from mathutils import kdtree
    links = [[] for _ in ids]
    for face in faces:
        for a, b in zip(face, face[1:]+face[:1]):
            d = (coords[ids[a]]-coords[ids[b]]).length
            links[a].append((b, d));links[b].append((a, d))
    tree = kdtree.KDTree(len(good))
    for k, j in enumerate(good):
        tree.insert(coords[ids[j]], k)
    tree.balance()
    good_set, out = set(good), {}
    for j in missing:
        seen, queue, found = {j}, [(0.0, j)], None
        while queue:
            d, k = heapq.heappop(queue)
            if k in good_set:
                found = (k, d, True)
                break
            for n, w in links[k]:
                if n not in seen:
                    seen.add(n);heapq.heappush(queue, (d+w, n))
        if found is None:
            _, k, d = tree.find(coords[ids[j]])
            found = (good[k], d, False)
        out[j] = found
    return out


def hand_weights(rig, bodies, mapping):
    deform = {b.name: b.use_deform for b in rig.data.bones}
    pending, report, used, filled, tried = [], {}, {}, {}, {}
    try:
        for side in ('left', 'right'):
            fingers = [mapping[side+f.title()+str(i)] for f in ('thumb','index','middle','ring','little') for i in (1,2,3)]
            hand, forearm = mapping[side+'Hand'], mapping[side+'LowerArm']
            wrist = rig.matrix_world @ rig.data.bones[hand].head_local
            forward = (rig.matrix_world.to_3x3() @ (rig.data.bones[hand].tail_local-rig.data.bones[hand].head_local)).normalized()
            length = (rig.matrix_world.to_3x3() @ (rig.data.bones[forearm].tail_local-rig.data.bones[forearm].head_local)).length
            finger_points = [rig.matrix_world @ p for n in fingers for p in (rig.data.bones[n].head_local, rig.data.bones[n].tail_local)]
            reach = max((p-wrist).length for p in finger_points) + length*.5
            names = {forearm, hand, *fingers}
            regions = []
            for obj in bodies:
                initial = weights(obj)
                coords = [obj.matrix_world @ v.co for v in obj.data.vertices]
                ids = [i for i, co in enumerate(coords) if (co-wrist).dot(forward) > -length*.26 and (co-wrist).length < reach]
                if not ids:
                    continue
                index = {n:i for i,n in enumerate(ids)}
                faces = [tuple(index[i] for i in p.vertices) for p in obj.data.polygons if all(i in index for i in p.vertices)]
                if not faces:
                    raise ValueError('Hand region has no complete faces: '+obj.name)
                blend = {}
                for j, i in enumerate(ids):
                    t = max(0, min(1, ((coords[i]-wrist).dot(forward)+length*.165)/(length*.118)))
                    t = t*t*(3-2*t)
                    if t:
                        blend[j] = t
                regions.append((obj, initial, coords, ids, faces, blend))
            solves, failures = {}, []
            for attempt, scale, fill in HAND_ATTEMPTS:
                try:
                    rows_of = []
                    for r, (obj, initial, coords, ids, faces, blend) in enumerate(regions):
                        if (r, scale) not in solves:
                            solves[r, scale] = heat_rows(rig, coords, ids, faces, names, scale, wrist)
                        rows = list(solves[r, scale])
                        missing = [j for j in blend if not solved(rows[j])]
                        borrowed = {}
                        if missing:
                            if not fill:
                                raise ValueError(f'{obj.name}: {len(missing)}/{len(blend)} hand vertices unsolved')
                            good = [j for j, row in enumerate(rows) if solved(row)]
                            if not good or len(missing) > len(blend)*FILL_LIMIT:
                                raise ValueError(f'{obj.name}: {len(missing)}/{len(blend)} hand vertices unsolved, more than the fill takes ({FILL_LIMIT:.0%})')
                            borrowed = nearest_solved(coords, ids, faces, missing, good)
                            for j, (k, _, _) in borrowed.items():
                                rows[j] = rows[k]
                        rows_of.append((rows, borrowed))
                    side_pending, counts = [], {n: 0 for n in fingers}
                    fill_report = dict(vertices=0, alongSurface=0, nearestInSpace=0, maxDistanceM=0.0)
                    for (obj, initial, coords, ids, faces, blend), (rows, borrowed) in zip(regions, rows_of):
                        for j, i in enumerate(ids):
                            t = blend.get(j)
                            if not t:
                                continue
                            row = rows[j]
                            total = sum(row.values())
                            merged = {n:w*(1-t) for n,w in initial[i].items() if n in rig.data.bones}
                            for n,w in row.items():
                                merged[n] = merged.get(n,0)+w/total*t
                            merged = dict(sorted(merged.items(), key=lambda p:p[1], reverse=True)[:4])
                            total = sum(merged.values())
                            merged = {n:w/total for n,w in merged.items() if w>0}
                            side_pending.append((obj,i,merged))
                            for n in fingers:
                                counts[n] += merged.get(n,0) > .01
                        for k, d, along in borrowed.values():
                            fill_report['vertices'] += 1
                            fill_report['alongSurface' if along else 'nearestInSpace'] += 1
                            fill_report['maxDistanceM'] = max(fill_report['maxDistanceM'], d)
                    if not all(counts.values()):
                        raise ValueError('Automatic weights did not cover all fingers: '+str(counts))
                except ValueError as error:
                    failures.append(dict(attempt=attempt, reason=str(error)))
                    continue
                pending.extend(side_pending)
                report[side], used[side], tried[side] = counts, attempt, failures
                if fill:
                    filled[side] = fill_report
                break
            else:
                detail = '; '.join(f"{f['attempt']}: {f['reason']}" for f in failures)
                raise ValueError(f'Automatic hand weights missing: {side} hand, after every automatic workaround ({detail}). '
                                 f'手の自動ウェイトが、自動の回避策（手を{HEAT_SCALE:g}倍に拡大して計算し直す・解けない頂点を近くの頂点のウェイトで補う）を'
                                 f'すべて試しても通りませんでした（{"左手" if side == "left" else "右手"}）。ここで初めてユーザーに相談してください。')
    finally:
        for n,v in deform.items():
            rig.data.bones[n].use_deform=v
    for obj,i,row in pending:
        for group in obj.vertex_groups:
            if group.name in rig.data.bones:
                group.remove([i])
        for n,w in row.items():
            (obj.vertex_groups.get(n) or obj.vertex_groups.new(name=n)).add([i],w,'REPLACE')
    warnings = [dict(code='hand_weights_fallback', side=side, attempt=attempt, tried=tried[side], filled=filled.get(side),
                     message=f'Automatic hand weights ({side}) used the {attempt} workaround')
                for side, attempt in used.items() if attempt != 'plain']
    return dict(method='Blender ARMATURE_AUTO on local hand/wrist copies', fingers=report, updatedVertices=len(pending),
                attempts=used, filled=filled, warnings=warnings)


def finish(rig, bodies, meshes):
    if rig.get('charakit_body_finished_v1'):
        raise ValueError('Body already finished; restart from the fitted checkpoint')
    if rig.get('charakit_spring_plan_v1'):
        raise ValueError('Use the body replacement workflow for finished spring rigs')
    if rig.animation_data or rig.constraints or any(p.constraints for p in rig.pose.bones):
        raise ValueError('Body finishing requires an unconstrained, unanimated working rig')
    if any(abs(p.matrix_basis[i][j]-float(i==j))>1e-6 for p in rig.pose.bones for i in range(4) for j in range(4)):
        raise ValueError('Begin at the transferred rest pose')
    linked = {o for o in bpy.context.scene.objects if o.type=='MESH' and o.find_armature()==rig}
    if linked != set(meshes) or not set(bodies)<=linked:
        raise ValueError('List every bound mesh before changing rest pose')
    for obj in meshes:
        if obj.data.shape_keys or obj.data.users!=1:
            raise ValueError('Fresh neutral body meshes required: '+obj.name)
        mods=[m for m in obj.modifiers if m.show_viewport]
        if len(mods)!=1 or mods[0].type!='ARMATURE' or mods[0].object!=rig or mods[0].vertex_group or mods[0].use_deform_preserve_volume:
            raise ValueError('Expected one unmasked linear Armature modifier: '+obj.name)
    transfer=load('body_landmarks',Path(__file__).with_name('transfer.py'))
    mapping=transfer.human_map(rig)
    required=['hips','head']+[s+p for s in ('left','right') for p in ('UpperArm','LowerArm','Hand','UpperLeg','LowerLeg','Foot','Toes')]
    required += [s+f.title()+str(i) for s in ('left','right') for f in ('thumb','index','middle','ring','little') for i in (1,2,3)]
    if any(n not in mapping for n in required):
        raise ValueError('Map the complete body and finger skeleton before finishing')
    rig.data.pose_position='POSE'
    bpy.context.view_layer.update()
    auto=hand_weights(rig,bodies,mapping)
    origin,x,up,forward,height=transfer.frame(rig,mapping)
    # The canonical kit is Z-up. Infer heading from the hips, keep arms level.
    up=Vector((0,0,1));x=(x-up*x.dot(up)).normalized()
    inv=rig.matrix_world.inverted()
    def aim(name,direction):
        p=rig.pose.bones[name];m=p.matrix.copy()
        q=(m.to_3x3()@Vector((0,1,0))).rotation_difference(direction.normalized())
        out=(q.to_matrix()@m.to_3x3()).to_4x4();out.translation=m.translation
        p.matrix=out;bpy.context.view_layer.update()
    for side,sign in [('left',1),('right',-1)]:
        for part in ('UpperArm','LowerArm','Hand'):
            aim(mapping[side+part],inv.to_3x3()@x*sign)
    # Find inner foot/boot surfaces from skin membership, not fixed ankle offsets.
    inner={};foot_samples={}
    for side,sign in [('left',1),('right',-1)]:
        foot_name=mapping[side+'Foot'];lower_name=mapping[side+'LowerLeg']
        ankle=rig.matrix_world@rig.pose.bones[foot_name].head
        shin_length=(rig.matrix_world.to_3x3()@(rig.data.bones[lower_name].tail_local-rig.data.bones[lower_name].head_local)).length
        points=[];samples=[]
        for obj in bodies:
            for v,row in zip(obj.data.vertices,weights(obj)):
                co=obj.matrix_world@v.co
                if sum(row.get(mapping[side+p],0) for p in ('Foot','Toes','LowerLeg'))>.5 and (co-ankle).dot(up)<shin_length*.2:
                    points.append(co)
                    samples.append((obj.name,v.index))
        if not points:
            raise ValueError('No skinned foot surface found: '+side)
        foot_samples[side]=samples
        inner[side]=min((co-origin).dot(x)*sign for co in points)
    # Scale the clearance to the body. Never pull already touching feet apart.
    gap=max(height*.015,1e-5)
    move=max(0,(inner['left']+inner['right']-gap)/2)
    leg_report={}
    for side,sign in [('left',1),('right',-1)]:
        hip=rig.pose.bones[mapping[side+'UpperLeg']];shin=rig.pose.bones[mapping[side+'LowerLeg']];foot=rig.pose.bones[mapping[side+'Foot']]
        a=hip.head.copy();old_knee=shin.head.copy();old=foot.head.copy();fm=foot.matrix.copy()
        l1,l2=hip.length,shin.length
        amount=min(move, .25*(rig.matrix_world.to_3x3()@hip.vector).length)
        direction=inv.to_3x3()@x*sign
        # A straight/asymmetric leg may not reach the full horizontal shift.
        for _ in range(24):
            target=old-direction*amount;dist=(target-a).length
            if abs(l1-l2)+1e-7 < dist < l1+l2-1e-7:
                break
            amount*=.5
        else:
            amount=0;target=old;dist=(target-a).length
        if amount>1e-7:
            axis=(target-a).normalized();along=(l1*l1-l2*l2+dist*dist)/(2*dist)
            bend=old_knee-a-axis*(old_knee-a).dot(axis)
            if bend.length<1e-7:
                bend=inv.to_3x3()@forward;bend-=axis*bend.dot(axis)
            bend.normalize();knee=a+axis*along+bend*math.sqrt(max(0,l1*l1-along*along))
            aim(hip.name,knee-a);aim(shin.name,target-knee)
            fm.translation=target;foot.matrix=fm;bpy.context.view_layer.update()
        leg_report[side]=dict(inwardM=amount,requestedInwardM=move)
    # Only Armature deformation is active; bake evaluated positions with topology,
    # UV, material assignment and weights unchanged. No modifier is removed.
    bpy.context.view_layer.update();deps=bpy.context.evaluated_depsgraph_get();baked={}
    for obj in meshes:
        ev=obj.evaluated_get(deps);mesh=ev.to_mesh()
        if len(mesh.vertices)!=len(obj.data.vertices):
            raise ValueError('Rest bake changed topology')
        baked[obj.name]=[v.co.copy() for v in mesh.vertices];ev.to_mesh_clear()
    by_name={o.name:o for o in meshes}
    actual_gap=sum(min((by_name[n].matrix_world@baked[n][i]-origin).dot(x)*sign for n,i in foot_samples[side])
                   for side,sign in [('left',1),('right',-1)])
    if inner['left']+inner['right']>=0 and actual_gap < -1e-6:
        raise ValueError('Foot alignment introduced overlap; inspect the foot skin before baking')
    bpy.ops.object.select_all(action='DESELECT');rig.select_set(True);bpy.context.view_layer.objects.active=rig
    bpy.ops.object.mode_set(mode='POSE');bpy.ops.pose.select_all(action='SELECT');bpy.ops.pose.armature_apply(selected=False);bpy.ops.object.mode_set(mode='OBJECT')
    for obj in meshes:
        for v,co in zip(obj.data.vertices,baked[obj.name]):v.co=co
        obj.data.update()
    bpy.context.view_layer.update();deps=bpy.context.evaluated_depsgraph_get();error=0
    for obj in meshes:
        ev=obj.evaluated_get(deps);mesh=ev.to_mesh()
        error=max(error,max(((v.co-co).length for v,co in zip(mesh.vertices,baked[obj.name])),default=0));ev.to_mesh_clear()
    if error>1e-5:
        raise ValueError('Rest bake changed evaluated appearance')
    hand=hand_rest(rig,meshes,mapping,x)
    rig['charakit_body_finished_v1']=True
    return dict(autoWeights=auto,feet=leg_report,footClearanceM=gap,measuredFootGapM=actual_gap,restBakeErrorM=error,
                handRest=hand,warnings=auto['warnings'])


HAND_REST_KEY = 'charakuru_hand_rest_v1'
FINGERS = ('thumb','index','middle','ring','little')


def hand_rest(rig, meshes, mapping, x):
    """The VRM 1.0 rest pose of the hands on the weighted, arm-levelled rig.

    VRM 1.0 T-pose (tpose.md, definitions 1.7 and 1.8): the index, middle, ring and little
    fingers parallel to the arm (X) axis; the thumb horizontal, 45 degrees between the arm
    axis and the front. Every finger segment is aimed (the bone keeps its head, length and
    twist), the meshes follow their weights, and that pose becomes the rest pose with the
    evaluated shape baked, as for the arms. The rig is marked, so it is applied once.
    """
    if rig.get(HAND_REST_KEY):
        return dict(applied=False, reason='already in the VRM hand rest pose')
    if any(o.data.shape_keys for o in meshes):
        raise ValueError('The hand rest pose needs meshes without shape keys')
    if any(abs(p.matrix_basis[i][j]-float(i==j))>1e-6 for p in rig.pose.bones for i in range(4) for j in range(4)):
        raise ValueError('The hand rest pose begins at the rest pose')
    up=Vector((0,0,1));x=(x-up*x.dot(up)).normalized();front=x.cross(up).normalized()
    world=rig.matrix_world.to_3x3();inv=world.inverted()
    def direction(name):
        b=rig.pose.bones[name];return (world@(b.tail-b.head)).normalized()
    turned={}
    for side,sign in [('left',1),('right',-1)]:
        along=x*sign;thumb=(along+front).normalized()
        for f in FINGERS:
            for i in (1,2,3):
                name=mapping[side+f.title()+str(i)];target=thumb if f=='thumb' else along
                before=direction(name)
                p=rig.pose.bones[name];m=p.matrix.copy()
                q=(m.to_3x3()@Vector((0,1,0))).rotation_difference((inv@target).normalized())
                out=(q.to_matrix()@m.to_3x3()).to_4x4();out.translation=m.translation
                p.matrix=out;bpy.context.view_layer.update()
                turned[name]=round(math.degrees(before.angle(target)),2)
    bpy.context.view_layer.update();deps=bpy.context.evaluated_depsgraph_get();baked={}
    for obj in meshes:
        ev=obj.evaluated_get(deps);mesh=ev.to_mesh()
        if len(mesh.vertices)!=len(obj.data.vertices):
            raise ValueError('Hand rest bake changed topology')
        baked[obj.name]=[v.co.copy() for v in mesh.vertices];ev.to_mesh_clear()
    moved=sum((v.co-co).length>1e-6 for obj in meshes for v,co in zip(obj.data.vertices,baked[obj.name]))
    bpy.ops.object.select_all(action='DESELECT');rig.select_set(True);bpy.context.view_layer.objects.active=rig
    # Only the finger bones take the new rest; the other bones are left exactly as they are.
    bpy.ops.object.mode_set(mode='POSE');bpy.ops.pose.select_all(action='DESELECT')
    for name in turned:
        bone=rig.pose.bones[name]
        if hasattr(bone,'select'):bone.select=True
        else:rig.data.bones[name].select=True
    bpy.ops.pose.armature_apply(selected=True);bpy.ops.object.mode_set(mode='OBJECT')
    if any(abs(p.matrix_basis[i][j]-float(i==j))>1e-6 for p in rig.pose.bones for i in range(4) for j in range(4)):
        raise ValueError('The hand rest pose was not applied to every finger bone')
    for obj in meshes:
        for v,co in zip(obj.data.vertices,baked[obj.name]):v.co=co
        obj.data.update()
    bpy.context.view_layer.update();deps=bpy.context.evaluated_depsgraph_get();error=0
    for obj in meshes:
        ev=obj.evaluated_get(deps);mesh=ev.to_mesh()
        error=max(error,max(((v.co-co).length for v,co in zip(mesh.vertices,baked[obj.name])),default=0));ev.to_mesh_clear()
    if error>1e-5:
        raise ValueError('Hand rest bake changed evaluated appearance')
    aligned=max(math.degrees(direction(mapping[s+f.title()+str(i)]).angle((x*sign+front).normalized() if f=='thumb' else x*sign))
                for s,sign in [('left',1),('right',-1)] for f in FINGERS for i in (1,2,3))
    rig[HAND_REST_KEY]=True
    return dict(applied=True, standard='VRM 1.0 T-pose: four fingers along the arm, thumb horizontal at 45 degrees to the front',
                turnedDeg=turned, maxTurnDeg=max(turned.values()), maxRemainingDeg=round(aligned,4), movedVertices=moved, restBakeErrorM=error)
