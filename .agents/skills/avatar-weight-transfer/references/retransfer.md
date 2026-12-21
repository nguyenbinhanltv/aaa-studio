# 仕上げを保つ再転送

仕上げ済みのモデル（揺れもの・衝突・手で直した材質があるもの）で、体のウェイトだけを作り直すときの手順です。完成したモデルを新規の経路（`pipelines/avatar/rig.mjs weights`）に通しません。

1. 現在の編集用Blend、対応する正本、素体、元のTripoガイドを確認します。未保存の編集がある場合はその内容を別名の作業用Blendへ保存してから使います。古い制作途中のBlendへ戻しません。
2. `rig['charakit_rig_guide_v1']`または制作時の保存ガイドを使います。既にレスト調整された完成リグを元のTripo配置として使いません。ガイドが失われていたら元の返却FBXと元部位との対応を確認し、推測した配置で続行しません。
3. キャラクターのフォルダを `output/` などの別の場所へ複製して**再構築用コピー**を作り、その`project.json`だけを`mode: "parts"`と元の`rigGuide`に設定します。元の頭・体・分離判定と`sourceStamp`の一致を確認します。正本やユーザーの原本をpartsへ戻しません。
4. 新しい背景Blenderで`from_guide.py`のprepare、`transfer.py`のtransfer・finishを実行します。素体のパス・リグ・メッシュ名を明示します。現在の完成シーンへ部位FBXを読み込まないため、手動材質の上書きや名前衝突を避けられます。
5. 完成シーンの作業コピーを別の背景Blenderで開き、`replace_body.py`を実行します。置換する体メッシュと新リグ名を明示します。頂点数と面の順序が違う場合は停止します。手動の形状・トポロジー変更がある場合は、その編集を残せる対応を先に決めます。

```json
{
  "armature": "現在のリグ名",
  "replacement_blend": "/absolute/path/to/finish/weighted.blend",
  "replacement_armature": "新しい体側リグ名",
  "meshes": {"現在の体メッシュ名": "新しい体メッシュ名"},
  "output_blend": "/absolute/path/to/work/reweighted.blend"
}
```

```sh
blender --background CURRENT.blend --disable-autoexec --python-exit-code 1 --python KIT/skills/avatar-weight-transfer/scripts/replace_body.py -- CONFIG.json
```

骨名は同梱素体の名前を維持します。名前を変更したモデルでは`bone_map`に新骨名→既存骨名の完全な一対一対応を指定します。スクリプトは体側の骨・対象メッシュの変形ウェイト・レスト調整後の座標だけを置換します。その他の骨・メッシュ・ウェイト・UV・材質・画像、揺れ物の値・参照を保持検査し、コライダーは元のworld位置を新しい親骨のlocal座標へ戻します。

保存した Blend を `node pipelines/avatar/rig.mjs finish CHARACTER --blend 保存したBlend` で同じキャラクターへ登録します（確認用 VRM と揺れものの検査を1回の Blender で行います）。確認用 FBX だけでは VRM の設定を保てません。新規の揺れものの分類・骨の生成をやり直す必要はありません。見た目はユーザーが動作確認で判断します。

## 素体の正規化（素体を直す依頼があるときだけ）

判定対象は実際の変形ボーンに対応する頂点グループです。マスクや作業用の非ボーングループを合計に含めません。正規化済みなら変更不要です。

指定素体を修正する必要がある場合、`pipelines/avatar/normalize-donor.py`は骨への影響の比率を保持し、影響数を削らず正規化します。非ボーングループ、骨、形状は保持します。各変形骨を3軸へ回した姿勢で処理前後の実変形を比較し、差が許容値を超えたら保存しません。入力とは別名へ出力して確認後に採用します。素体の原本更新は、その依頼がある場合だけ行います。
