# 生成プロンプト

組み立て用の型です。角括弧は確認した内容に置き換え、無関係な材質は省きます。元絵の説明と、下の[塗りの仕上げ](#塗りの仕上げ)の該当部分を組み合わせます。「VTuber」「rich」「high detail」だけで塗りを指定したことにしません。

**背景**：透明を返せない手段（Claude の Tripo Studio の画像生成など）では、型の `Genuine transparent background` と `actual transparent background` を `plain solid white background`（白に近い色の部位があれば `plain light gray background`）に置き換えます。その無地の背景のまま登録し、背景を抜く加工はしません。それ以外の文は変えません。

# 部位の8枚

## 頭（髪込み）の正面

> Create one standalone front-view reference PNG of this character's COMPLETE HEAD WITH ALL HAIR. Image 1 is the character design authority. Preserve the facial proportions, characteristic eye shape and iris identity, hairstyle, existing locks, full hair length, palette and head accessories. Normalize the head orientation regardless of any tilt or camera angle in the source: both eyes at a level baseline, facial centerline vertical, straight-on orthographic front view, no sideways head tilt and no looking up or down. Use a neutral resting expression: lips naturally closed, relaxed brows and eye area, eyes naturally open. Do not inherit the source's smile or open mouth. Retain the character's facial identity, natural asymmetry, makeup and fully painted finish. Include the face, ears as naturally visible, and all front, side and back hair through the longest tips. Remove the neck, shoulders, body, clothing and background. Reconstruct only the hair hidden by removed body parts; keep the original hairstyle. Fit the complete head-and-hair silhouette within a square canvas with margin. [Insert the written finish brief for face AND hair.] Genuine transparent background; no diagram, additional views, text or support stand.

長髪でも顔を隠す髪を勝手に左右へ開かず、元の前髪と顔の関係を保ちます。顔立ちの保持と姿勢・表情の補正を分けて指定し、塗りの共通文にも元絵の笑顔・開口を維持する指示を混ぜません。

## 体の正面

> Create one standalone front-view reference PNG of this character's CLOTHED BODY, including the complete neck, hands, legs, shoes and garment accessories. Preserve the body proportions, costume construction, motifs and asymmetry. Remove the entire head and all hair. Naturally complete clothing previously hidden by hair, using the established design. Keep a bare neck end that can insert into the head; no display stand. Mandatory T-pose: upper arms horizontal at shoulder height, elbows and wrists straight, matching pose in every view. Set the feet slightly apart, about hip-width, even if they touch in the source; knees and toes face forward, both feet at the same depth. Leave a visible background gap between the inner lower-leg and shoe silhouettes, with a relaxed upright stance rather than a wide straddle. Straight-on orthographic view, full silhouette with margin on a square canvas. [Insert the written finish brief for exposed skin and the actual clothing materials.] Genuine transparent background; no extra views, labels or floor shadow.

3Dのスクリーンショットからテクスチャ参照を作る依頼では「画像1＝実メッシュの形状基準、画像2以降＝採用マルチビューの配色・柄・塗り基準」と分け、ワイヤーフレーム・UIを外します。画面の陰影や無塗装の見た目を塗りの上限にしません。ユーザーが指定した単独衣装等の範囲は維持し、勝手に標準8枚へ広げません。

## 他方向

> Image 1 is the approved finished [head with all hair / clothed body], defining its identity, proportions, pose, palette, material treatment and painting density. [Image 2 is a source view used only for depth and design information.] Render the same part from [the character's left side, facing screen left / the character's right side, facing screen right / directly behind]. [For the head: include the full hair through the longest tips; retain the approved upright head posture and neutral expression with naturally closed lips and relaxed brows and eye area, changing only the viewing direction. For the body: keep the head and all hair excluded; retain the approved T-pose and hip-width foot spacing. In the back view keep the gap between the shoes; in a true side view allow their natural projected overlap without staggering the feet.] Maintain [observed landmarks and visible accessories]. Carry the same layered color, local finish and material-specific highlights around the forms. Match canvas, scale and vertical placement; do not copy frontal highlight coordinates onto the side view. Output only this one part and view.

## 局所修正

> Edit only [the observed problem] in image 1. Except for explicitly requested orientation or expression corrections, preserve its viewpoint, pose and expression. Preserve its part boundary, facial identity, hairstyle, full hair length, costume, scale and all unaffected painting. [Describe the exact color treatment or structural correction.] Keep the existing finished illustration quality.

塗り不足は「どこの色の層・境界・艶が足りないか」を指定します。形の誤りと塗り不足を一度の曖昧な「もっと詳しく」で直そうとせず、原因に応じて修正範囲を選びます。

# 三面図

元絵と使用できる完成部位画像を画像入力として指定し、各画像の役割と実際の特徴を以下へ追記します。元絵にしかない細部と、完成部位に見える細部が矛盾する場合は、元絵のデザインを保持して観察可能な違いを扱います。元絵の姿勢だけは直立・通常顔・Tポーズへ整えます。

```text
Create one full-body [front / character's own right-side / back] orthographic
balance reference of this same character. Image 1 is the original illustration
and controls the character design and intended head-to-body proportions.
The remaining images are finished head-with-hair and clothed body part views;
use them to maintain the established shapes, colors, details and painting.
Their separate crop sizes do not define relative head/body scale.

Keep the entire head, all hair including the longest tips, neck, outfit, arms,
legs and shoes in frame. Keep the original design and intended proportions.
Use a straight upright head and neutral closed-mouth expression, a true T-pose,
and the same small hip-width leg separation as the finished body views.
For the character's own right side, the nose/chest/toes face screen-right;
arms and legs may overlap naturally in projection. Do not move them to expose
hidden surfaces. Preserve asymmetric ornaments on the correct side.

Use the same square canvas size, image scale, vertical centerline and padding
as the accepted front full-body reference. Match the topmost point, chin,
neck, shoulders, waist, knees and shoe soles across all views.
One character, one direction, actual transparent background, no cropping,
labels, measurement lines, perspective distortion or painted checkerboard.
```

正面の全身画像が完成した後、他方向にはその全身画像も尺度の基準として渡します。部位生成へこの三面図を逆流させません。生成指示の実文を保存します。

# 塗りの仕上げ

画像の役割、完成品質、今回の材質、保持する形を指定します。以下は固定全文ではありません。今回の観察と不足に合わせて必要な段落を選びます。第三者の参考画像やURLは渡さず、観察した表現を文章にします。

## 共通の仕上げ

> Finish this asset to the standard of a fully painted VTuber / Live2D character illustration viewed up close. Preserve crisp, delicate structural linework while developing the color inside each existing form: broad layered color transitions, clear overlap accents, soft local modeling, and carefully placed material-specific highlights. Keep quiet luminous areas between focal details. Give the face, hair, exposed skin and clothing a consistent level of finish, with distinct surface qualities for each material. Preserve the character's identity, base palette, patterns and construction. The source defines the design, not a ceiling on painting quality. Make the asset read as a finished standalone illustration without relying on background effects or dramatic scene lighting.

## 顔と露出肌

新規頭部素材では、正面の傾き補正とニュートラル表情の指定を併用します。塗りの指示で元絵の表情を復元しません。既存素材の塗りだけの修正では、その素材で採用済みの表情を指定します。

> Keep the facial proportions, characteristic eye contours, complexion and iris identity. Use the expression specified for this output. Paint connected layers of color across the upper eyelids, outer eye corners, lower eyelid rims, cheeks, ears, nose and mouth area. Vary the width and intensity of this warmth, blending into the original complexion while retaining clear luminous skin areas. Render the existing eyelash shapes with deep chromatic tones and fine colored sheen; keep their shape and count. Develop depth within the existing iris design through darker upper color, luminous lower color and organized reflections. Finish the lips in the specified expression with delicate color, soft modeling and small controlled gloss. Carry the same skin treatment onto the neck, hands and other exposed skin where relevant. Do not substitute uniform pink tint, dark facial shadows or extra sparkle decorations for this local finishing.

肌の血色を機械的に最大化しません。観察した色の関係を元の肌色へ適応し、特定のピンクや瞳色を固定しません。目・口の形の保持と、その内部・周囲の色を仕上げることは両立させます。

## 髪

> Preserve the hairstyle, full length, silhouette, parting, existing locks and accessories. Paint layered color within those locks: smooth hue and value transitions across the broad surfaces, chromatic depth at the roots and overlaps, broad soft sheen with a few sharper illustrated reflections following curvature. Let recessed hair remain quieter but readable. Keep the original hair color recognizable. Build finish through the painting of existing forms, without adding strands, subdividing locks or covering every lock with an identical white highlight stripe.

## 衣装

> Preserve the garment silhouette, construction, existing folds, seams, patterns and accessories. Finish the surfaces with layered color transitions, form-following fold shading and material-specific reflections. [Describe only materials present: broad soft modeling on matte fabric; flowing reflections on smooth fabric; structured restrained sheen on leather; narrow crisp highlights on metal.] Keep pale fabrics chromatic and dark fabrics readable. Render edges, cuffs and overlaps with depth. Preserve quiet areas of cloth and the original motifs. Do not add new folds, seams, embroidery or hardware to create detail, and do not give every surface the same glossy finish.

## 編集の保持条件と照明

> Image 1 is the only edit target. [Image 2 is the original character design / an approved generated view, used only for the stated purpose.] Preserve viewpoint, pose, framing, part boundaries and all unaffected structures. Change the specified color treatment. Remove only unwanted environmental color cast and background effects; retain and develop the painted gradients, local warmth, overlap shading and highlights that make the character and materials readable. Output one complete asset with the existing background treatment and no extra objects or views.

塗りのどこが不足するかを観察して追加します。例：`Complete the lower eyelid and lip rendering; keep the approved hair untouched.`、`Develop color variation within the coat panels and distinguish the metal fasteners from the cloth.`。局所依頼に全材質の再塗装を強制しません。
