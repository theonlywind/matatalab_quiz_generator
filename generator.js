const GRID_SIZE = 4;
const CELL_SIZE = 70;
const GRID_X = 80;
const GRID_Y = 140;
const MAX_OBSTACLES = 8;
const X_AXIS_LABELS = ["A", "B", "C", "D"];

const DIRECTION_META = {
  E: { label: "正東方", arrow: "👉", shortLabel: "向東" },
  S: { label: "正南方", arrow: "👇", shortLabel: "向南" },
  W: { label: "正西方", arrow: "👈", shortLabel: "向西" },
  N: { label: "正北方", arrow: "👆", shortLabel: "向北" },
};

const GRADE_CONFIG = {
  p1: {
    label: "小一",
    title: "基礎轉向與直線探索",
    obstacleRange: [1, 3],
    checkpointMode: "none",
    preferredDistance: [3, 5],
    minMoves: 3,
    minTurns: 1,
    startCellPool: ["A4", "A4", "A3", "A2", "B4", "C4", "D4", "A1"],
    startDirectionPool: ["E", "E", "E", "N", "N"],
    description: "小一題目不設中途點，起點多數在角位或邊位，初始面向只會作小幅變化。",
  },
  p2: {
    label: "小二",
    title: "轉向規劃與路線判斷",
    obstacleRange: [3, 5],
    checkpointMode: "optional",
    checkpointChance: 0.55,
    preferredDistance: [4, 6],
    minMoves: 4,
    minTurns: 1,
    startCellPool: ["A4", "B4", "C4", "D4", "A3", "D3", "B3", "C2", "A1", "D1"],
    startDirectionPool: ["E", "E", "N", "N", "S"],
    description: "小二開始加入較多阻隔，起點會擴展到更多邊位與部分內圍格，中途點亦可能出現。",
  },
  p3: {
    label: "小三",
    title: "障礙穿梭與中途任務",
    obstacleRange: [5, 8],
    checkpointMode: "always",
    preferredDistance: [5, 6],
    minMoves: 6,
    minTurns: 2,
    startCellPool: ["A4", "B4", "C4", "D4", "A3", "B3", "C3", "D3", "A2", "B2", "C2", "D2", "A1", "B1", "C1", "D1", "B2", "B3", "C2", "C3"],
    startDirectionPool: ["E", "N", "S", "W", "N", "W"],
    description: "小三一定設有藍旗中途點，起點可遍佈全盤，初始面向可大幅改變，而且障礙物較多。",
  },
};

const gradeKeys = Object.keys(GRADE_CONFIG);
const allCells = buildCells();
const allEdges = buildEdges();

const state = {
  grade: "p1",
  puzzle: null,
  drag: null,
};

const els = typeof document === "undefined"
  ? null
  : {
      gradeGrid: document.getElementById("gradeGrid"),
      generateBtn: document.getElementById("generateBtn"),
      downloadBtn: document.getElementById("downloadBtn"),
      gradeDescription: document.getElementById("gradeDescription"),
      preview: document.getElementById("preview"),
      summary: document.getElementById("summary"),
      stageTitle: document.getElementById("stageTitle"),
      puzzleBadge: document.getElementById("puzzleBadge"),
      editStart: document.getElementById("editStart"),
      editStartDir: document.getElementById("editStartDir"),
      editCheckpoint: document.getElementById("editCheckpoint"),
      editEnd: document.getElementById("editEnd"),
      addObstacleBtn: document.getElementById("addObstacleBtn"),
      obstacleEditor: document.getElementById("obstacleEditor"),
      validationMessage: document.getElementById("validationMessage"),
    };

if (els) {
  init();
}

function init() {
  renderGradeCards();
  bindEvents();
  generateAndRender();
}

function bindEvents() {
  els.generateBtn.addEventListener("click", generateAndRender);
  els.downloadBtn.addEventListener("click", downloadSvg);
  els.editStart.addEventListener("change", applyEditorChanges);
  els.editStartDir.addEventListener("change", applyEditorChanges);
  els.editCheckpoint.addEventListener("change", applyEditorChanges);
  els.editEnd.addEventListener("change", applyEditorChanges);
  els.addObstacleBtn.addEventListener("click", addObstacle);
  els.obstacleEditor.addEventListener("change", applyEditorChanges);
  els.obstacleEditor.addEventListener("click", removeObstacle);
  els.preview.addEventListener("pointerdown", startPreviewDrag);
  els.preview.addEventListener("pointerup", finishPreviewDrag);
  els.preview.addEventListener("pointercancel", cancelPreviewDrag);
}

function renderGradeCards() {
  els.gradeGrid.innerHTML = "";

  for (const key of gradeKeys) {
    const config = GRADE_CONFIG[key];
    const button = document.createElement("button");
    button.type = "button";
    button.className = "grade-card";
    if (key === state.grade) {
      button.classList.add("is-active");
    }

    button.innerHTML = `
      <strong>${config.label}</strong>
      <span>${config.description}</span>
    `;

    button.addEventListener("click", () => {
      state.grade = key;
      renderGradeCards();
      generateAndRender();
    });

    els.gradeGrid.appendChild(button);
  }
}

function generateAndRender() {
  const puzzle = generatePuzzle(state.grade);
  state.puzzle = puzzle;
  renderPuzzle(true);
}

function renderPuzzle(syncEditor = false) {
  if (!state.puzzle) {
    return;
  }

  const puzzle = refreshPuzzleRoute(state.puzzle);
  const config = GRADE_CONFIG[state.grade];
  els.gradeDescription.innerHTML = `<strong>${config.label}</strong>：${config.description}`;
  els.stageTitle.textContent = `${config.label} 題目預覽`;
  els.puzzleBadge.textContent = `${config.label} | 起點 ${formatCell(puzzle.start)} | ${directionText(puzzle.startDir).shortLabel}`;
  els.preview.innerHTML = buildSvgMarkup(puzzle);
  renderSummary(puzzle);
  renderValidation(puzzle.validation);

  if (syncEditor) {
    renderEditor(puzzle);
  }
}

function renderSummary(puzzle) {
  const checkpointLabel = puzzle.checkpoint ? formatCell(puzzle.checkpoint) : "不設中途點";
  const facing = directionText(puzzle.startDir);
  const moveLabel = puzzle.validation.ok ? `${puzzle.path.length - 1} 步` : "不可行";
  els.summary.innerHTML = `
    <div class="summary-card">
      <small>起點</small>
      <strong>${formatCell(puzzle.start)}</strong>
    </div>
    <div class="summary-card">
      <small>初始面向</small>
      <strong>${facing.label} ${facing.arrow}</strong>
    </div>
    <div class="summary-card">
      <small>終點</small>
      <strong>${formatCell(puzzle.end)}</strong>
    </div>
    <div class="summary-card">
      <small>中途點</small>
      <strong>${checkpointLabel}</strong>
    </div>
    <div class="summary-card">
      <small>障礙數量</small>
      <strong>${puzzle.obstacles.length} / ${MAX_OBSTACLES}</strong>
    </div>
    <div class="summary-card">
      <small>估計步數</small>
      <strong>${moveLabel}</strong>
    </div>
  `;
}

function renderValidation(validation) {
  els.validationMessage.textContent = validation.message;
  els.validationMessage.classList.toggle("is-warning", !validation.ok);
}

function renderEditor(puzzle) {
  renderCellSelect(els.editStart, puzzle.start);
  renderDirectionSelect(els.editStartDir, puzzle.startDir);
  renderCellSelect(els.editCheckpoint, puzzle.checkpoint, "不設中途點");
  renderCellSelect(els.editEnd, puzzle.end);
  renderObstacleEditor(puzzle);
}

function renderCellSelect(select, selectedCell, emptyLabel = null) {
  const selectedValue = selectedCell ? formatCell(selectedCell) : "";
  const emptyOption = emptyLabel === null ? "" : `<option value="">${emptyLabel}</option>`;
  select.innerHTML = `${emptyOption}${allCells
    .map((cell) => {
      const label = formatCell(cell);
      const selected = label === selectedValue ? " selected" : "";
      return `<option value="${label}"${selected}>${label}</option>`;
    })
    .join("")}`;
}

function renderDirectionSelect(select, selectedDirection) {
  select.innerHTML = Object.entries(DIRECTION_META)
    .map(([value, meta]) => {
      const selected = value === selectedDirection ? " selected" : "";
      return `<option value="${value}"${selected}>${meta.label} ${meta.arrow}</option>`;
    })
    .join("");
}

function renderObstacleEditor(puzzle) {
  const rows = puzzle.obstacles
    .map((obstacle, index) => {
      const value = obstacleToEdgeKey(obstacle);
      return `
        <div class="obstacle-row">
          <select data-obstacle-index="${index}">
            ${allEdges.map((edge) => {
              const key = edgeKey(edge);
              const selected = key === value ? " selected" : "";
              return `<option value="${key}"${selected}>${edgeLabel(edge)}</option>`;
            }).join("")}
          </select>
          <button class="mini-button danger-button" data-remove-obstacle="${index}" type="button">移除</button>
        </div>
      `;
    })
    .join("");

  els.obstacleEditor.innerHTML = rows || `<div class="rule-chip">未有障礙物</div>`;
  els.addObstacleBtn.disabled = puzzle.obstacles.length >= MAX_OBSTACLES;
}

function applyEditorChanges() {
  if (!state.puzzle) {
    return;
  }

  const selectedEdges = [...els.obstacleEditor.querySelectorAll("select[data-obstacle-index]")]
    .map((select) => select.value);

  state.puzzle = {
    ...state.puzzle,
    start: cellFromLabel(els.editStart.value),
    startDir: els.editStartDir.value,
    checkpoint: els.editCheckpoint.value ? cellFromLabel(els.editCheckpoint.value) : null,
    end: cellFromLabel(els.editEnd.value),
    obstacles: decodeObstacles(new Set(selectedEdges)),
  };

  renderPuzzle(true);
}

function addObstacle() {
  if (!state.puzzle || state.puzzle.obstacles.length >= MAX_OBSTACLES) {
    return;
  }

  const used = new Set(state.puzzle.obstacles.map(obstacleToEdgeKey));
  const available = allEdges.find((edge) => !used.has(edgeKey(edge)));
  if (!available) {
    return;
  }

  state.puzzle = {
    ...state.puzzle,
    obstacles: state.puzzle.obstacles.concat(decodeObstacles(new Set([edgeKey(available)]))),
  };
  renderPuzzle(true);
}

function removeObstacle(event) {
  const button = event.target.closest("[data-remove-obstacle]");
  if (!button || !state.puzzle) {
    return;
  }

  const removeIndex = Number(button.dataset.removeObstacle);
  state.puzzle = {
    ...state.puzzle,
    obstacles: state.puzzle.obstacles.filter((_, index) => index !== removeIndex),
  };
  renderPuzzle(true);
}

function startPreviewDrag(event) {
  const handle = event.target.closest("[data-drag-kind]");
  if (!handle || !state.puzzle) {
    return;
  }

  event.preventDefault();
  state.drag = {
    kind: handle.dataset.dragKind,
    obstacleIndex: handle.dataset.obstacleIndex === undefined ? null : Number(handle.dataset.obstacleIndex),
    pointerId: event.pointerId,
  };
  els.preview.classList.add("is-dragging");
  handle.setPointerCapture?.(event.pointerId);
}

function finishPreviewDrag(event) {
  if (!state.drag || !state.puzzle) {
    return;
  }

  event.preventDefault();
  const point = pointerToSvgPoint(event);
  if (!point) {
    cancelPreviewDrag();
    return;
  }

  if (state.drag.kind === "start") {
    state.puzzle = { ...state.puzzle, start: pointToCell(point) };
  } else if (state.drag.kind === "direction") {
    state.puzzle = { ...state.puzzle, startDir: pointToDirection(point, state.puzzle.start) };
  } else if (state.drag.kind === "checkpoint") {
    state.puzzle = { ...state.puzzle, checkpoint: pointToCell(point) };
  } else if (state.drag.kind === "end") {
    state.puzzle = { ...state.puzzle, end: pointToCell(point) };
  } else if (state.drag.kind === "obstacle") {
    const obstacleIndex = state.drag.obstacleIndex;
    const edge = pointToEdge(point);
    const obstacleKeys = state.puzzle.obstacles.map(obstacleToEdgeKey);
    obstacleKeys[obstacleIndex] = edgeKey(edge);
    state.puzzle = {
      ...state.puzzle,
      obstacles: decodeObstacles(new Set(obstacleKeys)),
    };
  }

  cancelPreviewDrag();
  renderPuzzle(true);
}

function cancelPreviewDrag() {
  state.drag = null;
  els.preview.classList.remove("is-dragging");
}

function pointerToSvgPoint(event) {
  const svg = els.preview.querySelector("svg");
  if (!svg) {
    return null;
  }

  const rect = svg.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * 450,
    y: ((event.clientY - rect.top) / rect.height) * 650,
  };
}

function pointToCell(point) {
  return {
    x: clamp(Math.floor((point.x - GRID_X) / CELL_SIZE), 0, GRID_SIZE - 1),
    y: clamp(Math.floor((point.y - GRID_Y) / CELL_SIZE), 0, GRID_SIZE - 1),
  };
}

function pointToDirection(point, cell) {
  const center = cellCenter(cell);
  const dx = point.x - center.x;
  const dy = point.y - center.y;

  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? "E" : "W";
  }

  return dy >= 0 ? "S" : "N";
}

function pointToEdge(point) {
  let bestEdge = allEdges[0];
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const edge of allEdges) {
    const center = edgeCenter(edge);
    const distance = (point.x - center.x) ** 2 + (point.y - center.y) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      bestEdge = edge;
    }
  }

  return bestEdge;
}

function cellCenter(cell) {
  return {
    x: GRID_X + cell.x * CELL_SIZE + CELL_SIZE / 2,
    y: GRID_Y + cell.y * CELL_SIZE + CELL_SIZE / 2,
  };
}

function edgeCenter(edge) {
  return {
    x: GRID_X + ((edge.a.x + edge.b.x + 1) / 2) * CELL_SIZE,
    y: GRID_Y + ((edge.a.y + edge.b.y + 1) / 2) * CELL_SIZE,
  };
}

function downloadSvg() {
  if (!state.puzzle) {
    return;
  }

  const blob = new Blob([buildSvgMarkup(refreshPuzzleRoute(state.puzzle))], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const config = GRADE_CONFIG[state.grade];
  link.href = url;
  link.download = `matatalab-${config.label}-puzzle.svg`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function generatePuzzle(gradeKey) {
  const config = GRADE_CONFIG[gradeKey];

  for (let attempt = 0; attempt < 5000; attempt += 1) {
    const start = pickStartCell(config);
    const startDir = pickStartDirection(config);
    const includeCheckpoint = shouldIncludeCheckpoint(config);
    const end = pickGoalCell(start, config.preferredDistance);
    if (!end) {
      continue;
    }

    const checkpoint = includeCheckpoint ? pickCheckpoint(start, end, config.minMoves) : null;
    if (includeCheckpoint && !checkpoint) {
      continue;
    }

    const obstacleCount = randomInt(config.obstacleRange[0], config.obstacleRange[1]);
    const blocked = new Set(sample(allEdges, obstacleCount).map(edgeKey));
    const firstLeg = shortestPath(start, checkpoint || end, blocked);
    if (!firstLeg) {
      continue;
    }

    let secondLeg = null;
    if (checkpoint) {
      secondLeg = shortestPath(checkpoint, end, blocked);
      if (!secondLeg) {
        continue;
      }
    }

    const fullPath = checkpoint ? firstLeg.concat(secondLeg.slice(1)) : firstLeg;
    const turns = countTurns(fullPath, startDir);
    if (!meetsDifficulty(fullPath, turns, config, checkpoint, startDir)) {
      continue;
    }

    return {
      grade: gradeKey,
      start,
      startDir,
      end,
      checkpoint,
      obstacles: decodeObstacles(blocked),
      path: fullPath,
      turns,
      id: buildPuzzleId(gradeKey),
    };
  }

  return fallbackPuzzle(gradeKey);
}

function pickStartCell(config) {
  return cellFromLabel(randomItem(config.startCellPool));
}

function pickStartDirection(config) {
  return randomItem(config.startDirectionPool);
}

function shouldIncludeCheckpoint(config) {
  if (config.checkpointMode === "always") {
    return true;
  }
  if (config.checkpointMode === "optional") {
    return Math.random() < config.checkpointChance;
  }
  return false;
}

function pickGoalCell(start, distanceRange) {
  const candidates = allCells.filter((cell) => {
    const distance = manhattan(start, cell);
    return !sameCell(cell, start) && distance >= distanceRange[0] && distance <= distanceRange[1];
  });

  return candidates.length ? randomItem(candidates) : null;
}

function pickCheckpoint(start, end, minMoves) {
  const candidates = allCells.filter((cell) => {
    if (sameCell(cell, start) || sameCell(cell, end)) {
      return false;
    }

    const first = manhattan(start, cell);
    const second = manhattan(cell, end);
    return first >= 2 && second >= 2 && first + second >= minMoves + 1;
  });

  return candidates.length ? randomItem(candidates) : null;
}

function meetsDifficulty(path, turns, config, checkpoint, startDir) {
  const moves = path.length - 1;
  const openingTurnPenalty = firstMoveDirection(path) === startDir ? 0 : 1;

  if (moves < config.minMoves || turns < config.minTurns) {
    return false;
  }

  if (config.checkpointMode === "always" && !checkpoint) {
    return false;
  }

  if (checkpoint) {
    const checkpointIndex = path.findIndex((cell) => sameCell(cell, checkpoint));
    if (checkpointIndex <= 0 || checkpointIndex >= path.length - 1) {
      return false;
    }
  }

  if (config.label === "小一" && openingTurnPenalty > 0 && turns > 2) {
    return false;
  }

  if (config.label === "小三" && openingTurnPenalty === 0 && turns < 3) {
    return false;
  }

  return true;
}

function fallbackPuzzle(gradeKey) {
  const fallback = {
    p1: {
      start: { x: 0, y: 3 },
      startDir: "E",
      end: { x: 3, y: 1 },
      checkpoint: null,
      blocked: [
        { a: { x: 1, y: 0 }, b: { x: 2, y: 0 } },
        { a: { x: 1, y: 2 }, b: { x: 2, y: 2 } },
      ],
    },
    p2: {
      start: { x: 1, y: 3 },
      startDir: "N",
      end: { x: 3, y: 0 },
      checkpoint: { x: 2, y: 2 },
      blocked: [
        { a: { x: 1, y: 0 }, b: { x: 2, y: 0 } },
        { a: { x: 2, y: 2 }, b: { x: 3, y: 2 } },
        { a: { x: 2, y: 3 }, b: { x: 3, y: 3 } },
        { a: { x: 0, y: 1 }, b: { x: 0, y: 2 } },
      ],
    },
    p3: {
      start: { x: 1, y: 2 },
      startDir: "W",
      end: { x: 3, y: 0 },
      checkpoint: { x: 1, y: 1 },
      blocked: [
        { a: { x: 1, y: 0 }, b: { x: 2, y: 0 } },
        { a: { x: 0, y: 1 }, b: { x: 1, y: 1 } },
        { a: { x: 2, y: 1 }, b: { x: 3, y: 1 } },
        { a: { x: 1, y: 2 }, b: { x: 2, y: 2 } },
        { a: { x: 2, y: 3 }, b: { x: 3, y: 3 } },
        { a: { x: 1, y: 1 }, b: { x: 1, y: 2 } },
      ],
    },
  }[gradeKey];

  const blocked = new Set(fallback.blocked.map(edgeKey));
  const firstLeg = shortestPath(fallback.start, fallback.checkpoint || fallback.end, blocked);
  const secondLeg = fallback.checkpoint ? shortestPath(fallback.checkpoint, fallback.end, blocked) : null;
  const path = fallback.checkpoint ? firstLeg.concat(secondLeg.slice(1)) : firstLeg;

  return {
    grade: gradeKey,
    start: fallback.start,
    startDir: fallback.startDir,
    end: fallback.end,
    checkpoint: fallback.checkpoint,
    obstacles: decodeObstacles(blocked),
    path,
    turns: countTurns(path, fallback.startDir),
    id: buildPuzzleId(gradeKey),
  };
}

function refreshPuzzleRoute(puzzle) {
  const issues = [];
  const blocked = obstaclesToBlockedSet(puzzle.obstacles);
  let path = [];

  if (sameCell(puzzle.start, puzzle.end)) {
    issues.push("起點和終點不能在同一格。");
  }

  if (puzzle.checkpoint && sameCell(puzzle.start, puzzle.checkpoint)) {
    issues.push("起點和中途點不能在同一格。");
  }

  if (puzzle.checkpoint && sameCell(puzzle.end, puzzle.checkpoint)) {
    issues.push("中途點和終點不能在同一格。");
  }

  if (!issues.length) {
    const firstLeg = shortestPath(puzzle.start, puzzle.checkpoint || puzzle.end, blocked);
    const secondLeg = puzzle.checkpoint ? shortestPath(puzzle.checkpoint, puzzle.end, blocked) : null;

    if (!firstLeg || (puzzle.checkpoint && !secondLeg)) {
      issues.push("目前障礙物阻斷路線，題目暫時不可行。");
    } else {
      path = puzzle.checkpoint ? firstLeg.concat(secondLeg.slice(1)) : firstLeg;
    }
  }

  const turns = path.length ? countTurns(path, puzzle.startDir) : 0;
  const validation = issues.length
    ? { ok: false, message: issues.join(" ") }
    : { ok: true, message: `路線可行：最短路線 ${path.length - 1} 步，轉向 ${turns} 次。` };

  Object.assign(puzzle, {
    path,
    turns,
    validation,
  });

  return puzzle;
}

function buildSvgMarkup(puzzle) {
  const config = GRADE_CONFIG[puzzle.grade];
  const facing = directionText(puzzle.startDir);
  const footerLines = [
    `1. 起點位置 (綠旗)：格子 ${formatCell(puzzle.start)}`,
    `2. 機械人初始面向：${facing.label} ${facing.arrow}`,
    `3. ${puzzle.checkpoint ? `中途點位置 (藍旗)：格子 ${formatCell(puzzle.checkpoint)}` : "本題不設中途點"}`,
    `4. 終點位置 (紅旗)：格子 ${formatCell(puzzle.end)}`,
    `5. 障礙物數量：${puzzle.obstacles.length} 個，全部設於格仔之間`,
    `6. 建議先口述路線，再編排指令積木`,
  ];

  const cellRects = [];
  const cellTexts = [];

  for (const cell of allCells) {
    const x = GRID_X + cell.x * CELL_SIZE;
    const y = GRID_Y + cell.y * CELL_SIZE;
    let fill = "#F8F9FA";
    let label = "";
    let labelSize = 14;
    let dragKind = "";

    if (sameCell(cell, puzzle.start)) {
      fill = "#2ECC71";
      label = "綠旗 (起)";
      dragKind = "start";
    } else if (puzzle.checkpoint && sameCell(cell, puzzle.checkpoint)) {
      fill = "#3498DB";
      label = "藍旗 (中)";
      dragKind = "checkpoint";
    } else if (sameCell(cell, puzzle.end)) {
      fill = "#E74C3C";
      label = "紅旗 (終)";
      dragKind = "end";
    }

    const dragAttributes = dragKind ? ` data-drag-kind="${dragKind}"` : "";
    cellRects.push(
      `<rect x="${x}" y="${y}" width="${CELL_SIZE}" height="${CELL_SIZE}" fill="${fill}" stroke="#BDC3C7" stroke-width="2"${dragAttributes} />`
    );

    if (label) {
      cellTexts.push(
        `<text x="${x + CELL_SIZE / 2}" y="${y + 42}" fill="#ffffff" font-size="${labelSize}" font-weight="bold" text-anchor="middle">${label}</text>`
      );

      if (sameCell(cell, puzzle.start)) {
        cellTexts.push(
          `<text x="${x + CELL_SIZE / 2}" y="${y + 56}" fill="#ffffff" font-size="16" font-weight="bold" text-anchor="middle" data-drag-kind="direction">${facing.arrow}</text>`
        );
      }
    }
  }

  const obstacleMarkup = puzzle.obstacles.map(renderObstacle).join("");
  const columnLabelMarkup = X_AXIS_LABELS
    .map((label, index) => {
      const x = GRID_X + index * CELL_SIZE + CELL_SIZE / 2;
      return `<text x="${x}" y="435" fill="#7F8C8D" font-size="16" font-weight="bold" text-anchor="middle">${label}</text>`;
    })
    .join("\n  ");
  const rowLabelMarkup = Array.from({ length: GRID_SIZE }, (_, index) => {
    const y = GRID_Y + index * CELL_SIZE + CELL_SIZE / 2;
    return `<text x="55" y="${y}" fill="#7F8C8D" font-size="16" font-weight="bold" text-anchor="middle">${GRID_SIZE - index}</text>`;
  }).join("\n  ");
  const footerMarkup = footerLines
    .map((line, index) => `<text x="20" y="${45 + index * 25}" fill="#555555" font-size="14">${escapeXml(line)}</text>`)
    .join("");

  const summaryLine = puzzle.checkpoint
    ? `${config.label} | 需先到藍旗，再去紅旗`
    : `${config.label} | 直接前往紅旗終點`;

  return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 450 650" width="100%" style="background:#ffffff; border:3px solid #2ECC71; border-radius:12px; font-family:'Avenir Next', 'PingFang HK', 'Helvetica Neue', Arial, sans-serif; max-width:450px; display:block;">
  <rect x="0" y="0" width="450" height="60" fill="#2ECC71" />
  <text x="225" y="38" fill="#ffffff" font-size="22" font-weight="bold" text-anchor="middle">Matatalab 智能機械人挑戰賽 - ${config.label}</text>

  <text x="225" y="95" fill="#333333" font-size="18" font-weight="bold" text-anchor="middle">【任務：${config.title}】</text>
  <text x="225" y="118" fill="#7F8C8D" font-size="12" font-weight="bold" text-anchor="middle">${escapeXml(summaryLine)}</text>

  ${rowLabelMarkup}

  ${cellRects.join("\n  ")}
  ${cellTexts.join("\n  ")}

  ${columnLabelMarkup}

  <g aria-label="障礙物（設於格仔之間）">
    ${obstacleMarkup}
  </g>

  <line x1="40" y1="440" x2="410" y2="440" stroke="#BDC3C7" stroke-width="1" stroke-dasharray="5,5" />

  <g transform="translate(45, 460)">
    <text x="0" y="20" fill="#2C3E50" font-size="15" font-weight="bold">🚩 任務參數配置說明：</text>
    ${footerMarkup}
    <text x="20" y="195" fill="#7F8C8D" font-size="12">題目編號：${escapeXml(puzzle.id)}</text>
  </g>
</svg>`.trim();
}

function renderObstacle(obstacle, index) {
  const dragAttributes = `data-drag-kind="obstacle" data-obstacle-index="${index}"`;
  if (obstacle.orientation === "vertical") {
    const x = GRID_X + (obstacle.col + 1) * CELL_SIZE - 6;
    const y = GRID_Y + obstacle.row * CELL_SIZE + 10;
    return `<rect x="${x}" y="${y}" width="12" height="50" rx="6" fill="#FF4D4D" stroke="#C0392B" stroke-width="2" ${dragAttributes} />`;
  }

  const x = GRID_X + obstacle.col * CELL_SIZE + 10;
  const y = GRID_Y + (obstacle.row + 1) * CELL_SIZE - 6;
  return `<rect x="${x}" y="${y}" width="50" height="12" rx="6" fill="#FF4D4D" stroke="#C0392B" stroke-width="2" ${dragAttributes} />`;
}

function decodeObstacles(blockedSet) {
  return [...blockedSet].map((key) => {
    const [ax, ay, bx, by] = key.split(",").map(Number);
    if (ax !== bx) {
      return {
        orientation: "vertical",
        col: Math.min(ax, bx),
        row: ay,
      };
    }

    return {
      orientation: "horizontal",
      col: ax,
      row: Math.min(ay, by),
    };
  });
}

function obstaclesToBlockedSet(obstacles) {
  return new Set(obstacles.map(obstacleToEdgeKey));
}

function obstacleToEdgeKey(obstacle) {
  if (obstacle.orientation === "vertical") {
    return edgeKey({
      a: { x: obstacle.col, y: obstacle.row },
      b: { x: obstacle.col + 1, y: obstacle.row },
    });
  }

  return edgeKey({
    a: { x: obstacle.col, y: obstacle.row },
    b: { x: obstacle.col, y: obstacle.row + 1 },
  });
}

function edgeLabel(edge) {
  return `${formatCell(edge.a)}-${formatCell(edge.b)}`;
}

function shortestPath(start, goal, blocked) {
  const queue = [[start]];
  const visited = new Set([cellKey(start)]);

  while (queue.length) {
    const path = queue.shift();
    const current = path[path.length - 1];
    if (sameCell(current, goal)) {
      return path;
    }

    for (const next of neighbors(current, blocked)) {
      const key = cellKey(next);
      if (visited.has(key)) {
        continue;
      }

      visited.add(key);
      queue.push(path.concat(next));
    }
  }

  return null;
}

function neighbors(cell, blocked) {
  const moves = [
    { x: cell.x + 1, y: cell.y },
    { x: cell.x, y: cell.y + 1 },
    { x: cell.x - 1, y: cell.y },
    { x: cell.x, y: cell.y - 1 },
  ];

  return moves.filter((next) => {
    if (next.x < 0 || next.x >= GRID_SIZE || next.y < 0 || next.y >= GRID_SIZE) {
      return false;
    }
    return !blocked.has(edgeKey({ a: cell, b: next }));
  });
}

function countTurns(path, startDir) {
  let turns = 0;
  let previous = startDir;

  for (let index = 1; index < path.length; index += 1) {
    const direction = stepDirection(path[index - 1], path[index]);
    if (direction !== previous) {
      turns += 1;
    }
    previous = direction;
  }

  return turns;
}

function stepDirection(from, to) {
  if (to.x > from.x) {
    return "E";
  }
  if (to.x < from.x) {
    return "W";
  }
  if (to.y > from.y) {
    return "S";
  }
  return "N";
}

function firstMoveDirection(path) {
  if (path.length < 2) {
    return null;
  }
  return stepDirection(path[0], path[1]);
}

function directionText(direction) {
  return DIRECTION_META[direction];
}

function buildCells() {
  const cells = [];
  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      cells.push({ x, y });
    }
  }
  return cells;
}

function buildEdges() {
  const edges = [];

  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      if (x < GRID_SIZE - 1) {
        edges.push({ a: { x, y }, b: { x: x + 1, y } });
      }
      if (y < GRID_SIZE - 1) {
        edges.push({ a: { x, y }, b: { x, y: y + 1 } });
      }
    }
  }

  return edges;
}

function buildPuzzleId(gradeKey) {
  const stamp = new Date().toISOString().slice(0, 19).replaceAll(":", "").replace("T", "-");
  return `${gradeKey.toUpperCase()}-${stamp}`;
}

function edgeKey(edge) {
  const first = cellKey(edge.a);
  const second = cellKey(edge.b);
  return first < second ? `${first},${second}` : `${second},${first}`;
}

function cellKey(cell) {
  return `${cell.x},${cell.y}`;
}

function formatCell(cell) {
  return `${X_AXIS_LABELS[cell.x]}${GRID_SIZE - cell.y}`;
}

function cellFromLabel(label) {
  const x = X_AXIS_LABELS.indexOf(label[0]);
  const y = GRID_SIZE - Number(label.slice(1));
  return { x, y };
}

function sameCell(a, b) {
  return a.x === b.x && a.y === b.y;
}

function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function sample(items, count) {
  const pool = items.slice();
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

function escapeXml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

globalThis.MatatalabGenerator = {
  GRADE_CONFIG,
  generatePuzzle,
  buildSvgMarkup,
  refreshPuzzleRoute,
};
