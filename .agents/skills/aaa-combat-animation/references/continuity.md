# P1 · Deformation and continuity

[Kuro Games' Unreal interview](https://www.unrealengine.com/developer-interviews/exploring-the-post-apocalyptic-charm-of-asg-open-worlds-in-wuthering-waves?lang=en-au) confirms RBF for difficult joint regions and a blendshape library for expressions. The following prototypes are independent adaptations. The interview does not establish an exact solver, sample count or runtime budget.

## 1. Corrective blendshapes

Freeze a failing pose and compare neutral, raised, crossed and twisted arm silhouettes. Check joint center, weights and parent transforms first. Sculpt a corrective delta for the remaining local collapse. Convert a posed sculpt back to the mesh's bind space before applying skinning, or use a corrective workflow that performs the inversion. Directly adding posed vertex positions can deform the surface twice. Test zero, half, full and combined activations. Inspect the exported mesh with its intended clothing and normals.

## 2. RBF pose solver

[Epic's Pose Driver](https://dev.epicgames.com/documentation/en-us/unreal-engine/pose-driver?application_version=4.27) maps bone orientation to pose or curve outputs. For one hinge start with an angle curve. Try RBF when multiple axes or joints interact.

- Sample neutral plus representative extremes in the same anatomical reference space. Use relative rotations so world heading cannot drive a shoulder correction.
- For unit quaternions use angular distance 2 acos(clamp(abs(dot(q,p)),0,1)). Combine joint distances by weighted sum of squares. Reject duplicate centers, including opposite quaternion signs.
- For an interpolating prototype use Gaussian kernel exp(-d²/(2σ²)). Solve (K + λI)W = Y offline for target weights Y. Evaluate k(q)W at playback. Choose width and regularization on held-out poses. Inspect overshoot, attenuation far from samples and neutral leakage. Respect the authored range per channel.
- Compare single clip baking with evaluation after blending. Blended rotations can need a different corrective than blended weights. Recheck overhead reach, arm crossing and intermediate poses through a slow continuous sweep. Measure cost before enabling multiple characters.

## 3. Facial acting

[Animation Mentor's acting notes](https://content.animationmentor.com/pdfs/TipsAndTricks_Volume1.pdf#page=23) discuss eyes leading a performance. In [Three.js](https://threejs.org/manual/pages/animation-system.html), test separate face tracks against body animation. Give each channel an owner. Compose gaze, blink and expression explicitly when lids overlap. Compare a gaze-led attack and a deliberately delayed glance. Check camera readability, iris clipping and neutral return on an interrupted action. Avoid imposing a fixed lag across all characters.

## 4. Secondary motion

Use the [secondary motion diagnostic](secondary-motion.md) to verify baked or simulated ownership and measure relative tip motion before changing damping.

[Epic AnimDynamics](https://dev.epicgames.com/documentation/unreal-engine/animation-blueprint-animdynamics-in-unreal-engine) describes lightweight constrained simulation. Try one lock of hair before a full chain. Define rest direction, swing limits, damping and body proxies. Advance fixed substeps with a bounded catch-up budget. Reset history on teleport or seek. Decide whether hitstop freezes the chain with the body. Never drive the same bone fully from both simulation and a baked track. Compare tip paths at 30, 60 and 120 Hz playback and after an interrupted spin.

## 5. Inertialization

[Epic's blend documentation](https://dev.epicgames.com/documentation/unreal-engine/animation-blueprint-blend-nodes-in-unreal-engine) warns that outgoing events stop when their source stops being evaluated. Keep event ownership in gameplay. Test ordinary crossfade first.

For an interrupted pose, capture the displayed position and velocity relative to the incoming sample. Add a decaying offset to the incoming motion. One prototype uses cubic Hermite interpolation from offset and velocity difference to zero offset and zero velocity. For orientation use shortest-path relative rotations in tangent space. On another interruption recapture the displayed result. Reset on discontinuous seeks. Apply foot or grip constraints after this correction. Compare hand velocity, shortest angular step, foot drift and event counts to crossfade. Reject a smoother transition if it displaces the strike or delays controls.
