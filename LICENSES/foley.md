# Nguồn Foley thu sẵn

Mọi mẫu trong kho mono và các lớp Foley thêm vào bản phối Studio đều lấy từ bản phát hành [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Việc chọn đoạn cắt, lấy mẫu lại, lọc, fade, phối và các lớp tổng hợp là công việc của dự án. Ghi công này áp dụng cho hiệu ứng. Thoại có [ghi công riêng](../pipelines/voice/voicevox/README.md).

| Nguồn và tác giả | Tệp tải gốc | Khóa trong kho |
|---|---|---|
| [Swishes, artisticdude](https://opengameart.org/content/swishes-sound-pack) | swishes.zip | wind1–13 |
| [Fantasy Weapons and Apparel, Vehicle](https://opengameart.org/content/fantasy-weapons-and-apparel-sfx-library) | weapons-apparel.zip | blade0–3, boot0–3, jump, buckle |
| [Machete vs Spatula, CYBERDEViL](https://opengameart.org/content/machete-vs-spatula) | machete_vs_spatula_4.wav, machete_vs_spatula_9.wav, machete_vs_spatula_14.wav | edge0–2 |
| [Ice breaking/shattering, IgnasD](https://opengameart.org/content/ice-breakingshattering) | IceShatters_0.zip | ice0–4 |
| [Impact Sounds, Kenney](https://kenney.nl/assets/impact-sounds) | impact-sounds.zip | punch0–3, tap0–3, rock0–3, foot0–3 |
| [RPG Audio, Kenney](https://kenney.nl/assets/rpg-audio) | rpg-audio.zip | draw0–2, cloth0–2 |

Để dựng lại, lưu các tệp tải với đúng tên trên vào work/hybrid/raw rồi chạy `python pipelines/audio/pack-foley.py` từ gốc dự án, cần FFmpeg, NumPy và SciPy. Script kiểm mã băm nguồn, đọc thành viên trong file nén mà không giải nén vào dự án, gộp mono, lọc, căn và cân mức từng bản thu. Kết quả là [kho](../projects/studio-demo/content/audio/foley-bank.wav) và [bảng offset](../projects/studio-demo/content/audio/foley-index.json) đã commit. Script vẫn ghi hai file này vào `packages/audio/`: chép chúng sang `projects/studio-demo/content/audio/` để thay kho. Lúc chạy không cần tải xuống, tài khoản hay API token.
