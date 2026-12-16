# Concept and previsualization prompts

Fill in the bracketed fields from the brief. Write generation prompts in English and explain selection criteria in the user's language unless they ask otherwise. Reuse the same identity paragraph and approved reference across views. These templates describe desired results without assuming service-specific syntax.

## Ask before generating

Settle these before any 3D work, because changing them later restarts the model: personality, how commanding they should feel, degree of allure, hair length and color, weapon, and one image or clip that already has the right feeling. Attach a real style reference from the first generation. Naming a game style in text alone is often not enough.

Approve in this order: face, full figure, aligned views, then hair, costume, and expression sheets. Name one image as the authority for the face and one for the figure. List what the pictures do not show, such as the back under the hair, and who decides it.

## 1 · Niji 7

Write an identity paragraph covering silhouette, proportions, facial features, eyes, hair, dominant colors, materials, accessory placement on the character's left and right, props, and energy motifs. Separate fixed details from permitted variations.

> Design an original anime action RPG character for [role and mood]. [Identity and fixed design details]. Full figure with a clear readable silhouette, distinct material groups and well-defined garment layers. Show the attachment points and natural hang of [secondary elements]. Use [palette and accent hierarchy]. Keep the face and negative spaces readable at gameplay distance. One unobstructed hero image, simple background, no typography.

Keep cinematic images separate from the neutral face close-up and palette. For each ability, choose a dominant shape, focal light, motion direction, energy surface, and fade pattern. Check both light and dark backgrounds.

## 2 · Astra 6.3 and Niji 7

> Use the approved design as the identity reference. [Fixed design details]. Produce one aligned full-body turnaround with front, exact 90-degree side and rear orthographic views. Identical relaxed A-pose, arms about 45 degrees below horizontal, hands clear of hips, feet shoulder-width apart. Match scale, ground line, head height, shoulders, elbows, waist, knees and ankles. Preserve character-relative left and right placement. Soft neutral studio lighting, clean pale background, minimal cast shadow. No perspective distortion, dramatic rim light, effects, motion blur or cropped extremities.

Use separate sheets for details that would crowd the turnaround.

> Keep [approved identity] unchanged. Show only [requested detail] at consistent scale, neutral lighting and sharp focus. Reveal hidden seams and attachment points. Include [specific views]. Preserve colors, proportions and character-relative asymmetry.

- Show the face from the front, side, and three-quarter angle. Keep the camera and scale fixed across an expression sheet of 8–12 poses.
- Show hair layers and the back with hair lifted and outer panels removed. Include lining, accessories, props, and isolated emissive areas.
- Compare horizontal body landmarks. Correct any view that swaps sides or changes the costume. Record decisions about occluded details.

## 3 · Motion references

Use a 3–5 second shot per action. Keep the same viewing direction, scale, and starting position in both takes. Set gameplay duration from the beat sheet. Name actions by intent and map input keys separately.

If Dreamina is unavailable or the user wants a free option, use the [offline Blender workflow](free-previs.md). For a planning-only request, deliver a filled shot brief and pose table. If the user specifically requests Dreamina prompts, supply them even without service access.

### Dreamina clean motion take

> [Identity]. One continuous 3–5 second full-body reference shot of [single action]. Fixed eye-level [side or three-quarter] camera, even studio lighting, visible floor and both feet. Begin in [pose], shift weight onto [support foot], reach [key pose] at [beat], settle into [recovery pose]. Keep hands, feet, props and cloth in frame. No cuts, zoom, shake, effects, trails, motion blur or speed ramp.

### Dreamina VFX take

> Use the same action, pose landmarks, duration and framing as the clean take. [Element and shape language]. Show a readable anticipation at [beat], a directional trail following [anchor], a brief focal accent at [beat], secondary fragments and a controlled fade by [beat]. Preserve the face, body silhouette and ground cues. Keep the camera steady for comparison.

Create a separate cinematic variant only if needed. For idle and run cycles, match the first and last poses and track the planted foot. Group actions as needed into locomotion, dodges, combos, aerial moves, abilities, reactions, and transformations. Record key poses, timing, support foot, travel direction, anchors, combo or cancel windows, and VFX per beat.
