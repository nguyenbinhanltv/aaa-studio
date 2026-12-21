import * as T from 'three'
import type { Expression } from '../../../../packages/renderer/portrait'
export function gaze(model: T.Object3D, head: T.Object3D, neck: T.Object3D) {
  const restHead = new T.Quaternion(),
    headQ = new T.Quaternion(),
    modelQ = new T.Quaternion()
  const toT = new T.Vector3(),
    headP = new T.Vector3()
  // Read bind orientation before the mixer runs, independent of preview order.
  model.getWorldQuaternion(modelQ).invert()
  head.getWorldQuaternion(restHead).premultiply(modelQ)
  // Radians at which a Look key reaches EYE_MAX. Eyes alone turn comfortably about 15-20 degrees; a target
  // much further round would take the head, so past 40 degrees the eyes let go of it (gone by 70).
  const EYE_YAW = 0.45,
    EYE_PITCH = 0.3,
    EYE_MAX = 0.65,
    LET_GO = [0.7, 1.22] as const
  const HEAD_YAW = 0.6,
    HEAD_PITCH = 0.3,
    HEAD_LET_GO = [1.4, 2.1] as const,
    NECK_SHARE = 0.4
  const qTurn = new T.Quaternion(),
    qA = new T.Quaternion(),
    qB = new T.Quaternion(),
    qM = new T.Quaternion()
  const qId = new T.Quaternion(),
    qPart = new T.Quaternion(),
    qPar = new T.Quaternion(),
    qW = new T.Quaternion()
  const X = new T.Vector3(1, 0, 0),
    Y = new T.Vector3(0, 1, 0)
  const headTurn = (model.userData.look = { yaw: 0, pitch: 0 }) // applied head turn, read by the QA probes
  function turn(bone: T.Object3D, share: number) {
    qPart.slerpQuaternions(qId, qTurn, share)
    bone.parent!.getWorldQuaternion(qPar).invert()
    bone.getWorldQuaternion(qW)
    bone.quaternion.copy(qPar.multiply(qPart).multiply(qW))
    bone.updateMatrixWorld(true)
  }
  // target relative to the head as it stands now, in the resting head's frame (+Z ahead, +X her left)
  function aim(e: Expression) {
    model.getWorldQuaternion(modelQ).invert()
    headQ.copy(head!.getWorldQuaternion(headQ)).premultiply(modelQ)
    head!.getWorldPosition(headP)
    toT
      .subVectors(e.point, headP)
      .applyQuaternion(modelQ)
      .applyQuaternion(qA.copy(headQ).invert())
      .applyQuaternion(restHead)
    return {
      yaw: Math.atan2(toT.x, toT.z),
      pitch: Math.atan2(toT.y, Math.hypot(toT.x, toT.z)),
      off: Math.acos(T.MathUtils.clamp(toT.z / (toT.length() || 1), -1, 1)),
    }
  }
  return (
    e: Expression,
    dt: number,
    weight: number,
    blink: number,
    snap: boolean,
    set: (k: string, v: number) => void,
  ) => {
    if (snap) headTurn.yaw = headTurn.pitch = 0
    if (neck) {
      const a = aim(e)
      const wH = e.weight * (1 - T.MathUtils.smoothstep(a.off, HEAD_LET_GO[0], HEAD_LET_GO[1])) * weight
      const ease = snap ? 1 : 1 - Math.exp(-Math.max(dt, 0) * 6)
      headTurn.yaw += (T.MathUtils.clamp(a.yaw, -HEAD_YAW, HEAD_YAW) * wH - headTurn.yaw) * ease
      headTurn.pitch += (T.MathUtils.clamp(a.pitch, -HEAD_PITCH, HEAD_PITCH) * wH - headTurn.pitch) * ease
      // the turn in the resting head's frame, carried into the world through the head as it stands
      qB.setFromAxisAngle(Y, headTurn.yaw).multiply(qA.setFromAxisAngle(X, -headTurn.pitch))
      model.getWorldQuaternion(qM).multiply(headQ).multiply(qA.copy(restHead).invert())
      qTurn.copy(qM).multiply(qB).multiply(qM.invert())
      turn(neck, NECK_SHARE)
      turn(head, 1 - NECK_SHARE)
    }
    const { yaw, pitch, off } = aim(e) // the eyes look from the turned head
    const norm = Math.hypot(yaw / EYE_YAW, pitch / EYE_PITCH)
    const k =
      (e.weight * (1 - blink * 0.86) * (1 - T.MathUtils.smoothstep(off, LET_GO[0], LET_GO[1])) * EYE_MAX) /
      Math.max(EYE_MAX, norm)
    const look = (v: number) => Math.max(0, v) * k
    set('LookLeft', look(yaw / EYE_YAW))
    set('LookRight', look(-yaw / EYE_YAW))
    set('LookUp', look(pitch / EYE_PITCH))
    set('LookDown', look(-pitch / EYE_PITCH))
  }
}
