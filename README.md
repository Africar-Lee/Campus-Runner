# Campus Runner

Campus Runner is a browser-based pixel-art campus survival game. The player controls a student running across campus, jumping over low obstacles, crouching under high obstacles, and collecting helpful items.

## Features

- Endless runner gameplay with `MENU`, `PLAYING`, `PAUSED`, and `GAME_OVER` states.
- Pixel-art Canvas rendering with campus buildings, trees, clouds, ground tiles, obstacles, collectibles, and a student character.
- Keyboard controls for starting, jumping, crouching, pausing, and restarting.
- HP system with temporary invincibility after damage.
- Score increases over time and from passing obstacles. Coffee permanently reduces the speed multiplier to seven eighths, while later scoring continues to accelerate from that lower speed.
- Difficulty scaling through higher speed and faster obstacle spawning.
- SQLite-backed leaderboard and game statistics.

## Technology Stack

- Python
- Flask
- SQLite
- HTML
- CSS
- JavaScript
- HTML5 Canvas

## Folder Structure

```text
campus-runner/
├── app.py
├── database.py
├── pyproject.toml
├── uv.lock
├── README.md
├── data/
│   └── scores.db
└── static/
    ├── index.html
    ├── style.css
    └── game.js
```

The SQLite database is created automatically at `data/scores.db` when the server starts.

## Installation

```bash
uv sync
```

## How to Run

```bash
uv run python app.py
```

Open the game in a browser:

```text
http://127.0.0.1:5000
```

## Controls

```text
Enter: Start / Restart
W / Space: Jump
S / ArrowDown: Crouch
P: Pause
```

## API Endpoints

### GET /

Serves the main game page.

### GET /api/config

Returns game configuration values such as HP, speed, gravity, jump strength, and invincibility duration.

### GET /api/leaderboard

Returns the top 10 saved scores.

### POST /api/score

Submits a score.

Request body:

```json
{
  "name": "Player",
  "score": 2450,
  "survival_time": 73.2,
  "max_speed": 5.4
}
```

Validation rules:

- Name must be between 1 and 20 characters.
- Score must be a non-negative integer.
- Survival time must be non-negative.
- Max speed must be non-negative.

### GET /api/stats

Returns total submitted games, highest score, and average score.

## Future Improvements

- Add sound effects.
- Add more obstacle types.
- Add character skins.
- Add multiple campus maps.
- Add achievements.
- Add daily challenge mode.
- Add local storage for user settings.
