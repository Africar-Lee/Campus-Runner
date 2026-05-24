Campus Runner

Main script:
app.py

Requirements:
Python 3.13+
Flask 3.0.3

Install uv:
If uv is already installed, skip this step.

macOS / Linux:
curl -LsSf https://astral.sh/uv/install.sh | sh

Windows PowerShell:
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"

After installing uv, close and reopen the terminal if the uv command is not found.
Check that uv is available:
uv --version

Install project dependencies:
From this project folder, run:
uv sync

Run:
uv run python app.py

Then open:
http://127.0.0.1:5000

Notes for tutor:
This project uses Flask, which is not part of Python's built-in libraries.
It is a local web application and uses HTML5 Canvas in the browser, so it may need to be run outside Ed's environment.
The SQLite database file is created automatically at data/scores.db when the program starts.
