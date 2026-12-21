# スカート用コライダーの登録と保持

既存のスカートチェーンへ、太ももカプセルとチェーン専用の球状ガードを追加します。新規制作でも再調整でも、先に揺れ骨・ウェイト・部位別計画を`spring-setup.py`で登録します。骨やウェイトをこの工程で再生成しません。

## 観察から設定を作る

[配置](skirt-placement.md)に従い、モデルの脚の太さ・衣装との間隔からパラメーターを決めます。左右脚、対象チェーン、壁を作る連続した2関節、作用する脚を明示します。全スカートへ他方向の壁まで一括適用しません。髪・袖の参照は保持します。

`apply-skirt-colliders.py`は保存Blendの実骨からworld点を採取し、共通の配置計算を使ってVRM Add-onへ登録します。入力例の骨名と数値は説明用です。モデルごとに置き換えます。

```json
{
  "armature": "Rig",
  "legs": {"left":["upper_leg.L","lower_leg.L"],"right":["upper_leg.R","lower_leg.R"]},
  "body_origin": [0,0,0],
  "parameters": {"capsuleStart":0.1,"capsuleEnd":0.88,"capsuleRadius":0.068,"wallRadius":0.45,"hitRadius":0.016,"clearance":0.012},
  "chains": [{"name":"skirt_front","mid":"skirt_front_mid","end":"skirt_front_end","owners":["left","right"]}],
  "straps": [],
  "output_blend": "/absolute/path/to/work/skirt-trial.blend"
}
```

- `body_origin`はBlenderのZ-up worldで、体の中心軸上の点です。脚とスカートも同じレスト姿勢で採取します。
- `mid`と`end`は対象springのjoint列で連続している骨です。`hitRadius`はmid関節に設定済みの値と一致させます。剛性・減衰などを調整する場合は、その変更を計画へ明示して先に設定します。この処理自体は物理値やcenterを変更しません。
- `straps`には、既存グループを残したまま共通脚カプセルだけを追加するチェーン名を指定します。スカートの参照は共通脚カプセル＋自分専用の壁グループに置き換えます。
- スケール・鏡映・shearを含む親変換は、配置計算が対応していないため拒否します。通すために元モデルへ無条件でTransform Applyしません。

```sh
blender --background BASELINE.blend --disable-autoexec --python-exit-code 1 --python pipelines/avatar/apply-skirt-colliders.py -- CONFIG.json
```

別名Blendと配置・保持レポートを出力します。同じリグへの二重適用は拒否するので、次の試行は保存した基準コピーから始めます。既存コライダーの本体は消さず、新規UUIDで必要な追加と参照変更だけを行います。以前の別手段によるガードが既にある場合は、それを含む構成を確認し、不要な追加を避けます。

## 保存したら

スクリプトは骨の位置・親・roll、メッシュの頂点・面・UV・ウェイト・材質の割り当て、MToon、既存のコライダー、対象外のチェーンが変わっていないことを比べます（壊れていないかの確認です）。衝突あり／なしの比較や脚上げの診断は、標準の流れでは行いません。1つの案を設定して渡し、めくれ・めり込みなどの見た目はユーザーが動作確認で判断します。

作業用のコライダーの Empty が大きく見えても、効くのは参照するチェーンだけです。出力の Blend を作業用 Blend（`work/character.blend`）として保存し直し、[揺れもの](../SKILL.md) の仕上げへ戻ります。動作確認でユーザーから不満が出たときは、その方向に絞って次の案を作り、何を固定して何を変えたかを記録します。
