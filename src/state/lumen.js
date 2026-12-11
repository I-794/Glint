// Lumen • shared by the landing page, gallery links and live Look previews.
export const finishes = {
  Glow: ['#ffda89', '#ff973f', '#e64732', '#681832'],
  Lagoon: ['#b4ffed', '#25c3b2', '#116bb2', '#152657'],
  Iris: ['#ffc2f0', '#b690ff', '#6649e0', '#242259'],
  Bloom: ['#ffd6bd', '#ff84a9', '#ce3a78', '#57154b'],
  Ice: ['#e5f9ff', '#79baff', '#3871eb', '#1a2b69'],
  Slate: ['#ededf0', '#969aa7', '#4a4d5c', '#16171f']
};

export function finishPatch(colors) {
  return {
    bgMode: 'gradient',
    gradient: { type: 'lumen', angle: 135, colors: [...colors], positions: [0, 34, 67, 100] },
    padding: 84, borderRadius: 18,
    shadow: { blur: 52, spread: 0, x: 0, y: 20, color: '#160c20', opacity: 48 }
  };
}

// A layered gradient. Draw in normalized coordinates for a consistent curve at
// any aspect ratio. Each ribbon uses the editable stops, including their offsets.
export function drawLumen(ctx, { width, height }, { colors, positions }) {
  ctx.save();
  ctx.scale(width / 1000, height / 600);
  function ribbon(path, axis, alpha = 1) {
    const g = ctx.createLinearGradient(...axis);
    colors.forEach((c, i) => {
      const offset = Number(positions?.[i]) / 100;
      g.addColorStop(Number.isFinite(offset) ? Math.min(1, Math.max(0, offset)) : i / colors.length, c);
    });
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.fill(new Path2D(path));
  }
  ribbon('M0 0H1000V600H0Z', [460, 0, 530, 495]);
  ribbon('M360 0Q125 65 0 301V0Z', [245, 68, 42, -88], .6);
  ribbon('M0 200C244 36 447 273 812 0H1000V600H0Z', [70, 152, 171, 585]);
  ribbon('M0 243C325 105 494 432 1000 102V600H0Z', [930, 108, 808, 535], .8);
  ribbon('M0 565C236 58 596 542 1000 -60V600H0Z', [830, 117, 1000, 505]);
  ribbon('M0 586C184 297 703 630 1000 178V600H0Z', [838, 326, 1030, 604], .76);
  ribbon('M0 508C300 228 533 805 1040 314V600H0Z', [996, 327, 965, 716], .64);
  ctx.restore();
}
