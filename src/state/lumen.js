// Shared by the homepage, inspector, command palette and deep links.
// Fresh objects keep gradient edits from changing future presets.
export const studioLooks = [
  ['Studio', '#ffe0a3', '#ff9661', '#b54b72', 64, 16, 35],
  ['Aurora', '#76edcd', '#698fff', '#723aaa', 76, 22, 32],
  ['Graphite', '#787980', '#37383f', '#17181c', 56, 12, 55],
  ['Frost', '#f8fcff', '#d2e7fc', '#a1b4db', 80, 24, 18],
  ['Sunset', '#ffd47b', '#fc6278', '#8524a2', 72, 20, 40],
  ['Midnight', '#5141ae', '#242562', '#090e26', 60, 14, 60]
];

export function treatment([label, a, b, c, padding, borderRadius, opacity]) {
  return {
    label,
    state: {
      bgMode: 'gradient',
      gradient: { type: 'linear', angle: 225, colors: [a, b, c], positions: [15, 50, 85] },
      padding, borderRadius,
      shadow: { blur: 46, spread: 0, opacity, x: 0, y: 16, color: '#000000' }
    }
  };
}

// Weight chromatic pixels more heavily than neutral window backgrounds.
// Average on the color wheel, so reds on either side of 0° stay red.
export function smartLooks(pixels) {
  let x = 0, y = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b, alpha] = pixels.subarray(i, i + 4);
    x += alpha * (2 * r - g - b);
    y += alpha * Math.sqrt(3) * (g - b);
  }
  const hue = x || y ? Math.atan2(y, x) * 180 / Math.PI : 32;
  function color(offset, s, l) {
    const h = (hue + offset + 360) % 360;
    const amplitude = s * Math.min(l, 100 - l) / 100;
    const channel = n => {
      const k = (n + h / 30) % 12;
      const value = l - amplitude * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      return Math.round(value * 255 / 100).toString(16).padStart(2, '0');
    };
    return '#' + channel(0) + channel(8) + channel(4);
  }
  return [
    ['Tonal', color(-20, 75, 85), color(0, 66, 64), color(20, 64, 40), 68, 16, 32],
    ['Contrast', color(150, 90, 85), color(180, 82, 65), color(205, 72, 48), 80, 22, 38],
    ['Dusk', color(30, 50, 42), color(0, 45, 23), color(-20, 42, 10), 60, 12, 52]
  ];
}

export const destinations = [
  ['X / Twitter', 1200, 675], ['Instagram', 1080, 1080], ['App Store', 1320, 2868],
  ['LinkedIn', 1200, 627], ['Wallpaper', 3840, 2160]
];
