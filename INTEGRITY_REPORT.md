# RallyGon | Race integrity report

**51 tests passed · 0 failed · Production build passed**

## What changes for players

- **Practice runs.** Pausing, switching to photo mode or losing focus makes the run ineligible for records and race prizes. Retry starts a fresh eligible run. A frame gap over one second after GO also triggers practice, so a severe device stall can cost a record.
- **Race timing.** The simulation accounts for elapsed time at low frame rates. Repairs hold the vehicle for two seconds while rivals and the timer continue. Race Against Time keeps 15 seconds per gate. Time Trial keeps 60 seconds per road kilometre.
- **Shortcuts.** Gates ignore crossings more than 1.5 m above terrain. All races now enforce the road boundary. Exceeding 14 m sideways starts a warning. Return within 8 m before 1.5 seconds or 25 m of outside travel to avoid recovery.
- **Rewards.** Changing cars on a retained course no longer pays the same result twice. Only improvements earn the difference. A prize that would exceed 600 race XP in a rolling ten-minute window is withheld. The history retains 20 records.
- **Rivals.** Race collision masses range from 800 to 2,000 kg to limit heavy vehicles pushing lighter ones. Bots vary passing distance and driving line by course. Difficulty stays at 65%, 80% and 95%. Vehicle top speeds remain unchanged.

## Verification

- **Timing and camera.** Ten simulated seconds produced 600 ticks at 5, 24, 30, 60, 120 and 144 FPS. Camera tests covered interpolation at 42 m/s and recovery behind obstacles.
- **Chromium.** Checked seven touch targets at 640×360, 844×390 and 1024×768, repair expiry, photo mode and retry. After the latest save was edited, the previous verified snapshot loaded successfully.
- **Endurance.** All 120 bots finished across 24 simulated races with a stationary player. The physics world retained six bodies and seven colliders. JavaScript heap measured 20.0 MiB after forced collection at each of four samples over 24 simulated minutes.

## Remaining risks

Signed IndexedDB saves detect edits and can restore a backup, losing the latest changes. Legacy imports and localStorage fallback have weaker protection. A player controlling the browser can still replace game logic, change the clock or reset local history. Competitive online results would require server validation.

The endurance test excluded rendering. Physical phone heat, GPU memory, battery use and vehicle balance in human competition remain unverified. The build reported bundle-size and dependency directive warnings.
