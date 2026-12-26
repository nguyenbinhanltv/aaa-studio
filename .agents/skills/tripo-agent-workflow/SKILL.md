---
name: tripo-agent-workflow
description: "Read it for the model requests of the Character workshop (models, regenerate, materials): generate one head and one body without texture through the Tripo Studio MCP (paid, ask first), then after the user's choice split and classify the parts, lay out UVs, texture at 4K, assemble, match the proportions roughly and register it all in the character's folder. The instructions are in Japanese."
---

# Tripo Studio MCP でモデルを作る

Tripo の操作はすべて Tripo Studio MCP で行います（ブラウザの画面操作はしません）。依頼文の開始コマンド（`agent-session.mjs begin`）の出力にあるキャラクターのフォルダを `CHAR` とします。各手順の始めに `node pipelines/avatar/agent-session.mjs progress <url> <requestId> --step i/n --line "<手順>"` で知らせ、登録まで済んだら `complete`、続けられなければ理由を添えて `fail` を呼びます。分類や再テクスチャの途中で止まりません。依頼された生成・UV・テクスチャを工程ごとに承認し直しません（追加の購入やプランの変更だけ確かめます）。クレジットは確実に作れることを優先します。ただし、メッシュ確認の候補（models・regenerate）はテクスチャ無しで作って節約します（その画面はメッシュの不具合を確かめるためのもので、テクスチャは materials で部位ごとに初めて付けます）。

| 依頼 | 手順（`--step` の番号と名前） |
| --- | --- |
| models | 1 8枚の画像を Tripo へ送る / 2 頭のメッシュを生成する / 3 体のメッシュを生成する / 4 モデルを受け取って登録する |
| regenerate | 1 4枚の画像を Tripo へ送る / 2 メッシュを生成し直す / 3 受け取って置き換える |
| materials | 1 頭と体をパーツに分ける / 2 パーツを分類する / 3 UV を展開する / 4 テクスチャの見本を描く / 5 テクスチャを付ける / 6 組み立てる / 7 頭身を大まかに合わせる |

最初に `node pipelines/avatar/early.mjs info CHAR` を読みます。8枚の画像のパス、idempotency key の頭（`keyPrefix`）、候補・分割・部品・テクスチャ分類の状態とファイルのパスが出ます。

## 基準と前提

- 入力は採用済みの8枚（頭と体の各4方向）です。頭には髪をすべて含め、体はTポーズです。画像が足りない・Aポーズ・方向が明らかに合わないときは fail で画像の工程へ戻します。勝手に1枚の画像からの生成に落としません。
- **分割した後のメッシュを基準にします。** 再テクスチャでは、基準の頂点の位置と面の構成を変えずに、UV と材質だけを移します。Tripo から戻ったメッシュで置き換えず、作り直し（リメッシュ）や面の削減をかけません。
- 返ったモデルの向きは、受け取りのコマンドが決まった回転（`[0,0,-90]`）で直します。左右対称の形から向きを推測して直しません。キットの FBX を Tripo へ上げるときは、`tripo_import_model` に列優先の `transform_matrix` `[0,0,-1,0, 0,1,0,0, 1,0,0,0, 0,0,0,1]` を渡します（`export_orientation` は指定しません）。
- 形の意味（部品の役割、分類、揺らす範囲）は目で見て決めます。決まった後の処理はコマンドで行います。

## MCP の共通の決まり

- **署名付きURL・アップロード許可・object key をファイルやログに残しません。** URL は受け取りのコマンドに標準入力で渡します。
- アップロードは `pipelines/avatar/tripo-upload.mjs` だけで行います。
  1. `node pipelines/avatar/tripo-upload.mjs --plan FILE...` で、ファイルごとに呼ぶ許可のツールと引数が出ます。
  2. そのとおりに許可を取ります（15分で切れ、1回しか使えないので、取ったらすぐ送ります）。
  3. 許可の結果の JSON をファイルと同じ順の配列にして標準入力で渡します：`node pipelines/avatar/tripo-upload.mjs FILE1 FILE2 ...`。Claude Code の Bash でヒアドキュメントが拒否されたら、PowerShell の `$g = @'…'@; $g | node pipelines/avatar/tripo-upload.mjs FILE...` を使います。
  4. 全部 `ok: true` なら、各許可の `object_key` を次の呼び出しへそのまま渡します。`412` は送信済み（そのまま使える）、`403`・大きさ違い・期限切れは今のファイルで許可を取り直します。
- **idempotency key**：同じ意図には同じ key。形式は `<keyPrefix>-<工程>-<対象>` です。同じ key で呼び直すと前の結果が返るだけで、作り直されません。引数を変えたら新しい key にします。やり直しは末尾に `-r2`、`-r3`…（`info` の今の記録の key を見て次の番号）。分類を上げ直すときは、その分類の `import`・`uv`・`texture`・`export-texture` をすべて同じ `-rN` にそろえます。

  | 呼び出し | `<工程>-<対象>` |
  | --- | --- |
  | 生成 `tripo_multiview_to_model` | `generate-head`／`generate-body` |
  | 分割 `tripo_segment_model` | `segment-head`／`segment-body` |
  | 分割の書き出し `tripo_export_model` | `export-segment-head`／`export-segment-body` |
  | 取り込み `tripo_import_model` | `import-<分類>` |
  | Smart UV `tripo_uv_unwrap` | `uv-<分類>` |
  | 再テクスチャ `tripo_texture_model` | `texture-<分類>` |
  | 再テクスチャの書き出し `tripo_export_model` | `export-texture-<分類>` |

- 受け取りの `taskId`・`modelId` には、その結果を作った処理（生成・分割・再テクスチャ）のものを、書き出しを挟んだら `exportId` に書き出しの `export_id` を入れます。書き出しのタスクの ID は入れません。`idempotencyKey` は結果を作った処理の key です。
- 受け取る URL の期限切れ（401／403／410 または期限超過）は、同じ `model_id`／`export_id` で `tripo_get_model_asset`／`tripo_get_model_export` を呼び直して新しい URL を渡します。生成や書き出しをやり直しません。

### 処理を待つ

`tripo_get_model_task` で `status: success` を確かめてから `model_ids`／`export_id` を読みます。

| 処理 | 目安 | 確かめる間隔 |
| --- | --- | --- |
| 生成 | 1分〜2分半 | 30秒 |
| 分割 | 1〜2分（`submit` のまま1分半以上のことがある） | 30秒 |
| 取り込み・書き出し | 5〜40秒 | 10秒 |
| Smart UV | 10〜45秒 | 10秒 |
| 再テクスチャ | 40秒〜1分半 | 15秒 |

- 間をあけるには `node -e "setTimeout(()=>{},30000)"` を使います（Claude Code では `sleep` が拒否されます）。
- 待つ間は依存しない作業を進めます。頭と体は同時に依頼し、先に終わった側から次へ。再テクスチャは分類ごとに並列に進め、待つ間に次の分類の見本やアップロードを用意します。同時に走らせる数はプランの枠に合わせます（枠を超えた分は `submit` のまま待たされます。2026-12-05 の実地では、頭と体を同時に依頼すると後の方は先の方が終わるまで `submit` でした。異常ではないので、やり直さずに待ちます）。
- 目安の3倍を過ぎても `submit`／`queued`／`running` なら、同じ `task_id` で確かめ続けます。依頼の結果が分からない（応答が途切れた）ときだけ、`tripo_get_model_task_by_idempotency_key`（`action: "recover_task"`、同じ key）で探します。`found: false` や `admission_unconfirmed: true` なら止まって知らせます。
- 待ちきれないことを理由に、新しい key での依頼のやり直しやキャンセルをしません。1つの処理が15分を超えて進まない、または `failed` などで終わったら、`task_id` と状態を添えて fail し、ユーザーの判断を待ちます。

## models：頭と体をテクスチャ無しで生成する

1. `info` の8枚（頭・体の front／left／back／right）を1回のアップロードで送ります。
2. `tripo_multiview_to_model` を頭と体で1回ずつ、同時に呼びます：`family: "smart_mesh"`、`model_version: "Nexus-v2.0-20260801"`、`front`／`left`／`back`／`right` に画像の key、`quad: true`、`face_limit: 20000`、**`texture: false`**。`texture: false` のときは `texture_quality`・`delight`・`pbr` を渡しません（MCP の決まり）。key は `generate-head`／`generate-body`。
3. `tripo_get_model_asset` の `model_url`（四角面の FBX、テクスチャ無し。書き出しは不要）を、`role` `head`／`body` で受け取ります（下の「受け取り」）。受け取った頭と体がそのまま候補になり、ユーザーがメッシュ確認の画面で形を確かめて決定します。

## regenerate：頭か体だけを生成し直す

依頼文にある部位（`head` か `body`）だけを、models の手順（`texture: false`）で生成し直します（その部位の4枚、key は `generate-<部位>-r2` など）。同じ `role` で受け取ると置き換わり、その部位の分割と、分析から後が外れます。もう片方はそのままです。

依頼文に「直したいところ」（`input.note`）があれば、受け取ったメッシュでそこが直ったかを確かめてから `complete` します。`begin` の出力に `attachments` があれば、それはユーザーが依頼したときの画面です：左が今のメッシュ、右に採用した画像が並んでいることがあります。同じ画像・同じ設定でもう一度生成するだけにせず、直したい所の原因が画像にあるか設定にあるかを先に見ます（画像の描き直しは「画像」の工程の依頼です。必要なら、その旨をユーザーに伝えます）。

## materials：分割から組み立てまで

### 1 頭と体をパーツに分ける

1. `tripo_segment_model` を候補の `modelId`（`info` の候補の tripo 記録）に直接かけます：`segmentation_granularity: "simple"`、key `segment-head`／`segment-body`。候補はテクスチャ無しなので、分割の結果もテクスチャ無しです（使うのは形だけで、テクスチャは5で付けます）。
2. 結果は三角面の GLB なので `tripo_export_model`（`format: "fbx"`、`fbx_preset: "blender"`、`texture_packaging: "embedded"`（FBX では必須。テクスチャが無くても同じ指定）、key `export-segment-…`）で FBX にし、`role` `segmented:head`／`segmented:body` で受け取ります。
3. `node pipelines/avatar/tripo-project.mjs CHAR analyze` で、頂点でつながった部品ごとに分けます（Blender）。面が8枚以下の部品は**破片**として扱い、同じ側（頭か体）の最も近い大きい部品とその距離が `nearest`／`distance` に記録されます（出力の `fragments`）。`simple` の分割では、部品の大半がこの破片です（実地で頭198のうち183、体353のうち316）。

### 2 パーツを分類する

1. `node pipelines/avatar/tripo-project.mjs CHAR overview` で、部品を確かめる画像を作り、出力の `images`（`CHAR/work/overview/`）を見ます。頭と体それぞれの正面・左・背面で、`parts-*` は大きい部品を色分けして番号を付け、破片を灰色にしたものです。番号 `25` は部品 ID `head_00025`（体の画像では `body_00025`）です。**意味の分類はこの画像を見て行います。** 大きさ・位置・連結数だけで髪や肌を決めません。分からない部品だけ、`inventory` の FBX を作業用の Blender で単独表示して確かめます。
2. 各部品に `head`・`hair`・`body` の役割を付けます。髪は頭と同じ座標系です。
3. テクスチャは[5分類](references/retexture-images.md#テクスチャ用の5分類)に従い、`hair`・`head`・`upper_body`・`lower_body`・`accessories` へ全部品を重複なく割り当てます。**下半身は腰の衣装・スカート・脚・靴を一組にします。** 脚・靴・スカートだけの分類は作りません。初期8枚の頭／体の分け方は変えません。
4. **揺れ物のグループはテクスチャとは別に**、同じ部品 ID で指定します。スカートと脚を揺れ物のために分けていても、テクスチャでは同じ下半身です。スカート・リボン・髪束など揺れ方に必要なまとまりで指定し、テクスチャの分類や枚数に合わせません。大きなリボンをアクセサリーにしても、揺らすかは別に決めます。対象がなければ確かめたうえで空の配列にします。
5. 分けたい境界がつながった面の中にあるときは、画像を示して次の選択肢をユーザーに確かめます：**Blender で分けてみる（不安定・時間がかかる）／頭か体を生成し直す（比較的安定）**。勝手な切断・省略・全身を1分類に押し込むことはしません。手で形を変えたら、変えたモデルを登録し直し、分析からやり直します。
6. `node pipelines/avatar/tripo-project.mjs CHAR CHAR/work/classify.json` で登録します。`"fragments":"nearest"` を付け、**大きい部品だけ**を分類に書きます。破片は、最も近い大きい部品と同じ役割・テクスチャの分類・揺れ物の分類へ寄せられます（出力の `fragmentsAssigned`）。寄せる距離の上限は `fragmentDistance`（既定 0.01）で、それより遠い破片は ID を挙げて止まるので、その破片を分類に書き足します。名指しした破片はその指定が優先されます。
7. 登録後にもう一度 `overview` を実行すると、テクスチャの分類で色分けした `groups-*` も出ます。髪の破片が顔に寄っていないかなどを確かめ、違えば分類を直して登録し直します。

```json
{"action":"classify","fragments":"nearest","classification":{
 "roles":{"head_00001":"head","head_00002":"hair","body_00001":"body","body_00002":"body","body_00003":"body"},
 "textureGroups":[
  {"id":"head","name":"頭","components":["head_00001"]},
  {"id":"hair","name":"髪","components":["head_00002"]},
  {"id":"upper_body","name":"上半身","components":["body_00001"]},
  {"id":"lower_body","name":"下半身（衣装・脚・靴）","components":["body_00002"]},
  {"id":"accessories","name":"大きなリボン","components":["body_00003"]}],
 "springGroups":[{"id":"skirt","name":"スカート","kind":"skirt","components":["body_00002"]}]}}
```

部品 ID は `analyze` の結果の実在するもの。`roles` は（`fragments` を付けたときは大きい部品の）全部品を書き、テクスチャは全部品をちょうど1回、揺れ物は対象だけをちょうど1回指定します。揺れ物の ID は小文字英字で始まる英数字・`_`・`-` の60文字以内、`kind` は `hair`／`skirt`／`ribbon`／`strap`／`other`。頭由来の揺れ物は `hair` の役割の部品だけです。頭と体の部品は同じグループに混ぜられません。

### 3 UV を展開する

1. `node pipelines/avatar/tripo-project.mjs CHAR prepare` で、分類ごとの FBX（分類内を1つのマテリアルにまとめたもの）と正面・背面のワイヤーガイドを作ります。
2. 分類ごとに：`prepared` の FBX をアップロード → `tripo_import_model`（上の `transform_matrix`、key `import-<分類>`）→ **`tripo_uv_unwrap` で Smart UV を先に**（`uv-<分類>`）。

### 4 テクスチャの見本を描く

[見本の制作](references/retexture-images.md#見本の制作)に従い、分類ごとに正面と背面を描いて `references` で登録します。

### 5 テクスチャを付ける

ここで初めてテクスチャが付きます。分類ごとに：`info` の `textureGroups[].references.front/back`（登録後の PNG）をアップロード → `tripo_texture_model`（UV 展開の結果のモデル、`images` に正面・背面の key、`texture_quality: "detailed"`、`delight` は制作設定の `removeLighting`（既定 false）、key `texture-<分類>`）→ `tripo_export_model`（`fbx`、`blender`、`embedded`、`texture_size: 4096`、key `export-texture-<分類>`）→ `role` `texture:<分類>` で受け取ります（向きは既定の `[0,0,-90]` のまま。`taskId`・`modelId` は再テクスチャの処理と結果、`exportId` は書き出しの ID）。同じ参照画像の key は、複数の分類の `tripo_texture_model` に使い回せます。部品名を指定した再テクスチャは使いません。再メッシュや面の削減をかけません。

### 6 組み立てる

`node pipelines/avatar/tripo-project.mjs CHAR assemble` で、元の部品へ UV と材質を戻し、揺れ物を別メッシュにして組み立て、MToon を適用した `assembly.blend` を保存します（Blender）。

- 標準エラーの `WARNING`（Smart UV の上限、4096 でないテクスチャ、UV を近くの面から補った位置）を見て、補った位置があれば complete の報告に書きます。
- 失敗はエラーに分類の ID が付きます。その分類を取り込みから `-r2` で上げ直します。直せなければ、軸・基準の部品・面の構成・テクスチャを調べ、対応が取れないものを成功として扱わず、その部位を示してユーザーに伝えます。

揺れ物の分類だけを変えたときは、今のテクスチャを保ったまま組み立て直せます。組み立て直したら7もやり直します。

### 7 頭身を大まかに合わせる

頭身の画面を開いた時点で、頭が体に大まかに合っているようにします。ユーザーはそこから仕上げるので、厳密に合わせ込まず1回で済ませます。

1. `node pipelines/avatar/early.mjs place CHAR` を実行します（書き込みません）。正面の三面図（`threeView`）と頭の正面の画像（`headImage`）のパスと大きさ、自動で読んだ行（三面図の頭頂 `top`・肩の線 `shoulder`・足の裏 `feet`、頭の画像の上端 `top`・下端 `bottom`）が出ます。行は画像の上から数えたピクセルです。
2. 2枚の画像を見て、**顎の先の行**を決めます：三面図の顎 → `--chin`、頭の正面の画像の顎 → `--head-chin`。自動の行が明らかに違うときだけ `--top`・`--shoulder`・`--feet` で直します（肩の線は、Tポーズの腕の上端の高さ）。
3. `node pipelines/avatar/early.mjs place CHAR --chin <行> --head-chin <行>` で書き込みます。体はそのまま、頭（と髪）の大きさと高さを三面図の頭身に合わせ、前後・左右は頭の下端を首の上に置きます。頭が首から浮くときは首に乗るまで下げます。出力の `report.heads`（頭身）と `warnings` を見て、顎の行の読み違いがあれば直してもう一度実行します。
4. 三面図か頭の正面の画像が無い・読めないときは、合わせずに（既定の位置のまま）進め、complete の報告に書きます。

## 受け取り

```text
node pipelines/avatar/tripo-receive.mjs - CHAR
```

標準入力に受け取る結果の配列を渡します（URL をディスクに残さないため）。

```json
[{"role":"head","url":"<model_url>","taskId":"...","modelId":"...","idempotencyKey":"..."},
 {"role":"body","url":"<model_url>","taskId":"...","modelId":"...","idempotencyKey":"..."}]
```

- `role`：`head`・`body`（候補を置き換える）、`segmented:head`・`segmented:body`、`texture:<分類>`。複数をまとめて受け取れます。FBX を検査・測定し、`CHAR/work/tripo/` に保存してキャラクターへ登録します。`--no-register` は保存だけです。
- **MCP が使えないとき**は、手元の FBX を `url` の代わりに `"file":"head.fbx"` で渡せます（パスはカレントフォルダが基準）。Studio の画面や Tripo 以外の FBX は `"orientation":[0,0,0]` を付け、取り込んだ後に正面を向いているか確かめます。

## Tripoのリギング

骨入れ（rig の依頼）は [avatar-rigging](../avatar-rigging/SKILL.md) に従います。
