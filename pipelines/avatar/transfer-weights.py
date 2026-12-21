"""The local app's mechanical bone-guide fitting and weight-transfer job.

The server supplies a trusted donor configuration; the uploaded kit supplies only
validated geometry, joints, and reviewed component IDs. No embedded code is run.
Only the final weighted.blend and weighted-review.fbx are written. Intermediate
Blends/FBXs go to backups/ only when the job config sets "keepIntermediate" (or
CHARAKIT_KEEP_INTERMEDIATE=1); a failed run saves backups/failed.blend.
"""
import importlib.util
import json
import os
import sys
from pathlib import Path


def module(name,path):
    spec=importlib.util.spec_from_file_location(name,path)
    result=importlib.util.module_from_spec(spec);spec.loader.exec_module(result)
    return result


def run(config_path):
    config_path=Path(config_path).resolve();config=json.loads(config_path.read_text(encoding='utf-8'))
    root=Path(__file__).resolve().parents[2];out=config_path.parent
    unpack=module('weight_unpack',root/'pipelines/avatar/charakit-project/unpack.py')
    # The project folder is read in place; a kit sent by the browser is extracted.
    folder=unpack.locate(config.get('project') or out/'input.charakit',out/'project')
    project=folder/'project.json';p=json.loads(project.read_text(encoding='utf-8'))
    if p.get('mode') != 'parts':
        raise ValueError('Finished models require the preserving body-replacement workflow; do not rebuild from original parts')
    plan=p.get('weightTransferPlan')
    valid=plan and (plan.get('bodyHash')==next(a['sha256'] for a in p['assets'] if a['role']=='body') if plan.get('version')==2 else plan.get('sourceStamp')==p.get('rigGuide',{}).get('sourceStamp'))
    if not valid:
        raise ValueError('Missing or stale reviewed component selection')
    guide=module('weight_guide',root/'pipelines/avatar/avatar-weight-transfer/from_guide.py')
    keep=bool(config.get('keepIntermediate')) or os.environ.get('CHARAKIT_KEEP_INTERMEDIATE')=='1'
    stages={'output_dir':str(out/'backups'),'final_only':not keep,'final_dir':str(out)}
    try:
        prepared=guide.prepare({**config['donor'],**stages,'project':str(project),'exclude_components':plan.get('excludeComponents',[])})
        # Gap reports are retained. The look is judged by the user in the motion check
    # (motionCheckByUser); the agent reports the numbers and does not stop for them.
        result=guide.transfer.transfer({**stages,'collection':prepared['fit_collection']})
        finished=guide.transfer.finish({**stages,'collection':prepared['fit_collection']})
    except Exception:
        # Keep the failing state for diagnosis; the final outputs are not written.
        try:
            import bpy
            (out/'backups').mkdir(parents=True,exist_ok=True)
            bpy.ops.wm.save_as_mainfile(filepath=str(out/'backups'/'failed.blend'),copy=True)
        except Exception:
            pass
        raise
    if keep:
        import shutil
        shutil.copyfile(Path(finished['output'])/'weighted-review.fbx',out/'weighted-review.fbx')
        shutil.copyfile(Path(finished['output'])/'weighted.blend',out/'weighted.blend')
    report={'version':1,'stage':'weighted','rig':prepared['rig'],'excludeComponents':plan.get('excludeComponents',[]),'springObjects':plan.get('springObjects',[]),
            'pendingSpringObjects':prepared['pending_spring_objects'],'meshes':result['meshes'],
            'fit':{k:prepared['fit'][k] for k in ('torso_anchor','torso_ratio','torso_width','torso_depth','warnings')},'warnings':prepared['fit']['warnings']+finished['bodyFinishing'].get('warnings',[]),
            'bodyFinishing':finished['bodyFinishing'],'removedWorkObjects':finished['removedWorkObjects'],'motionCheckByUser':True,'springsReady':False}
    (out/'result.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print('CHARAKIT_WEIGHT_TRANSFER_OK')


if __name__=='__main__':
    run(sys.argv[sys.argv.index('--')+1])
