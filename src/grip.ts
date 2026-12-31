import { clamp } from "./data.ts";
export function surfaceGrip(
  patch: string,
  b: number,
  off: boolean,
  rain: boolean,
  intensity: number,
) {
  const wet = rain ? clamp(intensity) : 0;

  return patch === "water"
    ? 0.54
    : patch === "mud"
      ? 0.41
      : patch === "sand"
        ? 0.52
        : patch === "wood"
          ? 0.96 - 0.24 * wet
          : b === 3
            ? 0.48
            : b === 2
              ? 0.68
              : off
                ? (b === 4 ? 0.55 : 0.8) - 0.31 * wet
                : 1 - 0.23 * wet;
}
