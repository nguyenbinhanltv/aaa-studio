# このキャラクターのフォルダ

AAA Studio の Xưởng nhân vật（キャラクター工房）が保存しているキャラクターのフォルダです。制作のきまりは **AAA Studio のフォルダの `.agents/avatar/AGENTS.md`** にあり、ここには書きません。

- 依頼はアプリがコピーした依頼文で始まります。依頼文の開始のコマンド（`node pipelines/avatar/agent-session.mjs begin …`）を **AAA Studio のフォルダ**で実行し、その出力に従います。
- 作業するのはこのキャラクターだけです。`project.json` を手で書き換えず、結果は各工程の Skill の登録コマンドで戻します。
- 進み具合・完了・失敗は `begin` が示す報告のコマンドでアプリへ届けます。「中断されました」が返ったら作業をやめます。
- `work/` は作業用の場所です。`assets/`・`images/`・`documents/` と `project*.json` はアプリが管理します。

This is a character folder kept by the AAA Studio character workshop. The rules are in `.agents/avatar/AGENTS.md` of the AAA Studio folder. Start with the command in the request text, run in the AAA Studio folder, and follow its output.
