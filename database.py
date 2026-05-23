from pathlib import Path
import sqlite3


BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
DB_PATH = DATA_DIR / "scores.db"


def get_connection():
    DATA_DIR.mkdir(exist_ok=True)
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def init_db():
    with get_connection() as connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS scores (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                score INTEGER NOT NULL,
                survival_time REAL NOT NULL,
                max_speed REAL NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )


def insert_score(name, score, survival_time, max_speed):
    with get_connection() as connection:
        cursor = connection.execute(
            """
            INSERT INTO scores (name, score, survival_time, max_speed)
            VALUES (?, ?, ?, ?)
            """,
            (name, score, survival_time, max_speed),
        )
        return cursor.lastrowid


def get_leaderboard(limit=10):
    safe_limit = max(1, min(int(limit), 50))

    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT name, score, survival_time, created_at
            FROM scores
            ORDER BY score DESC, survival_time DESC, created_at ASC
            LIMIT ?
            """,
            (safe_limit,),
        ).fetchall()

    return [dict(row) for row in rows]


def get_stats():
    with get_connection() as connection:
        row = connection.execute(
            """
            SELECT
                COUNT(*) AS total_games,
                COALESCE(MAX(score), 0) AS highest_score,
                COALESCE(AVG(score), 0) AS average_score
            FROM scores
            """
        ).fetchone()

    return {
        "total_games": int(row["total_games"]),
        "highest_score": int(row["highest_score"]),
        "average_score": int(round(row["average_score"])),
    }
