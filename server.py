from pathlib import Path
from flask import Flask, send_from_directory

ROOT = Path(__file__).parent / "web"
app = Flask(__name__, static_folder=str(ROOT))


@app.get("/")
def index():
    return send_from_directory(ROOT, "index.html")


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=8080, debug=False)
