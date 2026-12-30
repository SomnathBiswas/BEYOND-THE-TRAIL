import * as T from "three";
export function graphics(style: number, id: number) {
  if (!style || typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const ink = "#11202a",
    paper = "#fff6de",
    accent = ["", "#ffc339", "#29d7eb", "#f22f19"][style];
  ctx.fillStyle = ink;
  ctx.fillRect(0, 76, 1024, 111);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 194, 1024, 13);
  ctx.fillStyle = paper;
  ctx.fillRect(0, 63, 1024, 6);
  ctx.save();
  ctx.transform(1, 0, -0.48, 1, 0, 0);
  for (let i = -1; i < 16; i++) {
    let x = i * 80;
    if (x > 310 && x < 860) continue;
    ctx.fillStyle = i % 2 ? accent : paper;
    ctx.fillRect(x, 34, style === 3 ? 80 : 50, 187);
  }
  ctx.restore();
  ctx.fillStyle = paper;
  ctx.fillRect(322, 37, 169, 180);
  ctx.fillStyle = ink;
  ctx.font = "italic 900 120px sans-serif";
  ctx.fillText(String(id + 7).padStart(2, "0"), 329, 170, 150);
  ctx.fillStyle = paper;
  ctx.font = "italic 900 54px sans-serif";
  ctx.fillText(["", "EXPEDITION", "BTT RALLY", "RESCUE"][style], 506, 149, 260);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
