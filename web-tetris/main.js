const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('nextCanvas');
const nextCtx = nextCanvas.getContext('2d');
const holdCanvas = document.getElementById('holdCanvas');
const holdCtx = holdCanvas.getContext('2d');

const scoreElement = document.getElementById('score');
const linesElement = document.getElementById('lines');
const levelElement = document.getElementById('level');

const gameOverOverlay = document.getElementById('gameOverOverlay');
const startOverlay = document.getElementById('startOverlay');
const finalScoreElement = document.getElementById('finalScore');
const startBtn = document.getElementById('startBtn');
const restartBtn = document.getElementById('restartBtn');

const ROWS = 20;
const COLS = 10;
const BLOCK_SIZE = 30;

// Setup canvas scale
ctx.scale(BLOCK_SIZE, BLOCK_SIZE);
nextCtx.scale(BLOCK_SIZE, BLOCK_SIZE);
holdCtx.scale(BLOCK_SIZE, BLOCK_SIZE);

const SHAPES = [
  // I
  { matrix: [[0,0,0,0], [1,1,1,1], [0,0,0,0], [0,0,0,0]], color: '#00f0f0' },
  // J
  { matrix: [[1,0,0], [1,1,1], [0,0,0]], color: '#0000f0' },
  // L
  { matrix: [[0,0,1], [1,1,1], [0,0,0]], color: '#f0a000' },
  // O
  { matrix: [[1,1], [1,1]], color: '#f0f000' },
  // S
  { matrix: [[0,1,1], [1,1,0], [0,0,0]], color: '#00f000' },
  // T
  { matrix: [[0,1,0], [1,1,1], [0,0,0]], color: '#a000f0' },
  // Z
  { matrix: [[1,1,0], [0,1,1], [0,0,0]], color: '#f00000' }
];

let board = [];
let piece = null;
let nextPiece = null;
let holdPiece = null;
let hasHeld = false;
let dropCounter = 0;
let dropInterval = 1000;
let lastTime = 0;
let requestAnimationId = null;

let score = 0;
let lines = 0;
let level = 1;
let isGameOver = false;
let isPaused = false;

function createMatrix(w, h) {
  const matrix = [];
  while (h--) {
    matrix.push(new Array(w).fill(null));
  }
  return matrix;
}

function createPiece() {
  const rand = Math.floor(Math.random() * SHAPES.length);
  const shape = SHAPES[rand];
  return {
    matrix: JSON.parse(JSON.stringify(shape.matrix)), // deep copy
    pos: { x: Math.floor(COLS / 2) - Math.floor(shape.matrix[0].length / 2), y: 0 },
    color: shape.color
  };
}

function drawMatrix(matrix, offset, context) {
  matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value !== null) {
        context.fillStyle = value;
        
        // Add glowing effect
        context.shadowBlur = 10;
        context.shadowColor = value;
        
        context.fillRect(x + offset.x, y + offset.y, 1, 1);
        
        // Reset shadow for border
        context.shadowBlur = 0;
        context.strokeStyle = 'rgba(255,255,255,0.3)';
        context.lineWidth = 0.05;
        context.strokeRect(x + offset.x, y + offset.y, 1, 1);
        
        // Inner highlight
        context.fillStyle = 'rgba(255,255,255,0.2)';
        context.fillRect(x + offset.x + 0.1, y + offset.y + 0.1, 0.8, 0.3);
      }
    });
  });
}

function drawNextPiece() {
  nextCtx.fillStyle = '#000';
  nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
  
  if (nextPiece) {
    const offset = {
      x: 2 - nextPiece.matrix[0].length / 2,
      y: 2 - nextPiece.matrix.length / 2
    };
    drawMatrix(nextPiece.matrix, offset, nextCtx);
  }
}

function drawHoldPiece() {
  holdCtx.fillStyle = '#000';
  holdCtx.fillRect(0, 0, holdCanvas.width, holdCanvas.height);
  
  if (holdPiece) {
    const offset = {
      x: 2 - holdPiece.matrix[0].length / 2,
      y: 2 - holdPiece.matrix.length / 2
    };
    drawMatrix(holdPiece.matrix, offset, holdCtx);
  }
}

function draw() {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  drawMatrix(board, { x: 0, y: 0 }, ctx);
  
  // Draw ghost piece
  if (piece) {
    const ghost = {
      matrix: piece.matrix,
      pos: { x: piece.pos.x, y: piece.pos.y },
      color: 'rgba(255,255,255,0.2)'
    };
    while (!collide(board, ghost)) {
      ghost.pos.y++;
    }
    ghost.pos.y--;
    
    // Custom ghost draw without glow
    ghost.matrix.forEach((row, y) => {
      row.forEach((value, x) => {
        if (value !== 0 && value !== null) {
          ctx.fillStyle = ghost.color;
          ctx.fillRect(x + ghost.pos.x, y + ghost.pos.y, 1, 1);
          ctx.strokeStyle = piece.color;
          ctx.lineWidth = 0.05;
          ctx.strokeRect(x + ghost.pos.x, y + ghost.pos.y, 1, 1);
        }
      });
    });

    drawMatrix(piece.matrix.map(row => row.map(v => v ? piece.color : null)), piece.pos, ctx);
  }
}

function merge(board, piece) {
  piece.matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value !== 0 && value !== null) {
        board[y + piece.pos.y][x + piece.pos.x] = piece.color;
      }
    });
  });
}

function collide(board, piece) {
  const m = piece.matrix;
  const o = piece.pos;
  for (let y = 0; y < m.length; ++y) {
    for (let x = 0; x < m[y].length; ++x) {
      if (m[y][x] !== 0 && m[y][x] !== null &&
          (board[y + o.y] && board[y + o.y][x + o.x]) !== null) {
        return true;
      }
    }
  }
  return false;
}

function rotate(matrix, dir) {
  for (let y = 0; y < matrix.length; ++y) {
    for (let x = 0; x < y; ++x) {
      [
        matrix[x][y],
        matrix[y][x],
      ] = [
        matrix[y][x],
        matrix[x][y],
      ];
    }
  }
  if (dir > 0) {
    matrix.forEach(row => row.reverse());
  } else {
    matrix.reverse();
  }
}

function playerDrop() {
  piece.pos.y++;
  if (collide(board, piece)) {
    piece.pos.y--;
    merge(board, piece);
    resetPiece();
    clearLines();
    if (collide(board, piece)) {
      gameOver();
    }
  }
  dropCounter = 0;
}

function playerMove(offset) {
  piece.pos.x += offset;
  if (collide(board, piece)) {
    piece.pos.x -= offset;
  }
}

function playerRotate(dir) {
  const pos = piece.pos.x;
  let offset = 1;
  rotate(piece.matrix, dir);
  while (collide(board, piece)) {
    piece.pos.x += offset;
    offset = -(offset + (offset > 0 ? 1 : -1));
    if (offset > piece.matrix[0].length) {
      rotate(piece.matrix, -dir);
      piece.pos.x = pos;
      return;
    }
  }
}

function hardDrop() {
  while (!collide(board, piece)) {
    piece.pos.y++;
  }
  piece.pos.y--;
  merge(board, piece);
  resetPiece();
  clearLines();
  if (collide(board, piece)) {
    gameOver();
  }
  dropCounter = 0;
}

function resetPiece() {
  piece = nextPiece || createPiece();
  nextPiece = createPiece();
  hasHeld = false;
  drawNextPiece();
}

function hold() {
  if (hasHeld) return;
  
  if (holdPiece === null) {
    holdPiece = {
      matrix: piece.matrix,
      color: piece.color,
      pos: { x: 0, y: 0 }
    };
    resetPiece();
  } else {
    const temp = {
      matrix: piece.matrix,
      color: piece.color,
      pos: { x: 0, y: 0 }
    };
    piece = {
      matrix: holdPiece.matrix,
      color: holdPiece.color,
      pos: { x: Math.floor(COLS / 2) - Math.floor(holdPiece.matrix[0].length / 2), y: 0 }
    };
    holdPiece = temp;
  }
  
  hasHeld = true;
  dropCounter = 0;
  drawHoldPiece();
}

function clearLines() {
  let linesCleared = 0;
  outer: for (let y = board.length - 1; y >= 0; --y) {
    for (let x = 0; x < board[y].length; ++x) {
      if (board[y][x] === null) {
        continue outer;
      }
    }
    const row = board.splice(y, 1)[0].fill(null);
    board.unshift(row);
    ++y;
    linesCleared++;
  }

  if (linesCleared > 0) {
    lines += linesCleared;
    score += [0, 100, 300, 500, 800][linesCleared] * level;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (level - 1) * 100);
    updateStats();
  }
}

function updateStats() {
  scoreElement.innerText = score;
  linesElement.innerText = lines;
  levelElement.innerText = level;
}

function gameOver() {
  isGameOver = true;
  cancelAnimationFrame(requestAnimationId);
  finalScoreElement.innerText = score;
  gameOverOverlay.classList.remove('hidden');
}

function resetGame() {
  board = createMatrix(COLS, ROWS);
  score = 0;
  lines = 0;
  level = 1;
  dropInterval = 1000;
  isGameOver = false;
  isPaused = false;
  hasHeld = false;
  holdPiece = null;
  drawHoldPiece();
  updateStats();
  resetPiece();
  lastTime = 0;
  dropCounter = 0;
  gameOverOverlay.classList.add('hidden');
  startOverlay.classList.add('hidden');
  update();
}

function update(time = 0) {
  if (isGameOver || isPaused) return;

  const deltaTime = time - lastTime;
  lastTime = time;

  dropCounter += deltaTime;
  if (dropCounter > dropInterval) {
    playerDrop();
  }

  draw();
  requestAnimationId = requestAnimationFrame(update);
}

document.addEventListener('keydown', event => {
  if (isGameOver) return;
  
  // Prevent default scrolling for game keys
  if ([32, 37, 38, 39, 40].includes(event.keyCode)) {
    event.preventDefault();
  }

  switch (event.keyCode) {
    case 37: // Left
      playerMove(-1);
      draw();
      break;
    case 39: // Right
      playerMove(1);
      draw();
      break;
    case 40: // Down
      playerDrop();
      draw();
      break;
    case 38: // Up
      playerRotate(1);
      draw();
      break;
    case 32: // Space
      hardDrop();
      draw();
      break;
    case 80: // P
      isPaused = !isPaused;
      if (!isPaused) {
        lastTime = performance.now();
        update();
      }
      break;
    case 67: // C
      hold();
      draw();
      break;
  }
});

startBtn.addEventListener('click', resetGame);
restartBtn.addEventListener('click', resetGame);

// Initial draw before start
board = createMatrix(COLS, ROWS);
draw();
