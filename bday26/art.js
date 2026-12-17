// Decorative SVG art for each theme. Built from constants only (no user data),
// so it's safe to drop in with innerHTML.
window.ART = (() => {
  // ---------- pixel helper (arcade) ----------
  const px = (rows, colors, cell = 4) => {
    const w = rows[0].length, h = rows.length;
    let r = "";
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (colors[ch]) r += `<rect x="${x}" y="${y}" width="1.04" height="1.04" fill="${colors[ch]}"/>`;
    }));
    return `<svg viewBox="0 0 ${w} ${h}" width="${w * cell}" height="${h * cell}" shape-rendering="crispEdges">${r}</svg>`;
  };

  const HEART = [".XX.XX.", "XoXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."];
  const PAD = [
    "...XXXXXXXXXX...",
    ".XXXXXXXXXXXXXX.",
    "XXXwXXXXXXXXrXXX",
    "XXwwwXXXXXXyXgXX",
    "XXXwXXXXXXXXcXXX",
    "XXXXXX....XXXXXX",
    ".XXXX......XXXX.",
    "..XX........XX..",
  ];

  // ---------- isometric cube (block world) ----------
  const cube = (top, left, right, label = "") => `
    <svg viewBox="-4 -4 108 108">
      <polygon points="50,0 100,25 50,50 0,25" fill="${top}"/>
      <polygon points="0,25 50,50 50,100 0,75" fill="${left}"/>
      <polygon points="50,50 100,25 100,75 50,100" fill="${right}"/>
      ${label ? `<g transform="matrix(1,0.5,0,1,0,25)"><text x="25" y="38" text-anchor="middle"
        font-family="'Lilita One', sans-serif" font-size="34" fill="#fff" stroke="#1b1f2a"
        stroke-width="4" paint-order="stroke">${label}</text></g>` : ""}
      <path d="M50 0 100 25 100 75 50 100 0 75 0 25Z M0 25 50 50 100 25 M50 50 50 100"
        fill="none" stroke="#1b1f2a" stroke-width="3.5" stroke-linejoin="round"/>
    </svg>`;

  // ---------- toy bricks ----------
  const BRICK = { red: "#d92b20", yellow: "#ffc515", blue: "#1560bd", green: "#1e8c3a", white: "#f4f4f4" };
  const brick = (x, y, studs, color, label = "", unit = 24, h = 26) => {
    const w = studs * unit;
    let s = "";
    for (let i = 0; i < studs; i++) {
      const sx = x + i * unit + unit * 0.18, sw = unit * 0.64;
      s += `<rect x="${sx}" y="${y - 6}" width="${sw}" height="8" rx="2" fill="${color}"/>
            <rect x="${sx}" y="${y - 6}" width="${sw}" height="8" rx="2" fill="url(#studShade)"/>`;
    }
    s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${color}"/>
          <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="url(#brickShade)"/>
          <rect x="${x + 0.75}" y="${y + 0.75}" width="${w - 1.5}" height="${h - 1.5}" rx="2.5" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="1.5"/>`;
    if (label) {
      const ink = color === BRICK.yellow || color === BRICK.white ? "#1b1f2a" : "#fff";
      s += `<text x="${x + w / 2}" y="${y + h * 0.76}" text-anchor="middle" font-family="'Titan One', sans-serif"
              font-size="${h * 0.78}" fill="${ink}">${label}</text>`;
    }
    return s;
  };
  const BRICK_DEFS = `<defs>
      <linearGradient id="brickShade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".18" stop-color="#fff" stop-opacity="0"/>
        <stop offset=".8" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/>
      </linearGradient>
      <linearGradient id="studShade" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/>
        <stop offset="1" stop-color="#000" stop-opacity=".2"/>
      </linearGradient></defs>`;

  const brickName = () => {
    const colors = [BRICK.red, BRICK.yellow, BRICK.blue, BRICK.green, BRICK.red, BRICK.yellow];
    const body = [..."HUNTER"].map((ch, i) => brick(2 + i * 52, 10, 2, colors[i], ch)).join("");
    return `<svg viewBox="0 0 314 40">${BRICK_DEFS}${body}</svg>`;
  };

  const brickTen = () => {
    const ONE = [".X.", "XX.", ".X.", ".X.", "XXX"];
    const ZERO = ["XXX", "X.X", "X.X", "X.X", "XXX"];
    const grid = ONE.map((r, i) => r + "." + ZERO[i]);
    const palette = [BRICK.red, BRICK.yellow, BRICK.blue, BRICK.green];
    const unit = 26, h = 24;
    let body = "";
    for (let y = grid.length - 1; y >= 0; y--) {
      [...grid[y]].forEach((ch, x) => {
        if (ch === "X") body += brick(x * unit, 8 + y * h, 1, palette[(x + y) % 4], "", unit, h);
      });
    }
    return `<svg viewBox="0 0 ${7 * unit} ${8 + 5 * h}">${BRICK_DEFS}${body}</svg>`;
  };

  const loose = (color, studs = 2) => `<svg viewBox="-2 -2 ${studs * 24 + 4} 40">${BRICK_DEFS}${brick(0, 8, studs, color, "", 24, 26)}</svg>`;

  // ---------- hoops ----------
  const ball = () => `
    <svg viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="46" fill="#f26b1d" stroke="#1a1a1a" stroke-width="3"/>
      <path d="M50 4v92M4 50h92M19 17c17 19 17 47 0 66M81 17c-17 19-17 47 0 66" fill="none" stroke="#1a1a1a" stroke-width="3"/>
      <ellipse cx="34" cy="28" rx="12" ry="7" fill="#fff" opacity=".22" transform="rotate(-30 34 28)"/>
    </svg>`;

  const jersey = () => `
    <svg viewBox="0 0 200 230">
      <defs><path id="jerseyArc" d="M42 96 Q100 64 158 96"/></defs>
      <path d="M62 8 H82 Q100 46 118 8 H138 L146 46 Q152 70 176 78 V222 H24 V78 Q48 70 54 46 Z"
        fill="#102a54" stroke="#f26b1d" stroke-width="7" stroke-linejoin="round"/>
      <path d="M24 205 H176" stroke="#f26b1d" stroke-width="5"/>
      <text font-family="Graduate, serif" font-size="22" fill="#fff" letter-spacing="3">
        <textPath href="#jerseyArc" startOffset="50%" text-anchor="middle">HUNTER</textPath></text>
      <text x="100" y="188" text-anchor="middle" font-family="Graduate, serif" font-size="98"
        fill="#f26b1d" stroke="#fff" stroke-width="5" paint-order="stroke">10</text>
    </svg>`;

  return {
    hearts: () => Array.from({ length: 10 }, (_, i) =>
      `<span style="--i:${i}">${px(HEART, { X: "#ff3d7f", o: "#ffd6e5" }, 3)}</span>`).join(""),
    gamepad: () => px(PAD, { X: "#3a2f7a", w: "#e6e9ff", r: "#ff2bd6", y: "#ffe14d", g: "#39ff88", c: "#22f2ff" }, 6),
    cube10: () => cube("#ffd400", "#ff8a00", "#e05a00", "10"),
    cubeRed: () => cube("#ff6b6b", "#e23b3b", "#b82727"),
    cubeBlue: () => cube("#6cc6ff", "#2f8fe0", "#1f6db3"),
    cubeGreen: () => cube("#5fe08a", "#22b35a", "#178443"),
    cubeYellow: () => cube("#ffe45c", "#ffc400", "#d69e00"),
    flag: () => `<svg viewBox="0 0 24 32"><rect x="3" y="2" width="3" height="28" fill="#1b1f2a"/>
      <path d="M6 3h15l-4 6 4 6H6z" fill="#00c46a" stroke="#1b1f2a" stroke-width="2" stroke-linejoin="round"/>
      <path d="M9 9l2.5 2.5L16 7" fill="none" stroke="#fff" stroke-width="2"/></svg>`,
    brickName, brickTen,
    looseRed: () => loose(BRICK.red, 2),
    looseYellow: () => loose(BRICK.yellow, 3),
    looseGreen: () => loose(BRICK.green, 1),
    looseBlue: () => loose(BRICK.blue, 2),
    ball, jersey,
  };
})();
