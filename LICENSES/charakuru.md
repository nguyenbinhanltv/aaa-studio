# Charakuru kit 2.0.0

The **Xưởng nhân vật** (character workshop) is built from the Charakuru kit, version 2.0.0. The [plan](../docs/planning/charakuru.md) describes how the kit becomes part of the Studio.

## Grant

On 2026-12-10 the author of Charakuru told the user, in a private message, that the user has full rights to:

- customize the kit,
- bring it into the Studio,
- release it with the Studio.

The author gave these rights because the workshop will grow in its own direction. The code, the Blender scripts, the skills and the assets that come with the kit (the donor rig, the expression poses, the sample walk motion) are therefore copied into this repository and changed like the Studio's own code. The user keeps the message as proof, outside Git.

On 2026-12-24 the user passed on the author's answer to a second question: others may reuse the kit's parts as they stand in this repository, under the GNU Affero General Public License, version 3, then the licence of the Studio's own code.

On 2026-12-30 the user passed on that the author agrees to the same for the Apache License 2.0, the licence of the Studio's own code since that day ([LICENSE](../LICENSE)). It holds for the whole kit as it stands in this repository: the code, the Blender scripts, the skills, the base body, the expression poses and the sample walk.

The grant covers the author's own work. Files by third parties keep their own licenses:

- `charakuru/public/vendor/` holds three.js and its loaders, `@pixiv/three-vrm`, its animation module and fflate. The Studio uses its own copies from npm and does not copy these.
- `charakuru/public/fonts/` holds the Orbitron font under the SIL Open Font License; the license text is the next file in the list. The Studio does not use the font.
- `charakuru/public/brand/` holds the Charakuru logo, the Tripo logos and the author's avatar. By the user's decision of 2026-12-21 the workshop drops the kit's branding, so these files are not copied.

The kit's `charakuru/THIRD_PARTY_NOTICES.md` is listed in the release but is not in the local copy at `D:\METAGRIT\charakuru`. Before a third-party file or the sample walk motion (`charakuru/public/elyth_base_walk_v1.vrma`) is copied, check its source and record it here.

## Files

The list below is the release manifest of 2.0.0 (`charakuru/RELEASE-MANIFEST.json`, sha256 `df863c7a2cb3c9d22b8b07beaa1a44dcde5344c3d2bf69a80b52e6854baae4f2`). Kit paths are relative to the kit folder, written `charakuru/` elsewhere in the docs. **Repo path** names the file in this repository that came from the kit file; it is filled in from [`packages/avatar/PROVENANCE.json`](../packages/avatar/PROVENANCE.json) when the file is copied (151 files in round A1). An empty cell means the file is not in the repo. A kit file can be split or merged when it is copied, so a row can name more than one repo path.

The local copy of the kit matches the manifest for every code, script, skill and asset file. Seven text files differ (`package.json`, `AGENTS.md`, the four README files and `charakuru/docs/expression-authoring.ja.md`), and `THIRD_PARTY_NOTICES.md` and `CONTRIBUTING.md` are missing. Of these, only `AGENTS.md` is in the repo, adapted as the agent's instructions in `.agents/avatar/AGENTS.md`.

| Kit path | sha256 | Repo path |
|---|---|---|
| public/app/api.mjs | `5d99fb8f2bb9c06caa84562e0d2ae8a4f3c7a67af60da141095e09f307f223f6` | |
| public/app/app.css | `5a4196b60bb03045e0b44dc3c1025568ab4b3cbbe70464c0cfc54102a481f264` | |
| public/app/i18n.mjs | `89d8b7f0a3d3f793a29c9a72e19bbbf1c4b59091e9346294243ee9405e6a7c29` | |
| public/app/icons.mjs | `c57389249c3087889734808d7030a58a3bd8f7ced50cbfa8347b0dfbea058dec` | |
| public/app/index.html | `0bc0a27bd595bbe3573eca58dfc0d39e7f71357ed57020e417e27747e3fe1cc2` | |
| public/app/main.mjs | `f80bf1913acedb391336877abdbeacfb060e9afab883a6f5f693efa44ade65dc` | |
| public/app/requests.mjs | `f178f19b29ef2e29f32efbddccf66aa01bc0e646922ef210f18068fdd3c4e5ac` | |
| public/app/screens.mjs | `0f9d48344595dbcab598da4325118020f17f6ee67ec001e2ac8cb5d9c01fdc2e` | |
| public/app/state.mjs | `f370be431a75dc623a858ed2c05472c2a06282c41aa844522d1795a2cfdf1c57` | |
| public/app/steps/early-3d.mjs | `03a4cec88ffe1122fe1f520d877352203daf64eeb5a4f67590af399fea6093de` | |
| public/app/steps/early-data.mjs | `1e2c6369a59467a8392fadaa8fe028d39fdc960dfb872067fdb926f6ea4ec54d` | `packages/avatar/steps/early-data.mjs` |
| public/app/steps/early.mjs | `7206bcedde6584a9d4c5ac2ca8282a7fbd754d616884218a978ecf08f2195b52` | |
| public/app/steps/late-data.mjs | `ad68e8df8cecb8144858e71b28547c236fb7103f443298af4693e9dca7c1e1f8` | `packages/avatar/steps/late-data.mjs` |
| public/app/steps/late-i18n.mjs | `bbf036879a5b762bb135ecf95094b5ad0dd21f896789726d65ec5d41677ea3e6` | |
| public/app/steps/late.mjs | `c5272c6ac47a6e7ddf752b4182da8e0f4de82963f6a787169d008266ae1e673b` | |
| public/app/three/home-stage.mjs | `a685dd7062bd2c0acc2b96119283dc22d148fbdb2a54b8936c4857bc85eb4fda` | |
| public/app/three/late-stage.mjs | `2ab73ed3d0d485ef34b359c5e4fe58b671ef0e3e27c88b9f9da2bc57e9cb2326` | |
| public/app/three/part-gizmo.mjs | `fc13567fd9bf64988f6541f5c0d2a0d1c74c56d84e836d86f4c7d84235ebce38` | |
| public/app/three/stage.mjs | `0a77abf4f06972219a312dce92bebc28501b49510eb6bf9c9e5d1d99e7b8fc4b` | |
| public/app/three/views.mjs | `d9fc43de203b03dfe063381f0f23e6e70e284ffd3ecd94eafc3ee85173c5a090` | |
| public/app/ui.mjs | `b874518852188fdf1fad2f62dfc4a22f4cac86ad120071f505673840e0823f79` | |
| server-api.mjs | `40c246be103541844698c22c66a5e78f26f892835d4b0d8b106cc8412ed41788` | `apps/api/avatar/server-api.mjs` |
| server-characters.mjs | `42229863c3f01de3dcc0e307c9b048135647999ebc000bb719a75f91508ecfa1` | `apps/api/avatar/server-characters.mjs` |
| server-config.mjs | `294d0138a2ca89580d4d3f7095eb451f59bdfa059413b93043b8f72af8dea3d5` | `apps/api/avatar/server-config.mjs` |
| server-early.mjs | `e5dd478cafa67c3d151689ede6bba6c6937488907492cee75d11f952fd62494e` | `apps/api/avatar/server-early.mjs` |
| server-jobs.mjs | `5721a2a70b92b45d0e1297d206d811b17fc8b049231e50d5d521741f19129879` | `apps/api/avatar/server-jobs.mjs` |
| server-late.mjs | `36fbcca9859716d34773296feb780368097864804f4d403360ec892a292a2407` | `apps/api/avatar/server-late.mjs` |
| server-production.mjs | `a8d1ae0a8db203a1aef8dd684310d7926afeb072dd71d2cfa14806aefbfb0f62` | `apps/api/avatar/server-production.mjs` |
| server-requests.mjs | `79ed0ca89f362f261f9aef56ceacc6fe1daaef7243bda6f49b6b1bf0e6244c9e` | `apps/api/avatar/server-requests.mjs` |
| server-settings.mjs | `293330afe27f53bc1080beae35a8c6a81638684fd292315d65fe8d0f1c6e33a4` | `apps/api/avatar/server-settings.mjs` |
| server.mjs | `34d151a483be52971f7155d3ee06ae62551692cab16bbbe11d595d0f7369e969` | `apps/api/avatar/server.mjs` |
| public/archive.mjs | `cc617aaf9c85a00bf57118246fc35c715708e167ded3ed7dcc879660810725e9` | `packages/avatar/archive.mjs` |
| public/brand/logo.svg | `c7f2ae3fe5bb2339f8bbee0a73688256c40977940e27b16c849b083d80afd3fb` | |
| public/brand/nano-avatar.jpg | `f886bde9352a9a3ac743a9c920dc325660459e026852fa3b4affc8f896a03384` | |
| public/brand/tripo-dark.png | `9fe5a15f3cbe2d4ebd5d375df9458b47c2d35104776aef46aeb660a59a24ac62` | |
| public/brand/tripo-light.png | `b124a295220f3da65952cfdfc7d15e772d43524ab4db40ba2f60026618961115` | |
| public/elyth_base_walk_v1.vrma | `50b27c7363ff844ccb0b71373794326583a601128e90f14de0c3df7bfefe9161` | `packages/avatar/assets/elyth-base-walk.vrma` |
| public/expression-authoring.mjs | `5637baeea377a36f9f9ae6f64e4a7bf3a9418ff0059297d8460578b526efa83a` | `packages/avatar/expression-authoring.mjs` |
| public/expression-editor-data.mjs | `bfd96dfc20111297289e6b4dd2b5a249400b6172c66a86f3b0ae6a06da33b563` | `packages/avatar/expression-editor-data.mjs` |
| public/expression-lab/index.html | `103aebc69e48110ec98738a7c664a940d1a14c4888ae0c4556e529df86e943aa` | `pipelines/avatar/expression-lab/index.html` |
| public/expression-lab/lab.css | `e345737e2a83516e3a5e7d5fbc568c4ded7cbcf6de55c0fc16c82b226ddeac15` | `pipelines/avatar/expression-lab/lab.css` |
| public/expression-lab/lab.mjs | `bd96938e95c058c9036329dd65be03df2d35e20a6275ab5e349e31152fd29bb8` | `pipelines/avatar/expression-lab/lab.mjs` |
| public/fonts/Orbitron-Bold.ttf | `8f0b6b2958d876a4aa0a1be9e6f12847d210bc40fe7ff070db3485d6a4037940` | |
| public/fonts/Orbitron-OFL.txt | `53300f77e8d7b25fbb971c4980630b1ef1a3a5accc00ff8f54d794d47d0bf670` | |
| public/image-background.mjs | `f62665ad19c9bd176c162b57f87b2862d1cffc7bca68352e2e11f0f4ac1a5602` | `packages/avatar/image-background.mjs` |
| public/image-info.mjs | `68a7738aeeb3d518bf79f064ad2c33f82107213263dcd59114c1aff3b676bfd2` | `packages/avatar/image-info.mjs` |
| public/image-metadata.mjs | `5a91f456875bf9490390e42f04dfa989acf90ab66fd1b027b6fc958dea92929d` | `packages/avatar/image-metadata.mjs` |
| public/image-package.mjs | `b950880b5f96f333c9ecf8c31c12fb34088d2a19ab4ef1be03cfe43095663277` | `packages/avatar/image-package.mjs` |
| public/images.mjs | `dffa3f7fcf73c84c5339997962e9cb3dbed1471871500a5fa46eeea4eb96b856` | `packages/avatar/images.mjs` |
| public/journey.mjs | `511e05265f60b8e754dfcb0fcbadda0ee28a522e202927f94f9e12c344a5e0dd` | `packages/avatar/journey.mjs` |
| public/locales.mjs | `1cb50ba1f03e1e23a7b31c230a9ca2babb676917c5e95949c87aa77e15a7d177` | `packages/avatar/locales.mjs` |
| public/material-preview.mjs | `14540fcea8d3b93de815f803795fbb669fbc857761f281924d023136653d9e2c` | `packages/avatar/material-preview.mjs` |
| public/models.mjs | `43cb553bd1b06d852b0349dccd0aca9da33014ad2b91df642e24b4f3120e067a` | `packages/avatar/models.mjs` |
| public/mtoon-materials.mjs | `53cb00d63472b3253cc00ff2d65a863fda1b39b4c0ead41b5fe7f7ffb4e2846f` | `packages/avatar/mtoon-materials.mjs` |
| public/mtoon-profile.json | `168d12c8c811994870fd4f1061933ada4810120c2ed58d0b2fcc52d91d3deec0` | `packages/avatar/mtoon-profile.json` |
| public/mtoon-vrm.mjs | `fa57c822a9c3996c8922f0e1a16c3b0135d6d538a78257a6dd6fa386a15312b0` | `packages/avatar/mtoon-vrm.mjs` |
| public/preview-avatar.mjs | `18e70d49aeb456e77dea8eb52a821adf5e74ee3722d953c4a0f0fe14b2c2ba72` | `packages/avatar/preview-avatar.mjs` |
| public/preview-gltf.mjs | `1647509e47222d9294636ef0c83e62001d659438f1a4859cc4fa8c45ec945404` | `packages/avatar/preview-gltf.mjs` |
| public/production-files.mjs | `70b41f8a8b4c10b6b2e6a5096762ea98f201cfda6f33048ce817c714bbd2cf00` | `packages/avatar/production-files.mjs` |
| public/production.mjs | `19194c9eb018e807b09720e19acbe1ef9c01b52a2dc154364138da32586cd3bc` | `packages/avatar/production.mjs` |
| public/project.mjs | `95fbbb7e6ee6247b50026a83874d7f0dbf9c70e99b64b52d783e902b14ddd716` | `packages/avatar/project.mjs` |
| public/review-vrm.mjs | `0c53f8bb90ba993569b4ef5b66677ad09b8b7bd656156d0456178d75cf9e7a70` | `packages/avatar/review-vrm.mjs` |
| public/review-walk-data.mjs | `a884bfb13fab5488a571a16764298051b87e6bade3bc5b7dc35627927c453667` | `packages/avatar/review-walk-data.mjs` |
| public/review-walk.mjs | `bcf76c2a6de9838779903173515c4786cf85410235c710d50a747aad6f795011` | `packages/avatar/review-walk.mjs` |
| public/rig-guide-data.mjs | `fa04a78aacd02528297a0a6102db63a563a8765943ab28838aff315e0eb7b18f` | `packages/avatar/rig-guide-data.mjs` |
| public/rig-guide.mjs | `faf87f4106d2a5543dd88e769c14493bd0faa19a561456073cc9dda8c19dbe98` | `packages/avatar/rig-guide.mjs` |
| public/rig-review.mjs | `23b7a84e966c7ab90bc98ae9e8f82194a99106333e131df391e5818bab41b426` | `packages/avatar/rig-review.mjs` |
| public/roundtrip.mjs | `54bca4d6f9bfadcd7081b43eb65bff275827b2571b370bcdd8e95e42a8b1372b` | `packages/avatar/roundtrip.mjs` |
| public/schema.mjs | `f4fb56ada2bd9fb4d06bc434c155d0a5d8f1c8d8b713a7c54b5dd802a0f9ea19` | `packages/avatar/schema.mjs` |
| public/source-blend.mjs | `e166c0d9ee65733445d9c9db70e7c91ae5ececf544eed422383cfb3e1185c62e` | `packages/avatar/source-blend.mjs` |
| public/spring-physics.mjs | `b36783b4b8896f89066aa8b65d811d82067074db00104488343287c6f78e2590` | `packages/avatar/spring-physics.mjs` |
| public/three-view-data.mjs | `9878d78842cadb89f8bb8af36739a5f78fd97ab3759a8d38fe0efa1a662c4fdd` | `packages/avatar/three-view-data.mjs` |
| public/three-view-import.mjs | `b8ce5964ea5c019f0e0f32f3899e33926b02c409c9224a0aa2c973cb5a6df1a1` | `packages/avatar/three-view-import.mjs` |
| public/vendor/BufferGeometryUtils.js | `5beb9dc7e9248a32f7b5e8cc0dd5fd4054d227d8e19a3a98b4715f6d2784c4ef` | |
| public/vendor/FBXLoader.js | `0efc8a185f483aafaa81a03ab21e6a5d3caffadeb5eb0acc8299a19d02d14aca` | |
| public/vendor/GLTFLoader.js | `956746f80fe2af1650a6c0b156ac619f2c66ab9fc697e1d81d3bce1e4654a5d0` | |
| public/vendor/NURBSCurve.js | `45d23abc745604bffcccf4c6fb9871e844e105d79204035484722db3b7637049` | |
| public/vendor/NURBSUtils.js | `f1ea8b9ecb8c4d48a19ce3bdba8c289b0a2642e12fce84e77ee2e1fdb345d479` | |
| public/vendor/OrbitControls.js | `00021f896fee7accad035ada2b72abd9e12f21de349896576e8fd75d9542989e` | |
| public/vendor/SkeletonUtils.js | `040632db95ec6d2b31e7e50aabb1260af1b85a0901a716062a5ea90972e060fc` | |
| public/vendor/fflate.module.js | `4bea07664a7dbdd4e4f677a0fd8798ca42ec7cf207553ece5852d7e56c5042e7` | |
| public/vendor/three-vrm-animation.module.js | `1075b04bb2a2682ca1f67035b06a7408e2afc62d90b3612768f90e13f2636227` | |
| public/vendor/three-vrm.module.js | `1a7170a8adbc2cb54a8912d017afc33282f16c62c680ab333c2263e845537234` | |
| public/vendor/three.module.js | `da7f8aecb0b1e4a55e820cce5dc5a5a8eb13dc379758f215e8fb07937be7a6a3` | |
| public/vrm-expression-map.mjs | `b78f894ca4694143c5cdc241cadc7e194e146fec4fc55d7cccc361ad4f0e4ff5` | `packages/avatar/vrm-expression-map.mjs` |
| public/weight-plan.mjs | `ffb3d4f94b5a52b70e96e691ab3ad9569737d1298efa0cc5a87651b773daf66b` | `packages/avatar/weight-plan.mjs` |
| public/workflow.mjs | `5fc6c70c3e1e19db00d72a06ebf20064f7b29e8820c10c734825faec92c738cd` | `packages/avatar/workflow.mjs` |
| scripts/agent-session.mjs | `4434604fda2c9a95ec8b230648024a1f3c4d6420e6b5906c05d79b0b1627d005` | `pipelines/avatar/agent-session.mjs` |
| scripts/apply-skirt-colliders.py | `b5d178b3f5bff63fac167be4d8cc50d7f91f0ecef8ee2e8314e861b3c649ab7d` | `pipelines/avatar/apply-skirt-colliders.py` |
| scripts/early-place.mjs | `9ccd084309c340d860d9c6af5d9317c2619f0ed19129c6a4901d221b2eeadf02` | `pipelines/avatar/early-place.mjs` |
| scripts/early-store.mjs | `9c6e0b887c2e3a474af282cf4e391f407765dd1af5fb50290c7eae3ed6328aa1` | `pipelines/avatar/early-store.mjs` |
| scripts/early.mjs | `322a39ab2c3e2b01755a1e5c1e353b8f92a688160cb13f9aabcbf1c71c341888` | `pipelines/avatar/early.mjs` |
| scripts/export-review.py | `fa5896eb74e4f980ed0c49796d582701931c02179ad55f5dcfa864813bf97cec` | `pipelines/avatar/export-review.py` |
| scripts/export-rig.py | `76f50fa0895079d36c38355680ef6ed6d5f8c5ef74ff76c8833dd49ca1558dd7` | `pipelines/avatar/export-rig.py` |
| scripts/expression-lab.mjs | `ff2f033da6b807ae095bb6c3d4c7cc20ae2679a6fee8927b4815dc97b310f1fe` | `pipelines/avatar/expression-lab.mjs` |
| scripts/expression-mask.py | `6f266e1acbb6961ac929e5e702cdb80693f71c3535151e136c942503561f0ed0` | `pipelines/avatar/expression-mask.py` |
| scripts/expression-gaze.py | `c54d43456fdb79f665ec0112dd6573c26f985aa843f4dca0a4433571371ec9f6` | `pipelines/avatar/expression-gaze.py` |
| scripts/expression-studio.py | `b21c37a4c81de43d4e0578a343e063e82d6c159ce567de6a924d002d27db74b0` | `pipelines/avatar/expression-studio.py` |
| scripts/expression-transfer.py | `582b64e94f7ad6f00c90177d8513bec0e0a91ded008a0cb6f250cf0ae016b455` | `pipelines/avatar/expression-transfer.py` |
| scripts/expressions.mjs | `ed0b12d234436049f4c5d14318857bc9f39badb271c05a0fa3bf01f2477ccc25` | `pipelines/avatar/expressions.mjs` |
| scripts/image-png.mjs | `9635ea4974355c783d6a8fb27d30b70e9aee4d46a4e32b7d8945176592db9ce4` | `pipelines/avatar/image-png.mjs` |
| scripts/image-to-png.py | `3b44d0300fe5f9f621f8754bfc52010869c027eb947de53453e78031bddb1062` | `pipelines/avatar/image-to-png.py` |
| scripts/integrate-expressions.py | `6fbf5da2be722bc1bb55bb42afbd75e1328d1f2ebd93ff80854a14ea34f5c7c3` | `pipelines/avatar/integrate-expressions.py` |
| scripts/late/blender.mjs | `73ca7baf81924813ec79485331584a49251236814e1e556e3b3e80365a93147e` | `pipelines/avatar/late/blender.mjs` |
| scripts/late/expressions.mjs | `d787e50e258afb4df939b1486749724d03095afe2301b400a5352b3273173af9` | `pipelines/avatar/late/expressions.mjs` |
| scripts/late/rig.mjs | `562c8c18913a6f776362654bd83b4f6bda836f6c64308775c23c906200e1b99b` | `pipelines/avatar/late/rig.mjs` |
| scripts/late/undo.mjs | `ca367c5ae87b43ab75fb9b075cb6ae009e231712ecb8d87724faad9d0b3de511` | `pipelines/avatar/late/undo.mjs` |
| scripts/launch.mjs | `7c75ec4193bbab4cc5aa87cc76c05df1ac5366cdb9746d8cdcb8f03d183c8e7b` | |
| scripts/mtoon-export.py | `502eafbfdb83a1fe7c536d0ab26efdaba03f41a27f734f1177266cf889647991` | `pipelines/avatar/mtoon-export.py` |
| scripts/normalize-donor.py | `5a3352a38332ea9f241d58b1fec81815eb1378173074bbe8dfb458c98a040dfa` | `pipelines/avatar/normalize-donor.py` |
| scripts/plan-skirt-colliders.py | `c8eb1be2928fe3863326d9bd43ae2509bbcc54b338d77580c7d5c6af741c4527` | `pipelines/avatar/plan-skirt-colliders.py` |
| scripts/production.py | `135803efb091c0c113b5287376e6207086529b0ef1946c6035006c9355d72547` | `pipelines/avatar/production.py` |
| scripts/project-write.mjs | `9554ad1537d8e65e9030b562acaf6c64557fbb1bd4ddc4b6fda204d4e226a4fd` | `pipelines/avatar/project-write.mjs` |
| scripts/register-images.mjs | `c04a8e2d67e4e89119db3ab28d737d87c2dab9fe1a1e6a4dbc212a234acf74ce` | `pipelines/avatar/register-images.mjs` |
| scripts/requests/kind.mjs | `20a0649f66e04e82e7db56b716776b2c4bf304db03d2b6dbe588cf6db07d7ce9` | `apps/api/avatar/requests/kind.mjs` |
| scripts/requests/kinds/expressions-redo.mjs | `802140be61106572fc39c2e17e6a67f0337dd845f2d0172596fb474e1abb49e5` | `apps/api/avatar/requests/kinds/expressions-redo.mjs` |
| scripts/requests/kinds/expressions.mjs | `e1624fd566abf19ad1acdc7d653fdd0edcb2fb1e7e3b25845f0ff850c05f9510` | `apps/api/avatar/requests/kinds/expressions.mjs` |
| scripts/requests/kinds/free.mjs | `41339a6262773305d9a49cf409dfae2167fc9609f317d3160e1b8636a5663fcc` | `apps/api/avatar/requests/kinds/free.mjs` |
| scripts/requests/kinds/image-fix.mjs | `d78eb23ff11620998afd8878cdd5b86b3178712418e5065b743e742396cfbc82` | `apps/api/avatar/requests/kinds/image-fix.mjs` |
| scripts/requests/kinds/images.mjs | `63bc0d953a497d087a6c29e6e51ee24abe3d164ea2652c851c2c15591d401d73` | `apps/api/avatar/requests/kinds/images.mjs` |
| scripts/requests/kinds/materials.mjs | `f9cb2a7f268b2e09d5f62be3045949a1758abec75ee3413d1f24eb602ec79177` | `apps/api/avatar/requests/kinds/materials.mjs` |
| scripts/requests/kinds/models.mjs | `7c6007425874fd9966ee9a30e88bc8f9b202c1a3bd23df2da1c6d9e71c712c4d` | `apps/api/avatar/requests/kinds/models.mjs` |
| scripts/requests/kinds/regenerate.mjs | `b285cd06dc552108d99d493ca65052951930ad7eea0a6be5cd11a2d48457bf81` | `apps/api/avatar/requests/kinds/regenerate.mjs` |
| scripts/requests/kinds/rig.mjs | `8920f3e4e0141906baf9a19fff94e57170b721e41355fdae71889e7c4170ecf0` | `apps/api/avatar/requests/kinds/rig.mjs` |
| scripts/requests/registry.mjs | `8c6edcad200b36ffde49e4c2b6bd899cc3b796e56f7340f957f0e5449a12037a` | `apps/api/avatar/requests/registry.mjs` |
| scripts/requests/remake.mjs | `7025d9d7337b81fb90af2a0f46886395c43396f6fe853ce069930450e59c3b02` | `apps/api/avatar/requests/remake.mjs` |
| scripts/requests/store.mjs | `22da9ecd9697b3223e04324e80cef849d74c8d2c973b1a50b6350c2f6fcb3ba7` | `apps/api/avatar/requests/store.mjs` |
| scripts/requests/text.mjs | `70292ad406aa6cde8b04e9ccb58c361a376f51032030d7208a3174d95e1d502c` | `apps/api/avatar/requests/text.mjs` |
| scripts/rig.mjs | `06f920291db7f4d67c12bbd7a012622db978af146f4c8a99b3936279a31b142e` | `pipelines/avatar/rig.mjs` |
| scripts/source-blend.mjs | `103454b202b796fe3c02313601b9982cb31f5350ffc3e3551c052e28dcfb1d6b` | `pipelines/avatar/source-blend.mjs` |
| scripts/spring-setup.py | `7a2781671edbff6031da334e04e4449e9408115994637e7afa0ad90904d08541` | `pipelines/avatar/spring-setup.py` |
| scripts/store/atomic.mjs | `b618d1fe9c31b6288eb158227d233e35e225207c1dc46f07df5303dce7e87c22` | `apps/api/avatar/store/atomic.mjs` |
| scripts/store/characters.mjs | `f59bdc74eb773f963cad7e4effc0b756bf1dca15903e307204e81e6d5e3a051e` | `apps/api/avatar/store/characters.mjs` |
| scripts/store/paths.mjs | `a04e46ca98c0f95d87ef4ab04f84869b525ad59b651946dc99448e4144f216aa` | `apps/api/avatar/store/paths.mjs` |
| scripts/store/progress.mjs | `8c5dbfbc6af59127e3cc62aed67f2b58605f20234b77676ce163932f94c22800` | `apps/api/avatar/store/progress.mjs` |
| scripts/store/project-folder.mjs | `ef6f53cd1fac9e6df262117f22fd57bee009a0222dc0e6f5f851906d8f883780` | `apps/api/avatar/store/project-folder.mjs` |
| scripts/store/prune.mjs | `72f43d277e01205414055e8f05b05f2fdeda6465725fcbeab703eb249c4ab9ea` | `apps/api/avatar/store/prune.mjs` |
| scripts/store/settings.mjs | `6f01d1dd1c67a58f0d8dcaac57884136950e48c30c43e8433ea9905ecb15fa4b` | `apps/api/avatar/store/settings.mjs` |
| scripts/transfer-weights.py | `9e1432193a0e0e27835f1112f37583b6afe33bebb819f7fcc292ad0612f8451b` | `pipelines/avatar/transfer-weights.py` |
| scripts/tripo-project.mjs | `2e39d97bb0f67496414ceb5903f935651695072b33991be0f1df6d7f50ea2a1d` | `pipelines/avatar/tripo-project.mjs` |
| scripts/tripo-receive.mjs | `2ea1443663b1905922d5dc5e6398e866740ba4b2e44cafe3580b7e74fa90de6a` | `pipelines/avatar/tripo-receive.mjs` |
| scripts/tripo-upload.mjs | `56fee5dd086c627979a8188b65beb9ceea35efa180b39d40c36476c13e634c2c` | `pipelines/avatar/tripo-upload.mjs` |
| scripts/verify-springs.mjs | `1558eaa46ce410d2184472dfc6089649b0a905232e966f3291e2a86e30d85d72` | `pipelines/avatar/verify-springs.mjs` |
| scripts/verify-gaze.mjs | `d2184c6faf309dac80dbfd54203f82ac5fbe5e8c4a0e9a4fed126b51338e09c6` | `pipelines/avatar/verify-gaze.mjs` |
| scripts/verify-vrm-expressions.mjs | `2494c9fc432da851a7d117341018f67cef8455b094d838a41c56c83700e6543a` | `pipelines/avatar/verify-vrm-expressions.mjs` |
| skills/avatar-expression-authoring/SKILL.md | `fb7006e49713f2dd0e04dc55870af7b5ad41eb86c34d337edf467ce0bf60936c` | `.agents/skills/avatar-expression-authoring/SKILL.md` |
| skills/avatar-expression-authoring/agents/openai.yaml | `71ee430c7a6022d6a225dc507b94954127a1b16eaaec9fca9089917220f5d275` | `.agents/skills/avatar-expression-authoring/agents/openai.yaml` |
| skills/avatar-expression-authoring/references/anatomy.md | `44c0a996ff25792f09d1f4f783f9938159cdd2cdd464780de90b2c23a3dfb3e8` | `.agents/skills/avatar-expression-authoring/references/anatomy.md` |
| skills/avatar-expression-authoring/references/commands.md | `9a124ce009c9bf866ad50983cc9232a966c889acf090cc1bcbfa31873888e3c5` | `.agents/skills/avatar-expression-authoring/references/commands.md` |
| skills/avatar-expression-authoring/references/diagnostics.md | `5a73c51b354b7876b8ac8b520c899d4ab41de134c03ed488c3b39004bc93fb9e` | `.agents/skills/avatar-expression-authoring/references/diagnostics.md` |
| skills/avatar-expression-authoring/references/gaze.md | `b872bdc9af11fa8f5b24971b43006f5e6560810f9e81c8f1db809eed6a761b42` | `.agents/skills/avatar-expression-authoring/references/gaze.md` |
| skills/avatar-expression-authoring/references/integration.md | `f52659f8015a78befbe95c4cf65c98a867c7e7d3e47e77ac0ef493b0cbda6adb` | `.agents/skills/avatar-expression-authoring/references/integration.md` |
| skills/avatar-expression-authoring/references/transfer.md | `2f144f9aa357862208c57f64067446d942801e048f41ee2c60915f638173f79e` | `.agents/skills/avatar-expression-authoring/references/transfer.md` |
| skills/avatar-expression-authoring/references/visual-quality.md | `90029d2711d77c3ce8d6a2746273d674ebb0c9a5eb108137f7fefd9657471afc` | `.agents/skills/avatar-expression-authoring/references/visual-quality.md` |
| skills/avatar-free-edit/SKILL.md | `81b260e4d210d4f6d41edb4ecbaaf451b2dafcdf66d0978abe95a3f8e938342a` | `.agents/skills/avatar-free-edit/SKILL.md` |
| skills/avatar-rigging/SKILL.md | `a7616d0fc1419b8ce2b43a74d9f51d1fe115bf62a980bb4a9b42a44f61d98956` | `.agents/skills/avatar-rigging/SKILL.md` |
| skills/avatar-spring-setup/SKILL.md | `5a79887ed12b82ab32310d3c645cadb4c1f66914bed28707e768412eb752ec5b` | `.agents/skills/avatar-spring-setup/SKILL.md` |
| skills/avatar-spring-setup/references/collider-application.md | `fb9ce870efc9b09713838123fb0796b3a50b081f023a72b2f5e4ba4e4f5754ab` | `.agents/skills/avatar-spring-setup/references/collider-application.md` |
| skills/avatar-spring-setup/references/skirt-placement.md | `f122491591a36becfe5d832ffa6d6d153c072200e8ca8f4afb489b0a43ee5bd6` | `.agents/skills/avatar-spring-setup/references/skirt-placement.md` |
| skills/avatar-weight-transfer/SKILL.md | `50df5722a0338b8ffbb1e46f3fa5153fb3854b4051cee2866ac14e3c2e84ceec` | `.agents/skills/avatar-weight-transfer/SKILL.md` |
| skills/avatar-weight-transfer/references/retransfer.md | `83a761d617cf10657a5bc3bcbecfc28684d91db98162c46ac5e36a56ed388ab1` | `.agents/skills/avatar-weight-transfer/references/retransfer.md` |
| skills/avatar-weight-transfer/scripts/body_finish.py | `9010d4740314dbd9c87037be59f6f620cfc4f8604e37c5866c88accccb268fcb` | `pipelines/avatar/avatar-weight-transfer/body_finish.py` |
| skills/avatar-weight-transfer/scripts/from_guide.py | `d28b37cc089b41188d8287efd54b9c41a941cca3725e282d85a955dfb82edab9` | `pipelines/avatar/avatar-weight-transfer/from_guide.py` |
| skills/avatar-weight-transfer/scripts/replace_body.py | `e4a9d3c692f252eac5e9d8769ac1f29b5fa605930d74ab35c6bfff22a97395eb` | `pipelines/avatar/avatar-weight-transfer/replace_body.py` |
| skills/avatar-weight-transfer/scripts/transfer.py | `7b147cf30fe8e03350cec3da1dcfaa0f685f501f01fcca82b890a17328ab0c23` | `pipelines/avatar/avatar-weight-transfer/transfer.py` |
| skills/character-images/SKILL.md | `e8849e52f6376cc3e722b7e0c794b4e4dd7674b55242b3c2eb6f7690e95b3da6` | `.agents/skills/character-images/SKILL.md` |
| skills/character-images/agents/openai.yaml | `f47e664296ba4a86cdc2cb041ddfb30ca73df87bb0585e34010ddcca93fc3a46` | `.agents/skills/character-images/agents/openai.yaml` |
| skills/character-images/references/claude-image-generation.md | `5c659d69faa764c33b4237867697375683110446ae20b03f5fbf8ac80ba01f67` | `.agents/skills/character-images/references/claude-image-generation.md` |
| skills/character-images/references/painting.md | `ed2aaa3a6ecddcc0a50515f6afe652b58abd18360bce1ef74582650411e198bc` | `.agents/skills/character-images/references/painting.md` |
| skills/character-images/references/part-contract.md | `a07661577e3727117f14baa638dda6dfb08a418bdff753fdef1d0744c157f158` | `.agents/skills/character-images/references/part-contract.md` |
| skills/character-images/references/prompts.md | `d82ba47bdcc4561d1d14d0c1201164dbaa4c42cfc8c9c9d90573fe4f5b00ef1e` | `.agents/skills/character-images/references/prompts.md` |
| skills/character-images/references/reference-research.md | `135b1ee64925c6287425adc0a999b81e77ebe740c18d512a251a49c44b6ba245` | `.agents/skills/character-images/references/reference-research.md` |
| skills/character-images/scripts/check_assets.py | `4559304a64cdb4dcbe4ce7f6510e2e9cf86bf821efb8c564039bd533c0e96b2e` | `pipelines/avatar/character-images/check_assets.py` |
| skills/charakit-project/SKILL.md | `07de811505a633cd0002ad9699b2f8c43774054b24a408e52023cac4bab1a7cb` | `.agents/skills/charakit-project/SKILL.md` |
| skills/charakit-project/scripts/import_models.py | `c76043015411850cb58b01683bd9f7b70755994346ff10c41a38b674c7bd8258` | `pipelines/avatar/charakit-project/import_models.py` |
| skills/charakit-project/scripts/production_data.py | `6004d4e03a9d44dec9e54eb8572d3315db89177746f679876af7095673f0e291` | `pipelines/avatar/charakit-project/production_data.py` |
| skills/charakit-project/scripts/unpack.py | `cb6afee5488fc225f9ceef9b0df95c084fee71843788c09f98ed334711e62491` | `pipelines/avatar/charakit-project/unpack.py` |
| skills/tripo-agent-workflow/SKILL.md | `ff7dff377504fd2bd8afb75708f01f974e32d8bb28aa5d145abd9d381d2e2967` | `.agents/skills/tripo-agent-workflow/SKILL.md` |
| skills/tripo-agent-workflow/agents/openai.yaml | `6753773734e556b26c8f5ed2e95515e4ef2cb3678ff69ff0f893f8a3d7af9007` | `.agents/skills/tripo-agent-workflow/agents/openai.yaml` |
| skills/tripo-agent-workflow/references/retexture-images.md | `5fd7697164d285ac41f6a7785931cc703fa3439e891da807bdc5431a1d2a5f08` | `.agents/skills/tripo-agent-workflow/references/retexture-images.md` |
| assets/donor/weighted-body.blend | `f18be79c8a3ef05eb7d04918025928aa0605a989c813a0872e05b0f55857036c` | `packages/avatar/assets/donor/weighted-body.blend` |
| assets/expression-authoring/deformation-guide.svg | `3c0521ee5d294ae46e510a7ceff97e272bc3d0ccac7bbfde542990aa60716419` | `packages/avatar/assets/expression-authoring/deformation-guide.svg` |
| assets/expression-authoring/feature-poses.json | `974f816529dc8a2cb67632a6b996d9b63e23812626cf9a3fe88d2367ce2f13ff` | `packages/avatar/assets/expression-authoring/feature-poses.json` |
| assets/expression-authoring/pose-guide.png | `e118b416375136cfc1d1df1ed3a14943b16628ef3411292ad2a5e9ca705f9be5` | `packages/avatar/assets/expression-authoring/pose-guide.png` |
| assets/expression-authoring/skin-blink-mask.json | `bd223ed938641505e98b7e3c0fe4178e935b49c61ea404855d3c70bf2c576088` | `packages/avatar/assets/expression-authoring/skin-blink-mask.json` |
| start-windows.cmd | `717a79897b8ddaf22b8ec563b4ac85fa0bd76272888bf9fbad5925a4af3d3f93` | |
| start-mac.command | `d84de957420fdde4ab4cb0b3aec51973ded6d2b80b8967daa4facca31b2404d7` | |
| package.json | `69770a1d7cb54ab63909dd8f040f1e08e6d24ddb48beb393e49281b51754221a` | |
| .gitignore | `3daf22351715e9321f5389b7b40ea4ed2f8da52013b90e5323bf3b61af02ba53` | |
| docs/project-AGENTS.md | `55a4da1ab28e6b6b613d8fdb3084e0b324e42f03b9832da9365c7d42ad5bf9d3` | `.agents/avatar/project-AGENTS.md` |
| THIRD_PARTY_NOTICES.md | `fab0031b1a715dfa4975c97363cab3c32588e3cfc71edc809289dc3aa137de0d` | |
| CONTRIBUTING.md | `0b4cd55f14ed98cbb7461666bee2a30b56e91e8aec1049a03224102c7ba4faf5` | |
| README.md | `69ac8a01b06646b4e3729e4b0d4081f8d95d64463a82007a327d0db64b972fd1` | |
| README.ja.md | `1baaa5a39e428f77eb364576c44baaa5e8328826d99efdb124e27527c52b0477` | |
| README.ko.md | `12c510eaae084cefc4640381972942e06e26abebc01e0f9a6e90841ad509baca` | |
| README.zh-CN.md | `d344b4dacf2fb356091b87b3cd34c0301ae3111f72f0e46c008c1c60462b439b` | |
| docs/tutorial.md | `e6e5bf55b7bac6af871957faf06cc0bb3b63cac6e1eb0b7ce7fcfad2ed3c4de7` | |
| docs/tutorial.ja.md | `00d6f3f6f2aa03819eab66c6c1b56ff50c325f2def33b6533d89637ec9c09f76` | |
| docs/tutorial.ko.md | `05e00cde8b2e40bf0aba66873d28aa0dfebabb1d07d5710638485b75306b4ad6` | |
| docs/tutorial.zh-CN.md | `1f1d99398fcc4fe9c02c5d1489f5a3f998687818f6c26c0d8d06603f04ec2ab4` | |
| docs/setup-claude.md | `77902cee4f30f766b42ad3b160fe30d7726be3053096d25182bdfc95e514235e` | |
| docs/setup-claude.ja.md | `387f68ffe66b80df17e4bc6c7981c3160294dac977703ed60ba6a65c8e49c2bc` | |
| docs/setup-claude.ko.md | `2d1e06c37fdf3bfc6394f65f5c5298ef3a239772308cc74c2b8ce3b92ed5d393` | |
| docs/setup-claude.zh-CN.md | `b1c57030dbf2d7a02e427b4d232d3b70cd94f5277359afbefdce7b13c3b0f8cf` | |
| docs/setup-codex.md | `32fa4f780991d3fcc2bf5b99510412b283e178471b3079b3ac68e92282b29de7` | |
| docs/setup-codex.ja.md | `aa14e6c9728c6627f72d880e58325f085ec3a1e912067db1a88300a591a1fa2e` | |
| docs/setup-codex.ko.md | `b6160deaae52f5a2833a355c5668cbcc7bbcb471d1e53821333bc74c48c84f0b` | |
| docs/setup-codex.zh-CN.md | `6fc921b65c3f68c14f51af2fbbd9b2f073dc3b4d376ff02deec37f4f53a53ddc` | |
| docs/expression-authoring.ja.md | `e1c681d1193018f6834c5f46e0be3e5a9a3b0f7c1ed797ce6fd9329509a08ccd` | |
| docs/vrm-expression-integration.md | `1228958ffb58fb838a7294f188613be6542015814594409c0488947a84c95b8d` | `.agents/avatar/vrm-expression-integration.md` |
| docs/images/readme-hero.png | `24ce599d13d4e9520081349935aab3aed0917c564212cc81f76fa23ea0fde765` | |
| docs/images/readme/showcase-dance.gif | `91459d29f267fb6cdd922dede4fd0a9c745ee8def18f012d2a84e0732a11e7f2` | |
| docs/images/readme/showcase-lobby.gif | `6649f27103393daa080fc161cd0e1fb6b89e84e0040330072486f65dcca0fa6d` | |
| docs/images/readme/model-luna-layout.jpg | `682e40b2c86c38eb2395c77a7fb4ee7730c68dcccc06524619291f33937e4a29` | |
| docs/images/readme/discord-tripo.jpg | `a1e40306807e3fdfdc238a7528ab1d687edf23eff65a14eb56d6bd249f40dbbb` | |
| docs/images/readme/ja/home.jpg | `4f6879300f170c9ce4dcaad70edf9fb27ba01dac78da60cdfbb0592510bfda2c` | |
| docs/images/readme/ja/1-source.jpg | `9c973b1c5f59a0c72a8412bbfade8deaa7b67baae9259a3a47f3f66c5349fc01` | |
| docs/images/readme/ja/2-images.jpg | `8bd916e022c6d0c002085662873e5861e8d8e6c05c26fef9721fba3bf2357c2e` | |
| docs/images/readme/ja/3-mesh-check.jpg | `6f9e780c9aec90921b1c0d71f32d0d937b9e1d46ce6f5c19d9ae5b7b535fb019` | |
| docs/images/readme/ja/4-proportions.jpg | `f862837a584eba6292319a9dbfe8b24144dc1e03e9f71960d6b7a1831cc84492` | |
| docs/images/readme/ja/5-rigging.jpg | `a60b411071de1f78322e789a2ae923bd1eac8379806a7253dec240c12174130a` | |
| docs/images/readme/ja/6-expressions.jpg | `771a02291f4ea44a7cb6c04044695d6f4e3ce97a3eae009324884e36c9723882` | |
| docs/images/readme/ja/7-test.jpg | `336a5be2c06041eef116ebf6bb6b5f65b4968e31e690d7e068e3f18638137e89` | |
| docs/images/readme/ja/preview.jpg | `255a2f5be00302482213ab02177e15839e6c5551b3c21b19b634ef75a25c59cb` | |
| docs/images/readme/ja/free-request.jpg | `dc8f9ee5082d42159935f8da9fb3c0bf5c390dc57e56d6ad0a3434e516c58ff9` | |
| docs/images/readme/ja/settings.jpg | `7580cb27010327437ee2dae9039fb05d6a134be8e8b11358b1a4aca26021bec2` | |
| docs/images/readme/en/home.jpg | `b9d99d6418d4ee88236e2ce8957e7f024f37d2ac05f79b1770278f9fdf3bdf21` | |
| docs/images/readme/en/1-source.jpg | `394ff0946db5aa2566c1d2d3ac1db7e3f95e32d59f0713abe51ec51032328d2a` | |
| docs/images/readme/en/2-images.jpg | `8cc8793a236ed23f677c4534d5e9d552d1397743c2f256c26897014874afad30` | |
| docs/images/readme/en/3-mesh-check.jpg | `5b30881a0dbf5f3f2684067a886e06eb257900c02dbde3c06be8910126dc7056` | |
| docs/images/readme/en/4-proportions.jpg | `cacf2f2e4d5aaee5f1fad02863f77edd872e34feef5eb9dd828b9fca3ef6f296` | |
| docs/images/readme/en/5-rigging.jpg | `22a85ee03a3c9e2444151f68f1dd35117b014d2db799ce37e7830eec96915b63` | |
| docs/images/readme/en/6-expressions.jpg | `9f60dc22c3a386e552f271bef564006794e2e636adbaf3dd2cc596f1c78697e8` | |
| docs/images/readme/en/7-test.jpg | `5402fd0dfb8c5768004b5cf909ea05186588ee7df97fea69593effd4df1be9ed` | |
| docs/images/readme/en/preview.jpg | `f9fa22b548c290b132807989d6462e5abdfe8594dda6bd23a5e17250e4ff7233` | |
| docs/images/readme/en/free-request.jpg | `782b7ad7ee1a49fad55c9076fac3471e1cbf1d7f17382b0534e25b549cd72074` | |
| docs/images/readme/en/settings.jpg | `957ef331f7e13bc3cdb86b1a43b5ce5d57b7ce9e07198fd9a1cc419b5739a808` | |
| docs/images/ja/home.jpg | `9292df50ea63552370e65023b31f4c6a96413a05557e8def694b54a2c0e63a4d` | |
| docs/images/ja/first-launch.jpg | `0698a34aabb1d549f334ec5c789cedd1e7dbf7a473b43a8ed6938bedfe627eba` | |
| docs/images/ja/settings.jpg | `73098f127c1959787a8f18a599ad2c2c883b93107f8908d726a183f35e396ceb` | |
| docs/images/ja/source.jpg | `f2ad99d69f376f6704d18054e656a8dd84637ec2269dbb10502b4cb9ccef53c1` | |
| docs/images/ja/image-marks.jpg | `0df6155f91f896c908cff6d96f844d8a520dd5e145fb1784529a0ec7b9ffb8e4` | |
| docs/images/ja/request.jpg | `5577dbd47865ffe2d267ed67de6b292b577ca620f4e3177dbe76455b858c24dd` | |
| docs/images/ja/working.jpg | `dc33d2f3a0d1d09e955072e26e36fbffd44b140930e173afde644586073617c7` | |
| docs/images/ja/candidates.jpg | `7c4e8f0ff439d1fc2ea8759f3406f086eab9d5b64840cdfeed18eff1e5caaea8` | |
| docs/images/ja/rig.jpg | `2f30df8035627b6de7164f546130b31c66060029b9b0a68981e307fc3b8f78ad` | |
| docs/images/ja/expressions.jpg | `a719e1205742fa68e5b10803b3254ed9b7a46aaf56c360f2d0b919d45530443d` | |
| docs/images/ja/review.jpg | `1ca284a09133f811e702b741e21da3d48fff1c509d628157ec6f31bc2c877880` | |
| docs/images/ja/preview.jpg | `a22508a329eda7ca58949da9902310bebd093cbe296fbb50cf0604b894d7e37b` | |
| docs/images/ja/free-request.jpg | `0d45561faf72709b577308cf944d4811afc27329b910852914380239e12a78da` | |
| docs/images/en/home.jpg | `d8e6cbd796447e89412f424210ad008347b2b5a0e93eebbc01c7b878b4843043` | |
| docs/images/en/first-launch.jpg | `c2f52bf1405eac653f63f0d8c27edda85378252716ef4db2f0ea9ee472ecd4ee` | |
| docs/images/en/settings.jpg | `d39df4be7d81a59527dca1f1342c1400b1fa4a3b6344a42ae34c61b719b52a65` | |
| docs/images/en/source.jpg | `3e30958c91e2e548c7ebf6fcffbb85fc73e4e6d884b0604a2690f8bc76e48f2b` | |
| docs/images/en/image-marks.jpg | `44eac9d26d8fc0184f3727cda5ae9126ce2802c15207610be3bef1661d6f9d0b` | |
| docs/images/en/request.jpg | `21a83c661db1194ba0d38037316a8b3edec68f6e86aa81e02b6682a57d9c34c6` | |
| docs/images/en/working.jpg | `41d8819196b5ce5e41aec302687cee42e4df306b40571fb0ca13dadee6889164` | |
| docs/images/en/candidates.jpg | `2664bd18d37a7ee2574cc39fe22a956bce9cb3d2a1ced90c560926d225abcd9b` | |
| docs/images/en/rig.jpg | `5bf2d8a7185c635298922bc7ad14ad7b30bd225745f6c931b2975280fe38b081` | |
| docs/images/en/expressions.jpg | `23ed15a90eb2ddc6e849fdd70f316ecb5a428d5579bf7cf07aeb0c45c319974a` | |
| docs/images/en/review.jpg | `5fb601a3840694f5db950df2d4a44dff98fe7d2625baebb560034ec558f2b9fe` | |
| docs/images/en/preview.jpg | `c462b217242287eb69fec5955f03a9a2a75ca01dec117eb232a98da26c79d612` | |
| docs/images/en/free-request.jpg | `f7e617b00ae4166513e7709f8462fc2cdb9ef2574816e59eda4e5cc722b3748a` | |
| docs/images/ko/home.jpg | `eb341b7a2465eeb3ea51244a21f0fc963b663b9374cbeb947bab8ea0616e86f5` | |
| docs/images/ko/first-launch.jpg | `bd1f23ac3767ee33a8f8678f624ba31bc013d157881b1c6767152e5b4a244a71` | |
| docs/images/ko/settings.jpg | `ccce1ca828874303ef2a18ed5de69ca7802188cfd59882db7b709b39dff4d828` | |
| docs/images/ko/source.jpg | `503573252eaf735785bfa489807364dcef4fa8c2a0074bfcd040ae8420a53317` | |
| docs/images/ko/image-marks.jpg | `e831150d36ec60f15dde6401abab700aeb32f87e94c344f3372b8660be7f7053` | |
| docs/images/ko/request.jpg | `b5973f3b7e9408f21642904de9cd393cdc62a908eaf0c5f8b9b4b4fad264a202` | |
| docs/images/ko/working.jpg | `4c4feb3ebda022cafc7cdb3c2b8179caaf2e50ecb8a9cc5fa8cb826ecdd6ca87` | |
| docs/images/ko/candidates.jpg | `7515d8c6ae20a74febe3da94d474ad2e1b9ac5057ea5836045028a603313d4a1` | |
| docs/images/ko/rig.jpg | `d95a9e1b85c8cb73cdc39db6ddd54e2ad73645d5281361a5bb0b7f2bf9cbd058` | |
| docs/images/ko/expressions.jpg | `6e0e5edc0e82766b7d4ae8d229f525a7d384a5d835860d62430a2482767baf66` | |
| docs/images/ko/review.jpg | `121bbd2005d8e0a43401c0edaf4b528f28b492380816fe04d0b56622e8c70ce5` | |
| docs/images/ko/preview.jpg | `fccf33105e939a62499d12eb8647f1e3fff3bf02f7c9d31cb2cdfedf5fc88f0c` | |
| docs/images/ko/free-request.jpg | `87e68dc9ad50da144ecc9ea6df99f950bb3b491338c3756ce5dda58c9e3e7698` | |
| docs/images/zh-CN/home.jpg | `b8a9a9bbf6f216f07d2d6640768bfbf7a747c5f1b7ac9f13de4dfc1d6dee18c0` | |
| docs/images/zh-CN/first-launch.jpg | `2f3b081b7b05e3bd89b40704938a1496b913b22f58b67fa21882aa7ec4858e58` | |
| docs/images/zh-CN/settings.jpg | `7be9be703a14849d0552bdc68728eee929d1748253292935616f669b91d0f5a4` | |
| docs/images/zh-CN/source.jpg | `c9f1c304e3dbfa3cf3e6413b59c77676a2f7837ec5dc2ed2914b1c7e0bb884b0` | |
| docs/images/zh-CN/image-marks.jpg | `2d7458fb984466baa839d48355ad741e9852c17669e3b616310cac6660384c1d` | |
| docs/images/zh-CN/request.jpg | `85781503eaf543ac757504d8761833c2da8c6004b1a6c78ff22269fbb485dc03` | |
| docs/images/zh-CN/working.jpg | `0c914883104a96d65ece8cd646f1e061167f96e3d7a18df01fbe30926092b531` | |
| docs/images/zh-CN/candidates.jpg | `39a58a51c548b338392f352b05d4133580dbaa86e052addbe42ab1429bdef0a2` | |
| docs/images/zh-CN/rig.jpg | `3aa89c72e9e10b827a3499ec7132268a8e4df071562613dbfad6943576d68e6b` | |
| docs/images/zh-CN/expressions.jpg | `51207bfe4357f3271abc3e60b6e2dbb78f30a59d2b2ee823eb7911f2618f52fd` | |
| docs/images/zh-CN/review.jpg | `901bdd98846748e52d8ec23bd3292e7657c7a1bdf838dca35a5e2a6cc732fd2d` | |
| docs/images/zh-CN/preview.jpg | `d678f23b392da075a9071bc8848359a7d4db9d7bdc2c446d89ab2af04e9f5c11` | |
| docs/images/zh-CN/free-request.jpg | `dbdd6fda16b22bf3945ea130bbb637289d14f2d2dd4abe4fe535c5366e1edc6f` | |
| AGENTS.md | `f242aba7d38610adbe20e44eafd539300058e32e200e8ce1495d1da80d621669` | `.agents/avatar/AGENTS.md` |
| CLAUDE.md | `d631d88045f74623d568adfb4783b72e3d1b732330d749bc6c72e6648d4581d3` | |
