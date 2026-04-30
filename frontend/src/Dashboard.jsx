/**
 * UPSKILLO — DAILY EXECUTION DASHBOARD
 * Aesthetic: Terminal Dojo — dark, focused, military precision
 * Fonts: IBM Plex Mono (monospace utility) + Clash Display (bold headers)
 * Philosophy: One screen. One task. One outcome.
 */

import React, { useState, useEffect, useRef, useCallback } from "react";

const API_BASE = import.meta.env?.VITE_API_URL || "http://localhost:8000";

async function apiFetch(path, body) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    throw new Error(d.detail || `Error ${res.status}`);
  }
  return res.json();
}

// ─── DEMO DATA (replace with real props/context in production) ────────────────
const DEMO_STATE = {
  role: "Backend Developer",
  currentSkill: "RESTful API Design with Express.js",
  currentSkillIndex: 4,
  totalSkills: 18,
  currentDay: 2,
  totalDays: 5,
  streak: 7,
  overallPct: 22,
  completedSkills: 4,
  level: "beginner",
  task: {
    title: "Design a RESTful endpoint structure",
    description:
      "Design the complete endpoint structure for a task management API. Define routes, HTTP methods, request/response shapes, and status codes for all CRUD operations.",
    steps: [
      "List all resources your API will expose (users, tasks, comments)",
      "Define the HTTP method and path for each operation",
      "Specify request body shape and required fields",
      "Define response structure and relevant HTTP status codes",
      "Consider error cases and how they should be communicated",
    ],
    resources: [
      { label: "REST API Best Practices — MDN", url: "#" },
      { label: "HTTP Status Codes Reference", url: "#" },
    ],
  },
  nextTask: {
    day: 3,
    title: "Implement middleware and error handling",
  },
};

// ─── SCORE RING ───────────────────────────────────────────────────────────────
function ScoreRing({ score }) {
  const r = 36;
  const circ = 2 * Math.PI * r;
  const color =
    score >= 80 ? "#00ff88" : score >= 60 ? "#f5c542" : "#ff6b35";
  return (
    <div className="score-ring-wrap">
      <svg width="88" height="88" viewBox="0 0 88 88">
        <circle cx="44" cy="44" r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="6" />
        <circle
          cx="44" cy="44" r={r} fill="none"
          stroke={color} strokeWidth="6" strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - score / 100)}
          transform="rotate(-90 44 44)"
          style={{ transition: "stroke-dashoffset 1s cubic-bezier(.4,0,.2,1)" }}
        />
      </svg>
      <div className="score-ring-inner">
        <span className="score-num" style={{ color }}>{score}</span>
      </div>
    </div>
  );
}

// ─── SKIP MODAL ───────────────────────────────────────────────────────────────
function SkipModal({ role, skill, onClose, onSkipApproved }) {
  const [step, setStep] = useState("intro"); // intro | question | evaluating | result
  const [question, setQuestion] = useState(null);
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState(null);
  const PASS_THRESHOLD = 70;

  const loadQuestion = async () => {
    setStep("loading");
    try {
      const data = await apiFetch("/generate-challenge", {
        skill, role, level: "beginner",
      });
      setQuestion(data);
      setStep("question");
    } catch {
      setStep("error");
    }
  };

  const submitAnswer = async () => {
    if (answer.trim().length < 30) return;
    setStep("evaluating");
    try {
      const data = await apiFetch("/review-challenge", {
        skill, role, level: "beginner",
        challenge: question.challenge,
        user_answer: answer,
      });
      setResult(data);
      setStep("result");
    } catch {
      setStep("error");
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="skip-modal" onClick={(e) => e.stopPropagation()}>
        <button className="modal-x" onClick={onClose}>✕</button>

        {step === "intro" && (
          <div className="skip-intro">
            <div className="skip-icon">⚡</div>
            <h2 className="skip-title">Prove you know it</h2>
            <p className="skip-body">
              Before skipping <strong>{skill}</strong>, answer one quick
              question. Score {PASS_THRESHOLD}+ and this skill unlocks
              automatically.
            </p>
            <div className="skip-actions">
              <button className="btn-primary" onClick={loadQuestion}>
                Take the test
              </button>
              <button className="btn-ghost" onClick={onClose}>
                Keep studying
              </button>
            </div>
          </div>
        )}

        {step === "loading" && (
          <div className="skip-loading">
            <div className="terminal-dots">
              <span /><span /><span />
            </div>
            <p>Generating question…</p>
          </div>
        )}

        {step === "question" && question && (
          <div className="skip-question">
            <p className="skip-q-label">// KNOWLEDGE CHECK</p>
            <p className="skip-q-text">{question.challenge}</p>
            <textarea
              className="skip-textarea"
              placeholder="Write your answer here…"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              rows={6}
            />
            <div className="skip-q-footer">
              <span className="char-hint" style={{
                color: answer.length < 30 ? "rgba(255,255,255,0.3)" : "#00ff88"
              }}>
                {answer.length} chars {answer.length < 30 ? "(min 30)" : "✓"}
              </span>
              <button
                className="btn-primary"
                onClick={submitAnswer}
                disabled={answer.trim().length < 30}
              >
                Submit answer
              </button>
            </div>
          </div>
        )}

        {step === "evaluating" && (
          <div className="skip-loading">
            <div className="terminal-dots"><span /><span /><span /></div>
            <p>Evaluating response…</p>
          </div>
        )}

        {step === "result" && result && (
          <div className="skip-result">
            <ScoreRing score={result.score} />
            <div className="skip-verdict">
              {result.score >= PASS_THRESHOLD ? (
                <>
                  <p className="verdict-pass">Skill unlocked ✓</p>
                  <p className="verdict-sub">
                    Score {result.score}/100 — you clearly know this.
                  </p>
                  <button className="btn-primary" onClick={onSkipApproved}>
                    Continue to next skill →
                  </button>
                </>
              ) : (
                <>
                  <p className="verdict-fail">Keep going</p>
                  <p className="verdict-sub">
                    Score {result.score}/100 — a few more gaps to close.
                  </p>
                  {result.improvements?.[0] && (
                    <p className="verdict-tip">Focus: {result.improvements[0]}</p>
                  )}
                  <button className="btn-primary" onClick={onClose}>
                    Back to studying
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {step === "error" && (
          <div className="skip-loading">
            <p style={{ color: "#ff6b35" }}>Something went wrong. Try again.</p>
            <button className="btn-ghost" onClick={onClose}>Close</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── FEEDBACK PANEL ───────────────────────────────────────────────────────────
function FeedbackPanel({ result, onContinue }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => { setTimeout(() => setVisible(true), 50); }, []);

  const passed = result.score >= 60;
  const color = result.score >= 80 ? "#00ff88" : result.score >= 60 ? "#f5c542" : "#ff6b35";

  return (
    <div className={`feedback-panel ${visible ? "feedback-visible" : ""}`}>
      {/* Score header */}
      <div className="feedback-header">
        <ScoreRing score={result.score} />
        <div className="feedback-verdict">
          <p className="feedback-verdict-label" style={{ color }}>
            {result.score >= 80 ? "Excellent work" : result.score >= 60 ? "Good progress" : "Keep going"}
          </p>
          <p className="feedback-verdict-sub">
            {passed ? "Day complete. Next day unlocked." : "Review the feedback and try again."}
          </p>
        </div>
      </div>

      {/* Strengths */}
      {result.strengths?.length > 0 && (
        <div className="feedback-section">
          <p className="feedback-section-label" style={{ color: "#00ff88" }}>
            // WHAT YOU GOT RIGHT
          </p>
          {result.strengths.map((s, i) => (
            <div key={i} className="feedback-item feedback-strength">
              <span className="feedback-dot" style={{ background: "#00ff88" }} />
              {s}
            </div>
          ))}
        </div>
      )}

      {/* Improvements */}
      {result.improvements?.length > 0 && (
        <div className="feedback-section">
          <p className="feedback-section-label" style={{ color: "#f5c542" }}>
            // WHAT TO IMPROVE
          </p>
          {result.improvements.map((s, i) => (
            <div key={i} className="feedback-item feedback-improve">
              <span className="feedback-dot" style={{ background: "#f5c542" }} />
              {s}
            </div>
          ))}
        </div>
      )}

      {/* Model answer */}
      {result.model_answer_hint && (
        <div className="feedback-section">
          <p className="feedback-section-label" style={{ color: "rgba(255,255,255,0.4)" }}>
            // IDEAL APPROACH
          </p>
          <div className="feedback-ideal">
            {result.model_answer_hint}
          </div>
        </div>
      )}

      <button className="btn-primary btn-full" onClick={onContinue}>
        {passed ? "Continue to Day " + (result.nextDay || "→") : "Try again"}
      </button>
    </div>
  );
}

// ─── MAIN DASHBOARD ───────────────────────────────────────────────────────────
export default function Dashboard({ state = DEMO_STATE }) {
  const [answer, setAnswer] = useState("");
  const [draft, setDraft] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [showSkipModal, setShowSkipModal] = useState(false);
  const [charCount, setCharCount] = useState(0);
  const [saved, setSaved] = useState(false);
  const textareaRef = useRef(null);

  const {
    role, currentSkill, currentSkillIndex, totalSkills,
    currentDay, totalDays, streak, overallPct,
    completedSkills, task, nextTask, level,
  } = state;

  // Load draft from localStorage
  useEffect(() => {
    const key = `draft_${currentSkill}_day${currentDay}`;
    const saved = localStorage.getItem(key);
    if (saved) { setAnswer(saved); setCharCount(saved.length); }
  }, [currentSkill, currentDay]);

  // Auto-save draft
  useEffect(() => {
    if (!answer) return;
    const key = `draft_${currentSkill}_day${currentDay}`;
    const timer = setTimeout(() => {
      localStorage.setItem(key, answer);
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    }, 800);
    return () => clearTimeout(timer);
  }, [answer]);

  const handleChange = (e) => {
    setAnswer(e.target.value);
    setCharCount(e.target.value.length);
  };

  const handleSubmit = async () => {
    if (answer.trim().length < 30) return;
    setSubmitting(true);
    try {
      const result = await apiFetch("/evaluate-task", {
        skill: currentSkill,
        role,
        day_number: currentDay,
        task_title: task.title,
        task_description: task.description,
        user_response: answer,
      });
      setFeedback({ ...result, nextDay: currentDay + 1 });
    } catch (e) {
      setFeedback({
        score: 0,
        strengths: [],
        improvements: [e.message],
        model_answer_hint: "Could not evaluate. Please try again.",
        passed: false,
        nextDay: currentDay,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const progressBarWidth = `${(currentSkillIndex / totalSkills) * 100}%`;
  const dayProgress = `${((currentDay - 1) / totalDays) * 100}%`;
  const minChars = 30;
  const ready = charCount >= minChars;

  return (
    <>
      <style>{STYLES}</style>

      <div className="db-root">
        {/* ── AMBIENT BACKGROUND ─────────────────────────────── */}
        <div className="db-grid" />
        <div className="db-glow" />

        {/* ── HEADER ─────────────────────────────────────────── */}
        <header className="db-header">
          <div className="db-header-left">
            <span className="db-logo">U/</span>
            <div className="db-breadcrumb">
              <span className="db-role">{role}</span>
              <span className="db-sep">/</span>
              <span className="db-skill-name">{currentSkill}</span>
            </div>
          </div>

          <div className="db-header-right">
            {/* Streak */}
            <div className="db-streak" title={`${streak} day streak`}>
              <div className="streak-flame">🔥</div>
              <span className="streak-num">{streak}</span>
            </div>

            {/* Day progress */}
            <div className="db-day-pill">
              <span className="day-label">Day</span>
              <span className="day-num">{currentDay}</span>
              <span className="day-of">of {totalDays}</span>
              <div className="day-track">
                {Array.from({ length: totalDays }).map((_, i) => (
                  <div
                    key={i}
                    className={`day-dot ${i < currentDay - 1 ? "day-done" : i === currentDay - 1 ? "day-active" : "day-todo"}`}
                  />
                ))}
              </div>
            </div>

            {/* Overall % */}
            <div className="db-overall">
              <div className="overall-track">
                <div className="overall-fill" style={{ width: progressBarWidth }} />
              </div>
              <span className="overall-pct">{overallPct}%</span>
            </div>
          </div>
        </header>

        {/* ── MAIN CONTENT ───────────────────────────────────── */}
        <main className="db-main">

          {!feedback ? (
            <>
              {/* ── TODAY'S TASK ─────────────────────────────── */}
              <section className="task-section">
                <div className="task-meta">
                  <span className="task-day-badge">DAY {currentDay} TASK</span>
                  <span className="task-skill-badge">{currentSkill}</span>
                </div>

                <h1 className="task-title">{task.title}</h1>
                <p className="task-desc">{task.description}</p>

                {/* Steps */}
                <div className="task-steps">
                  <p className="steps-label">// WHAT TO DO</p>
                  {task.steps.map((step, i) => (
                    <div key={i} className="step-item">
                      <span className="step-num">0{i + 1}</span>
                      <span className="step-text">{step}</span>
                    </div>
                  ))}
                </div>

                {/* Resources */}
                {task.resources?.length > 0 && (
                  <div className="task-resources">
                    <p className="resources-label">// REFERENCES</p>
                    {task.resources.map((r, i) => (
                      <a key={i} href={r.url} className="resource-link" target="_blank" rel="noreferrer">
                        ↗ {r.label}
                      </a>
                    ))}
                  </div>
                )}
              </section>

              {/* ── INPUT ────────────────────────────────────── */}
              <section className="input-section">
                <div className="input-header">
                  <p className="input-label">// YOUR RESPONSE</p>
                  <span className={`save-indicator ${saved ? "save-visible" : ""}`}>
                    ↑ draft saved
                  </span>
                </div>

                <div className="textarea-wrap">
                  <textarea
                    ref={textareaRef}
                    className="db-textarea"
                    placeholder={`Describe your solution, design decisions, or code approach…\n\nBe specific — the AI evaluates depth, not length.`}
                    value={answer}
                    onChange={handleChange}
                    disabled={submitting}
                  />
                  <div className="textarea-footer">
                    <span className="char-counter" style={{
                      color: ready ? "#00ff88" : "rgba(255,255,255,0.25)"
                    }}>
                      {charCount} {!ready && `/ ${minChars} min`}
                      {ready && "✓ ready to submit"}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="action-row">
                  <button
                    className={`btn-submit ${ready && !submitting ? "btn-submit-ready" : ""}`}
                    onClick={handleSubmit}
                    disabled={!ready || submitting}
                  >
                    {submitting ? (
                      <span className="submit-loading">
                        <span className="terminal-dots"><span /><span /><span /></span>
                        Evaluating
                      </span>
                    ) : (
                      "Submit for evaluation →"
                    )}
                  </button>

                  <div className="secondary-actions">
                    <button className="btn-roadmap">View Roadmap</button>
                    <button
                      className="btn-skip"
                      onClick={() => setShowSkipModal(true)}
                    >
                      Skip skill
                    </button>
                  </div>
                </div>
              </section>
            </>
          ) : (
            /* ── FEEDBACK ──────────────────────────────────── */
            <FeedbackPanel
              result={feedback}
              onContinue={() => {
                setFeedback(null);
                setAnswer("");
                setCharCount(0);
              }}
            />
          )}

          {/* ── MOTIVATION STRIP ───────────────────────────── */}
          <div className="motivation-strip">
            <span className="motivation-item">
              <span className="motivation-num">{completedSkills}</span> skills done
            </span>
            <span className="motivation-divider">·</span>
            <span className="motivation-item">
              <span className="motivation-num">{overallPct}%</span> toward job-ready
            </span>
            <span className="motivation-divider">·</span>
            <span className="motivation-item">
              <span className="motivation-num">{totalSkills - completedSkills}</span> skills remaining
            </span>
          </div>

          {/* ── NEXT TASK PREVIEW ──────────────────────────── */}
          {nextTask && (
            <div className="next-preview">
              <span className="next-label">NEXT UP</span>
              <span className="next-arrow">—</span>
              <span className="next-day">Day {nextTask.day}</span>
              <span className="next-title">{nextTask.title}</span>
            </div>
          )}
        </main>
      </div>

      {/* ── SKIP MODAL ─────────────────────────────────────── */}
      {showSkipModal && (
        <SkipModal
          role={role}
          skill={currentSkill}
          onClose={() => setShowSkipModal(false)}
          onSkipApproved={() => {
            setShowSkipModal(false);
            // TODO: trigger skill skip in parent
          }}
        />
      )}
    </>
  );
}

// ─── STYLES ───────────────────────────────────────────────────────────────────
const STYLES = `
@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@300;400;500&family=Syne:wght@600;700;800&display=swap');

*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

.db-root {
  min-height: 100vh;
  background: #060810;
  color: #d4dbe8;
  font-family: 'IBM Plex Mono', monospace;
  position: relative;
  overflow-x: hidden;
}

/* Grid bg */
.db-grid {
  position: fixed; inset: 0; z-index: 0; pointer-events: none;
  background-image:
    linear-gradient(rgba(0,255,136,0.03) 1px, transparent 1px),
    linear-gradient(90deg, rgba(0,255,136,0.03) 1px, transparent 1px);
  background-size: 32px 32px;
}
.db-glow {
  position: fixed; top: -160px; left: 50%; transform: translateX(-50%);
  width: 600px; height: 400px; pointer-events: none; z-index: 0;
  background: radial-gradient(ellipse, rgba(0,255,136,0.06) 0%, transparent 70%);
}

/* ── HEADER ── */
.db-header {
  position: relative; z-index: 10;
  display: flex; align-items: center; justify-content: space-between;
  padding: 16px 32px;
  border-bottom: 1px solid rgba(255,255,255,0.06);
  background: rgba(6,8,16,0.9);
  backdrop-filter: blur(12px);
  gap: 16px; flex-wrap: wrap;
}

.db-header-left { display: flex; align-items: center; gap: 12px; min-width: 0; }
.db-logo {
  font-family: 'Syne', sans-serif;
  font-size: 18px; font-weight: 800;
  color: #00ff88; flex-shrink: 0;
  letter-spacing: -1px;
}
.db-breadcrumb {
  display: flex; align-items: center; gap: 6px;
  font-size: 11px; color: rgba(255,255,255,0.35);
  overflow: hidden;
}
.db-role { color: rgba(255,255,255,0.5); flex-shrink: 0; }
.db-sep { color: rgba(255,255,255,0.2); }
.db-skill-name {
  color: rgba(255,255,255,0.7);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}

.db-header-right { display: flex; align-items: center; gap: 20px; flex-shrink: 0; }

/* Streak */
.db-streak {
  display: flex; align-items: center; gap: 5px;
  padding: 5px 10px;
  border: 1px solid rgba(255,107,53,0.2);
  border-radius: 6px;
  background: rgba(255,107,53,0.06);
}
.streak-flame { font-size: 13px; }
.streak-num { font-size: 13px; font-weight: 500; color: #ff6b35; }

/* Day pill */
.db-day-pill {
  display: flex; align-items: center; gap: 6px;
  font-size: 12px;
}
.day-label { color: rgba(255,255,255,0.3); }
.day-num { font-weight: 500; color: #fff; font-size: 14px; }
.day-of { color: rgba(255,255,255,0.3); }
.day-track { display: flex; gap: 4px; margin-left: 4px; }
.day-dot {
  width: 6px; height: 6px; border-radius: 50%;
  transition: all 0.3s ease;
}
.day-done { background: #00ff88; }
.day-active { background: #f5c542; box-shadow: 0 0 6px #f5c54280; }
.day-todo { background: rgba(255,255,255,0.1); }

/* Overall progress */
.db-overall { display: flex; align-items: center; gap: 8px; }
.overall-track {
  width: 80px; height: 3px;
  background: rgba(255,255,255,0.08);
  border-radius: 100px; overflow: hidden;
}
.overall-fill {
  height: 100%; background: #00ff88;
  border-radius: 100px;
  transition: width 0.6s ease;
}
.overall-pct { font-size: 12px; color: #00ff88; font-weight: 500; }

/* ── MAIN ── */
.db-main {
  position: relative; z-index: 1;
  max-width: 780px; margin: 0 auto;
  padding: 48px 32px 80px;
  display: flex; flex-direction: column; gap: 40px;
}

/* ── TASK SECTION ── */
.task-section { display: flex; flex-direction: column; gap: 20px; }

.task-meta { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.task-day-badge {
  font-size: 10px; font-weight: 500; letter-spacing: 2px;
  color: #00ff88;
  border: 1px solid rgba(0,255,136,0.2);
  border-radius: 4px; padding: 3px 8px;
  background: rgba(0,255,136,0.05);
}
.task-skill-badge {
  font-size: 10px; color: rgba(255,255,255,0.3);
  letter-spacing: 0.5px;
}

.task-title {
  font-family: 'Syne', sans-serif;
  font-size: clamp(22px, 4vw, 32px);
  font-weight: 800; letter-spacing: -0.5px;
  color: #fff; line-height: 1.15;
}
.task-desc {
  font-size: 14px; color: rgba(255,255,255,0.5);
  line-height: 1.7; max-width: 640px;
}

/* Steps */
.task-steps { display: flex; flex-direction: column; gap: 10px; }
.steps-label {
  font-size: 10px; letter-spacing: 2px;
  color: rgba(255,255,255,0.2); margin-bottom: 4px;
}
.step-item {
  display: flex; align-items: flex-start; gap: 14px;
  padding: 12px 16px;
  background: rgba(255,255,255,0.02);
  border: 1px solid rgba(255,255,255,0.05);
  border-left: 2px solid rgba(0,255,136,0.2);
  border-radius: 0 6px 6px 0;
  animation: stepIn 0.4s ease both;
}
.step-item:nth-child(2) { animation-delay: 0.05s; }
.step-item:nth-child(3) { animation-delay: 0.1s; }
.step-item:nth-child(4) { animation-delay: 0.15s; }
.step-item:nth-child(5) { animation-delay: 0.2s; }
.step-num {
  font-size: 11px; color: #00ff88; flex-shrink: 0;
  margin-top: 1px; font-weight: 500;
}
.step-text { font-size: 13px; color: rgba(255,255,255,0.6); line-height: 1.6; }

/* Resources */
.task-resources { display: flex; flex-direction: column; gap: 6px; }
.resources-label {
  font-size: 10px; letter-spacing: 2px;
  color: rgba(255,255,255,0.2); margin-bottom: 4px;
}
.resource-link {
  font-size: 12px; color: rgba(0,255,136,0.6);
  text-decoration: none; transition: color 0.15s;
}
.resource-link:hover { color: #00ff88; }

/* ── INPUT SECTION ── */
.input-section { display: flex; flex-direction: column; gap: 14px; }

.input-header { display: flex; align-items: center; justify-content: space-between; }
.input-label { font-size: 10px; letter-spacing: 2px; color: rgba(255,255,255,0.2); }
.save-indicator {
  font-size: 11px; color: rgba(0,255,136,0.5);
  opacity: 0; transition: opacity 0.3s;
}
.save-visible { opacity: 1; }

.textarea-wrap {
  position: relative;
  background: rgba(255,255,255,0.02);
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 8px; overflow: hidden;
  transition: border-color 0.2s;
}
.textarea-wrap:focus-within { border-color: rgba(0,255,136,0.25); }

.db-textarea {
  width: 100%; min-height: 180px;
  background: transparent; border: none; outline: none;
  padding: 18px 20px 8px;
  color: rgba(255,255,255,0.85);
  font-family: 'IBM Plex Mono', monospace;
  font-size: 13px; line-height: 1.7;
  resize: vertical;
}
.db-textarea::placeholder { color: rgba(255,255,255,0.15); }
.db-textarea:disabled { opacity: 0.5; cursor: not-allowed; }

.textarea-footer {
  padding: 8px 20px 12px;
  display: flex; justify-content: flex-end;
  border-top: 1px solid rgba(255,255,255,0.04);
}
.char-counter { font-size: 11px; transition: color 0.2s; }

/* Action row */
.action-row {
  display: flex; align-items: center;
  justify-content: space-between; flex-wrap: wrap; gap: 12px;
}

.btn-submit {
  padding: 13px 28px;
  background: rgba(0,255,136,0.08);
  border: 1px solid rgba(0,255,136,0.15);
  border-radius: 6px;
  color: rgba(0,255,136,0.4);
  font-family: 'IBM Plex Mono', monospace;
  font-size: 13px; cursor: not-allowed;
  transition: all 0.2s;
}
.btn-submit-ready {
  background: #00ff88;
  border-color: #00ff88;
  color: #000; cursor: pointer;
  font-weight: 500;
}
.btn-submit-ready:hover { opacity: 0.88; transform: translateY(-1px); }
.btn-submit-ready:active { transform: translateY(0); }

.submit-loading {
  display: flex; align-items: center; gap: 8px;
}

.secondary-actions { display: flex; align-items: center; gap: 12px; }

.btn-roadmap {
  padding: 10px 16px; background: transparent;
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 6px; color: rgba(255,255,255,0.35);
  font-family: 'IBM Plex Mono', monospace; font-size: 12px;
  cursor: pointer; transition: all 0.15s;
}
.btn-roadmap:hover { border-color: rgba(255,255,255,0.2); color: rgba(255,255,255,0.6); }

.btn-skip {
  background: none; border: none;
  color: rgba(255,255,255,0.2);
  font-family: 'IBM Plex Mono', monospace; font-size: 11px;
  cursor: pointer; transition: color 0.15s;
  text-decoration: underline; text-underline-offset: 3px;
}
.btn-skip:hover { color: rgba(255,107,53,0.6); }

/* ── MOTIVATION STRIP ── */
.motivation-strip {
  display: flex; align-items: center; gap: 14px;
  flex-wrap: wrap;
  font-size: 11px; color: rgba(255,255,255,0.2);
  letter-spacing: 0.5px;
  padding: 12px 16px;
  border: 1px solid rgba(255,255,255,0.04);
  border-radius: 6px;
  background: rgba(255,255,255,0.01);
}
.motivation-num { color: rgba(255,255,255,0.5); font-weight: 500; }
.motivation-divider { color: rgba(255,255,255,0.1); }

/* ── NEXT PREVIEW ── */
.next-preview {
  display: flex; align-items: center; gap: 10px;
  padding: 14px 18px;
  border: 1px solid rgba(255,255,255,0.04);
  border-left: 2px solid rgba(245,197,66,0.3);
  border-radius: 0 6px 6px 0;
  background: rgba(245,197,66,0.02);
  font-size: 12px;
}
.next-label { color: rgba(245,197,66,0.5); font-size: 10px; letter-spacing: 1.5px; }
.next-arrow { color: rgba(255,255,255,0.15); }
.next-day { color: rgba(245,197,66,0.6); }
.next-title { color: rgba(255,255,255,0.45); }

/* ── FEEDBACK PANEL ── */
.feedback-panel {
  display: flex; flex-direction: column; gap: 24px;
  opacity: 0; transform: translateY(12px);
  transition: opacity 0.5s ease, transform 0.5s ease;
}
.feedback-visible { opacity: 1; transform: translateY(0); }

.feedback-header { display: flex; align-items: center; gap: 20px; }
.score-ring-wrap {
  position: relative; width: 88px; height: 88px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
}
.score-ring-wrap svg { position: absolute; top: 0; left: 0; }
.score-ring-inner { position: relative; z-index: 1; text-align: center; }
.score-num {
  font-family: 'Syne', sans-serif;
  font-size: 26px; font-weight: 800; line-height: 1;
}

.feedback-verdict { flex: 1; }
.feedback-verdict-label {
  font-family: 'Syne', sans-serif;
  font-size: 20px; font-weight: 700; margin-bottom: 4px;
}
.feedback-verdict-sub { font-size: 12px; color: rgba(255,255,255,0.35); }

.feedback-section { display: flex; flex-direction: column; gap: 8px; }
.feedback-section-label {
  font-size: 10px; letter-spacing: 2px; font-weight: 500;
}
.feedback-item {
  display: flex; align-items: flex-start; gap: 10px;
  padding: 10px 14px; border-radius: 4px;
  font-size: 13px; line-height: 1.6;
}
.feedback-strength {
  background: rgba(0,255,136,0.04);
  border-left: 2px solid rgba(0,255,136,0.3);
  color: rgba(255,255,255,0.6);
}
.feedback-improve {
  background: rgba(245,197,66,0.04);
  border-left: 2px solid rgba(245,197,66,0.3);
  color: rgba(255,255,255,0.6);
}
.feedback-dot { width: 5px; height: 5px; border-radius: 50%; flex-shrink: 0; margin-top: 6px; }
.feedback-ideal {
  padding: 14px 16px;
  background: rgba(255,255,255,0.03);
  border: 1px solid rgba(255,255,255,0.06);
  border-radius: 6px;
  font-size: 13px; color: rgba(255,255,255,0.4);
  line-height: 1.7; font-style: italic;
}

/* ── SKIP MODAL ── */
.modal-backdrop {
  position: fixed; inset: 0; z-index: 100;
  background: rgba(0,0,0,0.8);
  backdrop-filter: blur(6px);
  display: flex; align-items: center; justify-content: center;
  padding: 24px;
}
.skip-modal {
  background: #0c0f1a;
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 12px;
  padding: 32px; width: 100%; max-width: 520px;
  position: relative;
  animation: modalIn 0.3s ease;
}
.modal-x {
  position: absolute; top: 16px; right: 16px;
  background: none; border: none;
  color: rgba(255,255,255,0.3); font-size: 14px;
  cursor: pointer; transition: color 0.15s;
}
.modal-x:hover { color: rgba(255,255,255,0.7); }

.skip-intro { display: flex; flex-direction: column; gap: 16px; }
.skip-icon { font-size: 32px; }
.skip-title {
  font-family: 'Syne', sans-serif;
  font-size: 22px; font-weight: 800; color: #fff;
}
.skip-body { font-size: 13px; color: rgba(255,255,255,0.45); line-height: 1.6; }
.skip-body strong { color: rgba(255,255,255,0.7); }

.skip-actions { display: flex; gap: 10px; }
.btn-primary {
  padding: 11px 22px;
  background: #00ff88; color: #000;
  border: none; border-radius: 6px;
  font-family: 'IBM Plex Mono', monospace;
  font-size: 13px; font-weight: 500;
  cursor: pointer; transition: opacity 0.15s;
  display: flex; align-items: center; gap: 6px;
}
.btn-primary:hover:not(:disabled) { opacity: 0.85; }
.btn-primary:disabled { opacity: 0.35; cursor: not-allowed; }
.btn-full { width: 100%; justify-content: center; margin-top: 8px; }

.btn-ghost {
  padding: 11px 18px; background: transparent;
  border: 1px solid rgba(255,255,255,0.1); border-radius: 6px;
  color: rgba(255,255,255,0.4);
  font-family: 'IBM Plex Mono', monospace; font-size: 13px;
  cursor: pointer; transition: all 0.15s;
}
.btn-ghost:hover { border-color: rgba(255,255,255,0.2); color: rgba(255,255,255,0.6); }

.skip-loading {
  display: flex; flex-direction: column;
  align-items: center; gap: 16px; padding: 24px 0;
  font-size: 13px; color: rgba(255,255,255,0.35);
}

.skip-q-label { font-size: 10px; letter-spacing: 2px; color: rgba(255,255,255,0.2); }
.skip-q-text {
  font-size: 14px; color: rgba(255,255,255,0.7);
  line-height: 1.6; padding: 14px 0;
}
.skip-textarea {
  width: 100%; background: rgba(255,255,255,0.03);
  border: 1px solid rgba(255,255,255,0.08); border-radius: 6px;
  padding: 14px; color: rgba(255,255,255,0.8);
  font-family: 'IBM Plex Mono', monospace; font-size: 13px;
  line-height: 1.6; resize: vertical; outline: none;
}
.skip-textarea:focus { border-color: rgba(0,255,136,0.25); }
.skip-q-footer {
  display: flex; justify-content: space-between;
  align-items: center; margin-top: 10px;
}
.char-hint { font-size: 11px; }

.skip-question { display: flex; flex-direction: column; gap: 8px; }
.skip-result {
  display: flex; flex-direction: column;
  align-items: center; gap: 16px; padding: 8px 0;
}
.skip-verdict { text-align: center; display: flex; flex-direction: column; gap: 8px; align-items: center; }
.verdict-pass {
  font-family: 'Syne', sans-serif;
  font-size: 18px; font-weight: 700; color: #00ff88;
}
.verdict-fail {
  font-family: 'Syne', sans-serif;
  font-size: 18px; font-weight: 700; color: #f5c542;
}
.verdict-sub { font-size: 13px; color: rgba(255,255,255,0.4); }
.verdict-tip {
  font-size: 12px; color: rgba(245,197,66,0.6);
  padding: 8px 14px;
  background: rgba(245,197,66,0.05);
  border-radius: 4px;
  max-width: 340px; text-align: center;
}

/* ── TERMINAL DOTS ── */
.terminal-dots { display: flex; gap: 5px; }
.terminal-dots span {
  width: 6px; height: 6px;
  background: #00ff88; border-radius: 50%;
  animation: tdot 1s ease-in-out infinite;
}
.terminal-dots span:nth-child(2) { animation-delay: 0.2s; }
.terminal-dots span:nth-child(3) { animation-delay: 0.4s; }

/* ── ANIMATIONS ── */
@keyframes stepIn {
  from { opacity: 0; transform: translateX(-8px); }
  to   { opacity: 1; transform: translateX(0); }
}
@keyframes modalIn {
  from { opacity: 0; transform: translateY(16px) scale(0.97); }
  to   { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes tdot {
  0%, 100% { opacity: 0.3; transform: translateY(0); }
  50%       { opacity: 1;   transform: translateY(-4px); }
}

/* ── RESPONSIVE ── */
@media (max-width: 600px) {
  .db-header { padding: 12px 16px; }
  .db-main   { padding: 28px 16px 60px; }
  .db-breadcrumb { display: none; }
  .action-row { flex-direction: column; align-items: stretch; }
  .btn-submit { text-align: center; }
  .secondary-actions { justify-content: center; }
}
`;
