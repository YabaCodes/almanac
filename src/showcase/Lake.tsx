import { useLayoutEffect, useRef } from 'preact/hooks';

/** A still panorama, redrawn at the actual panel size so the sun stays round on phones. */
export function Lake({ light }: { light: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current!;
    const observer = new ResizeObserver(() => paint(canvas, light));
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [light]);
  return <canvas aria-hidden="true" ref={ref} />;
}

function paint(canvas: HTMLCanvasElement, light: boolean) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const scale = Math.min(2, devicePixelRatio || 1);
  canvas.width = w * scale;
  canvas.height = h * scale;
  const c = canvas.getContext('2d')!;
  c.scale(scale, scale);
  let seed = 140;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const colors = (g: CanvasGradient, stops: string[]) => {
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
    return g;
  };
  const rect = (color: string | CanvasGradient, x: number, y: number, width: number, height: number) => {
    c.fillStyle = color;
    c.fillRect(x, y, width, height);
  };
  const disk = (x: number, y: number, r: number, color: string | CanvasGradient) => {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  };
  const compact = w < 650;
  const sun = w * (compact ? 0.82 : 0.72),
    sy = h * (compact ? 0.494 : 0.428),
    r = Math.min(h * 0.142, w * 0.066),
    lake = h * 0.715;
  rect(
    colors(
      c.createLinearGradient(0, 0, 0, lake),
      light
        ? ['#88bfda', '#b5d8e6', '#fce3c2', '#ffd28e']
        : ['#27325b', '#5f6396', '#b587a3', '#faac8c', '#ffd397'],
    ),
    0,
    0,
    w,
    h,
  );
  const reach = h * 1.95;
  disk(
    sun,
    sy,
    reach,
    colors(c.createRadialGradient(sun, sy, 0, sun, sy, reach), [
      '#ffe29bdf',
      '#ffac7466',
      '#ff997021',
      '#ffb68800',
    ]),
  );
  if (!light)
    for (let i = 0; i < w * 0.093; i++) {
      const x = w * random(),
        y = sy * random();
      c.globalAlpha = random() * 0.75;
      disk(x, y, 0.3 + random() * 0.78, '#fff9dd');
    }
  c.globalAlpha = 1;
  disk(sun, sy, r, '#fff3ca');
  for (let i = 0; i < 28; i++) {
    const x = random() * w,
      y = h * (0.19 + random() * 0.35),
      size = 12 + random() * 80;
    c.fillStyle = 'rgba(255,220,190,.2)';
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + size * 0.8, y - random() * 5, x + size, y + 1);
    c.fill();
  }
  type Stops = [number, number][];
  function ridge(stops: Stops, color: string | CanvasGradient, rough: number, forest = 0) {
    const contour: number[] = [];
    let j = 1,
      noise = 0;
    for (let x = 0; x <= w; x++) {
      while (stops[j][0] * w < x && j < stops.length - 1) j++;
      const [a, b] = stops[j - 1],
        [d, e] = stops[j];
      noise = noise * 0.85 + random() - 0.5;
      const y =
        (b + ((e - b) * (x / w - a)) / (d - a)) * h +
        rough * (noise + Math.sin(x * 0.08) + Math.sin(x * 0.21) * 0.56 + Math.cos(x * 0.032) * 1.6);
      contour.push(y);
    }
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, h);
    contour.forEach((y, x) => c.lineTo(x, y));
    c.lineTo(w, h);
    c.fill();
    if (forest)
      for (let x = 0; x < w; x += 1 + random() * 2)
        pine(x, contour[Math.floor(x)] + 2, forest * (random() + 0.3), color);
  }
  function pine(x: number, y: number, size: number, color: string | CanvasGradient) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x, y - size);
    for (const side of [1, -1]) {
      for (let k = 1; k <= 12; k++) {
        const f = (side === 1 ? k : 13 - k) / 12;
        c.lineTo(x + side * size * f * (0.08 + 0.11 * random()), y - size * (1 - f));
        c.lineTo(x + side * size * f * 0.056, y - size * (1 - f + 0.058 * side));
      }
      if (side === 1) c.lineTo(x, y);
    }
    c.closePath();
    c.fill();
  }
  ridge(
    [
      [0, 0.45],
      [0.35, 0.32],
      [0.45, 0.54],
      [0.53, 0.38],
      [0.57, 0.46],
      [0.6, 0.395],
      [0.66, 0.55],
      [0.76, 0.61],
      [0.82, 0.54],
      [0.9, 0.4],
      [1, 0.52],
    ],
    light ? '#bcafb3' : '#b67e88',
    1.5,
  );
  ridge(
    [
      [0, 0.63],
      [0.28, 0.36],
      [0.44, 0.54],
      [0.49, 0.47],
      [0.58, 0.56],
      [0.67, 0.65],
      [0.73, 0.64],
      [0.86, 0.53],
      [0.9, 0.465],
      [0.95, 0.49],
      [1, 0.34],
    ],
    light ? '#8b9db1' : '#7f647e',
    1.22,
  );
  ridge(
    [
      [0, 0.38],
      [0.22, 0.53],
      [0.36, 0.4],
      [0.46, 0.56],
      [0.52, 0.57],
      [0.62, 0.69],
      [0.72, 0.718],
      [0.83, 0.638],
      [0.91, 0.58],
      [1, 0.51],
    ],
    light ? '#648299' : '#514c70',
    0.86,
    4,
  );
  ridge(
    [
      [0, 0.28],
      [0.27, 0.59],
      [0.36, 0.56],
      [0.44, 0.63],
      [0.5, 0.65],
      [0.62, 0.734],
      [0.83, 0.77],
      [0.91, 0.64],
      [1, 0.595],
    ],
    light ? '#375d73' : '#343755',
    0.59,
    8,
  );
  rect(
    colors(
      c.createLinearGradient(0, lake, 0, h),
      light ? ['#fbce9d', '#8aabb8', '#45728a'] : ['#ecac92', '#977897', '#3e4166'],
    ),
    0,
    lake,
    w,
    h - lake,
  );
  for (let i = 0; i < w * 1.6; i++) {
    const x = w * random(),
      y = lake + random() * (h - lake);
    const reflect = Math.abs(x - sun) < (y - lake) * 0.6 * random() + r * 0.8 * random();
    c.globalAlpha = random() * (reflect ? 0.85 : 0.32);
    rect(
      reflect ? '#ffecab' : random() > 0.5 ? '#484875' : '#ffe2bc',
      x,
      y,
      random() * (reflect ? 14 : 34),
      random() * 1.3,
    );
  }
  c.globalAlpha = 1;
  const shore = light ? '#21465b' : '#232843',
    ink = light ? '#163246' : '#13192e';
  ridge(
    [
      [0, 0.51],
      [0.24, 0.58],
      [0.35, 0.69],
      [0.45, 0.72],
      [0.53, 0.83],
      [0.55, 0.88],
      [0.59, 0.91],
      [0.66, 1.14],
      [0.78, 1.1],
      [0.88, 0.87],
      [1, 0.67],
    ],
    shore,
    0.65,
    10,
  );
  ridge(
    [
      [0, 0.65],
      [0.36, 0.82],
      [0.44, 0.92],
      [0.51, 1.08],
      [0.8, 1.05],
      [0.85, 0.946],
      [1, 0.78],
    ],
    ink,
    0.78,
    8,
  );
  for (let i = 0; i < 62; i++) {
    const x = w * (0.84 + 0.17 * random()),
      f = (x / w - 0.84) / 0.16;
    pine(x, h * (1.01 - f * 0.15), h * (0.05 + f * f * (0.23 + random() * 0.4)), ink);
  }
  for (let i = 0; i < 42; i++) {
    const x = w * (0.18 + 0.28 * random());
    pine(x, h * (0.94 - (0.46 - x / w) * 0.65), h * (0.07 + random() * (0.5 - x / w)), ink);
  }
  // A small boat and a pair of birds give the distant ridges their scale.
  const bx = sun + (compact ? -1 : 1) * r * 1.66,
    by = h * 0.834;
  c.fillStyle = ink;
  c.beginPath();
  c.moveTo(bx - 10, by);
  c.lineTo(bx + 9, by);
  c.lineTo(bx + 5, by + 3);
  c.lineTo(bx - 6, by + 3);
  c.fill();
  rect(ink, bx, by - 17, 1, 17);
  c.fillStyle = '#ffdeb1';
  c.beginPath();
  c.moveTo(bx - 1, by - 16);
  c.lineTo(bx - 1, by - 2);
  c.lineTo(bx - 8, by - 2);
  c.fill();
  c.strokeStyle = shore;
  c.lineWidth = 1.3;
  for (const [x, y, z] of [
    [-0.11, 0.26, 7],
    [-0.074, 0.205, 4],
    [-0.05, 0.288, 4.5],
  ]) {
    const a = sun + x * w,
      b = y * h;
    c.beginPath();
    c.moveTo(a - z, b - 2);
    c.quadraticCurveTo(a - 2, b - 2, a, b + 1);
    c.quadraticCurveTo(a + 2, b - 3, a + z, b - 3);
    c.stroke();
  }
  const fade = c.createLinearGradient(0, 0, sun, 0);
  fade.addColorStop(0, '#12182afa');
  fade.addColorStop(0.38, '#171c33d6');
  fade.addColorStop(0.75, compact ? '#222038bd' : '#27234448');
  if (compact) fade.addColorStop(0.835, '#24213781');
  fade.addColorStop(1, '#191d3300');
  rect(fade, 0, 0, w, h);
}
