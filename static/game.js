"use strict";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;

const hpDisplay = document.getElementById("hpDisplay");
const scoreDisplay = document.getElementById("scoreDisplay");
const speedDisplay = document.getElementById("speedDisplay");
const leaderboardList = document.getElementById("leaderboardList");
const statsDisplay = document.getElementById("statsDisplay");
const scoreFormPanel = document.getElementById("scoreFormPanel");
const scoreForm = document.getElementById("scoreForm");
const playerNameInput = document.getElementById("playerName");
const submitScoreButton = document.getElementById("submitScoreButton");
const submitMessage = document.getElementById("submitMessage");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const GROUND_Y = 140;
const BACKGROUND_PATTERN_WIDTH = 384;
const BACKGROUND_SCROLL_SPEED = 10;
const CLOUD_SCROLL_SPEED = 4;
const GROUND_SCROLL_SPEED = 60;
const HIGH_OBSTACLE_Y = GROUND_Y - 38;
const COFFEE_SPEED_MULTIPLIER = 0.875;
const STATES = Object.freeze({
  MENU: "MENU",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  GAME_OVER: "GAME_OVER",
});

let config = {
  maxHp: 3,
  initialSpeed: 2.2,
  maxSpeed: 6.5,
  gravity: 0.65,
  jumpStrength: -10.5,
  invincibleDuration: 1.2,
};

let state = STATES.MENU;
let player = null;
let obstacles = [];
let items = [];
let score = 0;
let survivalTime = 0;
let gameSpeed = config.initialSpeed;
let speedMultiplier = 1;
let maxSpeedReached = config.initialSpeed;
let spawnTimer = 0;
let itemTimer = 0;
let scoreTimer = 0;
let runTimer = 0;
let backgroundScrollX = 0;
let cloudScrollX = 0;
let groundScrollX = 0;
let lastTimestamp = 0;
let scoreSubmitted = false;
let controls = {
  crouch: false,
};

const obstacleTypes = [
  { type: "low", name: "Book Pile", width: 20, height: 18 },
  { type: "low", name: "Backpack", width: 18, height: 16 },
  { type: "low", name: "Traffic Cone", width: 16, height: 22 },
  { type: "high", name: "Flying Email", width: 26, height: 16 },
  { type: "high", name: "Drone", width: 24, height: 14 },
  { type: "high", name: "Flying Paper", width: 22, height: 12 },
];

const itemTypes = [
  { type: "coffee", width: 12, height: 12 },
  { type: "heart", width: 12, height: 12 },
  { type: "shield", width: 12, height: 12 },
];

function resetPlayer() {
  player = {
    x: 48,
    y: GROUND_Y - 32,
    width: 18,
    height: 32,
    normalHeight: 32,
    crouchHeight: 18,
    velocityY: 0,
    isJumping: false,
    isCrouching: false,
    hp: config.maxHp,
    maxHp: config.maxHp,
    invincibleTimer: 0,
  };
}

function resetRun() {
  resetPlayer();
  obstacles = [];
  items = [];
  score = 0;
  survivalTime = 0;
  gameSpeed = config.initialSpeed;
  speedMultiplier = 1;
  maxSpeedReached = config.initialSpeed;
  spawnTimer = 0;
  itemTimer = 0;
  scoreTimer = 0;
  runTimer = 0;
  backgroundScrollX = 0;
  cloudScrollX = 0;
  groundScrollX = 0;
  scoreSubmitted = false;
  controls.crouch = false;
  submitMessage.textContent = "";
  submitScoreButton.disabled = false;
  playerNameInput.value = "";
  scoreFormPanel.classList.add("hidden");
  updateHtmlStats();
}

function startGame() {
  resetRun();
  state = STATES.PLAYING;
}

function endGame() {
  state = STATES.GAME_OVER;
  scoreFormPanel.classList.remove("hidden");
}

function isOnGround() {
  return player.y + player.height >= GROUND_Y;
}

function jump() {
  if (state !== STATES.PLAYING || !isOnGround()) {
    return;
  }

  player.velocityY = config.jumpStrength;
  player.isJumping = true;
  setCrouching(false);
}

function setCrouching(shouldCrouch) {
  if (!isOnGround() && shouldCrouch) {
    return;
  }

  if (shouldCrouch && !player.isCrouching) {
    player.isCrouching = true;
    player.height = player.crouchHeight;
    player.y = GROUND_Y - player.height;
    return;
  }

  if (!shouldCrouch && player.isCrouching) {
    player.isCrouching = false;
    player.height = player.normalHeight;
    player.y = GROUND_Y - player.height;
  }
}

function spawnObstacle() {
  const template = obstacleTypes[Math.floor(Math.random() * obstacleTypes.length)];
  const highY = HIGH_OBSTACLE_Y;
  const lowY = GROUND_Y - template.height;

  obstacles.push({
    type: template.type,
    name: template.name,
    x: WIDTH + 8,
    y: template.type === "high" ? highY : lowY,
    width: template.width,
    height: template.height,
    damage: 1,
    hit: false,
    passed: false,
  });
}

function spawnItem() {
  const template = itemTypes[Math.floor(Math.random() * itemTypes.length)];
  const laneY = Math.random() > 0.5 ? GROUND_Y - 48 : GROUND_Y - 76;

  items.push({
    type: template.type,
    x: WIDTH + 18,
    y: laneY,
    width: template.width,
    height: template.height,
    collected: false,
  });
}

function isColliding(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function getObstacleHitbox(obstacle) {
  if (obstacle.name === "Backpack") {
    return { x: obstacle.x + 2, y: obstacle.y, width: 14, height: 16 };
  }

  if (obstacle.name === "Traffic Cone") {
    return { x: obstacle.x + 2, y: obstacle.y, width: 12, height: 20 };
  }

  if (obstacle.name === "Flying Paper") {
    return { x: obstacle.x + 2, y: obstacle.y, width: 16, height: 12 };
  }

  return { x: obstacle.x, y: obstacle.y, width: obstacle.width, height: obstacle.height };
}

function update(deltaTime) {
  if (state !== STATES.PLAYING) {
    return;
  }

  runTimer += deltaTime;
  survivalTime += deltaTime;
  scoreTimer += deltaTime;

  while (scoreTimer >= 0.1) {
    score += 1;
    scoreTimer -= 0.1;
  }

  const baseGameSpeed = Math.min(config.initialSpeed + score / 1000, config.maxSpeed);
  gameSpeed = baseGameSpeed * speedMultiplier;
  maxSpeedReached = Math.max(maxSpeedReached, gameSpeed);

  updateScrollPositions(deltaTime);
  updatePlayer(deltaTime);
  updateObstacles(deltaTime);
  updateItems(deltaTime);
  checkCollisions();
  updateHtmlStats();
}

function updateScrollPositions(deltaTime) {
  backgroundScrollX = (backgroundScrollX + gameSpeed * BACKGROUND_SCROLL_SPEED * deltaTime) % BACKGROUND_PATTERN_WIDTH;
  cloudScrollX = (cloudScrollX + gameSpeed * CLOUD_SCROLL_SPEED * deltaTime) % BACKGROUND_PATTERN_WIDTH;
  groundScrollX = (groundScrollX + gameSpeed * GROUND_SCROLL_SPEED * deltaTime) % 16;
}

function updatePlayer(deltaTime) {
  const onGround = isOnGround();

  if (controls.crouch && onGround) {
    setCrouching(true);
  } else if (!controls.crouch || !onGround) {
    setCrouching(false);
  }

  player.velocityY += config.gravity * deltaTime * 60;
  player.y += player.velocityY * deltaTime * 60;

  if (player.y + player.height >= GROUND_Y) {
    player.y = GROUND_Y - player.height;
    player.velocityY = 0;
    player.isJumping = false;
  }

  if (player.invincibleTimer > 0) {
    player.invincibleTimer = Math.max(0, player.invincibleTimer - deltaTime);
  }
}

function updateObstacles(deltaTime) {
  const spawnInterval = Math.max(0.8, 1.8 - score / 3000);
  spawnTimer += deltaTime;

  if (spawnTimer >= spawnInterval) {
    spawnObstacle();
    spawnTimer = Math.random() * 0.35;
  }

  for (const obstacle of obstacles) {
    obstacle.x -= gameSpeed * deltaTime * 60;

    if (!obstacle.passed && obstacle.x + obstacle.width < player.x) {
      obstacle.passed = true;
      score += 50;
    }
  }

  obstacles = obstacles.filter((obstacle) => obstacle.x + obstacle.width > -8);
}

function updateItems(deltaTime) {
  itemTimer += deltaTime;

  if (itemTimer >= 4.8) {
    spawnItem();
    itemTimer = Math.random() * 1.4;
  }

  for (const item of items) {
    item.x -= gameSpeed * deltaTime * 60;
  }

  items = items.filter((item) => !item.collected && item.x + item.width > -8);
}

function checkCollisions() {
  const playerBox = {
    x: player.x + 2,
    y: player.y + 1,
    width: player.width - 4,
    height: player.height - 2,
  };

  for (const obstacle of obstacles) {
    const obstacleBox = getObstacleHitbox(obstacle);

    if (obstacle.hit || !isColliding(playerBox, obstacleBox)) {
      continue;
    }

    obstacle.hit = true;

    if (player.invincibleTimer > 0) {
      continue;
    }

    player.hp = Math.max(0, player.hp - obstacle.damage);
    player.invincibleTimer = config.invincibleDuration;

    if (player.hp <= 0) {
      endGame();
      return;
    }
  }

  for (const item of items) {
    if (!isColliding(playerBox, item)) {
      continue;
    }

    item.collected = true;
    applyItemEffect(item.type);
  }
}

function applyItemEffect(type) {
  if (type === "coffee") {
    speedMultiplier *= COFFEE_SPEED_MULTIPLIER;
    return;
  }

  if (type === "heart") {
    player.hp = Math.min(player.maxHp, player.hp + 1);
    return;
  }

  if (type === "shield") {
    player.invincibleTimer = Math.max(player.invincibleTimer, 3);
  }
}

function updateHtmlStats() {
  hpDisplay.textContent = `${player.hp} / ${player.maxHp}`;
  scoreDisplay.textContent = Math.floor(score).toString();
  speedDisplay.textContent = gameSpeed.toFixed(1);
}

function render() {
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  drawBackground();
  drawGround();
  drawItems();
  drawObstacles();
  drawPlayer();
  drawHUD();

  if (state === STATES.MENU) {
    drawMenu();
  } else if (state === STATES.PAUSED) {
    drawPauseScreen();
  } else if (state === STATES.GAME_OVER) {
    drawGameOverScreen();
  }
}

function drawBackground() {
  ctx.fillStyle = "#7aa7d9";
  ctx.fillRect(0, 0, WIDTH, GROUND_Y);
  ctx.fillStyle = "#9cc7e7";
  ctx.fillRect(0, 0, WIDTH, 36);

  const cloudOffset = Math.floor(cloudScrollX);
  for (let baseX = -cloudOffset - BACKGROUND_PATTERN_WIDTH; baseX < WIDTH + BACKGROUND_PATTERN_WIDTH; baseX += BACKGROUND_PATTERN_WIDTH) {
    drawCloud(baseX + 28, 22);
    drawCloud(baseX + 220, 28);
  }

  const backgroundOffset = Math.floor(backgroundScrollX);
  for (let baseX = -backgroundOffset - BACKGROUND_PATTERN_WIDTH; baseX < WIDTH + BACKGROUND_PATTERN_WIDTH; baseX += BACKGROUND_PATTERN_WIDTH) {
    drawCampusPattern(baseX);
  }
}

function drawCampusPattern(baseX) {
  drawBuilding(baseX + 18, 74, 42, 66, "#40516f", "#ffd166");
  drawBuilding(baseX + 96, 58, 50, 82, "#344761", "#f4f0d8");
  drawBuilding(baseX + 180, 68, 44, 72, "#40516f", "#ffd166");
  drawBuilding(baseX + 274, 52, 56, 88, "#344761", "#f4f0d8");

  drawTree(baseX + 74, GROUND_Y - 18);
  drawTree(baseX + 250, GROUND_Y - 18);
}

function drawCloud(x, y) {
  ctx.fillStyle = "#d9eef9";
  ctx.fillRect(x, y + 6, 28, 8);
  ctx.fillRect(x + 6, y, 12, 8);
  ctx.fillRect(x + 18, y + 2, 12, 8);
}

function drawBuilding(x, y, width, height, wallColor, windowColor) {
  ctx.fillStyle = wallColor;
  ctx.fillRect(Math.floor(x), y, width, height);
  ctx.fillStyle = windowColor;

  for (let row = y + 8; row < y + height - 8; row += 14) {
    for (let col = Math.floor(x) + 8; col < x + width - 8; col += 14) {
      ctx.fillRect(col, row, 6, 6);
    }
  }
}

function drawTree(x, y) {
  const treeX = Math.floor(x);
  ctx.fillStyle = "#5b3f2f";
  ctx.fillRect(treeX + 6, y + 8, 6, 10);
  ctx.fillStyle = "#2f7d55";
  ctx.fillRect(treeX, y, 18, 10);
  ctx.fillRect(treeX + 4, y - 6, 10, 8);
}

function drawGround() {
  ctx.fillStyle = "#3d2f2b";
  ctx.fillRect(0, GROUND_Y, WIDTH, HEIGHT - GROUND_Y);
  ctx.fillStyle = "#6c4f3d";
  ctx.fillRect(0, GROUND_Y, WIDTH, 5);

  const tileOffset = Math.floor(groundScrollX);
  for (let x = -tileOffset; x < WIDTH; x += 16) {
    ctx.fillStyle = "#8b6f47";
    ctx.fillRect(x, GROUND_Y + 8, 10, 3);
    ctx.fillStyle = "#2b211f";
    ctx.fillRect(x + 12, GROUND_Y + 24, 4, 3);
  }
}

function drawPlayer() {
  if (player.invincibleTimer > 0 && Math.floor(runTimer * 16) % 2 === 0) {
    return;
  }

  const x = Math.floor(player.x);
  const y = Math.floor(player.y);
  const legFrame = Math.floor(runTimer * 10) % 2;

  ctx.fillStyle = "#27374d";
  ctx.fillRect(x - 5, y + 13, 6, 14);
  ctx.fillStyle = "#f2c28b";
  ctx.fillRect(x + 5, y, 8, 8);
  ctx.fillStyle = "#2d2b55";
  ctx.fillRect(x + 3, y + 8, 12, player.isCrouching ? 9 : 16);
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(x + 4, y + 10, 10, 3);
  ctx.fillStyle = "#11131c";
  ctx.fillRect(x + 12, y + 3, 2, 2);

  if (player.isCrouching) {
    ctx.fillStyle = "#284b63";
    ctx.fillRect(x + 4, y + 17, 12, 4);
    ctx.fillRect(x + 2, y + 22, 9, 4);
    return;
  }

  ctx.fillStyle = "#284b63";
  ctx.fillRect(x + 4, y + 24, 5, 8);
  ctx.fillRect(x + 11, y + 24, 5, 8);
  ctx.fillStyle = "#f4f0d8";
  ctx.fillRect(x + (legFrame === 0 ? 2 : 4), y + 31, 8, 3);
  ctx.fillRect(x + (legFrame === 0 ? 12 : 10), y + 31, 8, 3);
}

function drawObstacles() {
  for (const obstacle of obstacles) {
    if (obstacle.name === "Book Pile") {
      drawBookPile(obstacle);
    } else if (obstacle.name === "Backpack") {
      drawBackpack(obstacle);
    } else if (obstacle.name === "Traffic Cone") {
      drawTrafficCone(obstacle);
    } else if (obstacle.name === "Drone") {
      drawDrone(obstacle);
    } else if (obstacle.name === "Flying Paper") {
      drawFlyingPaper(obstacle);
    } else {
      drawFlyingEmail(obstacle);
    }
  }
}

function drawBookPile(obstacle) {
  const x = Math.floor(obstacle.x);
  const y = Math.floor(obstacle.y);
  ctx.fillStyle = "#ef476f";
  ctx.fillRect(x, y + 12, 20, 6);
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(x + 2, y + 6, 17, 6);
  ctx.fillStyle = "#4ecdc4";
  ctx.fillRect(x + 1, y, 18, 6);
}

function drawBackpack(obstacle) {
  const x = Math.floor(obstacle.x);
  const y = Math.floor(obstacle.y);
  ctx.fillStyle = "#3d5a80";
  ctx.fillRect(x + 2, y + 2, 14, 14);
  ctx.fillStyle = "#293241";
  ctx.fillRect(x + 5, y, 8, 4);
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(x + 5, y + 8, 8, 3);
}

function drawTrafficCone(obstacle) {
  const x = Math.floor(obstacle.x);
  const y = Math.floor(obstacle.y);
  ctx.fillStyle = "#f77f00";
  ctx.fillRect(x + 6, y, 4, 6);
  ctx.fillRect(x + 4, y + 6, 8, 8);
  ctx.fillRect(x + 2, y + 14, 12, 6);
  ctx.fillStyle = "#f4f0d8";
  ctx.fillRect(x + 4, y + 10, 8, 3);
}

function drawFlyingEmail(obstacle) {
  const x = Math.floor(obstacle.x);
  const y = Math.floor(obstacle.y);
  ctx.fillStyle = "#f4f0d8";
  ctx.fillRect(x, y, 26, 16);
  ctx.fillStyle = "#6aa9ff";
  ctx.fillRect(x + 2, y + 2, 22, 3);
  ctx.fillRect(x + 6, y + 7, 14, 2);
  ctx.fillStyle = "#11131c";
  ctx.fillRect(x + 5, y + 5, 4, 2);
  ctx.fillRect(x + 17, y + 5, 4, 2);
}

function drawDrone(obstacle) {
  const x = Math.floor(obstacle.x);
  const y = Math.floor(obstacle.y);
  ctx.fillStyle = "#293241";
  ctx.fillRect(x + 7, y + 4, 10, 6);
  ctx.fillStyle = "#4ecdc4";
  ctx.fillRect(x, y, 7, 3);
  ctx.fillRect(x + 17, y, 7, 3);
  ctx.fillRect(x, y + 11, 7, 3);
  ctx.fillRect(x + 17, y + 11, 7, 3);
}

function drawFlyingPaper(obstacle) {
  const x = Math.floor(obstacle.x);
  const y = Math.floor(obstacle.y);
  ctx.fillStyle = "#f4f0d8";
  ctx.fillRect(x + 2, y, 16, 12);
  ctx.fillStyle = "#b7c0d4";
  ctx.fillRect(x + 14, y, 4, 4);
  ctx.fillRect(x + 5, y + 4, 8, 2);
}

function drawItems() {
  for (const item of items) {
    const x = Math.floor(item.x);
    const y = Math.floor(item.y);

    if (item.type === "coffee") {
      ctx.fillStyle = "#f4f0d8";
      ctx.fillRect(x + 2, y + 3, 8, 8);
      ctx.fillStyle = "#8b5e34";
      ctx.fillRect(x + 3, y + 5, 6, 4);
      ctx.fillStyle = "#f4f0d8";
      ctx.fillRect(x + 10, y + 5, 2, 4);
    } else if (item.type === "heart") {
      ctx.fillStyle = "#ef476f";
      ctx.fillRect(x + 2, y + 2, 3, 3);
      ctx.fillRect(x + 7, y + 2, 3, 3);
      ctx.fillRect(x + 1, y + 5, 10, 4);
      ctx.fillRect(x + 4, y + 9, 4, 3);
    } else {
      ctx.fillStyle = "#4ecdc4";
      ctx.fillRect(x + 2, y, 8, 3);
      ctx.fillRect(x, y + 3, 12, 6);
      ctx.fillRect(x + 3, y + 9, 6, 3);
    }
  }
}

function drawHUD() {
  ctx.fillStyle = "rgba(17, 19, 28, 0.82)";
  ctx.fillRect(4, 4, 160, 18);
  ctx.fillStyle = "#f4f0d8";
  ctx.font = "8px Courier New";
  ctx.fillText(`HP ${player.hp}/${player.maxHp}`, 9, 16);
  ctx.fillText(`Score ${Math.floor(score)}`, 54, 16);
  ctx.fillText(`Speed ${gameSpeed.toFixed(1)}`, 112, 16);
}

function drawMenu() {
  drawOverlay();
  ctx.fillStyle = "#ffd166";
  ctx.font = "18px Courier New";
  ctx.fillText("Campus Runner", 83, 56);
  ctx.fillStyle = "#f4f0d8";
  ctx.font = "9px Courier New";
  ctx.fillText("Press Enter to Start", 105, 78);
  ctx.fillText("W / Space: Jump", 111, 98);
  ctx.fillText("S / ArrowDown: Crouch", 94, 112);
  ctx.fillText("P: Pause", 135, 126);
}

function drawPauseScreen() {
  drawOverlay();
  ctx.fillStyle = "#ffd166";
  ctx.font = "18px Courier New";
  ctx.fillText("Paused", 125, 76);
  ctx.fillStyle = "#f4f0d8";
  ctx.font = "9px Courier New";
  ctx.fillText("Press P to Resume", 110, 98);
}

function drawGameOverScreen() {
  drawOverlay();
  ctx.fillStyle = "#ef476f";
  ctx.font = "18px Courier New";
  ctx.fillText("Game Over", 108, 54);
  ctx.fillStyle = "#f4f0d8";
  ctx.font = "9px Courier New";
  ctx.fillText(`Final Score: ${Math.floor(score)}`, 108, 76);
  ctx.fillText("Enter your name", 116, 94);
  ctx.fillText("Submit Score", 123, 108);
  ctx.fillText("Press Enter to Restart", 101, 128);
}

function drawOverlay() {
  ctx.fillStyle = "rgba(10, 12, 19, 0.76)";
  ctx.fillRect(34, 35, 252, 108);
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 2;
  ctx.strokeRect(34, 35, 252, 108);
}

function calculateDeltaTime(timestamp) {
  if (!lastTimestamp) {
    lastTimestamp = timestamp;
    return 0;
  }

  const deltaTime = Math.min((timestamp - lastTimestamp) / 1000, 0.05);
  lastTimestamp = timestamp;
  return deltaTime;
}

function gameLoop(timestamp) {
  const deltaTime = calculateDeltaTime(timestamp);
  update(deltaTime);
  render();
  requestAnimationFrame(gameLoop);
}

function loadConfig() {
  fetch("/api/config")
    .then((response) => (response.ok ? response.json() : null))
    .then((data) => {
      if (!data) {
        return;
      }

      config = {
        maxHp: data.maxHp,
        initialSpeed: data.initialSpeed,
        maxSpeed: data.maxSpeed,
        gravity: data.gravity,
        jumpStrength: data.jumpStrength,
        invincibleDuration: data.invincibleDuration,
      };

      if (state === STATES.MENU) {
        resetRun();
      }
    })
    .catch(() => {
      submitMessage.textContent = "Using default game configuration.";
    });
}

function loadLeaderboard() {
  fetch("/api/leaderboard")
    .then((response) => (response.ok ? response.json() : []))
    .then((scores) => {
      renderLeaderboard(Array.isArray(scores) ? scores : []);
    })
    .catch(() => {
      leaderboardList.replaceChildren();
      const item = document.createElement("li");
      item.textContent = "Failed to load leaderboard.";
      leaderboardList.append(item);
    });
}

function loadStats() {
  fetch("/api/stats")
    .then((response) => (response.ok ? response.json() : null))
    .then((stats) => {
      if (!stats) {
        return;
      }

      statsDisplay.textContent = `Games: ${stats.total_games} | Best: ${stats.highest_score} | Average: ${stats.average_score}`;
    })
    .catch(() => {
      statsDisplay.textContent = "Games: 0 | Best: 0 | Average: 0";
    });
}

function renderLeaderboard(scores) {
  leaderboardList.replaceChildren();

  if (scores.length === 0) {
    const item = document.createElement("li");
    item.textContent = "No scores yet.";
    leaderboardList.append(item);
    return;
  }

  scores.forEach((entry, index) => {
    const item = document.createElement("li");
    const rank = document.createElement("span");
    const name = document.createElement("span");
    const entryScore = document.createElement("span");

    rank.className = "leaderboard-rank";
    entryScore.className = "leaderboard-score";
    rank.textContent = `${index + 1}.`;
    name.textContent = entry.name;
    entryScore.textContent = entry.score;

    item.append(rank, name, entryScore);
    leaderboardList.append(item);
  });
}

function submitScore(name) {
  if (scoreSubmitted) {
    return;
  }

  submitScoreButton.disabled = true;

  fetch("/api/score", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name,
      score: Math.floor(score),
      survival_time: Number(survivalTime.toFixed(1)),
      max_speed: Number(maxSpeedReached.toFixed(1)),
    }),
  })
    .then((response) => (response.ok ? response.json() : null))
    .then((result) => {
      if (!result || !result.success) {
        submitScoreButton.disabled = false;
        submitMessage.textContent = "Failed to submit score.";
        return;
      }

      scoreSubmitted = true;
      submitMessage.textContent = "Score submitted successfully.";
      loadLeaderboard();
      loadStats();
    })
    .catch(() => {
      submitScoreButton.disabled = false;
      submitMessage.textContent = "Failed to submit score.";
    });
}

document.addEventListener("keydown", (event) => {
  const activeElement = document.activeElement;
  const isTypingName = activeElement === playerNameInput;

  if (["Space", "ArrowDown"].includes(event.code)) {
    event.preventDefault();
  }

  if (event.code === "Enter" && !isTypingName) {
    if (state === STATES.MENU || state === STATES.GAME_OVER) {
      startGame();
    }
    return;
  }

  if (event.code === "KeyP" && !isTypingName) {
    if (state === STATES.PLAYING) {
      state = STATES.PAUSED;
    } else if (state === STATES.PAUSED) {
      state = STATES.PLAYING;
    }
    return;
  }

  if (["KeyW", "Space"].includes(event.code) && !isTypingName) {
    jump();
    return;
  }

  if (["KeyS", "ArrowDown"].includes(event.code) && !isTypingName) {
    controls.crouch = true;
  }
});

document.addEventListener("keyup", (event) => {
  if (["KeyS", "ArrowDown"].includes(event.code)) {
    controls.crouch = false;
  }
});

scoreForm.addEventListener("submit", (event) => {
  event.preventDefault();

  if (state !== STATES.GAME_OVER) {
    return;
  }

  const name = playerNameInput.value.trim();
  if (name.length < 1) {
    submitMessage.textContent = "Enter your name";
    return;
  }

  submitScore(name);
});

resetRun();
loadConfig();
loadLeaderboard();
loadStats();
requestAnimationFrame(gameLoop);
