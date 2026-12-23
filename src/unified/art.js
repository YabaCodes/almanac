import body from "./body.json";
export function scenery(c, kind, evening) {
  let w = c.offsetWidth,
    h = c.offsetHeight;
  if (!w || !h) return;
  let main = kind === "day",
    night = main && evening,
    city = kind === "city",
    peak = kind === "peak",
    gold = kind === "gold" || kind === "steps" || kind === "woods",
    blue = kind === "blue",
    small = w < 530;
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
          : ["#abd5d0", "#f6d3b4", "#ffe7c4"];
  let ink = night
    ? ["#967682", "#665873", "#454662", "#27364b", "#13283a", "#0a1926"]
    : gold
      ? ["#e3a156", "#ce7e43", "#a56440", "#734e3c", "#343e37", "#162c29"]
      : ["#dac2aa", "#a3afa6", "#739696", "#3c787b", "#16535b", "#07353f"];
  let X = w * (main ? (small ? 0.772 : 0.711) : gold ? 0.4 : 0.695),
    H = h * (main ? 0.725 : 0.75),
    Y = h * (main ? (small ? 0.285 : 0.32) : 0.29);
  rect(0, 0, w, h, grad(0, 0, 0, H, sky));
  let glow = g.createRadialGradient(X, Y, 0, X, Y, w * 0.34);
  glow.addColorStop(0, night ? "#ffc2b532" : "#fff3bdaf");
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
  if (city || blue) {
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
  if (!city && !blue) {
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
export function glass(water) {
  let top = 92 - Math.min(1, water / 2500) * 76;
  return (
    '<svg class="glass" viewBox="0 0 80 105"><defs><linearGradient id="wtr" x1="0" y1="0" x2=".75" y2="1"><stop stop-color="#69c6dc"/><stop offset="1" stop-color="#237e90"/></linearGradient><clipPath id="jar"><path d="M10 15L18 89Q41 99 62 89L70 15Z"/></clipPath></defs><path d="M7 12L15 92Q41 104 65 92L73 12" fill="#b8d9d777" stroke="#80aeb3" stroke-width="2"/><g clip-path="url(#jar)"><rect y="' +
    top +
    '" width="80" height="100" fill="url(#wtr)"/><ellipse cx="40" cy="' +
    top +
    '" rx="34" ry="5" fill="#85d2df"/><path d="M17 15L24 90" stroke="#ffffff80" stroke-width="5"/></g><ellipse cx="40" cy="12" rx="33" ry="7" fill="#ffffff44" stroke="#87b5bb" stroke-width="2"/><path d="M61 21L54 86" stroke="#fff8" stroke-width="2"/></svg>'
  );
}
