# 🚀 Upskillo — AI-Powered Career Roadmap Generator

Upskillo transforms any job role into a structured, 3-level learning roadmap using AI. Enter a role, get a personalized path from Beginner → Intermediate → Advanced.

---

## 📁 Folder Structure

```
upskillo/
├── backend/
│   ├── main.py              # FastAPI app (routes, AI logic, validation)
│   ├── requirements.txt     # Python dependencies
│   ├── .env.example         # Environment variable template
│   └── .gitignore
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx          # Main React component (UI + API calls)
│   │   ├── App.css          # Full styling (dark-tech aesthetic)
│   │   └── main.jsx         # React entry point
│   ├── index.html           # HTML shell
│   ├── package.json         # Node dependencies
│   ├── vite.config.js       # Vite configuration
│   ├── .env.example         # Frontend env template
│   └── .gitignore
│
└── README.md
```

---

## ⚙️ Prerequisites

- **Python** 3.10+ → https://python.org
- **Node.js** 18+ → https://nodejs.org
- **OpenAI API Key** → https://platform.openai.com/api-keys

---

## 🛠️ Setup Instructions

### Step 1 — Clone the repository

```bash
git clone https://github.com/yourname/upskillo.git
cd upskillo
```

---

### Step 2 — Backend Setup

```bash
cd backend
```

**Create a virtual environment:**

```bash
# macOS / Linux
python3 -m venv venv
source venv/bin/activate

# Windows
python -m venv venv
venv\Scripts\activate
```

**Install dependencies:**

```bash
pip install -r requirements.txt
```

**Set up environment variables:**

```bash
cp .env.example .env
```

Open `.env` and add your OpenAI API key:

```
OPENAI_API_KEY=sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

---

### Step 3 — Frontend Setup

Open a new terminal tab/window:

```bash
cd frontend
npm install
```

**Set up environment variables:**

```bash
cp .env.example .env
```

The default `.env` contents point to `http://localhost:8000` — no change needed for local development.

---

## ▶️ Running Locally

### Start the Backend (Terminal 1)

```bash
cd backend
source venv/bin/activate   # or venv\Scripts\activate on Windows
uvicorn main:app --reload --port 8000
```

You should see:
```
INFO:     Uvicorn running on http://127.0.0.1:8000 (Press CTRL+C to quit)
INFO:     Application startup complete.
```

### Start the Frontend (Terminal 2)

```bash
cd frontend
npm run dev
```

You should see:
```
  VITE v5.x.x  ready in xxx ms
  ➜  Local:   http://localhost:5173/
```

### Open in Browser

Visit → **http://localhost:5173**

---

## 🔌 API Reference

### `GET /`
Health check — returns API status.

### `GET /health`
Returns `{"status": "healthy"}`.

### `POST /generate-roadmap`

**Request body:**
```json
{
  "role": "Backend Developer"
}
```

**Success response (200):**
```json
{
  "role": "Backend Developer",
  "beginner": [
    "Learn Python or JavaScript fundamentals",
    "Understand HTTP and REST API concepts",
    "Practice with Git version control",
    "Build simple CRUD applications",
    "Learn about databases: SQL basics with PostgreSQL",
    "Understand basic data structures and algorithms",
    "Deploy a simple app on Heroku or Render"
  ],
  "intermediate": [
    "Master a backend framework (FastAPI, Express, Django)",
    "Implement authentication: JWT and OAuth2",
    "Design RESTful APIs following best practices",
    "Work with ORMs (SQLAlchemy, Prisma)",
    "Write unit and integration tests",
    "Learn Docker and containerization",
    "Understand caching with Redis"
  ],
  "advanced": [
    "Design distributed systems and microservices",
    "Implement message queues (RabbitMQ, Kafka)",
    "Optimize database queries and indexing",
    "Build CI/CD pipelines (GitHub Actions, Jenkins)",
    "Implement observability: logging, metrics, tracing",
    "Architect for high availability and fault tolerance",
    "Conduct security audits and penetration testing"
  ]
}
```

**Error responses:**
- `400` — Empty or too-long role
- `401` — Invalid OpenAI API key
- `429` — Rate limit exceeded
- `500` — AI/server error

---

## 🎨 Tech Stack

| Layer     | Technology            |
|-----------|-----------------------|
| Frontend  | React 18 + Vite       |
| Backend   | FastAPI (Python)      |
| AI        | OpenAI GPT-3.5 Turbo  |
| Styling   | Pure CSS (no UI libs) |

---

## 🔒 Environment Variables

### Backend (`backend/.env`)

| Variable        | Description                      | Required |
|-----------------|----------------------------------|----------|
| `OPENAI_API_KEY`| Your OpenAI API key              | ✅ Yes   |

### Frontend (`frontend/.env`)

| Variable       | Description             | Default                    |
|----------------|-------------------------|----------------------------|
| `VITE_API_URL` | Backend API base URL    | `http://localhost:8000`    |

---

## 🐛 Troubleshooting

**"Cannot connect to the backend"**
→ Make sure `uvicorn` is running on port 8000 and you started it before the frontend.

**"Invalid OpenAI API key"**
→ Check your `backend/.env` file. The key should start with `sk-`.

**"OpenAI rate limit reached"**
→ Wait 60 seconds and try again, or check your OpenAI usage limits.

**CORS errors in browser console**
→ Confirm the backend `allow_origins` in `main.py` includes `http://localhost:5173`.

---

## 🚀 Future Roadmap (Post-MVP)

- [ ] User authentication and saved roadmaps
- [ ] Convert roadmap items into actionable tasks
- [ ] Progress tracking per skill
- [ ] Resource recommendations (courses, docs, videos)
- [ ] Personalization based on experience level
- [ ] Export roadmap as PDF
- [ ] Community roadmap sharing

---

## 📄 License

MIT License — free to use, modify, and distribute.
