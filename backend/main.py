from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import os
import json
import re
import time
import urllib.request
import urllib.parse
import urllib.error
from pathlib import Path

# ── Load .env manually ────────────────────────────────────────────────────────
env_path = Path(__file__).resolve().parent / ".env"

if env_path.exists():
    with open(env_path, "r", encoding="utf-8-sig") as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, _, value = line.partition("=")
                os.environ.setdefault(key.strip(), value.strip())

api_key = os.getenv("GEMINI_API_KEY")

if not api_key:
    raise RuntimeError(
        "\n\n❌  GEMINI_API_KEY not found.\n"
        f"    Expected .env at: {env_path}\n"
        "    It must contain: GEMINI_API_KEY=your-key-here\n"
        "    Get a free key at: https://aistudio.google.com/app/apikey\n"
    )

# ── App ───────────────────────────────────────────────────────────────────────
app = FastAPI(title="Upskillo API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Models ────────────────────────────────────────────────────────────────────
class RoleRequest(BaseModel):
    role: str
    current_level: str = "beginner"
    goal: str = "get_a_job"
    hours_per_week: int = 5
    existing_knowledge: str = ""
    current_tools: str = ""                # tools/tech they already use (optional)
    tool_preference: str = "industry"      # "industry" | "continue" — use industry standard or stick with their tools


class RoadmapResponse(BaseModel):
    role: str
    beginner: list[str]
    intermediate: list[str]
    advanced: list[str]


# ── Prompt ────────────────────────────────────────────────────────────────────
PROMPT_TEMPLATE = """You are an expert career coach creating a PERSONALIZED learning roadmap.

Role: {role}
User Level: {current_level}
Goal: {goal}
Hours/week: {hours_per_week}
Existing Knowledge: {existing_knowledge}
Current Tools/Tech: {current_tools}
Tool Preference: {tool_preference}

Personalization rules:
- "beginner": include fundamentals, practical and job-focused
- "some_knowledge": skip absolute basics, build on foundations
- "intermediate": skip basics entirely, focus on professional skills
- "experienced": skip beginner/intermediate basics, focus on advanced mastery
- goal "get_a_job": prioritize portfolio skills, interview topics, job-ready tools
- goal "switch_careers": emphasize transferable skills and quick wins first
- goal "upskill": focus on advanced topics and industry best practices
- goal "freelance": prioritize client-facing skills and business fundamentals
- hours <= 5: only highest-impact skills, cut nice-to-haves
- If existing_knowledge is provided: skip those topics and build on them

TOOLS & TECHNOLOGY RULES (very important):
- If tool_preference is "industry" OR current_tools is empty:
  Use ONLY the industry-standard tools for this specific role. Examples:
  Video Editor -> Adobe Premiere Pro, After Effects, DaVinci Resolve
  Frontend Developer -> React.js, TypeScript, Tailwind CSS
  Data Scientist -> Python, Pandas, TensorFlow, SQL
  UX Designer -> Figma, Maze, Hotjar
  DevOps -> Docker, Kubernetes, AWS, GitHub Actions
  Always recommend what top companies actually use and hire for.
- If tool_preference is "continue" AND current_tools is provided:
  Build the roadmap AROUND their existing tools. If they know DaVinci Resolve,
  teach advanced DaVinci features. If they know Vue.js, go deeper into Vue ecosystem.
  Only suggest new tools that complement their existing stack.

Every skill/topic in the roadmap must be SPECIFIC — include actual tool names, not vague descriptions.
Bad: "Learn a video editing software"
Good: "Master Adobe Premiere Pro timeline and multicam editing"

Respond ONLY with valid JSON, no markdown, no extra text:
{{
  "role": "{role}",
  "beginner": ["skill 1", "skill 2", "skill 3", "skill 4", "skill 5", "skill 6"],
  "intermediate": ["skill 1", "skill 2", "skill 3", "skill 4", "skill 5", "skill 6"],
  "advanced": ["skill 1", "skill 2", "skill 3", "skill 4", "skill 5", "skill 6"]
}}
Each level: exactly 6 concrete, specific, tool-aware items tailored to this user."""


# ── Gemini REST call (tries multiple models) ──────────────────────────────────
MODELS_TO_TRY = [
    "models/gemini-2.0-flash",
    "models/gemini-2.0-flash-lite",
    "models/gemini-2.5-flash",
    "models/gemini-2.0-flash-001",
    "models/gemini-flash-latest",
    "models/gemini-flash-lite-latest",
]


def call_gemini(prompt: str, max_tokens: int = 1500) -> str:
    """Call Gemini API with automatic model fallback and JSON extraction."""
    last_error = ""
    for model in MODELS_TO_TRY:
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/"
            f"{model}:generateContent?key={api_key}"
        )
        payload = json.dumps({
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "temperature": 0.4,
                "maxOutputTokens": max_tokens,
            },
        }).encode("utf-8")

        req = urllib.request.Request(
            url, data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )

        try:
            with urllib.request.urlopen(req, timeout=45) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                text = data["candidates"][0]["content"]["parts"][0]["text"]
                return text
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", errors="ignore")
            last_error = f"{e.code}: {body}"
            if e.code in (404, 429, 503, 500, 502, 504):
                time.sleep(1)
                continue
            raise RuntimeError(last_error)
        except Exception as e:
            last_error = str(e)
            continue

    raise RuntimeError(f"All Gemini models failed. Last error: {last_error}")


def extract_json(raw: str) -> dict:
    """Robustly extract and repair truncated JSON from AI response."""
    raw = raw.strip()
    # Strip markdown fences
    if raw.startswith("```"):
        raw = raw.split("\n", 1)[-1] if "\n" in raw else raw[3:]
    if raw.endswith("```"):
        raw = raw.rsplit("```", 1)[0]
    raw = raw.strip()

    # Try direct parse first
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        pass

    # Find start of JSON object
    start = raw.find('{')
    if start >= 0:
        raw = raw[start:]

    # Try again
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        pass

    # JSON is truncated — count brackets and repair
    open_braces = 0
    open_brackets = 0
    in_string = False
    escape_next = False
    last_good_pos = len(raw) - 1

    for i, ch in enumerate(raw):
        if escape_next:
            escape_next = False
            continue
        if ch == '\\' and in_string:
            escape_next = True
            continue
        if ch == '"' and not escape_next:
            in_string = not in_string
            continue
        if in_string:
            continue
        if ch == '{':
            open_braces += 1
        elif ch == '}':
            open_braces = max(0, open_braces - 1)
        elif ch == '[':
            open_brackets += 1
        elif ch == ']':
            open_brackets = max(0, open_brackets - 1)
        if open_braces > 0:
            last_good_pos = i

    repaired = raw[:last_good_pos + 1].rstrip()
    # Remove trailing comma before closing
    while repaired.endswith(","):
        repaired = repaired[:-1].rstrip()
    repaired += "]" * open_brackets + "}" * open_braces

    try:
        return json.loads(repaired)
    except json.JSONDecodeError:
        raise json.JSONDecodeError("Could not parse or repair JSON", raw, 0)


def root():
    return {"status": "Upskillo API is running", "version": "1.0.0"}


@app.get("/health")
def health():
    return {"status": "healthy"}


@app.post("/generate-roadmap", response_model=RoadmapResponse)
async def generate_roadmap(request: RoleRequest):
    role = request.role.strip()

    if not role:
        raise HTTPException(status_code=400, detail="Role cannot be empty.")
    if len(role) > 100:
        raise HTTPException(status_code=400, detail="Role name too long (max 100 chars).")

    try:
        # Build personalized context
        level_map = {
            "beginner": "complete beginner with no experience",
            "some_knowledge": "has some basic knowledge but not professional experience",
            "intermediate": "has intermediate knowledge and some hands-on experience",
            "experienced": "experienced professional looking to fill gaps or advance"
        }
        goal_map = {
            "get_a_job": "land their first job in this field",
            "switch_careers": "switch careers from a different field",
            "upskill": "upskill and advance in their current role",
            "freelance": "work as a freelancer or independent contractor"
        }
        level_desc = level_map.get(request.current_level, "beginner")
        goal_desc = goal_map.get(request.goal, "get a job")

        tools_note = (
            f"use these tools: {request.current_tools}"
            if request.current_tools and request.tool_preference == "continue"
            else "use industry-standard tools"
        )
        known = request.existing_knowledge or "nothing specified"

        roadmap_prompt = (
            f"Return ONLY valid JSON. No markdown, no explanation.\n"
            f"Create a career roadmap for: {role}\n"
            f"User: {level_desc}, goal: {goal_desc}, {tools_note}, knows: {known}\n"
            f'Format: {{"role":"{role}","beginner":["s1","s2","s3","s4","s5","s6"],'
            f'"intermediate":["s1","s2","s3","s4","s5","s6"],'
            f'"advanced":["s1","s2","s3","s4","s5","s6"]}}'
            f"\nReplace s1-s6 with real specific skills. All 18 slots must be filled."
        )

        # Retry up to 3 times if sections are missing
        roadmap_data = None
        last_error = ""
        for attempt in range(3):
            try:
                raw_content = call_gemini(roadmap_prompt, max_tokens=2000)
                data = extract_json(raw_content)
                if "role" not in data:
                    data["role"] = role
                missing = [
                    lv for lv in ["beginner", "intermediate", "advanced"]
                    if lv not in data or not isinstance(data[lv], list) or len(data[lv]) == 0
                ]
                if missing:
                    last_error = f"Missing sections: {missing}"
                    continue
                roadmap_data = data
                break
            except Exception as e:
                last_error = str(e)
                continue

        if not roadmap_data:
            raise ValueError(f"AI failed to generate complete roadmap after 3 attempts. Last error: {last_error}")

        return RoadmapResponse(
            role=roadmap_data["role"],
            beginner=roadmap_data["beginner"],
            intermediate=roadmap_data["intermediate"],
            advanced=roadmap_data["advanced"],
        )

    except json.JSONDecodeError:
        raise HTTPException(status_code=500, detail="AI returned malformed JSON. Please try again.")
    except ValueError as e:
        raise HTTPException(status_code=500, detail=str(e))
    except RuntimeError as e:
        error_msg = str(e)
        if "401" in error_msg or "API_KEY" in error_msg:
            raise HTTPException(status_code=401, detail="Invalid Gemini API key. Check your .env file.")
        if "429" in error_msg:
            raise HTTPException(status_code=429, detail="Rate limit reached on all models. Wait 1 minute and retry.")
        raise HTTPException(status_code=500, detail=f"AI error: {error_msg}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Unexpected error: {str(e)}")


# ── Task Breakdown Models ─────────────────────────────────────────────────────
class TaskRequest(BaseModel):
    skill: str
    role: str


class Task(BaseModel):
    title: str
    description: str


class TasksResponse(BaseModel):
    skill: str
    tasks: list[Task]


# ── Task Breakdown Prompt ─────────────────────────────────────────────────────
TASK_PROMPT_TEMPLATE = """You are an expert career coach creating a practical 5-day action plan.

Role: {role}
Skill to learn: {skill}

Create exactly 5 daily tasks to learn this skill effectively.
Respond ONLY with valid JSON, no markdown, no explanation:
{{
  "skill": "{skill}",
  "tasks": [
    {{"title": "short task title", "description": "what to do concretely in 1-2 sentences"}},
    {{"title": "short task title", "description": "what to do concretely in 1-2 sentences"}},
    {{"title": "short task title", "description": "what to do concretely in 1-2 sentences"}},
    {{"title": "short task title", "description": "what to do concretely in 1-2 sentences"}},
    {{"title": "short task title", "description": "what to do concretely in 1-2 sentences"}}
  ]
}}
Be specific, practical, and beginner-friendly. Each task should build on the previous."""


# ── Task Breakdown Route ──────────────────────────────────────────────────────
@app.post("/generate-tasks", response_model=TasksResponse)
async def generate_tasks(request: TaskRequest):
    skill = request.skill.strip()
    role = request.role.strip()

    if not skill or not role:
        raise HTTPException(status_code=400, detail="Skill and role cannot be empty.")

    try:
        prompt = TASK_PROMPT_TEMPLATE.format(skill=skill, role=role)
        raw_content = call_gemini(prompt)

        raw_content = re.sub(r"^```(?:json)?\s*", "", raw_content.strip())
        raw_content = re.sub(r"\s*```$", "", raw_content)

        data = json.loads(raw_content)

        if "tasks" not in data or not isinstance(data["tasks"], list):
            raise ValueError("Invalid tasks structure in AI response.")

        tasks = [Task(title=t["title"], description=t["description"]) for t in data["tasks"]]

        return TasksResponse(skill=data["skill"], tasks=tasks)

    except json.JSONDecodeError:
        raise HTTPException(status_code=500, detail="AI returned malformed JSON. Please try again.")
    except ValueError as e:
        raise HTTPException(status_code=500, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=f"AI error: {str(e)}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Unexpected error: {str(e)}")


# ════════════════════════════════════════════════════════════════════════════
# FEATURE: JOB DESCRIPTION ANALYZER
# ════════════════════════════════════════════════════════════════════════════

class JobAnalyzeRequest(BaseModel):
    job_description: str
    role: str
    current_skills: list[str]  # all skills from the roadmap that are checked


class SkillGap(BaseModel):
    skill: str
    priority: str  # "high" | "medium" | "low"


class JobAnalyzeResponse(BaseModel):
    match_score: int          # 0-100
    matched_skills: list[str]
    missing_skills: list[SkillGap]
    summary: str
    recommendation: str


JOB_ANALYZE_PROMPT = """You are an expert technical recruiter and career coach.

Target Role: {role}
Completed Skills (what the user knows): {current_skills}
Job Description:
{job_description}

Analyze the job description against the user's completed skills.
Respond ONLY with valid JSON, no markdown, no extra text:
{{
  "match_score": <integer 0-100 representing how ready the user is>,
  "matched_skills": ["skill1", "skill2"],
  "missing_skills": [
    {{"skill": "skill name", "priority": "high"}},
    {{"skill": "skill name", "priority": "medium"}}
  ],
  "summary": "2-3 sentence honest assessment of the candidate's readiness",
  "recommendation": "1 specific actionable next step the user should take"
}}

Rules:
- match_score should reflect ONLY completed skills vs job requirements
- missing_skills priority: "high" = explicitly required, "medium" = mentioned, "low" = nice to have
- Be honest and specific, not encouraging. This is a real gap analysis.
- Limit missing_skills to the 6 most important ones maximum."""


@app.post("/analyze-job", response_model=JobAnalyzeResponse)
async def analyze_job(request: JobAnalyzeRequest):
    if not request.job_description.strip():
        raise HTTPException(status_code=400, detail="Job description cannot be empty.")
    if len(request.job_description) > 5000:
        raise HTTPException(status_code=400, detail="Job description too long (max 5000 chars).")

    try:
        skills_str = ", ".join(request.current_skills) if request.current_skills else "none completed yet"
        prompt = JOB_ANALYZE_PROMPT.format(
            role=request.role,
            current_skills=skills_str,
            job_description=request.job_description.strip()
        )
        raw = call_gemini(prompt)
        raw = re.sub(r"^```(?:json)?\s*", "", raw.strip())
        raw = re.sub(r"\s*```$", "", raw)

        data = json.loads(raw)

        missing = [SkillGap(skill=s["skill"], priority=s["priority"]) for s in data.get("missing_skills", [])]

        return JobAnalyzeResponse(
            match_score=int(data["match_score"]),
            matched_skills=data.get("matched_skills", []),
            missing_skills=missing,
            summary=data.get("summary", ""),
            recommendation=data.get("recommendation", "")
        )
    except json.JSONDecodeError:
        raise HTTPException(status_code=500, detail="AI returned malformed JSON. Please try again.")
    except (KeyError, ValueError) as e:
        raise HTTPException(status_code=500, detail=f"Invalid AI response structure: {str(e)}")
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=f"AI error: {str(e)}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Unexpected error: {str(e)}")


# ════════════════════════════════════════════════════════════════════════════
# FEATURE: SKILL PROOF CHALLENGE
# ════════════════════════════════════════════════════════════════════════════

class ChallengeRequest(BaseModel):
    skill: str
    role: str
    level: str  # beginner | intermediate | advanced


class ChallengeResponse(BaseModel):
    skill: str
    challenge_type: str = "technical"
    challenge: str
    what_to_include: list[str]
    example_hint: str


class SubmitChallengeRequest(BaseModel):
    skill: str
    role: str
    level: str
    challenge: str
    user_answer: str


class ChallengeReview(BaseModel):
    score: int           # 0-100
    verdict: str         # "excellent" | "good" | "needs_work"
    strengths: list[str]
    improvements: list[str]
    model_answer_hint: str


# ── Role category detection ──────────────────────────────────────────────────
CREATIVE_VISUAL_KEYWORDS = [
    "video editor", "animator", "animation", "motion designer", "motion graphic",
    "vfx", "visual effects", "graphic designer", "illustrator", "illustration",
    "ui designer", "ux designer", "brand designer", "art director",
    "photographer", "photo editor", "retoucher", "cinematographer", "videographer",
    "sound designer", "audio engineer", "music producer", "composer",
    "game designer", "3d modeler", "3d artist", "level designer", "concept artist",
    "storyboard", "colorist", "lighting artist", "texture artist"
]

def get_challenge_format(role: str) -> str:
    role_lower = role.lower()
    if any(kw in role_lower for kw in CREATIVE_VISUAL_KEYWORDS):
        return "creative"
    return "technical"


CHALLENGE_PROMPT_CREATIVE = """You are a senior {role} creating a practical skill challenge.

Skill: {skill}
Level: {level}

This is a CREATIVE/VISUAL role. The challenge MUST be answerable in text only.
Frame it as one of: brief_response, decision_scenario, critique_plan, workflow_plan, or concept_pitch.

Examples:
- "You receive this client brief: [scenario]. Write your complete creative approach."
- "You are faced with [problem]. Walk through your professional decision-making process."
- "Plan your complete workflow for [realistic project]. Include tools, steps, and key decisions."
- "A client wants [result]. Write your concept pitch and creative direction."

Respond ONLY with valid JSON, no markdown:
{{
  "skill": "{skill}",
  "challenge_type": "brief_response",
  "challenge": "A clear, specific challenge (2-4 sentences). Realistic professional scenario. Answerable in text only.",
  "what_to_include": ["specific point 1", "specific point 2", "specific point 3"],
  "example_hint": "A concrete opening line or starting framework to help the user begin"
}}

Rules: feel like a real job task, specific to {level} level, completable in 15-30 min with text only."""

CHALLENGE_PROMPT_TECHNICAL = """You are a senior {role} creating a practical skill challenge.

Skill: {skill}
Level: {level}

Create a technical challenge: write code, design a system, explain a concept, or solve a problem in text.

Respond ONLY with valid JSON, no markdown:
{{
  "skill": "{skill}",
  "challenge_type": "technical",
  "challenge": "A clear, specific technical challenge (2-4 sentences). Realistic and answerable in text.",
  "what_to_include": ["specific point 1", "specific point 2", "specific point 3"],
  "example_hint": "A concrete starting point to help the user begin"
}}

Rules: feel like a real job task, specific to {level} level, completable in 15-30 min."""


REVIEW_PROMPT = """You are a senior {role} reviewing a candidate's written response to a skill challenge.

Skill: {skill}
Level: {level}
Challenge: {challenge}
User's Answer: {user_answer}

Review the answer honestly and constructively. Remember this is a TEXT-BASED response — for creative roles, evaluate the quality of their thinking, planning, and professional judgment — not whether they produced actual work.

Respond ONLY with valid JSON, no markdown:
{{
  "score": <integer 0-100>,
  "verdict": "<'excellent' if score>=80, 'good' if score>=60, 'needs_work' if below>",
  "strengths": ["specific thing they did well", "another strength"],
  "improvements": ["specific actionable improvement", "another improvement"],
  "model_answer_hint": "2-3 sentences outlining what a strong professional answer would include"
}}

Scoring guide:
- 80-100: Shows clear professional thinking, covers key points, specific and practical
- 60-79: Good understanding but missing some important considerations
- Below 60: Vague, incomplete, or shows gaps in understanding
Be honest. Don't inflate scores."""


@app.post("/generate-challenge", response_model=ChallengeResponse)
async def generate_challenge(request: ChallengeRequest):
    if not request.skill.strip():
        raise HTTPException(status_code=400, detail="Skill cannot be empty.")
    try:
        challenge_format = get_challenge_format(request.role)
        template = CHALLENGE_PROMPT_CREATIVE if challenge_format == "creative" else CHALLENGE_PROMPT_TECHNICAL
        prompt = template.format(
            role=request.role, skill=request.skill, level=request.level
        )
        raw = call_gemini(prompt)
        data = extract_json(raw)
        return ChallengeResponse(
            skill=data["skill"],
            challenge_type=data.get("challenge_type", "technical"),
            challenge=data["challenge"],
            what_to_include=data.get("what_to_include", []),
            example_hint=data.get("example_hint", "")
        )
    except json.JSONDecodeError:
        raise HTTPException(status_code=500, detail="AI returned malformed JSON. Please try again.")
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=f"AI error: {str(e)}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Unexpected error: {str(e)}")


@app.post("/review-challenge", response_model=ChallengeReview)
async def review_challenge(request: SubmitChallengeRequest):
    if not request.user_answer.strip():
        raise HTTPException(status_code=400, detail="Answer cannot be empty.")
    if len(request.user_answer) < 20:
        raise HTTPException(status_code=400, detail="Answer is too short. Please provide a detailed response.")
    try:
        prompt = REVIEW_PROMPT.format(
            role=request.role, skill=request.skill,
            level=request.level, challenge=request.challenge,
            user_answer=request.user_answer
        )
        raw = call_gemini(prompt)
        data = extract_json(raw)

        score = int(data["score"])
        verdict = "excellent" if score >= 80 else "good" if score >= 60 else "needs_work"

        return ChallengeReview(
            score=score,
            verdict=verdict,
            strengths=data.get("strengths", []),
            improvements=data.get("improvements", []),
            model_answer_hint=data.get("model_answer_hint", "")
        )
    except json.JSONDecodeError:
        raise HTTPException(status_code=500, detail="AI returned malformed JSON. Please try again.")
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=f"AI error: {str(e)}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Unexpected error: {str(e)}")


# ════════════════════════════════════════════════════════════════════════════
# FEATURE: WEEKLY SPRINT GENERATOR
# ════════════════════════════════════════════════════════════════════════════

class SprintRequest(BaseModel):
    role: str
    hours_per_week: int
    beginner: list[str]
    intermediate: list[str]
    advanced: list[str]


class SprintSkill(BaseModel):
    skill: str
    level: str
    estimated_hours: float


class Sprint(BaseModel):
    sprint_number: int
    title: str
    skills: list[SprintSkill]
    total_hours: float
    focus: str


class SprintResponse(BaseModel):
    role: str
    hours_per_week: int
    total_weeks: int
    sprints: list[Sprint]


# Sprint prompt built dynamically in route handler


@app.post("/generate-sprints", response_model=SprintResponse)
async def generate_sprints(request: SprintRequest):
    if request.hours_per_week < 1 or request.hours_per_week > 40:
        raise HTTPException(status_code=400, detail="Hours per week must be between 1 and 40.")
    try:
        h = request.hours_per_week
        all_skills = (
            [f"{s} (beginner)" for s in request.beginner] +
            [f"{s} (intermediate)" for s in request.intermediate] +
            [f"{s} (advanced)" for s in request.advanced]
        )
        skills_str = ", ".join(all_skills)
        prompt = (
            f"Create a sprint plan for {request.role}. {h}h/week. "
            f"Skills: {skills_str}. "
            f'Return ONLY JSON: {{"role":"{request.role}","hours_per_week":{h},"total_weeks":0,"sprints":['
            f'{{"sprint_number":1,"title":"title","focus":"focus","total_hours":{h},'
            f'"skills":[{{"skill":"name","level":"beginner","estimated_hours":2}}]}}'
            f"]}} Fill in ALL sprints covering ALL skills. No sprint exceeds {h}h. Return only JSON."
        )

        data = None
        for attempt in range(3):
            try:
                raw = call_gemini(prompt, max_tokens=4000)
                data = extract_json(raw)
                if "sprints" not in data or not data["sprints"]:
                    data = None
                    continue
                break
            except Exception:
                continue

        if not data or "sprints" not in data:
            raise HTTPException(status_code=500, detail="AI failed to generate sprint plan after 3 attempts. Please try again.")

        sprints = []
        for s in data["sprints"]:
            skills = [SprintSkill(
                skill=sk["skill"],
                level=sk.get("level", "beginner"),
                estimated_hours=float(sk.get("estimated_hours", 2))
            ) for sk in s["skills"]]
            sprints.append(Sprint(
                sprint_number=s["sprint_number"],
                title=s.get("title", f"Week {s['sprint_number']}"),
                skills=skills,
                total_hours=float(s.get("total_hours", h)),
                focus=s.get("focus", "")
            ))

        return SprintResponse(
            role=data.get("role", request.role),
            hours_per_week=h,
            total_weeks=len(sprints),
            sprints=sprints
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Unexpected error: {str(e)}")


# ════════════════════════════════════════════════════════════════════════════
# FEATURE: JOB MARKET DATA (Adzuna API)
# ════════════════════════════════════════════════════════════════════════════

ADZUNA_APP_ID  = os.getenv("ADZUNA_APP_ID", "")
ADZUNA_APP_KEY = os.getenv("ADZUNA_APP_KEY", "")
ADZUNA_COUNTRY = "in"  # India


class JobMarketData(BaseModel):
    role: str
    total_jobs: int
    avg_salary_min: float
    avg_salary_max: float
    avg_salary: float
    currency: str
    top_companies: list[str]
    top_locations: list[str]
    remote_count: int
    trend_label: str       # "High Demand" | "Growing" | "Stable" | "Competitive"
    trend_color: str       # green | yellow | orange
    salary_insight: str    # AI-generated one-liner about the salary
    market_insight: str    # AI-generated one-liner about the market


def fetch_adzuna_jobs(role: str) -> dict:
    """Fetch job listings from Adzuna API."""
    if not ADZUNA_APP_ID or not ADZUNA_APP_KEY:
        raise RuntimeError("Adzuna API credentials not configured. Add ADZUNA_APP_ID and ADZUNA_APP_KEY to .env")

    query = urllib.parse.quote(role)
    url = (
        f"https://api.adzuna.com/v1/api/jobs/{ADZUNA_COUNTRY}/search/1"
        f"?app_id={ADZUNA_APP_ID}&app_key={ADZUNA_APP_KEY}"
        f"&what={query}&results_per_page=50&content-type=application/json"
    )
    req = urllib.request.Request(url, headers={"User-Agent": "Upskillo/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="ignore")
        raise RuntimeError(f"Adzuna API error {e.code}: {body[:300]}")
    except Exception as e:
        raise RuntimeError(f"Failed to fetch job data: {str(e)}")


def parse_job_market(role: str, data: dict) -> dict:
    """Parse Adzuna response into clean market data."""
    results = data.get("results", [])
    total   = data.get("count", 0)

    salaries = [
        j["salary_min"] for j in results if j.get("salary_min") and j["salary_min"] > 0
    ] + [
        j["salary_max"] for j in results if j.get("salary_max") and j["salary_max"] > 0
    ]

    avg_min = round(sum(j.get("salary_min", 0) for j in results if j.get("salary_min", 0) > 0)
                    / max(len([j for j in results if j.get("salary_min", 0) > 0]), 1))
    avg_max = round(sum(j.get("salary_max", 0) for j in results if j.get("salary_max", 0) > 0)
                    / max(len([j for j in results if j.get("salary_max", 0) > 0]), 1))
    avg_salary = round((avg_min + avg_max) / 2) if avg_min and avg_max else 0

    # Top companies
    companies = {}
    for j in results:
        c = j.get("company", {}).get("display_name", "")
        if c:
            companies[c] = companies.get(c, 0) + 1
    top_companies = [k for k, _ in sorted(companies.items(), key=lambda x: -x[1])[:5]]

    # Top locations
    locations = {}
    for j in results:
        l = j.get("location", {}).get("display_name", "")
        if l:
            locations[l] = locations.get(l, 0) + 1
    top_locations = [k for k, _ in sorted(locations.items(), key=lambda x: -x[1])[:4]]

    # Remote count
    remote_count = sum(1 for j in results if "remote" in j.get("title", "").lower()
                      or "remote" in j.get("description", "").lower())

    # Trend label
    if total >= 500:
        trend_label, trend_color = "High Demand 🔥", "green"
    elif total >= 200:
        trend_label, trend_color = "Growing 📈", "yellow"
    elif total >= 50:
        trend_label, trend_color = "Stable", "yellow"
    else:
        trend_label, trend_color = "Competitive", "orange"

    return {
        "total": total,
        "avg_min": avg_min,
        "avg_max": avg_max,
        "avg_salary": avg_salary,
        "top_companies": top_companies,
        "top_locations": top_locations,
        "remote_count": remote_count,
        "trend_label": trend_label,
        "trend_color": trend_color,
    }


MARKET_INSIGHT_PROMPT = """You are a job market analyst for India. Return ONLY valid JSON, no markdown.

Role: {role}
Total active jobs: {total}
Salary data from listings: {salary_note}
Top locations: {locations}
Trend: {trend}

Based on your knowledge of the Indian job market in 2025, provide:
1. salary_insight: Realistic salary range in LPA for this role in India (e.g. "Entry-level roles start at ₹4-6 LPA, mid-level at ₹8-15 LPA, and senior roles at ₹18-30 LPA in top companies")
2. market_insight: One sentence about current demand and opportunities

Return: {{"salary_insight":"...","market_insight":"...","estimated_min_lpa":4,"estimated_max_lpa":25,"estimated_avg_lpa":12}}
estimated values should be realistic numbers in LPA (Lakhs Per Annum) for India 2025."""


@app.post("/job-market")
async def get_job_market(request: RoleRequest):
    role = request.role.strip()
    if not role:
        raise HTTPException(status_code=400, detail="Role cannot be empty.")

    try:
        # Fetch from Adzuna
        raw = fetch_adzuna_jobs(role)
        parsed = parse_job_market(role, raw)

        # Get AI insights
        salary_note = f"₹{parsed['avg_min']:,} - ₹{parsed['avg_max']:,} per year" if parsed["avg_salary"] > 0 else "not available in listings (common in India)"

        insight_prompt = MARKET_INSIGHT_PROMPT.format(
            role=role,
            total=parsed["total"],
            salary_note=salary_note,
            locations=", ".join(parsed["top_locations"]) or "Bangalore, Mumbai, Hyderabad, Delhi",
            trend=parsed["trend_label"]
        )
        try:
            insight_raw = call_gemini(insight_prompt, max_tokens=300)
            insights = extract_json(insight_raw)
        except Exception:
            insights = {
                "salary_insight": "Salary data unavailable from listings — check Glassdoor or AmbitionBox for current ranges.",
                "market_insight": f"{parsed['trend_label']} — {parsed['total']} active job listings found in India.",
                "estimated_min_lpa": 0,
                "estimated_max_lpa": 0,
                "estimated_avg_lpa": 0,
            }

        # Use AI-estimated salary if Adzuna didn't provide it
        est_min = insights.get("estimated_min_lpa", 0)
        est_max = insights.get("estimated_max_lpa", 0)
        est_avg = insights.get("estimated_avg_lpa", 0)

        final_min = parsed["avg_min"] if parsed["avg_min"] > 0 else int(est_min * 100000)
        final_max = parsed["avg_max"] if parsed["avg_max"] > 0 else int(est_max * 100000)
        final_avg = parsed["avg_salary"] if parsed["avg_salary"] > 0 else int(est_avg * 100000)

        return JobMarketData(
            role=role,
            total_jobs=parsed["total"],
            avg_salary_min=final_min,
            avg_salary_max=final_max,
            avg_salary=final_avg,
            currency="INR",
            top_companies=parsed["top_companies"],
            top_locations=parsed["top_locations"],
            remote_count=parsed["remote_count"],
            trend_label=parsed["trend_label"],
            trend_color=parsed["trend_color"],
            salary_insight=insights.get("salary_insight", ""),
            market_insight=insights.get("market_insight", "")
        )

    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Unexpected error: {str(e)}")


# ════════════════════════════════════════════════════════════════════════════
# FEATURE: SKILL GAP VISUALIZATION
# ════════════════════════════════════════════════════════════════════════════

class SkillGapRequest(BaseModel):
    role: str
    current_level: str = "beginner"
    completed_skills: list[str] = []


class SkillDimension(BaseModel):
    name: str
    user_score: int       # 0-100 based on completed skills
    expert_score: int     # 100 = industry expert standard
    gap: int              # expert - user


class SkillGapResponse(BaseModel):
    role: str
    dimensions: list[SkillDimension]
    overall_gap: int
    readiness_pct: int
    summary: str
    next_focus: str


# Skill gap prompt built dynamically


@app.post("/skill-gap", response_model=SkillGapResponse)
async def get_skill_gap(request: SkillGapRequest):
    role = request.role.strip()
    if not role:
        raise HTTPException(status_code=400, detail="Role cannot be empty.")

    try:
        skills_str = ", ".join(request.completed_skills) if request.completed_skills else "none"
        prompt = (
            f"Skill gap for {role} ({request.current_level}). Completed: {skills_str}. "
            f"Return ONLY JSON with 6 dimensions: "
            f'{{"dimensions":[{{"name":"d1","user_score":0,"expert_score":100}},'
            f'{{"name":"d2","user_score":0,"expert_score":100}},'
            f'{{"name":"d3","user_score":0,"expert_score":100}},'
            f'{{"name":"d4","user_score":0,"expert_score":100}},'
            f'{{"name":"d5","user_score":0,"expert_score":100}},'
            f'{{"name":"d6","user_score":0,"expert_score":100}}],'
            f'"summary":"2 sentences","next_focus":"top priority area"}}'
            f" Replace d1-d6 with real dimension names for {role}. Set user_score based on completed skills."
        )
        raw = call_gemini(prompt, max_tokens=600)
        data = extract_json(raw)

        dimensions = []
        total_user = 0
        for d in data["dimensions"]:
            user  = int(d["user_score"])
            expert = int(d["expert_score"])
            gap   = expert - user
            total_user += user
            dimensions.append(SkillDimension(
                name=d["name"], user_score=user,
                expert_score=expert, gap=gap
            ))

        overall_gap    = 100 - round(total_user / max(len(dimensions), 1))
        readiness_pct  = round(total_user / max(len(dimensions), 1))

        return SkillGapResponse(
            role=role,
            dimensions=dimensions,
            overall_gap=overall_gap,
            readiness_pct=readiness_pct,
            summary=data.get("summary", ""),
            next_focus=data.get("next_focus", "")
        )

    except json.JSONDecodeError:
        raise HTTPException(status_code=500, detail="AI returned malformed JSON. Please try again.")
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=f"AI error: {str(e)}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Unexpected error: {str(e)}")


# ════════════════════════════════════════════════════════════════════════════
# FEATURE: ROLE ALIGNMENT SCORE
# ════════════════════════════════════════════════════════════════════════════

class AlignmentRequest(BaseModel):
    role: str
    current_level: str = "beginner"
    goal: str = "get_a_job"
    hours_per_week: int = 5
    existing_knowledge: str = ""
    current_tools: str = ""


class AlignmentResponse(BaseModel):
    role: str
    current_alignment: int        # 0-100 current % aligned
    projected_alignment: int      # 0-100 after completing roadmap
    estimated_weeks: int          # weeks to reach projected alignment
    current_label: str            # "Just Starting" | "Some Foundation" | etc
    gap_summary: str              # one sentence on current state
    boost_summary: str            # one sentence on what roadmap will do


# Alignment prompt built dynamically in the route handler


@app.post("/alignment-score", response_model=AlignmentResponse)
async def get_alignment_score(request: AlignmentRequest):
    if not request.role.strip():
        raise HTTPException(status_code=400, detail="Role cannot be empty.")
    try:
        level_scores = {"beginner":10,"some_knowledge":28,"intermediate":50,"experienced":72}
        cur = level_scores.get(request.current_level, 10)
        proj = min(95, cur + 55 + (5 if request.goal == "get_a_job" else 0))
        weeks = max(4, round(18 / max(request.hours_per_week / 2, 1)))
        labels = {"beginner":"Just Starting","some_knowledge":"Some Foundation","intermediate":"Building Up","experienced":"Well Aligned"}
        label = labels.get(request.current_level, "Just Starting")

        prompt = (
            f"Return this JSON with the two sentences filled in. No other text.\n"
            f'{{"current_alignment":{cur},"projected_alignment":{proj},'
            f'"estimated_weeks":{weeks},"current_label":"{label}",'
            f'"gap_summary":"REPLACE: honest sentence about a {request.current_level} learning {request.role}",'
            f'"boost_summary":"REPLACE: motivating sentence about completing this roadmap"}}'
        )
        raw = call_gemini(prompt, max_tokens=300)
        data = extract_json(raw)
        return AlignmentResponse(
            role=request.role,
            current_alignment=int(data["current_alignment"]),
            projected_alignment=int(data["projected_alignment"]),
            estimated_weeks=int(data["estimated_weeks"]),
            current_label=data.get("current_label", "Getting Started"),
            gap_summary=data.get("gap_summary", ""),
            boost_summary=data.get("boost_summary", "")
        )
    except json.JSONDecodeError:
        raise HTTPException(status_code=500, detail="AI returned malformed JSON. Please try again.")
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=f"AI error: {str(e)}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Unexpected error: {str(e)}")


# ════════════════════════════════════════════════════════════════════════════
# FEATURE: PRIORITY GAPS BANNER
# ════════════════════════════════════════════════════════════════════════════

class PriorityGapsRequest(BaseModel):
    role: str
    current_level: str = "beginner"
    goal: str = "get_a_job"
    completed_skills: list[str] = []
    all_skills: list[str] = []


class PriorityGap(BaseModel):
    skill: str
    reason: str       # why this is a priority
    impact: str       # "high" | "medium"
    category: str     # e.g. "Technical", "Portfolio", "Interview"


class PriorityGapsResponse(BaseModel):
    gaps: list[PriorityGap]
    headline: str     # e.g. "3 critical gaps standing between you and your first job"


# Priority gaps prompt built dynamically


@app.post("/priority-gaps", response_model=PriorityGapsResponse)
async def get_priority_gaps(request: PriorityGapsRequest):
    if not request.role.strip():
        raise HTTPException(status_code=400, detail="Role cannot be empty.")
    try:
        completed = ", ".join(request.completed_skills[:5]) if request.completed_skills else "none"
        remaining_list = [s for s in request.all_skills if s not in request.completed_skills]
        remaining = ", ".join(remaining_list[:10]) if remaining_list else "all skills"

        prompt = (
            f"For {request.role} ({request.current_level}, goal: {request.goal}). "
            f"Done: {completed}. Remaining: {remaining}. "
            f"Pick top 3 priority skills. Return ONLY JSON: "
            f'{{"headline":"one sentence about gaps","gaps":['
            f'{{"skill":"name","reason":"why critical","impact":"high","category":"Technical"}},'
            f'{{"skill":"name","reason":"why critical","impact":"high","category":"Portfolio"}},'
            f'{{"skill":"name","reason":"why critical","impact":"medium","category":"Interview"}}]}}'
        )
        raw = call_gemini(prompt, max_tokens=400)
        data = extract_json(raw)

        gaps = [
            PriorityGap(
                skill=g["skill"],
                reason=g["reason"],
                impact=g.get("impact", "high"),
                category=g.get("category", "Technical")
            )
            for g in data["gaps"][:3]
        ]

        return PriorityGapsResponse(
            gaps=gaps,
            headline=data.get("headline", f"Top skills to focus on for {request.role}")
        )
    except json.JSONDecodeError:
        raise HTTPException(status_code=500, detail="AI returned malformed JSON. Please try again.")
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=f"AI error: {str(e)}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Unexpected error: {str(e)}")


# ════════════════════════════════════════════════════════════════════════════
# FEATURE: DAILY TASK EVALUATION
# ════════════════════════════════════════════════════════════════════════════

class TaskEvalRequest(BaseModel):
    skill: str
    role: str
    day_number: int
    task_title: str
    task_description: str
    user_response: str


class TaskEvalResponse(BaseModel):
    passed: bool
    score: int          # 0-100
    feedback: str       # one sentence feedback
    tip: str            # one sentence tip for improvement or next step


@app.post("/evaluate-task", response_model=TaskEvalResponse)
async def evaluate_task(request: TaskEvalRequest):
    if not request.user_response.strip():
        raise HTTPException(status_code=400, detail="Response cannot be empty.")
    if len(request.user_response.strip()) < 30:
        raise HTTPException(status_code=400, detail="Response too short. Please provide more detail.")

    prompt = (
        f"You are evaluating a learner's daily task completion. Return ONLY valid JSON.\n"
        f"Role: {request.role} | Skill: {request.skill} | Day {request.day_number}\n"
        f"Task: {request.task_title} - {request.task_description}\n"
        f"User response: {request.user_response}\n"
        f'Return: {{"passed":true/false,"score":0-100,"feedback":"one sentence on quality","tip":"one sentence next step"}}'
        f"\npassed=true if score>=60 and response shows genuine engagement with the task."
    )

    try:
        raw = call_gemini(prompt, max_tokens=200)
        data = extract_json(raw)
        score = int(data.get("score", 0))
        return TaskEvalResponse(
            passed=bool(data.get("passed", score >= 60)),
            score=score,
            feedback=data.get("feedback", ""),
            tip=data.get("tip", "")
        )
    except json.JSONDecodeError:
        raise HTTPException(status_code=500, detail="AI returned malformed JSON. Please try again.")
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=f"AI error: {str(e)}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Unexpected error: {str(e)}")
