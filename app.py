from flask import Flask, jsonify, request, send_from_directory

from database import get_leaderboard, get_stats, init_db, insert_score


GAME_CONFIG = {
    "maxHp": 3,
    "initialSpeed": 2.2,
    "maxSpeed": 6.5,
    "gravity": 0.65,
    "jumpStrength": -10.5,
    "invincibleDuration": 1.2,
}

app = Flask(__name__, static_folder="static", static_url_path="")
init_db()


def is_number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def validate_score_payload(payload):
    if not isinstance(payload, dict):
        return None, "Invalid JSON request body."

    raw_name = payload.get("name")
    if not isinstance(raw_name, str):
        return None, "Name must be text."

    name = raw_name.strip()
    if len(name) < 1 or len(name) > 20:
        return None, "Name length must be between 1 and 20 characters."

    score = payload.get("score")
    if not isinstance(score, int) or isinstance(score, bool) or score < 0:
        return None, "Score must be a non-negative integer."

    survival_time = payload.get("survival_time")
    if not is_number(survival_time) or survival_time < 0:
        return None, "Survival time must be non-negative."

    max_speed = payload.get("max_speed")
    if not is_number(max_speed) or max_speed < 0:
        return None, "Max speed must be non-negative."

    return {
        "name": name,
        "score": score,
        "survival_time": float(survival_time),
        "max_speed": float(max_speed),
    }, None


@app.get("/")
def index():
    return send_from_directory(app.static_folder, "index.html")


@app.get("/api/config")
def api_config():
    return jsonify(GAME_CONFIG)


@app.get("/api/leaderboard")
def api_leaderboard():
    return jsonify(get_leaderboard(limit=10))


@app.post("/api/score")
def api_score():
    payload = request.get_json(silent=True)
    score_data, error = validate_score_payload(payload)

    if error:
        return jsonify({"success": False, "message": error}), 400

    insert_score(
        score_data["name"],
        score_data["score"],
        score_data["survival_time"],
        score_data["max_speed"],
    )

    return jsonify({"success": True, "message": "Score submitted successfully."})


@app.get("/api/stats")
def api_stats():
    return jsonify(get_stats())


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
