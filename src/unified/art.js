import body from "./body.json";
// kind picks the scene. "day" is the Today card, painted for the part of the
// day given as `phase` ("morning", "afternoon" or "evening"). The six pillar
// scenes ("faith", "wealth", "health", "career", "family", "travel") each put
// their subject in front of the same painted country.
export function scenery(c, kind, phase) {
  let w = c.offsetWidth,
    h = c.offsetHeight;
  if (!w || !h) return;
  let main = kind === "day",
    night = main && (phase === true || phase === "evening"),
    noon = main && phase === "afternoon",
    city = kind === "city",
    peak = kind === "peak",
    gold = ["gold", "steps", "woods", "wealth", "family"].includes(kind),
    blue = kind === "blue" || kind === "travel",
    skyline = city || kind === "blue" || kind === "career",
    small = w < 530,
    u = Math.min(w, h);
  let d = 2;
  c.width = w * d;
  c.height = h * d;
  let g = c.getContext("2d");
  g.scale(d, d);
  let seed = 3209,
    r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let grad = (x, y, x2, y2, colors) => {
    let a = g.createLinearGradient(x, y, x2, y2);
    colors.forEach((s, i) => a.addColorStop(i / (colors.length - 1), s));
    return a;
  };
  function rect(x, y, a, b, s) {
    g.fillStyle = s;
    g.fillRect(x, y, a, b);
  }
  function poly(p, s) {
    g.fillStyle = s;
    g.beginPath();
    for (let [x, y] of p) g.lineTo(x, y);
    g.closePath();
    g.fill();
  }
  function disc(x, y, k, s) {
    g.fillStyle = s;
    g.beginPath();
    g.arc(x, y, k, 0, 7);
    g.fill();
  }
  let sky = night
    ? ["#0e2840", "#505571", "#d79380"]
    : gold
      ? ["#e89558", "#ffda85", "#ffecc3"]
      : blue
        ? ["#548aa2", "#87c0cd", "#fee3c0"]
        : peak
          ? ["#abc6c3", "#ffd5ae", "#fff1d9"]
          : noon
            ? ["#7fbbd3", "#c3e1e0", "#fbeed6"]
            : ["#abd5d0", "#f6d3b4", "#ffe7c4"];
  let ink = night
    ? ["#967682", "#665873", "#454662", "#27364b", "#13283a", "#0a1926"]
    : gold
      ? ["#e3a156", "#ce7e43", "#a56440", "#734e3c", "#343e37", "#162c29"]
      : ["#dac2aa", "#a3afa6", "#739696", "#3c787b", "#16535b", "#07353f"];
  let X = w * (main ? (small ? 0.772 : 0.711) : gold ? 0.4 : 0.695),
    H = h * (main ? 0.725 : 0.75),
    Y = h * (noon ? 0.17 : main ? (small ? 0.285 : 0.32) : 0.29);
  rect(0, 0, w, h, grad(0, 0, 0, H, sky));
  let glow = g.createRadialGradient(X, Y, 0, X, Y, w * 0.34);
  glow.addColorStop(0, night ? "#ffc2b532" : noon ? "#fffbe6c8" : "#fff3bdaf");
  glow.addColorStop(1, "#ffe69800");
  rect(0, 0, w, h, glow);
  for (let j = 0; j < 55; j++) {
    let x = r() * w,
      y = r() * h * 0.48;
    for (let k = 0; k < 26; k++)
      rect(
        x + (r() - 0.5) * h * 0.36,
        y + (r() - 0.5) * 5,
        r() * h * 0.25,
        r() * 2,
        night ? "#fbd1b506" : "#ffefde18",
      );
  }
  if (night)
    for (let j = 0; j < 140; j++)
      disc(w * r(), h * r() * 0.46, r() * 0.94, "#fffcde90");
  disc(X, Y, h * (main ? 0.102 : 0.15), night ? "#fff6de" : "#fffadf");
  function pine(x, y, k, color) {
    rect(x - 0.01 * k, y - k, 0.021 * k, k, color);
    for (let i = 1; i <= 16; i++) {
      let t = i / 18,
        a = k * (0.028 + t * 0.16) * (0.38 + 0.85 * r()),
        b = y - k + t * k;
      poly(
        [
          [x, b - k * 0.16],
          [x - a, b + k * 0.05],
          [x - a * 0.44, b + 0.03 * k],
          [x, b],
          [x + a * 0.79, b + k * 0.06],
        ],
        color,
      );
    }
  }
  let noise = Array.from({ length: 1024 }, r);
  function n(x) {
    let i = Math.floor(x),
      t = x - i;
    return (1 - t) * noise[i % 1024] + t * noise[(i + 1) % 1024] - 0.5;
  }
  function ridge(a, i, depth, trees = 0) {
    let path = [],
      color = ink[i],
      y0 = H + depth;
    for (let j = 0; j <= w * 2; j++) {
      let x = j / 2,
        f = (x / w) * (a.length - 1),
        idx = Math.min(a.length - 2, Math.floor(f)),
        v = a[idx] + (a[idx + 1] - a[idx]) * (f - idx);
      let y =
        h * v +
        h *
          (0.072 * n((22 * x) / w + i * 21) +
            0.037 * n((75 * x) / w + i * 53) +
            0.014 * n((211 * x) / w) +
            0.006 * n((466 * x) / w));
      y = Math.min(y0 + 1, y);
      path.push([x, y]);
      if (y < y0 - 2 && trees && r() < 0.22)
        pine(x, y + 2, trees * (0.18 + r() * 0.87) + 2, color);
    }
    poly([[0, y0], ...path, [w, y0]], color);
    if (i < 3) {
      for (let j = 0; j < 17; j++) {
        let [x, y] = path[Math.floor(r() * path.length)];
        poly(
          [
            [x, y],
            [x + w * 0.026, y + h * 0.108],
            [x + w * 0.012, y + h * 0.03],
            [x + w * 0.02, y + h * 0.115],
          ],
          "#fff1d819",
        );
      }
      rect(
        0,
        0,
        w,
        y0,
        grad(0, 0, 0, y0, [
          "#fff4d400",
          "#fff4d400",
          night ? "#d8a3b411" : "#ffe7c532",
        ]),
      );
    }
  }
  ridge(
    [
      0.26, 0.4, 0.3, 0.35, 0.46, 0.28, 0.46, 0.2, 0.33, 0.43, 0.52, 0.45, 0.51,
      0.33, 0.2, 0.25, 0.13,
    ],
    0,
    0,
  );
  ridge(
    [
      0.35, 0.45, 0.5, 0.47, 0.39, 0.51, 0.37, 0.46, 0.55, 0.5, 0.56, 0.63,
      0.56, 0.48, 0.41, 0.28, 0.35,
    ],
    1,
    0,
  );
  ridge(
    [
      0.42, 0.34, 0.35, 0.48, 0.43, 0.48, 0.57, 0.49, 0.55, 0.63, 0.65, 0.71,
      0.66, 0.59, 0.56, 0.5, 0.36,
    ],
    2,
    0,
  );
  ridge(
    [
      0.4, 0.48, 0.53, 0.52, 0.6, 0.64, 0.6, 0.67, 0.685, 0.74, 0.77, 0.735,
      0.685, 0.61, 0.57, 0.51, 0.42,
    ],
    3,
    0,
    4,
  );
  let water = night
    ? ["#d6a498", "#595f7c", "#1f4056"]
    : gold
      ? ["#efca8f", "#9e8662", "#5f7365"]
      : noon
        ? ["#f3e6c6", "#86bfc4", "#3b8492"]
        : ["#f7dcb2", "#8eb5ab", "#448486"];
  rect(0, H, w, h - H, grad(0, H, 0, h, water));
  for (let i = 0; i < 1900; i++) {
    let x = r() * w,
      t = r(),
      y = H + t * (h - H);
    rect(
      x,
      y,
      r() * w * 0.036 + 1,
      0.18 + 0.65 * r(),
      Math.abs(x - X) < (0.06 + r() * 0.19) * h
        ? "#fff4c680"
        : r() < 0.5
          ? "#ffffff30"
          : "#002e421a",
    );
  }
  ridge(
    [
      0.53, 0.65, 0.68, 0.74, 0.81, 0.91, 0.94, 0.94, 0.95, 0.95, 0.85, 0.78,
      0.72, 0.67, 0.56,
    ],
    4,
    h * 0.071,
    main ? 11 : 6,
  );
  if (main) {
    let x = X - h * 0.19,
      y = h * 0.844;
    g.save();
    g.translate(x, y);
    g.scale(h / 320, h / 320);
    poly(
      [
        [-21, -4],
        [-18, 0],
        [14, 0],
        [21, -4],
        [2, -2],
      ],
      ink[5],
    );
    disc(1, -10, 2.3, ink[5]);
    poly(
      [
        [-3, -2],
        [0, -9],
        [4, -8],
        [5, -2],
      ],
      ink[5],
    );
    rect(-18, 2, 35, 0.7, "#142e3980");
    g.restore();
  }
  if (skyline) {
    for (let j = 0; j < 46; j++) {
      let x = w * r(),
        a = 3 + (r() * w) / 15,
        b = r() * h * 0.29 + h * 0.12;
      rect(x, h - b, a, b, ink[4]);
      if (city && j % 6 === 0)
        poly(
          [
            [x, h - b],
            [x + 0.5 * a, h - b - a * 1.8],
            [x + a, h - b],
          ],
          ink[5],
        );
      for (let t = 0; t < 8; t++)
        rect(x + a * 0.3, h - b + 3 + t * 6, a * 0.29, 2, "#fddc9c70");
    }
  }
  if (!skyline) {
    ridge(
      [
        0.73, 0.88, 0.97, 1.1, 1.1, 1.12, 1.13, 1.16, 1.1, 1.08, 1.04, 0.93,
        0.83,
      ],
      5,
      h * 0.32,
      12,
    );
    for (let i = 0; i < 145; i++) {
      let x = w * (1 - r() * 0.16);
      let k = h * (0.06 + 0.26 * Math.pow(x / w, 8)) * r();
      pine(x, h * 1.03, k, ink[5]);
    }
    for (let i = 0; i < 6; i++)
      pine(
        w - (0.02 + r() * 0.052) * w,
        h * 1.02,
        h * (0.22 + r() * 0.32),
        ink[5],
      );
  }
  if (main) {
    for (let j = 0; j < 6; j++) {
      let x = X + h * (0.23 + r() * 0.31),
        y = Y + h * (r() - 0.65) * 0.29,
        s = h * (0.011 + r() * 0.013);
      g.beginPath();
      g.moveTo(x - s, y - s * 0.32);
      g.quadraticCurveTo(x - s * 0.3, y - s * 0.39, x, y + s * 0.18);
      g.quadraticCurveTo(x + s * 0.24, y - s * 0.45, x + s, y - s * 0.5);
      g.strokeStyle = night ? "#fff1d7" : "#254447";
      g.lineWidth = 1;
      g.stroke();
    }
    let fog = night ? "20,45,60" : "249,241,218";
    rect(
      0,
      0,
      w,
      h,
      grad(
        0,
        0,
        w * (small ? 0.85 : 0.69),
        0,
        [0.96, 0.9, 0.74, 0.34, 0].map((a) => "rgba(" + fog + "," + a + ")"),
      ),
    );
  }
  if (!main) {
    if (kind === "pages") {
      for (let j = 0; j < 42; j++) {
        let x = w * 0.5,
          y = h * (0.87 - 0.003 * j),
          a = Math.min(h * 0.84, w * 0.44),
          v = j / 41;
        for (let sign of [-1, 1]) {
          g.beginPath();
          g.moveTo(x, y);
          g.quadraticCurveTo(
            x + a * 0.47 * sign,
            y - h * 0.12 - v * h * 0.35,
            x + a * sign * (1 - 0.32 * v),
            y - h * 0.06 - v * 0.36 * h,
          );
          g.lineTo(x + a * sign, y + h * 0.09);
          g.quadraticCurveTo(
            x + a * 0.38 * sign,
            y - h * 0.03,
            x,
            y + 0.05 * h,
          );
          g.fillStyle =
            j % 5 === 0 ? "#95aa9d" : sign > 0 ? "#f0dfb5" : "#fff6da";
          g.fill();
        }
      }
    }
    if (peak) {
      let p = [
        [0, 0.92],
        [0.14, 0.65],
        [0.21, 0.68],
        [0.33, 0.41],
        [0.4, 0.44],
        [0.54, 0.08],
        [0.68, 0.42],
        [0.74, 0.39],
        [0.85, 0.66],
        [1, 0.91],
        [1, 1],
        [0, 1],
      ];
      let m = (a, s) =>
        poly(
          a.map(([x, y]) => [x * w, h * y]),
          s,
        );
      m(p, "#47757b");
      m(
        [
          [0.54, 0.08],
          [0.39, 0.71],
          [0.51, 0.52],
          [0.48, 0.72],
          [0.68, 0.96],
          [0.55, 0.61],
          [0.78, 0.89],
          [0.68, 0.42],
        ],
        "#1c4b57",
      );
      m(
        [
          [0.54, 0.08],
          [0.4, 0.44],
          [0.33, 0.41],
          [0.21, 0.68],
          [0.32, 0.51],
          [0.32, 0.62],
          [0.43, 0.45],
          [0.44, 0.55],
          [0.51, 0.26],
          [0.47, 0.52],
          [0.53, 0.37],
          [0.56, 0.2],
          [0.62, 0.39],
        ],
        "#fff1df",
      );
      m(
        [
          [0, 0.74],
          [0.25, 0.84],
          [0.32, 0.81],
          [0.61, 0.99],
          [0.9, 0.73],
          [1, 0.67],
          [1, 1],
          [0, 1],
        ],
        "#123d41",
      );
    }
    if (kind === "steps") {
      let a = 0.83 * w;
      for (let j = 0; j < 8; j++) {
        let x = a - j * 0.12 * w,
          y = h * (0.25 + j * 0.095);
        rect(x, y, w * 0.12, h, "#975235");
        poly(
          [
            [x, y],
            [x + 0.12 * w, y],
            [x + 0.24 * w, y + 0.24 * h],
            [x + 0.12 * w, y + 0.24 * h],
          ],
          "#4a4637",
        );
        rect(x, y, 0.12 * w, 3, "#ffdb92");
        poly(
          [
            [x, y],
            [x + 0.12 * w, y],
            [x + 0.12 * w, y + 3],
            [x + 0.046 * w, y + 0.09 * h],
            [x, y + 0.09 * h],
          ],
          "#c37a42",
        );
      }
    }
    if (kind === "woods") {
      rect(0, h * 0.8, w, 0.22 * h, "#173f39");
      let x = w * 0.43,
        y = 0.8 * h;
      poly(
        [
          [x - 0.04 * h, y],
          [x - 0.016 * h, y - 0.31 * h],
          [x - 0.17 * h, y - 0.42 * h],
          [x, y - 0.36 * h],
          [x + 0.2 * h, y - 0.46 * h],
          [x + 0.02 * h, y - 0.32 * h],
          [x + 0.03 * h, y],
        ],
        "#182e26",
      );
      for (let j = 0; j < 132; j++) {
        let u = (r() - 0.5) * 0.69;
        disc(
          x + u * h,
          y - h * (0.41 + r() * 0.12 - u * u * 0.7),
          (0.015 + r() * 0.036) * h,
          "#192f29",
        );
      }
    }
    // Pillar scenes. Each is a few bold shapes so it still reads at the size
    // of a thumbnail. Lengths are in u, the shorter side of the canvas.
    let dark = ink[5];
    function limb(points, width, color = dark) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.lineCap = g.lineJoin = "round";
      g.beginPath();
      for (let [x, y] of points) g.lineTo(x, y);
      g.stroke();
    }
    function oval(x, y, a, b, s) {
      g.fillStyle = s;
      g.beginPath();
      g.ellipse(x, y, a, b, 0, 0, 7);
      g.fill();
    }
    function person(x, y, k, color = dark) {
      // Stands on (x, y); k is the height.
      disc(x, y - k * 0.88, k * 0.12, color);
      poly(
        [
          [x - k * 0.11, y - k * 0.72],
          [x + k * 0.11, y - k * 0.72],
          [x + k * 0.15, y - k * 0.28],
          [x - k * 0.15, y - k * 0.28],
        ],
        color,
      );
      limb(
        [
          [x - k * 0.06, y - k * 0.3],
          [x - k * 0.07, y],
        ],
        k * 0.09,
        color,
      );
      limb(
        [
          [x + k * 0.06, y - k * 0.3],
          [x + k * 0.07, y],
        ],
        k * 0.09,
        color,
      );
    }
    if (kind === "faith") {
      // A chapel on a hill, its cross against the rising sun.
      let bx = w * 0.6,
        by = h * 0.69;
      g.fillStyle = dark;
      g.beginPath();
      g.moveTo(0, h);
      g.lineTo(0, h * 0.93);
      g.quadraticCurveTo(w * 0.3, h * 0.8, w * 0.5, h * 0.7);
      g.quadraticCurveTo(w * 0.63, h * 0.655, w * 0.8, h * 0.72);
      g.quadraticCurveTo(w * 0.92, h * 0.77, w, h * 0.74);
      g.lineTo(w, h);
      g.fill();
      g.fillStyle = "#f3d9a84d";
      g.beginPath();
      g.moveTo(bx - u * 0.075, by);
      g.quadraticCurveTo(w * 0.42, h * 0.84, w * 0.14, h);
      g.lineTo(w * 0.4, h);
      g.quadraticCurveTo(w * 0.52, h * 0.84, bx - u * 0.035, by);
      g.fill();
      let tx = bx + u * 0.08;
      rect(bx - u * 0.14, by - u * 0.13, u * 0.2, u * 0.14, "#0b3038");
      poly(
        [
          [bx - u * 0.165, by - u * 0.125],
          [bx - u * 0.04, by - u * 0.225],
          [bx + u * 0.085, by - u * 0.125],
        ],
        dark,
      );
      rect(tx - u * 0.04, by - u * 0.27, u * 0.08, u * 0.28, "#0b3038");
      poly(
        [
          [tx - u * 0.052, by - u * 0.265],
          [tx, by - u * 0.42],
          [tx + u * 0.052, by - u * 0.265],
        ],
        dark,
      );
      rect(tx - u * 0.007, by - u * 0.53, u * 0.014, u * 0.12, dark);
      rect(tx - u * 0.036, by - u * 0.5, u * 0.072, u * 0.014, dark);
      let lit = "#ffdc93";
      rect(bx - u * 0.075, by - u * 0.07, u * 0.04, u * 0.075, lit);
      disc(bx - u * 0.055, by - u * 0.07, u * 0.02, lit);
      rect(tx - u * 0.012, by - u * 0.2, u * 0.024, u * 0.05, lit);
      disc(tx, by - u * 0.2, u * 0.012, lit);
      disc(bx - u * 0.04, by - u * 0.16, u * 0.016, lit);
    }
    if (kind === "wealth") {
      // Coin stacks, each taller than the last, and something growing.
      rect(0, h * 0.9, w, h * 0.1, "#2a2a24");
      let ch = u * 0.042,
        rx = u * 0.088,
        ry = rx * 0.3,
        top;
      [3, 5, 7, 10].forEach((n, j) => {
        let x = w * (0.17 + j * 0.22);
        for (let i = 0; i < n; i++) {
          let y = h * 0.92 - i * ch;
          oval(x, y, rx, ry, "#8a5a2c");
          rect(x - rx, y - ch, rx * 2, ch, i % 2 ? "#c98b3f" : "#b97a36");
          rect(x - rx, y - ch, rx * 0.34, ch, "#e6b464");
          oval(x, y - ch, rx, ry, "#ffe09a");
          oval(x, y - ch, rx * 0.72, ry * 0.7, "#f2bf66");
        }
        top = [x, h * 0.92 - n * ch];
      });
      let [sx, sy] = top,
        leaf = (dir) => {
          g.fillStyle = dir > 0 ? "#2c6b4c" : "#1f5a45";
          g.beginPath();
          g.moveTo(sx, sy - u * 0.085);
          g.quadraticCurveTo(
            sx + dir * u * 0.02,
            sy - u * 0.19,
            sx + dir * u * 0.12,
            sy - u * 0.17,
          );
          g.quadraticCurveTo(
            sx + dir * u * 0.1,
            sy - u * 0.085,
            sx,
            sy - u * 0.085,
          );
          g.fill();
        };
      limb(
        [
          [sx, sy],
          [sx, sy - u * 0.1],
        ],
        u * 0.016,
        "#1f5a45",
      );
      leaf(1);
      leaf(-1);
    }
    if (kind === "health") {
      // A runner on the ridge, crossing the sun.
      g.fillStyle = dark;
      g.beginPath();
      g.moveTo(0, h);
      g.lineTo(0, h * 0.86);
      g.quadraticCurveTo(w * 0.35, h * 0.74, w * 0.66, h * 0.76);
      g.quadraticCurveTo(w * 0.86, h * 0.775, w, h * 0.7);
      g.lineTo(w, h);
      g.fill();
      let k = (u * 0.4) / 84,
        ox = w * 0.66,
        oy = h * 0.76 - 33 * k,
        P = (x, y) => [ox + x * k, oy + y * k];
      oval(ox + 2 * k, h * 0.765, 22 * k, 3 * k, "#00000030");
      limb([P(8, -33), P(-7, -23), P(-17, -12)], 5.5 * k);
      limb([P(0, 0), P(-9, 19), P(-27, 20)], 7.5 * k);
      limb([P(0, 0), P(8, -33)], 10 * k);
      limb([P(0, 0), P(18, 7), P(13, 30)], 7.5 * k);
      limb([P(13, 30), P(20, 31)], 5 * k);
      limb([P(8, -33), P(20, -21), P(30, -30)], 5.5 * k);
      disc(...P(14, -47), 7.5 * k, dark);
    }
    if (kind === "career") {
      // A desk above the city: work in progress on the screen.
      let dy = h * 0.83,
        x = w * 0.42,
        sw = u * 0.44,
        sh = u * 0.28;
      rect(0, dy, w, h - dy, "#0a2a32");
      rect(0, dy, w, u * 0.012, "#2f6d72");
      g.fillStyle = "#082029";
      g.beginPath();
      g.roundRect(x - sw / 2, dy - u * 0.03 - sh, sw, sh, u * 0.018);
      g.fill();
      let ix = x - sw / 2 + u * 0.016,
        iy = dy - u * 0.03 - sh + u * 0.016,
        iw = sw - u * 0.032,
        ih = sh - u * 0.032;
      rect(
        ix,
        iy,
        iw,
        ih,
        grad(ix, iy, ix + iw, iy + ih, ["#d2ebdf", "#ffe3ad"]),
      );
      [0.3, 0.46, 0.62, 0.86].forEach((v, j) =>
        rect(
          ix + iw * (0.12 + j * 0.2),
          iy + ih * (0.9 - v * 0.72),
          iw * 0.12,
          ih * v * 0.72,
          j === 3 ? "#185747" : "#4d8f86",
        ),
      );
      limb(
        [
          [ix + iw * 0.14, iy + ih * 0.5],
          [ix + iw * 0.38, iy + ih * 0.36],
          [ix + iw * 0.56, iy + ih * 0.4],
          [ix + iw * 0.86, iy + ih * 0.13],
        ],
        u * 0.011,
        "#b8482f",
      );
      poly(
        [
          [x - sw * 0.62, dy],
          [x + sw * 0.62, dy],
          [x + sw * 0.5, dy - u * 0.03],
          [x - sw * 0.5, dy - u * 0.03],
        ],
        "#1c4a52",
      );
      let mx = w * 0.8,
        mw = u * 0.085;
      g.strokeStyle = "#f2ead6";
      g.lineWidth = u * 0.018;
      g.beginPath();
      g.arc(mx + mw / 2, dy - u * 0.055, u * 0.032, -1.2, 1.2);
      g.stroke();
      rect(mx - mw / 2, dy - u * 0.105, mw, u * 0.105, "#f2ead6");
      rect(mx - mw / 2, dy - u * 0.105, mw, u * 0.014, "#d9ccae");
      for (let j = 0; j < 2; j++) {
        g.strokeStyle = "#ffffff9a";
        g.lineWidth = u * 0.009;
        g.beginPath();
        let a = mx - mw * 0.18 + j * mw * 0.36,
          b = dy - u * 0.125;
        g.moveTo(a, b);
        g.bezierCurveTo(
          a - u * 0.02,
          b - u * 0.03,
          a + u * 0.02,
          b - u * 0.05,
          a,
          b - u * 0.08,
        );
        g.stroke();
      }
    }
    if (kind === "family") {
      // Home under the acacia, and the people it is for.
      let gy = h * 0.8;
      rect(0, gy, w, h - gy, "#173f39");
      let x = w * 0.22,
        q = u * 0.8;
      poly(
        [
          [x - 0.035 * q, gy],
          [x - 0.014 * q, gy - 0.31 * q],
          [x - 0.16 * q, gy - 0.42 * q],
          [x, gy - 0.36 * q],
          [x + 0.19 * q, gy - 0.46 * q],
          [x + 0.02 * q, gy - 0.32 * q],
          [x + 0.03 * q, gy],
        ],
        "#182e26",
      );
      for (let j = 0; j < 110; j++) {
        let v = (r() - 0.5) * 0.66;
        disc(
          x + v * q,
          gy - q * (0.41 + r() * 0.12 - v * v * 0.7),
          (0.015 + r() * 0.036) * q,
          "#192f29",
        );
      }
      let hx = w * 0.76,
        hw = u * 0.3,
        hh = u * 0.17;
      rect(hx + hw * 0.2, gy - hh - u * 0.15, u * 0.04, u * 0.1, "#15261f");
      rect(hx - hw / 2, gy - hh, hw, hh, "#1d332b");
      poly(
        [
          [hx - hw * 0.62, gy - hh],
          [hx, gy - hh - u * 0.14],
          [hx + hw * 0.62, gy - hh],
        ],
        "#12241d",
      );
      let lit = "#ffd98a";
      rect(hx - hw * 0.34, gy - hh * 0.72, hw * 0.24, hh * 0.36, lit);
      rect(hx - hw * 0.225, gy - hh * 0.72, hw * 0.012, hh * 0.36, "#1d332b");
      rect(hx + hw * 0.12, gy - hh * 0.66, hw * 0.2, hh * 0.66, lit);
      let fy = gy + u * 0.07,
        people = [
          [w * 0.4, u * 0.24],
          [w * 0.485, u * 0.14],
          [w * 0.57, u * 0.22],
        ];
      limb(
        people.map(([px, k]) => [px, fy - k * 0.52]),
        u * 0.016,
        "#0e1f1a",
      );
      for (let [px, k] of people) person(px, fy, k, "#0e1f1a");
    }
    if (kind === "travel") {
      // A marked route and the plane that flies it.
      let a = [w * 0.13, h * 0.6],
        b = [w * 0.66, h * 0.25],
        cream = "#fff6e2",
        hull = "#0d3b4a",
        far = "#1d5566";
      g.strokeStyle = cream;
      g.lineWidth = u * 0.012;
      g.lineCap = "round";
      g.setLineDash([u * 0.004, u * 0.036]);
      g.beginPath();
      g.moveTo(a[0], a[1] - u * 0.05);
      g.quadraticCurveTo(w * 0.2, h * 0.14, b[0] - u * 0.27, b[1] + u * 0.07);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = "#c4502f";
      g.beginPath();
      g.moveTo(a[0], a[1]);
      g.bezierCurveTo(
        a[0] - u * 0.075,
        a[1] - u * 0.08,
        a[0] - u * 0.055,
        a[1] - u * 0.16,
        a[0],
        a[1] - u * 0.16,
      );
      g.bezierCurveTo(
        a[0] + u * 0.055,
        a[1] - u * 0.16,
        a[0] + u * 0.075,
        a[1] - u * 0.08,
        a[0],
        a[1],
      );
      g.fill();
      disc(a[0], a[1] - u * 0.105, u * 0.022, cream);
      g.save();
      g.translate(b[0], b[1]);
      g.rotate(-0.3);
      g.scale(u / 112, u / 112);
      let part = (pts, s) => poly(pts, s);
      part(
        [
          [2, -2],
          [-8, -17],
          [-13, -17],
          [-8, -2],
        ],
        far,
      );
      part(
        [
          [-17, -2],
          [-22, -10],
          [-25, -10],
          [-23, -2],
        ],
        far,
      );
      g.fillStyle = hull;
      g.beginPath();
      g.moveTo(-25, -2.5);
      g.lineTo(13, -3.2);
      g.quadraticCurveTo(22, -2.6, 23, 0);
      g.quadraticCurveTo(22, 2.6, 13, 3.2);
      g.lineTo(-25, 2.5);
      g.closePath();
      g.fill();
      part(
        [
          [4, 2],
          [-9, 20],
          [-15, 20],
          [-7, 2],
        ],
        hull,
      );
      part(
        [
          [-16, 2],
          [-22, 10],
          [-25.5, 10],
          [-23, 2],
        ],
        hull,
      );
      rect(8, -1.4, 9, 1.6, "#bfe0e6");
      g.restore();
    }
    if (city) {
      for (let j = 0; j < 2; j++) {
        let x = w * (j ? 0.68 : 0.32),
          y = h * (j ? 0.38 : 0.29),
          a = h * 0.13;
        rect(x - a / 2, y, a, h, "#13333b");
        poly(
          [
            [x - a * 0.64, y],
            [x, y - h * 0.24],
            [x + a * 0.64, y],
          ],
          "#14333b",
        );
        for (let k = -1; k < 2; k++)
          rect(
            x + k * a * 0.24 - a * 0.04,
            y + 4,
            0.08 * a,
            0.09 * h,
            "#dcb686",
          );
        disc(x, y + h * 0.216, a * 0.28, "#d8bf97");
        rect(x, y + h * 0.19, 1, h * 0.03, "#39433f");
      }
    }
  }

  let pix = g.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < pix.data.length; i += 4) {
    let l = (r() + r() - 1) * 17;
    for (let j = 0; j < 3; j++) pix.data[i + j] += l;
  }
  g.putImageData(pix, 0, 0);
}
export const emblem =
  '<svg width="35" height="35" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M3 23H37M7 28Q13 30 20 28T33 28M13 33Q18 35 27 33"/><path d="M11 23a9 9 0 1 1 18 0"/>' +
  Array.from(
    { length: 11 },
    (_, i) =>
      '<path transform="rotate(' + (18 * i - 90) + ' 20 23)" d="M20 6v4"/>',
  ).join("") +
  "</svg>";
// Fills for the muscle map, from untrained to the most-worked muscles.
export const heat = ["#53817b", "#7fa77d", "#b2d383", "#e8fb8f"];
// c lists the muscles to light up. levels, when given, maps a muscle id to a
// step of `heat` instead, so the figure reads as a volume map.
export function anatomy(c, levels) {
  let fig = (side) =>
    '<svg viewBox="23 1 154 440" aria-hidden="true"><ellipse cx="100" cy="31" rx="18" ry="24" fill="#99b6ae"/>' +
    [1, -1]
      .map(
        (m) =>
          '<g transform="translate(' +
          (m === 1 ? 0 : 200) +
          " 0) scale(" +
          m +
          ' 1)"><path d="' +
          body.silhouette.join(" ") +
          '" fill="#91b2aa"/>' +
          body[side].muscles
            .map(([k, parts]) =>
              parts
                .map(
                  ([p, l]) =>
                    '<path d="' +
                    p +
                    '" fill="' +
                    (levels
                      ? heat[levels[k] || 0]
                      : c.includes(k)
                        ? "#e0f58a"
                        : "#53817b") +
                    '" stroke="#173f40" stroke-width="1.6"/><path d="' +
                    l.join(" ") +
                    '" fill="none" stroke="#153d4038"/>',
                )
                .join(""),
            )
            .join("") +
          "</g>",
      )
      .join("") +
    "</svg>";
  return '<div class="anatomy">' + fig("front") + fig("back") + "</div>";
}
// Where a callout's line meets each muscle on the front view, in the figure's
// own units, on the side of the body nearest the callouts.
export const anchors = {
  traps: [79.2, 68.5],
  side_delts: [53, 102.5],
  front_delts: [64.2, 102.2],
  chest: [81.2, 100.5],
  biceps: [53.8, 143],
  forearms: [44.4, 189.5],
  obliques: [78.5, 165.5],
  abs: [93.7, 167.2],
  adductors: [92.9, 250],
  quads: [80.5, 265.8],
  calves: [79, 365.5],
};
// The front view as a translucent Fresnel-lit obsidian glass body for the
// dark theme: dark glass interior, luminous cyan rim contours, and worked
// muscles glowing softly from within.
export function figure(hot = []) {
  return (
    '<svg viewBox="23 1 154 440" aria-hidden="true"><defs>' +
    '<linearGradient id="bodyskin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#60def5" stop-opacity=".22"/><stop offset=".42" stop-color="#174458" stop-opacity=".36"/><stop offset=".85" stop-color="#0b2230" stop-opacity=".24"/><stop offset="1" stop-color="#07151f" stop-opacity=".06"/></linearGradient>' +
    '<radialGradient id="bodyrim" cx=".5" cy=".24" r=".72"><stop offset="0" stop-color="#8cebff" stop-opacity=".22"/><stop offset=".6" stop-color="#2c7b96" stop-opacity=".1"/><stop offset="1" stop-color="#081a24" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="bodyhot" cx=".48" cy=".38" r=".72"><stop offset="0" stop-color="#c8fff0" stop-opacity=".95"/><stop offset=".45" stop-color="#6ef2d6" stop-opacity=".72"/><stop offset="1" stop-color="#2ea8c4" stop-opacity=".26"/></radialGradient>' +
    '<filter id="bodybloom" x="-45%" y="-45%" width="190%" height="190%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="4.5" result="b"/><feColorMatrix in="b" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 .75 0" result="a"/><feMerge><feMergeNode in="a"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
    "</defs>" +
    '<ellipse cx="100" cy="31" rx="18" ry="24" fill="url(#bodyskin)" stroke="#88e5fa" stroke-opacity=".42" stroke-width=".9"/>' +
    [1, -1]
      .map(
        (m) =>
          '<g transform="translate(' +
          (m === 1 ? 0 : 200) +
          " 0) scale(" +
          m +
          ' 1)"><path d="' +
          body.silhouette.join(" ") +
          '" fill="url(#bodyskin)" stroke="#7ce2f8" stroke-opacity=".28" stroke-width=".85"/><path d="' +
          body.silhouette.join(" ") +
          '" fill="url(#bodyrim)"/>' +
          body.front.muscles
            .map(([k, parts]) =>
              parts
                .map(([p, l]) =>
                  hot.includes(k)
                    ? '<path d="' +
                      p +
                      '" fill="url(#bodyhot)" stroke="#d8fff6" stroke-opacity=".88" stroke-width="1" filter="url(#bodybloom)"/><path d="' +
                      l.join(" ") +
                      '" fill="none" stroke="#e4fff8" stroke-opacity=".26" stroke-width=".55"/>'
                    : '<path d="' +
                      p +
                      '" fill="#5ecde6" fill-opacity=".075" stroke="#92e3f6" stroke-opacity=".26" stroke-width=".75"/><path d="' +
                      l.join(" ") +
                      '" fill="none" stroke="#8adff4" stroke-opacity=".11" stroke-width=".5"/>',
                )
                .join(""),
            )
            .join("") +
          "</g>",
      )
      .join("") +
    "</svg>"
  );
}
// The water glass on Today. The drawing never changes: the level is the CSS
// variable --fill (0 to 1) on its wrapper, so the water rises and falls with a
// transition instead of jumping, and the two wave paths are wide enough to be
// slid sideways for a slosh without showing an end.
const wave = (a) =>
  "M-140 0q10 " + -a + " 20 0" + "t20 0".repeat(16) + "V110H-140Z";
export const glass =
  '<svg class="glass" viewBox="0 0 80 104" aria-hidden="true"><defs>' +
  '<linearGradient id="wtr" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#8bd9ea"/><stop offset=".55" stop-color="#3aa3ba"/><stop offset="1" stop-color="#23788d"/></linearGradient>' +
  '<linearGradient id="gls" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#fff" stop-opacity=".5"/><stop offset=".3" stop-color="#fff" stop-opacity=".1"/><stop offset=".8" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity=".38"/></linearGradient>' +
  '<clipPath id="jar"><path d="M13.6 10L19.2 87Q19.8 93 26 93H54Q60.2 93 60.8 87L66.4 10Z"/></clipPath></defs>' +
  '<path d="M10 8L16.4 88Q17.1 96 25 96H55Q62.9 96 63.6 88L70 8Z" fill="url(#gls)"/>' +
  '<g clip-path="url(#jar)"><g class="lvl">' +
  '<path class="wave" d="' +
  wave(2.6) +
  '" fill="#bfeef5" opacity=".75" transform="translate(9 -1.6)"/>' +
  '<path class="wave" d="' +
  wave(3.2) +
  '" fill="url(#wtr)"/>' +
  '<circle cx="30" cy="20" r="1.7" fill="#fff" opacity=".5"/><circle cx="47" cy="34" r="1.2" fill="#fff" opacity=".45"/><circle cx="38" cy="50" r="1.4" fill="#fff" opacity=".4"/>' +
  "</g></g>" +
  '<path d="M17.2 89Q17.9 96 25 96H55Q62.1 96 62.8 89Z" fill="#fff" opacity=".4"/>' +
  '<path d="M10 8L16.4 88Q17.1 96 25 96H55Q62.9 96 63.6 88L70 8" fill="none" stroke="currentColor" stroke-opacity=".34" stroke-width="1.5" stroke-linejoin="round"/>' +
  '<ellipse cx="40" cy="8" rx="30" ry="3.4" fill="#fff" fill-opacity=".3" stroke="currentColor" stroke-opacity=".3" stroke-width="1.2"/>' +
  '<path d="M17.5 15L22.4 80" stroke="#fff" stroke-opacity=".7" stroke-width="3" stroke-linecap="round"/>' +
  '<path d="M63.2 17L61 46" stroke="#fff" stroke-opacity=".45" stroke-width="1.5" stroke-linecap="round"/>' +
  "</svg>";
