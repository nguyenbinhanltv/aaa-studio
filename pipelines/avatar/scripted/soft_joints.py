"""Weights around the hips and the shoulders, made smoother: a raised arm or a bent leg spreads over more cloth instead of pinching it.
Only the share between the named bones changes, near the joint; at most four bones a vertex, as the VRM needs."""
from collections import defaultdict
JOINTS=[('upper_leg.{s}',.16,['hips','spine','upper_leg.L','upper_leg.R']),('upper_arm.{s}',.11,['spine','chest','upperChest','shoulder.{s}','upper_arm.{s}'])]


def soften(rig,o,scale=1.,times=14):
    me=o.data;place=o.matrix_world;first={};same=[]
    for v in me.vertices:same.append(first.setdefault(tuple(round(c,5) for c in v.co),v.index))   # vertices at one place (seams) stay together
    link=defaultdict(set)
    for e in me.edges:a,b=[same[i] for i in e.vertices];link[a].add(b);link[b].add(a)
    changed=set()
    for bone,radius,names in JOINTS:
        for s in 'LR':
            use=[g for g in (o.vertex_groups.get(n.format(s=s)) for n in names) if g];at=rig.matrix_world@rig.data.bones[bone.format(s=s)].head_local
            near={v.index:1-((place@v.co)-at).length/(radius*scale) for v in me.vertices};near={i:q for i,q in near.items() if q>0}
            if len(use)<2 or not near:continue
            order={g.index:k for k,g in enumerate(use)};W=[[0.]*len(use) for _ in me.vertices]
            for v in me.vertices:
                for g in v.groups:
                    if g.group in order:W[v.index][order[g.group]]=g.weight
            for _ in range(times):
                new={}
                for i,q in near.items():
                    if same[i]!=i or not link[i]:continue
                    q=min(1,q*2)*.6;m=[sum(W[j][k] for j in link[i])/len(link[i]) for k in range(len(use))];mine,all_=sum(W[i]),sum(m)
                    if mine>0 and all_>0:new[i]=[a*(1-q)+b/all_*mine*q for a,b in zip(W[i],m)]
                for i,w in new.items():W[i]=w
                for i in near:
                    if same[i] in new and same[i]!=i and sum(W[i])>0:t=sum(W[i])/sum(new[same[i]]);W[i]=[x*t for x in new[same[i]]]
            for i in near:
                for k,g in enumerate(use):g.add([i],W[i][k],'REPLACE')
            changed|=set(near)
    for i in changed:
        w=sorted(((g.weight,g.group) for g in me.vertices[i].groups),reverse=True);keep=[(a,g) for a,g in w[:4] if a>1e-4];t=sum(a for a,_ in keep)
        for a,g in w:
            if (a,g) in keep:o.vertex_groups[g].add([i],a/t,'REPLACE')
            else:o.vertex_groups[g].remove([i])
    return len(changed)
