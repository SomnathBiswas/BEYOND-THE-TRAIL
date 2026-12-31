import { recordText } from "./storage.ts";
import { distance, triggerRadius, type Race } from "./race.ts";
import type { Save } from "./data.ts";

type RecordEntry = {
  key: string;
  ticks: number;
  trace: number[];
  award: number;
  course?: string;
};
export class Records {
  entries: RecordEntry[] = [];
  constructor(box: boolean) {
    try {
      const raw = JSON.parse(recordText(box) || "[]");
      if (Array.isArray(raw))
        this.entries = raw
          .slice(0, 20)
          .filter(
            (e) =>
              e &&
              typeof e.key === "string" &&
              Number.isSafeInteger(e.ticks) &&
              e.ticks > 0 &&
              Number.isInteger(e.award) &&
              e.award >= 0 &&
              e.award <= 100 &&
              Array.isArray(e.trace) &&
              e.trace.length <= 9000 &&
              e.trace.length % 2 === 0 &&
              e.trace.every(
                (n: unknown) =>
                  typeof n === "number" &&
                  Number.isFinite(n) &&
                  Math.abs(n) < 1e6,
              ),
          );
    } catch {}
  }
  key(r: Race, seed: number) {
    return JSON.stringify([
      seed,
      r.mode,
      r.mode === 2 ? 0 : r.difficulty,
      r.player.car,
      r.start,
      r.gates,
    ]);
  }
  plausible(r: Race, ticks: number) {
    const minimumDistance = r.gates.reduce(
      (total, gate, i) =>
        total +
        Math.max(
          0,
          distance(gate, i ? r.gates[i - 1] : r.start) -
            triggerRadius * (i ? 2 : 1),
        ),
      0,
    );
    return (
      minimumDistance <= (ticks / 60) * r.top * 1.15 &&
      (r.mode !== 2 || ticks <= Math.round(r.seconds * 60))
    );
  }
  load(r: Race, seed: number) {
    const last = this.entries.find((e) => e.key === this.key(r, seed));
    if (
      last &&
      (!this.plausible(r, last.ticks) ||
        last.trace.length !==
          Math.min(9000, 2 + 2 * Math.floor(last.ticks / 12)) ||
        last.trace[0] !== r.start.x ||
        last.trace[1] !== r.start.z)
    ) {
      this.entries = this.entries.filter((e) => e.key !== last.key);
      return;
    }
    if (last) {
      r.best = last.ticks;
      r.ghost = last.trace;
    }
  }
  finish(r: Race, profile: Save) {
    if (
      !r.eligible ||
      !r.result ||
      r.player.time !== r.elapsed ||
      !Number.isSafeInteger(r.elapsed) ||
      r.elapsed <= 0
    )
      return;
    if (!this.plausible(r, r.elapsed)) return;
    if (!r.player.place || r.player.out || r.player.next !== r.gates.length)
      return;
    const key = this.key(r, profile.seed);
    const old = this.entries.find((e) => e.key === key);
    const award = r.mode === 2 ? 40 : ([0, 100, 60, 30][r.player.place] ?? 0);
    // Repeating a result only pays the improvement in podium position.
    const course = JSON.stringify([profile.seed, r.mode, r.start, r.gates]);
    const paid = this.entries.reduce(
      (best, e) => (e.course === course ? Math.max(best, e.award) : best),
      old?.award ?? 0,
    );
    const reward = Math.max(0, award - paid);
    const now = Date.now();
    profile.racePayments = (profile.racePayments ?? []).filter(
      (payment) => payment.time > now - 600000,
    );
    const recent = profile.racePayments.reduce(
      (sum, payment) => sum + payment.amount,
      0,
    );
    r.rewardLimited = reward > 0 && recent + reward > 600;
    const entry =
      old && old.ticks <= r.elapsed
        ? old
        : { key, ticks: r.elapsed, trace: r.trace, award: 0 };
    entry.course = course;
    entry.award = r.rewardLimited ? paid : Math.max(award, paid);
    this.entries = [entry, ...this.entries.filter((e) => e.key !== key)].slice(
      0,
      20,
    );
    r.best = entry.ticks;
    if (reward && !r.rewardLimited) {
      profile.racePayments.push({ time: now, amount: reward });
      profile.xp += reward;
      profile.cash += reward / 2;
      r.reward = reward;
    }
  }
}
