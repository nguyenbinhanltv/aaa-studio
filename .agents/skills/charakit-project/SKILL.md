---
name: charakit-project
description: "Where every request from the Character workshop begins: work only in the character folder that the begin command names, report progress to the Studio, hand results back with the register command and complete the request. Never edit project.json by hand. The instructions are in Japanese."
---

# キャラクターのフォルダと、結果の戻し方

アプリからの依頼は、依頼文の開始のコマンド（`node pipelines/avatar/agent-session.mjs begin …`、キットのフォルダで実行）から始まります。その出力が、今回のキャラクター・読む Skills・手順・作るもの・報告のコマンドを示します。共通のきまりはキットの AGENTS.md です。

## フォルダ

`begin` の `character.folder` が今回のキャラクターのフォルダ（`c_` と8文字の ID）です。扱うのはこの1体だけです。

| 場所 | 中身 |
| --- | --- |
| `project.json` | 今の状態（正本）。読むだけにします |
| `project.prev.json` | 1つ前の世代。アプリが管理します |
| `project.request.json` | 依頼の前の状態。`begin` で作られ、このキャラクターの次の依頼が始まるまで残ります。中断のときや、ユーザーが依頼を取り消すときにアプリが戻すためのもので、触りません |
| `assets/`・`images/`・`documents/` | `project.json` が並べるファイル。並べていないファイルはアプリが片付けます |
| `work/` | 作業用の場所。Blend や途中のファイルは `work/<作業名>/` に置きます |
| `thumb/` | ホームのサムネ。触りません |

- Python・Blender から読むときは `pipelines/avatar/charakit-project/unpack.py` の `locate(フォルダ)` を使います。フォルダをそのまま読み、並べたファイルがあるかだけを確かめます（コピーしません）。
- 依頼に添えられた画像は `begin` の `attachments` にあります。

## 結果を戻す

- 結果は、各工程の Skill が示す**登録コマンド**にキャラクターのフォルダを渡して戻します。登録コマンドがハッシュの照合・世代の保存・使わなくなったファイルの片付けを行います。
- `project.json` を手で書き換えません。Python や Blender からも書き換えません。登録コマンドのない結果は登録せず、報告します。
- 別の保存と重なったと返ったら（`conflict`）、読み直してから登録し直します。
- 前の工程の結果（元絵・採用した画像・決めた候補・頭身の値）は変えずに使います。

## アプリへ届ける

| いつ | コマンド（`begin` の `report` にそのまま入っています） |
| --- | --- |
| 手順が変わるたび | `progress … --step 今の番号/全体の数 --line "1行の状況"` |
| 登録が済んだら | `complete …`（次の工程が壊れる不足があれば理由が返ります。足してからもう一度。`same` が返ったら、その名前のものは依頼の前と同じままです。ユーザーにそう伝えます） |
| 続けられないとき | `fail … --reason "ユーザーが読む短い理由"` |

- 終了コード2で「中断されました」が返ったら、ユーザーが作業を止めています。すぐにやめ、途中の結果を登録しません。
- 終了コード2で「アプリが起動していません」が返ったら、ユーザーにアプリの起動を頼み、同じコマンドを実行し直します。
- 工程を進めるのはアプリです。`complete` の後に次の工程を始めません。

## 持ち運び用のキット

`.charakit` は、アプリの「書き出し」と「キットを読み込む」で使う持ち運び用のファイルです。制作の作業では使いません。キャラクターのフォルダで作業し、`.charakit` を展開・再梱包して返すことはしません。画像も ZIP で納めず、チャットで受け取った画像を登録コマンドで登録します。
