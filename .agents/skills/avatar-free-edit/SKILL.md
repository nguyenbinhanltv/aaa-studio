---
name: avatar-free-edit
description: "Read it for a free request (free) from the Character workshop: change a finished character as the user wrote it and as the attached pictures show, in a working Blend, then rebuild the review VRM. Holds the editing rules that go with every free request. The instructions are in Japanese."
---

# 自由依頼（free の依頼）

完成したキャラクターを、ユーザーの修正依頼に沿って直します。依頼文には「種類」「内容」、添付があるときは画面の画像の場所、最後に下の**編集の基本ルール**が入っています。

## 編集の基本ルール（アプリが依頼文に添えるひな形）

```text
【編集の基本ルール（きゃらくるが添えます）】
・Blenderの操作は、MCPではなくComputer Useで行ってください。
・完成品を直接上書きせず、作業用のBlendで直してから書き出してください。
・直したら確認用VRMを作り直し、自動検査を通してください。
・ユーザーの修正依頼に沿って修正してください。
```

アプリの画面（自由依頼 →「添える基本ルールを見る」）と同じ文です。文を変えるときは `packages/avatar/steps/late-data.mjs` の `RULES` も一緒に直します。

## 手順（画面の「作業の流れ」の4行）

| 手順 | 画面の1行 | やること |
| --- | --- | --- |
| 1/4 | 依頼の内容と添付を読んでいます | 依頼文と、添付があれば `begin` の出力の `attachments`（画面の画像。左が今のモデルで、右に採用した画像が並んでいることがある）を見る。`node pipelines/avatar/rig.mjs edit CHARACTER` で、今のモデルの制作元 Blend を `work/character.blend` に用意する |
| 2/4 | 作業用のBlendで直しています | `work/character.blend` を Blender で開き、Computer Use で直して保存する |
| 3/4 | 確認用VRMを作り直しています | `node pipelines/avatar/rig.mjs finish CHARACTER` |
| 4/4 | 自動検査を通しています | 出力の `warnings` を確かめて `complete` |

- 依頼の範囲だけを直します。体・リグ・材質・物理・表情のうち、依頼に関係しないものは変えません。
- 種類ごとに読む Skill：
  - **色や柄**：材質とテクスチャを Blender で直します。テクスチャの画像を描き直すときは、元の UV と解像度を保ちます。
  - **形を少し直す**：対象のメッシュだけを編集します。頂点数を変えたら、その部分のウェイトも仕上げます。
  - **揺れもの**：[avatar-spring-setup](../avatar-spring-setup/SKILL.md)（`spring-setup.py` の `setup`・`update-centers`、スカートのコライダー）。
  - **表情**：[avatar-expression-authoring](../avatar-expression-authoring/SKILL.md)。表情を足す・直すときは `node pipelines/avatar/expressions.mjs init CHARACTER` から始め、`node pipelines/avatar/expressions.mjs register CHARACTER` で体へ付け直します（この場合は上の手順3の代わり）。
  - **体のウェイト**：[avatar-weight-transfer の再転送](../avatar-weight-transfer/references/retransfer.md)。
- 今の表情は、作業用の Blend に入ったまま保たれます（`node pipelines/avatar/rig.mjs finish` は表情の登録を引き継ぎます）。
- 見た目の良し悪しで止まりません。直した結果はユーザーがプレビューで確かめ、必要ならもう一度自由依頼をします。
