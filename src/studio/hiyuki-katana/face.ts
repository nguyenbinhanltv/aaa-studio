// Approved P1 facial performance for the shipped ue_katana_iai action. Time is in fractional 30 Hz frames.
// Activate after mixer.update(). Only the eyes have a bone override; both are static in the GLB.
import * as T from 'three'

function curve(keys: [number, number][]) {
  // Monotone cubic tangents keep neighbouring vowels connected without overshoot.
  const slopes = keys.slice(1).map(([x,y],i)=>(y-keys[i][1])/(x-keys[i][0]))
  const tangent = keys.map((_,i)=>{
    const a=slopes[i-1], b=slopes[i]
    return a*b>0 ? 2*a*b/(a+b) : 0
  })
  return (f: number) =>{
    if(f<=keys[0][0]) return keys[0][1]
    for(let i=1;i<keys.length;i++){
      const [end,b]=keys[i]
      if(f>end)continue
      const [start,a]=keys[i-1], h=end-start, t=(f-start)/h
      return a+(b-a)*t*t*(3-2*t)+h*t*(1-t)*((1-t)*tangent[i-1]-t*tangent[i])
    }
    return keys[keys.length-1][1]
  }
}

const channels={
  blink: curve([[117,0],[119,.26],[120,1],[120.65,1],[122,.32],[124,0],
    [223,0],[224,.38],[225,1],[226,1],[228,.16],[230,0]]),
  relaxed_eye: curve([[110,0],[117,.24],[120,0],[223,0],[229,.29],[247,.20],[277,0]]),
  brow_relaxed: curve([[110,0],[117,.24],[123,0],[223,0],[230,.33],[254,.1],[283,0]]),
  angry_eye: curve([[120,0],[124,.22],[127.5,.56],[130.5,.74],[135,.55],[139,.69],[148,.46],
    [157,.74],[163,.49],[194,.56],[201,.73],[216,.57],[225,0]]),
  brow_angry: curve([[118,0],[122,.13],[126,.48],[130,.71],[133,.68],[136.5,.79],[142,.52],
    [149,.47],[158,.7],[164,.58],[196,.57],[202,.78],[213,.62],[222,.31],[229,0]]),
  // A small intake, rounding before /k/, a continuous long /o/, then /re/.
  aa: curve([[119,0],[122,.11],[124,.087],[126,0],[128,0],[131,.056],[134.5,0],[137,.025],[141,0]]),
  ou: curve([[125.5,0],[127.25,.26],[128.5,.31],[131,.13],[133,.19],[135,0]]),
  oh: curve([[126,0],[128,.06],[129.5,.35],[131.4,.54],[133.25,.45],[134.7,.13],[136,0]]),
  ee: curve([[133,0],[134.5,.11],[136.7,.51],[138,.45],[139.5,.21],[141.5,0]]),
  ih: curve([[134.25,0],[135.5,.08],[137,.05],[139,.08],[141.5,0]]),
  angry_mouth: curve([[118,0],[125,.15],[128,0],[139,0],[143,.24],[152,.19],[159,.28],[219,.19],[226,0]]),
  relaxed_mouth: curve([[223,0],[231,.15],[244,.09],[255,0]]),
}
const yaw=curve([[117,0],[119,6],[121,10],[124,5],[127,0.6],[132,0],[145,0],[156,-1.5],[166,0],[221,0],[225,-2],[232,0]])
const lift=curve([[117,0],[120,2],[124,1],[127,1.8],[130,2.6],[141,2.8],[150,1.6],[160,0],[170,-5],[193,-7],[204,0],[221,1],[226,-2],[232,0]])

type Target = {
  index: number
  weights: number[]
  evaluate: (frame: number) => number
  lid: boolean
  vowel: boolean
}

/** Bind once in the rest pose. Eye movement is relative to the original head axes. */
export function iaiFace(model: T.Object3D) {
  const targets: Target[] = []
  model.traverse(node => {
    const mesh = node as T.Mesh
    if (!mesh.morphTargetInfluences || !mesh.morphTargetDictionary) return
    for (const [key, evaluate] of Object.entries(channels)) {
      const index = mesh.morphTargetDictionary['EA_' + key]
      if (index === undefined) continue
      targets.push({
        index, evaluate, weights: mesh.morphTargetInfluences,
        lid: key.endsWith('_eye'),
        vowel: ['aa', 'ih', 'ou', 'ee', 'oh'].includes(key),
      })
    }
  })
  const head = model.getObjectByName('head')
  const axes = head?.getWorldQuaternion(new T.Quaternion()) ?? new T.Quaternion()
  const inverse = axes.clone().invert()
  const eyes = ['eyeL', 'eyeR'].flatMap(name => {
    const eye = model.getObjectByName(name)
    return head && eye ? [{ eye, base: eye.quaternion.clone() }] : []
  })
  const euler = new T.Euler(), delta = new T.Quaternion()
  return function sample(f: number, mouthFrame = f) {
    const shut = channels.blink(f)
    for (const { index, evaluate, weights, lid, vowel } of targets) {
      weights[index] = evaluate(vowel ? mouthFrame : f) * (lid ? 1 - shut : 1)
    }
    const k = Math.PI / 180
    euler.set(-lift(f) * k, yaw(f) * k, 0, 'YXZ')
    delta.setFromEuler(euler).premultiply(inverse).multiply(axes)
    for (const { eye, base } of eyes) eye.quaternion.copy(base).premultiply(delta).normalize()
  }
}
