# TUNING LOG — Arcane Bastion

| Date | Value | From → To | Why / evidence |
|---|---|---|---|
| 2026-11-29 | XP Nibbler HP | 10 → 8 | A Fork branch is 12 × 0.7 = 8.4; the First 60 requires the Fork to kill both mites (test `Fork ward`) |
| 2026-11-29 | Draft cost growth | ×1.6 → ×1.55 | ~14 drafts per 20-min run with kill value growth +25%/act (tools/ttk.ts) |
| 2026-11-29 | Insight value per act | +35% → +25% | Drafts were firing every ~20 s by Act 4 |
| 2026-11-29 | Boss HP | SP 900, Comp 2600, Exam 5200, Ward 8600, Serp 16000 → 420 (+4×110 nodes), 1500, 4500, 3900, 34000 | Bot TTK means across 6 seeds: 41 / 46 / 56 / 45 / 113 s vs targets 45 / 60 / 75 / 80 / 120 |
| 2026-11-29 | Serpent body → head damage | — → 15% | 35% let multi-segment chains kill it in seconds |
| 2026-11-29 | Act spawn interval | flat → ÷(1 + 0.3·(act−1)) | Peak bodies per act reached 40 / 100 / 172 / 227 / 340 vs caps 40 / 100 / 180 / 280 / 400 |
| 2026-11-29 | Formation size end | 16 → 20 | Density toward the Act 5 murmuration |

Open: boss TTK variance across seeds is high (Warden 20–100 s); a fixed reference-network TTK test is still owed.
