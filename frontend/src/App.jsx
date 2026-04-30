import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  BarChart2, Target, Calendar, Search, RotateCcw, BookOpen,
  LogOut, ChevronDown, Flame, Trophy, Zap, ArrowRight,
  CheckCircle, Circle, ChevronRight, Briefcase, Map,
  Unlock, Lock, Play, X, ArrowLeft, Clock, TrendingUp
} from "lucide-react";
import { signInWithPopup, signInWithRedirect, getRedirectResult, signOut, onAuthStateChanged } from "firebase/auth";
import { doc, setDoc, getDoc, collection, getDocs, deleteDoc } from "firebase/firestore";
import { auth, provider, db } from "./firebase";
import "./App.css";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

const LEVEL_CONFIG = {
  beginner:     { label: "Beginner",     icon: "◎", color: "var(--green)",  description: "Foundation skills to get started" },
  intermediate: { label: "Intermediate", icon: "◈", color: "var(--yellow)", description: "Build real-world competency" },
  advanced:     { label: "Advanced",     icon: "◆", color: "var(--orange)", description: "Industry-ready expertise" },
};

const EXAMPLE_ROLES = [
  "Backend Developer","UX Designer","Data Scientist","Product Manager",
  "DevOps Engineer","Marketing Analyst","Cybersecurity Analyst","Mobile App Developer",
];

async function apiFetch(path, body) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.detail || `Server error (${res.status})`); }
  return res.json();
}
// ── Custom Cursor ─────────────────────────────────────────────────────────────
function CustomCursor() {
  const dotRef  = useRef(null);
  const ringRef = useRef(null);

  useEffect(() => {
    const dot  = dotRef.current;
    const ring = ringRef.current;
    if (!dot || !ring) return;

    let mouseX = 0, mouseY = 0;
    let ringX = 0, ringY = 0;
    let raf;

    const onMove = (e) => {
      mouseX = e.clientX; mouseY = e.clientY;
      dot.style.left = mouseX + "px";
      dot.style.top  = mouseY + "px";
    };

    const animate = () => {
      ringX += (mouseX - ringX) * 0.12;
      ringY += (mouseY - ringY) * 0.12;
      ring.style.left = ringX + "px";
      ring.style.top  = ringY + "px";
      raf = requestAnimationFrame(animate);
    };

    const onEnter = () => { dot.classList.add("hovering"); ring.classList.add("hovering"); };
    const onLeave = () => { dot.classList.remove("hovering"); ring.classList.remove("hovering"); };
    const onDown  = () => { dot.classList.add("clicking");  ring.classList.add("clicking"); };
    const onUp    = () => { dot.classList.remove("clicking"); ring.classList.remove("clicking"); };

    const addHover = () => {
      document.querySelectorAll("button, a, input, textarea, [role=button]").forEach(el => {
        el.addEventListener("mouseenter", onEnter);
        el.addEventListener("mouseleave", onLeave);
      });
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mousedown", onDown);
    window.addEventListener("mouseup", onUp);
    raf = requestAnimationFrame(animate);
    addHover();

    // Re-attach on DOM changes
    const observer = new MutationObserver(addHover);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("mouseup", onUp);
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, []);

  return (
    <>
      <div ref={dotRef}  className="cursor-dot" />
      <div ref={ringRef} className="cursor-ring" />
    </>
  );
}



// ── Firestore helpers ─────────────────────────────────────────────────────────
const roadmapId = (role) => role.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");

async function saveRoadmapToCloud(uid, roadmap, progress, sprints, taskProg) {
  const id = roadmapId(roadmap.role);
  await setDoc(doc(db, "users", uid, "roadmaps", id), {
    roadmap,
    progress,
    sprints: sprints || null,
    taskProgress: taskProg || {},
    updatedAt: new Date().toISOString(),
  });
}

async function loadRoadmapsFromCloud(uid) {
  const snap = await getDocs(collection(db, "users", uid, "roadmaps"));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

async function deleteRoadmapFromCloud(uid, role) {
  await deleteDoc(doc(db, "users", uid, "roadmaps", roadmapId(role)));
}

// ── Loading Dots ──────────────────────────────────────────────────────────────
function LoadingDots({ text = "Loading…" }) {
  return (
    <div className="loading-state">
      <div className="loading-orb"><span /><span /><span /></div>
      <p className="loading-text">{text}</p>
    </div>
  );
}

// ── Auth Button ───────────────────────────────────────────────────────────────
function AuthButton({ user, onSignIn, onSignOut }) {
  const [open, setOpen] = useState(false);
  if (!user) {
    return (
      <button className="signin-btn" onClick={onSignIn}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
          <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
          <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
          <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
        </svg>
        Sign in with Google
      </button>
    );
  }
  return (
    <div className="user-menu-wrap">
      <button className="user-avatar-btn" onClick={() => setOpen(o => !o)}>
        <img src={user.photoURL} alt={user.displayName} className="user-avatar" referrerPolicy="no-referrer" />
        <span className="user-name">{user.displayName?.split(" ")[0]}</span>
        <ChevronDown size={12} className="user-chevron" style={{transform: open ? "rotate(180deg)" : "none", transition:"transform 0.2s"}}/>
      </button>
      {open && (
        <div className="user-dropdown">
          <div className="user-dropdown-info">
            <img src={user.photoURL} alt="" className="user-dropdown-avatar" referrerPolicy="no-referrer" />
            <div>
              <p className="user-dropdown-name">{user.displayName}</p>
              <p className="user-dropdown-email">{user.email}</p>
            </div>
          </div>
          <div className="user-dropdown-divider" />
          <button className="user-dropdown-item" onClick={() => { onSignOut(); setOpen(false); }}>
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

// ── Saved Roadmaps Dashboard ──────────────────────────────────────────────────
function Dashboard({ user, onLoad, onClose }) {
  const [saved, setSaved]     = useState(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    loadRoadmapsFromCloud(user.uid)
      .then(setSaved).catch(() => setSaved([])).finally(() => setLoading(false));
  }, [user.uid]);

  const handleDelete = async (role) => {
    setDeleting(role);
    await deleteRoadmapFromCloud(user.uid, role);
    setSaved(prev => prev.filter(r => r.roadmap.role !== role));
    setDeleting(null);
  };

  const totalSkills = (rm) =>
    (rm.roadmap.beginner?.length || 0) + (rm.roadmap.intermediate?.length || 0) + (rm.roadmap.advanced?.length || 0);

  const doneSkills = (rm) =>
    ["beginner","intermediate","advanced"].reduce((a, l) => a + ((rm.progress?.[l] || []).filter(Boolean).length), 0);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-wide" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <p className="modal-label dash-label"><BookOpen size={12}/> My Roadmaps</p>
            <h3 className="modal-title">Saved Roadmaps</h3>
          </div>
          <button className="modal-close" onClick={onClose}><X size={14}/></button>
        </div>

        {loading && <div className="modal-body"><LoadingDots text="Loading your roadmaps…" /></div>}

        {!loading && saved?.length === 0 && (
          <div className="dash-empty">
            <p className="dash-empty-icon">🗺️</p>
            <p className="dash-empty-title">No saved roadmaps yet</p>
            <p className="dash-empty-desc">Generate a roadmap and it will be saved here automatically.</p>
            <button className="submit-btn" onClick={onClose}><span>Generate a Roadmap</span><ArrowRight size={14}/></button>
          </div>
        )}

        {!loading && saved?.length > 0 && (
          <div className="dash-list">
            {saved.map(rm => {
              const total = totalSkills(rm);
              const done  = doneSkills(rm);
              const pct   = total ? Math.round((done / total) * 100) : 0;
              const updatedAt = rm.updatedAt ? new Date(rm.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";
              return (
                <div key={rm.id} className="dash-item">
                  <div className="dash-item-left" onClick={() => { onLoad(rm); onClose(); }}>
                    <div className="dash-item-info">
                      <p className="dash-item-role">{rm.roadmap.role}</p>
                      <p className="dash-item-meta">{done}/{total} skills · Updated {updatedAt}</p>
                    </div>
                    <div className="dash-item-progress">
                      <div className="dash-progress-track">
                        <div className="dash-progress-fill" style={{ width: `${pct}%`,
                          background: pct >= 80 ? "var(--green)" : pct >= 40 ? "var(--yellow)" : "var(--orange)" }} />
                      </div>
                      <span className="dash-progress-pct">{pct}%</span>
                    </div>
                  </div>
                  <div className="dash-item-actions">
                    <button className="dash-load-btn" onClick={() => { onLoad(rm); onClose(); }}>Resume <ChevronRight size={12}/></button>
                    <button className="dash-delete-btn" onClick={() => handleDelete(rm.roadmap.role)} disabled={deleting === rm.roadmap.role}>
                      {deleting === rm.roadmap.role ? <span>…</span> : <X size={12}/>}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// TASK MODAL
// ══════════════════════════════════════════════════════════════════════════════
function TaskModal({ skill, role, level, index, taskProgress, dayEvals, onTaskCheck, onDayEvalComplete, onClose }) {
  const [tasks, setTasks]           = useState(null);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState("");
  const [activeDay, setActiveDay]   = useState(null);
  const [dayResponse, setDayResponse] = useState("");
  const [evaluating, setEvaluating] = useState(false);
  const [evalResult, setEvalResult] = useState(null);

  const key = `${level}_${index}`;
  const checked = taskProgress?.[key] || [false,false,false,false,false];
  const doneCount = checked.filter(Boolean).length;
  const allDone = doneCount === 5;

  const isDayAccessible = (dayIdx) => {
    if (dayIdx === 0) return true;
    return !!checked[dayIdx - 1];
  };

  const handleEvaluateDay = async (task, dayIdx) => {
    if (!dayResponse.trim() || dayResponse.trim().length < 30) return;
    setEvaluating(true);
    setEvalResult(null);
    try {
      const result = await apiFetch("/evaluate-task", {
        skill, role,
        day_number: dayIdx + 1,
        task_title: task.title,
        task_description: task.description,
        user_response: dayResponse,
      });
      setEvalResult(result);
      if (result.passed) {
        onDayEvalComplete && onDayEvalComplete(level, index, dayIdx, result);
        setTimeout(() => { setActiveDay(null); setDayResponse(""); setEvalResult(null); }, 2000);
      }
    } catch(e) {
      setEvalResult({ passed: false, score: 0, feedback: e.message, tip: "Please try again." });
    } finally {
      setEvaluating(false);
    }
  };

  useEffect(() => {
    // Check cache first
    const cacheKey = ("upskillo_tasks_" + role + "_" + skill).split(" ").join("_");
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      setTasks(JSON.parse(cached));
      setLoading(false);
      return;
    }
    apiFetch("/generate-tasks", { skill, role })
      .then(d => {
        setTasks(d.tasks);
        localStorage.setItem(cacheKey, JSON.stringify(d.tasks));
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, [skill, role]);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div><p className="modal-label">5-Day Action Plan</p><h3 className="modal-title">{skill}</h3></div>
          <button className="modal-close" onClick={onClose}><X size={14}/></button>
        </div>

        {loading && <div className="modal-body"><LoadingDots text="Generating action plan…"/></div>}
        {error && !tasks && <div className="modal-error">⚠ {error}</div>}

        {tasks && (
          <>
            <div className="task-progress-bar-wrap">
              <div className="task-progress-bar-track">
                <div className="task-progress-bar-fill" style={{width:`${(doneCount/5)*100}%`}}/>
              </div>
              <span className="task-progress-label" style={{color: allDone ? "var(--green)" : "var(--muted)"}}>
                {allDone ? "✓ All done!" : `${doneCount}/5 days`}
              </span>
            </div>

            <div className="task-list">
              {tasks.map((t, i) => {
                const accessible = isDayAccessible(i);
                const done = checked[i];
                const isActive = activeDay === i;
                const evalKey = `${level}_${index}_${i}`;
                const savedEval = dayEvals?.[evalKey];
                return (
                  <div key={i} className={`task-item ${done?"task-item-done":""} ${!accessible?"task-item-locked":""}`} style={{"--i":i}}>
                    <div className="task-left-col">
                      <div className={`task-day-check ${done?"task-day-checked":""} ${!accessible?"task-day-locked":""}`}>
                        {done ? <CheckCircle size={12}/> : !accessible ? <Lock size={10}/> : <Circle size={12}/>}
                      </div>
                      <span className="task-day-label" style={{opacity:done?0.4:!accessible?0.3:1}}>Day {i+1}</span>
                    </div>
                    <div className="task-content" style={{flex:1}}>
                      <div className="task-content-header">
                        <p className={`task-title ${done?"task-title-done":""}`}>{t.title}</p>
                        {!done && accessible && !isActive && (
                          <button className="task-start-btn" onClick={()=>{setActiveDay(i);setDayResponse("");setEvalResult(null);}}>
                            <Play size={10}/> Start
                          </button>
                        )}
                        {done && savedEval && (
                          <span className="task-score-badge" style={{color:"var(--green)"}}>
                            <CheckCircle size={10}/> {savedEval.score}/100
                          </span>
                        )}
                      </div>
                      <p className="task-desc">{t.description}</p>
                      {isActive && !done && (
                        <div className="task-eval-area">
                          <p className="task-eval-label">Prove you did it — describe what you did or learned:</p>
                          <textarea
                            className="task-eval-textarea"
                            placeholder="Describe what you did, what you learned, or share your output…"
                            value={dayResponse}
                            onChange={e => setDayResponse(e.target.value)}
                            rows={3}
                            disabled={evaluating}
                          />
                          {evalResult && (
                            <div className={`task-eval-result ${evalResult.passed?"eval-passed":"eval-failed"}`}>
                              <p className="eval-feedback">{evalResult.passed?"✓":"✗"} {evalResult.feedback}</p>
                              <p className="eval-tip">{evalResult.tip}</p>
                            </div>
                          )}
                          <div className="task-eval-footer">
                            <span className="char-count" style={{color:dayResponse.length<30?"var(--muted)":"var(--green)"}}>
                              {dayResponse.length} chars {dayResponse.length<30?"(min 30)":"✓"}
                            </span>
                            <div style={{display:"flex",gap:8}}>
                              <button className="task-cancel-btn" onClick={()=>{setActiveDay(null);setEvalResult(null);}}>Cancel</button>
                              <button className="submit-btn" style={{padding:"7px 14px",fontSize:"12px"}}
                                onClick={()=>handleEvaluateDay(t,i)}
                                disabled={evaluating||dayResponse.trim().length<30}>
                                {evaluating?"Evaluating…":<><span>Submit</span><ArrowRight size={12}/></>}
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {allDone && (
              <div className="task-complete-banner">
                <CheckCircle size={14} style={{color:"var(--green)"}}/>
                <span>All 5 days complete! <strong>Skill Challenge</strong> is now unlocked.</span>
              </div>
            )}
          </>
        )}

        <div className="modal-footer">
          <span className="modal-tip">
            {allDone
              ? <span style={{color:"var(--green)"}}>Complete the skill challenge to mark this skill as done</span>
              : "Complete each day and submit your work to progress"}
          </span>
        </div>
      </div>
    </div>
  );
}


// ══════════════════════════════════════════════════════════════════════════════
// CHALLENGE MODAL
// ══════════════════════════════════════════════════════════════════════════════
function ChallengeModal({ skill, role, level, index, onClose, onChallengeComplete }) {
  const [step, setStep]           = useState("loading");
  const [challenge, setChallenge] = useState(null);
  const [answer, setAnswer]       = useState("");
  const [review, setReview]       = useState(null);
  const [error, setError]         = useState("");
  useEffect(() => {
    apiFetch("/generate-challenge", { skill, role, level })
      .then(d => { setChallenge(d); setStep("challenge"); })
      .catch(e => { setError(e.message); setStep("error"); });
  }, [skill, role, level]);
  const handleSubmit = async () => {
    if (answer.trim().length < 20) return;
    setStep("submitting");
    try {
      const r = await apiFetch("/review-challenge", { skill, role, level, challenge: challenge.challenge, user_answer: answer });
      setReview(r); setStep("review");
      onChallengeComplete && onChallengeComplete(level, index, r.score);
    } catch(e) { setError(e.message); setStep("error"); }
  };
  const vc = { excellent:{color:"var(--green)",label:"Excellent!",icon:<Trophy size={24}/>}, good:{color:"var(--yellow)",label:"Good Work",icon:<CheckCircle size={24}/>}, needs_work:{color:"var(--orange)",label:"Needs Work",icon:<BookOpen size={24}/>} };
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-wide" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div><p className="modal-label challenge-label"><Zap size={12}/> Skill Challenge</p><h3 className="modal-title">{skill}</h3></div>
          <button className="modal-close" onClick={onClose}><X size={14}/></button>
        </div>
        {step==="loading"    && <div className="modal-body"><LoadingDots text="Generating challenge…"/></div>}
        {step==="error"      && <div className="modal-error" style={{margin:"24px"}}>⚠ {error}</div>}
        {step==="submitting" && <div className="modal-body"><LoadingDots text="Reviewing your answer…"/></div>}
        {step==="challenge" && challenge && (
          <div className="challenge-body">
            <div className="challenge-brief">
              <div className="challenge-type-row">
                <p className="challenge-brief-label">📋 Your Challenge</p>
                {challenge.challenge_type && challenge.challenge_type !== "technical" && (
                  <span className="challenge-type-badge">
                    {challenge.challenge_type === "brief_response"   && "Brief Response"}
                    {challenge.challenge_type === "decision_scenario" && "Decision Scenario"}
                    {challenge.challenge_type === "critique_plan"    && "Critique & Plan"}
                    {challenge.challenge_type === "workflow_plan"    && "Workflow Plan"}
                    {challenge.challenge_type === "concept_pitch"    && "Concept Pitch"}
                  </span>
                )}
              </div>
              <p className="challenge-text">{challenge.challenge}</p>
              <div className="challenge-checklist">
                <p className="checklist-label">What to include:</p>
                {challenge.what_to_include.map((item,i) => <div key={i} className="checklist-item"><span className="checklist-dot">→</span>{item}</div>)}
              </div>
              <div className="challenge-hint"><span className="hint-icon">💡</span><span>{challenge.example_hint}</span></div>
            </div>
            <div className="challenge-answer-wrap">
              <label className="answer-label">Your Answer</label>
              <textarea className="challenge-textarea" placeholder="Write your answer here — describe your approach, plan, decisions, or solution in as much detail as possible…" value={answer} onChange={e=>setAnswer(e.target.value)} rows={8}/>
              <div className="answer-meta">
                <span className="char-count" style={{color:answer.length<20?"var(--muted)":"var(--green)"}}>{answer.length} chars {answer.length<20?"(min 20)":"✓"}</span>
                <button className="submit-btn" onClick={handleSubmit} disabled={answer.trim().length<20}><span>Submit for Review</span><ArrowRight size={14}/></button>
              </div>
            </div>
          </div>
        )}
        {step==="review" && review && (() => {
          const v = vc[review.verdict]||vc.good;
          return (
            <div className="review-body">
              <div className="score-section">
                <div className="score-circle" style={{"--score-color":v.color}}>
                  <svg width="90" height="90" viewBox="0 0 90 90" style={{position:"absolute",top:0,left:0}}>
                    <circle cx="45" cy="45" r="38" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="7"/>
                    <circle cx="45" cy="45" r="38" fill="none" stroke={v.color} strokeWidth="7" strokeLinecap="round"
                      strokeDasharray={2*Math.PI*38} strokeDashoffset={2*Math.PI*38*(1-review.score/100)} transform="rotate(-90 45 45)"/>
                  </svg>
                  <div style={{position:"relative",zIndex:1,textAlign:"center"}}>
                    <span className="score-number">{review.score}</span><br/>
                    <span style={{fontSize:"11px",color:"var(--muted)"}}>/ 100</span>
                  </div>
                </div>
                <div className="score-info"><span className="verdict-icon">{v.icon}</span><span className="verdict-label" style={{color:v.color}}>{v.label}</span><p className="score-skill">{skill}</p></div>
              </div>
              {review.strengths.length>0 && <div className="review-section"><p className="review-section-title" style={{color:"var(--green)"}}>✓ Strengths</p>{review.strengths.map((s,i)=><div key={i} className="review-item review-strength">{s}</div>)}</div>}
              {review.improvements.length>0 && <div className="review-section"><p className="review-section-title" style={{color:"var(--orange)"}}>↑ Improvements</p>{review.improvements.map((s,i)=><div key={i} className="review-item review-improve">{s}</div>)}</div>}
              <div className="model-answer"><p className="model-answer-label"><Target size={11}/> Ideal Answer Outline</p><p className="model-answer-text">{review.model_answer_hint}</p></div>
              <button className="retry-btn" onClick={()=>{setAnswer("");setReview(null);setStep("challenge");}}><RotateCcw size={12}/> Try Again</button>
            </div>
          );
        })()}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// JOB ANALYZER
// ══════════════════════════════════════════════════════════════════════════════
function JobAnalyzer({ roadmap, progress, onClose }) {
  const [step, setStep]       = useState("input");
  const [jobDesc, setJobDesc] = useState("");
  const [result, setResult]   = useState(null);
  const [error, setError]     = useState("");
  const completedSkills = ["beginner","intermediate","advanced"].flatMap(level =>
    (roadmap[level]||[]).filter((_,i) => progress[level]?.[i])
  );
  const handleAnalyze = async () => {
    if (!jobDesc.trim()) return;
    setStep("loading"); setError("");
    try {
      const r = await apiFetch("/analyze-job", { job_description: jobDesc, role: roadmap.role, current_skills: completedSkills });
      setResult(r); setStep("result");
    } catch(e) { setError(e.message); setStep("input"); }
  };
  const scoreColor = result ? result.match_score>=70?"var(--green)":result.match_score>=40?"var(--yellow)":"var(--orange)" : "var(--green)";
  const priorityColor = { high:"var(--orange)", medium:"var(--yellow)", low:"var(--muted)" };
  const circumference = 2*Math.PI*42;
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-wide" onClick={e=>e.stopPropagation()}>
        <div className="modal-header">
          <div><p className="modal-label jd-label"><Search size={12}/> Job Description Analyzer</p><h3 className="modal-title">{roadmap.role}</h3></div>
          <button className="modal-close" onClick={onClose}><X size={14}/></button>
        </div>
        {step==="input" && (
          <div className="jd-body">
            <p className="jd-intro">Paste a job posting below. We'll compare it against your <strong style={{color:"var(--green)"}}>{completedSkills.length} completed skills</strong>.</p>
            {error && <div className="modal-error">⚠ {error}</div>}
            <textarea className="jd-textarea" placeholder="Paste the full job description here…" value={jobDesc} onChange={e=>setJobDesc(e.target.value)} rows={10}/>
            <div className="jd-footer">
              <span className="char-count">{jobDesc.length} / 5000</span>
              <button className="submit-btn" onClick={handleAnalyze} disabled={jobDesc.trim().length<50}><span>Analyze Match</span><ArrowRight size={14}/></button>
            </div>
          </div>
        )}
        {step==="loading" && <div className="modal-body"><LoadingDots text="Analyzing your match…"/></div>}
        {step==="result" && result && (
          <div className="jd-result">
            <div className="match-hero" style={{"--score-color":scoreColor}}>
              <div className="match-score-wrap">
                <svg className="match-ring" viewBox="0 0 100 100">
                  <circle className="ring-bg" cx="50" cy="50" r="42"/>
                  <circle className="ring-fill" cx="50" cy="50" r="42" style={{stroke:scoreColor,strokeDasharray:circumference,strokeDashoffset:circumference*(1-result.match_score/100)}}/>
                </svg>
                <div className="match-score-inner"><span className="match-score-num">{result.match_score}</span><span className="match-score-pct">%</span></div>
              </div>
              <div className="match-summary-wrap">
                <p className="match-ready-label" style={{color:scoreColor}}>{result.match_score>=70?"Strong Match":result.match_score>=40?"Partial Match":"Early Stage"}</p>
                <p className="match-summary">{result.summary}</p>
                <div className="match-recommendation"><ArrowRight size={13} className="rec-icon"/><span>{result.recommendation}</span></div>
              </div>
            </div>
            {result.matched_skills.length>0 && <div className="gap-section"><p className="gap-title" style={{color:"var(--green)"}}>✓ Matched ({result.matched_skills.length})</p><div className="skill-tags">{result.matched_skills.map((s,i)=><span key={i} className="skill-tag skill-tag-match">{s}</span>)}</div></div>}
            {result.missing_skills.length>0 && <div className="gap-section"><p className="gap-title" style={{color:"var(--orange)"}}>⚠ Gaps ({result.missing_skills.length})</p><div className="gap-list">{result.missing_skills.map((s,i)=><div key={i} className="gap-item"><span className="gap-skill">{s.skill}</span><span className="gap-priority" style={{color:priorityColor[s.priority]||"var(--muted)"}}>{s.priority}</span></div>)}</div></div>}
            <button className="retry-btn" onClick={()=>{setResult(null);setJobDesc("");setStep("input");}}><RotateCcw size={12}/> Analyze Another</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// READINESS PANEL
// ══════════════════════════════════════════════════════════════════════════════
function ReadinessPanel({ roadmap, progress, onClose }) {
  const certRef = useRef(null);
  const levels  = ["beginner","intermediate","advanced"];
  const weights = { beginner:0.2, intermediate:0.35, advanced:0.45 };
  const bonuses = { beginner:1, intermediate:1.3, advanced:1.6 };
  const levelScores = levels.map(lvl => {
    const items = roadmap[lvl]||[]; const checked = (progress[lvl]||[]).filter(Boolean).length;
    return { level:lvl, pct: items.length ? checked/items.length : 0, checked, total:items.length };
  });
  const score = Math.min(100, Math.round(levels.reduce((acc,lvl,i) => acc + levelScores[i].pct * weights[lvl] * bonuses[lvl] * 100, 0)));
  const totalSkills = levels.reduce((a,l) => a+(roadmap[l]?.length||0), 0);
  const doneSkills  = levels.reduce((a,l) => a+((progress[l]||[]).filter(Boolean).length), 0);
  const tier = score>=80?{label:"Job Ready",color:"var(--green)",icon:<Trophy size={28}/>,desc:"You're ready to apply with confidence."}:score>=60?{label:"Almost There",color:"var(--yellow)",icon:<Zap size={28}/>,desc:"A few more skills and you'll be interview-ready."}:score>=35?{label:"In Progress",color:"var(--orange)",icon:<TrendingUp size={28}/>,desc:"Good momentum — keep going."}:{label:"Just Starting",color:"var(--muted)",icon:<ArrowRight size={28}/>,desc:"Every expert was once a beginner."};
  const circ = 2*Math.PI*54;
  const handleDownload = () => {
    if (!certRef.current) return;
    // Convert SVG to canvas then download as PNG (better than SVG for sharing)
    const svg = certRef.current;
    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement("canvas");
    canvas.width = 1200; canvas.height = 640;
    const ctx = canvas.getContext("2d");
    const img = new Image();
    const svgBlob = new Blob([svgData], {type:"image/svg+xml;charset=utf-8"});
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      ctx.fillStyle = "#080b10";
      ctx.fillRect(0, 0, 1200, 640);
      ctx.drawImage(img, 0, 0, 1200, 640);
      URL.revokeObjectURL(url);
      const pngUrl = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = pngUrl;
      a.download = `upskillo-certificate-${roadmap.role.replace(/\s+/g,"-").toLowerCase()}.png`;
      a.click();
    };
    img.onerror = () => {
      // Fallback to SVG download
      const a = Object.assign(document.createElement("a"), {
        href: URL.createObjectURL(svgBlob),
        download: `upskillo-cert-${roadmap.role.replace(/\s+/g,"-").toLowerCase()}.svg`
      });
      a.click();
    };
    img.src = url;
  };
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-wide" onClick={e=>e.stopPropagation()}>
        <div className="modal-header">
          <div><p className="modal-label score-label"><Trophy size={12}/> Readiness Score</p><h3 className="modal-title">{roadmap.role}</h3></div>
          <button className="modal-close" onClick={onClose}><X size={14}/></button>
        </div>
        <div className="score-panel-body">
          <div className="score-hero-wrap">
            <div className="score-ring-wrap">
              <svg width="140" height="140" viewBox="0 0 140 140">
                <circle cx="70" cy="70" r="54" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="10"/>
                <circle cx="70" cy="70" r="54" fill="none" stroke={tier.color} strokeWidth="10" strokeLinecap="round"
                  strokeDasharray={circ} strokeDashoffset={circ*(1-score/100)} transform="rotate(-90 70 70)" style={{transition:"stroke-dashoffset 1s ease"}}/>
              </svg>
              <div className="score-ring-inner"><span className="score-big" style={{color:tier.color}}>{score}</span><span className="score-out">/ 100</span></div>
            </div>
            <div className="score-tier-info">
              <span className="tier-icon">{tier.icon}</span>
              <span className="tier-label" style={{color:tier.color}}>{tier.label}</span>
              <p className="tier-desc">{tier.desc}</p>
              <p className="tier-stats">{doneSkills} of {totalSkills} skills completed</p>
            </div>
          </div>
          <div className="level-breakdown">
            {levelScores.map(({level,pct,checked,total}) => {
              const cfg = LEVEL_CONFIG[level];
              return (
                <div key={level} className="breakdown-row">
                  <span className="breakdown-icon">{cfg.icon}</span>
                  <span className="breakdown-label">{cfg.label}</span>
                  <div className="breakdown-track"><div className="breakdown-fill" style={{width:`${pct*100}%`,background:cfg.color}}/></div>
                  <span className="breakdown-frac" style={{color:cfg.color}}>{checked}/{total}</span>
                </div>
              );
            })}
          </div>
          {score>=80 && (
            <div className="cert-section">
              <p className="cert-title">🎓 Certificate of Readiness</p>
              <p className="cert-subtitle">Download and share on LinkedIn.</p>
              <svg ref={certRef} width="600" height="320" viewBox="0 0 600 320" xmlns="http://www.w3.org/2000/svg" className="cert-svg">
                <defs>
                  <linearGradient id="certBg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor="#080b10"/><stop offset="100%" stopColor="#0d1520"/></linearGradient>
                  <linearGradient id="certAccent" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stopColor="#00e5a0"/><stop offset="100%" stopColor="#3b82f6"/></linearGradient>
                </defs>
                <rect width="600" height="320" fill="url(#certBg)" rx="16"/>
                <rect x="0" y="0" width="600" height="4" fill="url(#certAccent)" rx="2"/>
                <rect x="0" y="316" width="600" height="4" fill="url(#certAccent)" rx="2"/>
                <text x="40" y="58" fontFamily="Georgia,serif" fontSize="13" fill="#00e5a0" letterSpacing="3">UPSKILLO</text>
                <text x="40" y="100" fontFamily="Georgia,serif" fontSize="28" fontWeight="bold" fill="#e8edf5">Certificate of</text>
                <text x="40" y="136" fontFamily="Georgia,serif" fontSize="28" fontWeight="bold" fill="#e8edf5">Career Readiness</text>
                <text x="40" y="178" fontFamily="Georgia,serif" fontSize="15" fill="#5a6478">This certifies job-readiness for the role of</text>
                <text x="40" y="212" fontFamily="Georgia,serif" fontSize="22" fontWeight="bold" fill="#00e5a0">{roadmap.role}</text>
                <text x="40" y="248" fontFamily="Georgia,serif" fontSize="13" fill="#5a6478">Readiness Score</text>
                <text x="40" y="272" fontFamily="Georgia,serif" fontSize="36" fontWeight="bold" fill="#e8edf5">{score}<tspan fontSize="16" fill="#5a6478"> / 100</tspan></text>
                <text x="40" y="300" fontFamily="Georgia,serif" fontSize="11" fill="#5a6478">Issued by Upskillo AI · {new Date().toLocaleDateString("en-US",{year:"numeric",month:"long",day:"numeric"})}</text>
              </svg>
              <button className="download-cert-btn" onClick={handleDownload}><Trophy size={14}/><span>Download as PNG</span></button>
            </div>
          )}
          {score<80 && (
            <div className="score-nudge">
              <p className="nudge-text">You need <strong style={{color:"var(--green)"}}>{80-score} more points</strong> to unlock your Job-Ready Certificate.</p>
              <div className="nudge-bar-track"><div className="nudge-bar-fill" style={{width:`${score}%`}}/><div className="nudge-bar-target"/></div>
              <div className="nudge-labels"><span style={{color:"var(--green)"}}>{score}</span><span style={{color:"var(--muted)"}}>80 needed</span></div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// SPRINT MODAL
// ══════════════════════════════════════════════════════════════════════════════
function SprintModal({ roadmap, progress, onClose }) {
  const storageKey = `upskillo_sprints_${roadmap.role}`;
  const saved = (() => { try { const r = localStorage.getItem(storageKey); return r ? JSON.parse(r) : null; } catch { return null; } })();
  const [step, setStep]             = useState(saved ? "plan" : "setup");
  const [hours, setHours]           = useState(saved?.hours_per_week || 5);
  const [sprints, setSprints]       = useState(saved);
  const [error, setError]           = useState("");
  const [activeSprint, setActiveSprint] = useState(0);
  const completedSkills = ["beginner","intermediate","advanced"].flatMap(level =>
    (roadmap[level]||[]).filter((_,i) => progress[level]?.[i])
  );
  const handleGenerate = async () => {
    setStep("loading"); setError("");
    try {
      const data = await apiFetch("/generate-sprints", { role:roadmap.role, hours_per_week:hours, beginner:roadmap.beginner, intermediate:roadmap.intermediate, advanced:roadmap.advanced });
      setSprints(data); localStorage.setItem(storageKey, JSON.stringify(data)); setStep("plan");
      // Sync to parent
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("sprintPlanSaved", { detail: data }));
      }
    } catch(e) { setError(e.message); setStep("setup"); }
  };
  const levelColor = { beginner:"var(--green)", intermediate:"var(--yellow)", advanced:"var(--orange)" };
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-wide" onClick={e=>e.stopPropagation()}>
        <div className="modal-header">
          <div><p className="modal-label sprint-label"><Calendar size={12}/> Weekly Sprint Mode</p><h3 className="modal-title">{roadmap.role}</h3></div>
          <button className="modal-close" onClick={onClose}><X size={14}/></button>
        </div>
        {step==="setup" && (
          <div className="sprint-setup">
            <p className="sprint-intro">Tell us how many hours per week you can dedicate, and we'll break your entire roadmap into focused weekly sprints.</p>
            {error && <div className="modal-error">⚠ {error}</div>}
            <div className="hours-picker">
              <p className="hours-label">Hours available per week</p>
              <div className="hours-options">{[3,5,8,10,15,20].map(h=><button key={h} className={`hours-btn ${hours===h?"hours-btn-active":""}`} onClick={()=>setHours(h)}>{h}h</button>)}</div>
              <div className="hours-custom"><input type="range" min="1" max="40" value={hours} onChange={e=>setHours(Number(e.target.value))} className="hours-slider"/><span className="hours-display" style={{color:"var(--green)"}}>{hours} hrs/week</span></div>
            </div>
            <div className="sprint-meta">
              <div className="meta-chip"><BookOpen size={12}/>{roadmap.beginner.length+roadmap.intermediate.length+roadmap.advanced.length} total skills</div>
              <div className="meta-chip"><CheckCircle size={12}/>{completedSkills.length} already completed</div>
            </div>
            <button className="submit-btn sprint-generate-btn" onClick={handleGenerate}><span>Generate Sprint Plan</span><ArrowRight size={15}/></button>
          </div>
        )}
        {step==="loading" && <div className="modal-body"><LoadingDots text="Building your sprint plan…"/></div>}
        {step==="plan" && sprints && (
          <div className="sprint-plan">
            <div className="sprint-summary">
              <div className="sprint-sum-item"><span className="sum-num">{sprints.total_weeks}</span><span className="sum-label">Weeks</span></div>
              <div className="sprint-sum-div"/>
              <div className="sprint-sum-item"><span className="sum-num">{sprints.hours_per_week}h</span><span className="sum-label">Per Week</span></div>
              <div className="sprint-sum-div"/>
              <div className="sprint-sum-item"><span className="sum-num">{sprints.sprints.reduce((a,s)=>a+s.skills.length,0)}</span><span className="sum-label">Skills</span></div>
            </div>
            <div className="sprint-tabs">{sprints.sprints.map((s,i)=><button key={i} className={`sprint-tab ${activeSprint===i?"sprint-tab-active":""}`} onClick={()=>setActiveSprint(i)}>Week {s.sprint_number}</button>)}</div>
            {sprints.sprints[activeSprint] && (() => {
              const s = sprints.sprints[activeSprint];
              return (
                <div className="sprint-detail">
                  <div className="sprint-detail-header">
                    <div>
                      <p className="sprint-week-label">Week {s.sprint_number} {activeSprint===0?"· Start Here 👋":""}</p>
                      <h4 className="sprint-title">{s.title}</h4>
                      <p className="sprint-focus">{s.focus}</p>
                    </div>
                    <div className="sprint-hours-badge">{s.total_hours}h</div>
                  </div>
                  <div className="sprint-skills-list">
                    {s.skills.map((sk,i) => {
                      const isDone = completedSkills.includes(sk.skill);
                      return (
                        <div key={i} className={`sprint-skill-item ${isDone?"sprint-skill-done":""}`}>
                          <span className="sprint-skill-dot" style={{background:levelColor[sk.level]||"var(--muted)"}}/>
                          <span className="sprint-skill-name">{sk.skill}</span>
                          <div className="sprint-skill-right">
                            <span className="sprint-skill-level" style={{color:levelColor[sk.level]}}>{sk.level}</span>
                            <span className="sprint-skill-hours">{sk.estimated_hours}h</span>
                            {isDone && <span className="sprint-done-badge">✓ Done</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
            <button className="retry-btn" style={{margin:"0 24px 20px"}} onClick={()=>{ localStorage.removeItem(storageKey); setSprints(null); setStep("setup"); }}><RotateCcw size={12}/> Regenerate Plan</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// SKILL ITEM + CARDS
// ══════════════════════════════════════════════════════════════════════════════
function SkillItem({ item, index, level, checked, onExpand, onChallenge, isAccessible, isChallengeUnlocked, isCheckboxUnlocked, challengePassed, isThisWeek }) {
  const locked = !isAccessible;
  return (
    <li className={`card-item ${checked?"card-item-done":""} ${locked?"card-item-locked":""} ${isThisWeek&&!checked&&!locked?"card-item-thisweek":""}`} style={{"--i":index}}>
      <button
        className={`skill-checkbox ${checked?"skill-checkbox-checked":""} ${!isCheckboxUnlocked?"skill-checkbox-locked":""}`}
        title={isCheckboxUnlocked?(checked?"Completed":"Completed via challenge"):"Pass the skill challenge to unlock"}
        disabled={!isCheckboxUnlocked}
      >
        {checked ? <CheckCircle size={12}/> : isCheckboxUnlocked ? <Circle size={12}/> : <Lock size={10}/>}
      </button>
      <span className={`skill-text ${checked?"skill-text-done":""} ${locked?"skill-text-locked":""}`}>
        {locked && <Lock size={10} style={{marginRight:4,opacity:0.4}}/>}
        {item}
        {isThisWeek && !checked && !locked && <span className="thisweek-skill-tag">This Week</span>}
      </span>
      <div className="skill-actions">
        <button className={`expand-btn ${locked?"expand-btn-locked":""}`}
          onClick={()=>!locked&&onExpand(item,index)}
          title={locked?"Complete previous skill first":"5-day action plan"}>
          {locked?<Lock size={9}/>:<Play size={9}/>}
        </button>
        <button
          className={`challenge-btn ${!isChallengeUnlocked?"challenge-btn-locked":""} ${challengePassed?"challenge-btn-passed":""}`}
          onClick={()=>isChallengeUnlocked&&onChallenge(item,level,index)}
          title={challengePassed?"Challenge passed ✓":!isChallengeUnlocked?"Complete all 5 action plan days to unlock":"Take skill challenge"}>
          {challengePassed?<CheckCircle size={11}/>:isChallengeUnlocked?<Zap size={11}/>:<Lock size={11}/>}
        </button>
      </div>
    </li>
  );
}

function ProgressBar({ checked, total, color }) {
  const pct = total===0?0:Math.round((checked/total)*100);
  return <div className="progress-wrap"><div className="progress-track"><div className="progress-fill" style={{width:`${pct}%`,background:color}}/></div><span className="progress-pct" style={{color}}>{pct}%</span></div>;
}

function RoadmapCard({ level, items, delay, checkedItems, onExpand, onChallenge,
  isSkillAccessible, isChallengeUnlocked, isCheckboxUnlocked, challengeScores, currentWeekSkills }) {
  const config = LEVEL_CONFIG[level];
  const checkedCount = checkedItems.filter(Boolean).length;
  const passedCount = challengeScores ? items.filter((_,i) => (challengeScores[`${level}_${i}`]||0) >= 60).length : 0;
  return (
    <div className="roadmap-card" style={{"--accent":config.color,"--delay":`${delay}ms`}}>
      <div className="card-header">
        <span className="card-icon">{config.icon}</span>
        <div><h3 className="card-title">{config.label}</h3><p className="card-desc">{config.description}</p></div>
        <div className="card-counts">
          <span className="card-count" style={{color:config.color}}>{checkedCount}/{items.length}</span>
          {passedCount>0&&<span className="card-unlocked"><Zap size={9}/>{passedCount}</span>}
        </div>
      </div>
      <ProgressBar checked={checkedCount} total={items.length} color={config.color}/>
      <ul className="card-list">
        {items.map((item,i) => (
          <SkillItem key={i} item={item} index={i} level={level}
            checked={checkedItems[i]||false}
            onExpand={onExpand} onChallenge={onChallenge}
            isAccessible={isSkillAccessible(level,i)}
            isChallengeUnlocked={isChallengeUnlocked(level,i)}
            isCheckboxUnlocked={isCheckboxUnlocked(level,i)}
            challengePassed={challengeScores ? (challengeScores[`${level}_${i}`]||0)>=60 : false}
            isThisWeek={currentWeekSkills?.includes(item)}
          />
        ))}
      </ul>
    </div>
  );
}


function OverallProgress({ progress, roadmap, onScoreClick }) {
  const total = roadmap.beginner.length+roadmap.intermediate.length+roadmap.advanced.length;
  const done  = (progress.beginner?.filter(Boolean).length||0)+(progress.intermediate?.filter(Boolean).length||0)+(progress.advanced?.filter(Boolean).length||0);
  const pct   = total===0?0:Math.round((done/total)*100);
  return (
    <div className="overall-progress">
      <div className="overall-left"><span className="overall-label">Overall Progress</span><span className="overall-fraction">{done} of {total} skills</span></div>
      <div className="overall-right"><div className="overall-track"><div className="overall-fill" style={{width:`${pct}%`}}/></div><span className="overall-pct">{pct}%</span></div>
      <button className="score-pill-btn" onClick={onScoreClick}><Trophy size={12}/> Score</button>
    </div>
  );
}



// ── Streak Hook ───────────────────────────────────────────────────────────────
function useStreak(user) {
  const [streak, setStreak] = useState(0);
  const [isNew, setIsNew]   = useState(false); // true if streak just incremented today

  useEffect(() => {
    const today = new Date().toDateString();
    const key   = user ? `upskillo_streak_${user.uid}` : "upskillo_streak_guest";
    const dataKey = user ? `upskillo_streak_data_${user.uid}` : "upskillo_streak_data_guest";

    try {
      const saved = JSON.parse(localStorage.getItem(dataKey) || "{}");
      const { count = 0, lastVisit = "" } = saved;

      if (lastVisit === today) {
        // Already visited today
        setStreak(count);
      } else {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const wasYesterday = lastVisit === yesterday.toDateString();

        const newCount = wasYesterday ? count + 1 : 1;
        setStreak(newCount);
        setIsNew(newCount > count);
        localStorage.setItem(dataKey, JSON.stringify({ count: newCount, lastVisit: today }));

        // Sync to Firestore if logged in
        if (user) {
          import("firebase/firestore").then(({ doc, setDoc }) => {
            import("./firebase").then(({ db }) => {
              setDoc(doc(db, "users", user.uid, "meta", "streak"), {
                count: newCount, lastVisit: today
              }).catch(() => {});
            });
          });
        }
      }
    } catch(e) {
      setStreak(1);
    }
  }, [user]);

  return { streak, isNew };
}

// ── Streak Badge ──────────────────────────────────────────────────────────────
function StreakBadge({ streak, isNew }) {
  if (!streak) return null;
  return (
    <div className={`streak-badge ${isNew ? "streak-new" : ""}`} title={`${streak} day streak!`}>
      <Flame size={14} className="streak-flame-icon"/>
      <span className="streak-count">{streak}</span>
      {isNew && streak > 1 && <span className="streak-popup">+1 streak!</span>}
    </div>
  );
}

// ── Alignment Score Screen ────────────────────────────────────────────────────
function AlignmentScreen({ role, profile, onContinue, onBack }) {
  const [data, setData]     = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState("");
  const [animating, setAnimating] = useState(false);

  useEffect(() => {
    apiFetch("/alignment-score", {
      role,
      current_level: profile.current_level || "beginner",
      goal: profile.goal || "get_a_job",
      hours_per_week: profile.hours_per_week || 5,
      existing_knowledge: profile.existing_knowledge || "",
      current_tools: profile.current_tools || "",
    }).then(d => {
      setData(d);
      setTimeout(() => setAnimating(true), 300);
    }).catch(e => {
      console.error("Alignment error:", e.message);
      setError(e.message);
    })
    .finally(() => setLoading(false));
  }, []);

  const getColor = (pct) =>
    pct >= 70 ? "var(--green)" : pct >= 40 ? "var(--yellow)" : "var(--orange)";

  const circ = 2 * Math.PI * 54;

  return (
    <section className="alignment-screen">
      {loading && <LoadingDots text="Calculating your alignment…"/>}
      {error && (
        <div className="alignment-error">
          <p style={{color:"var(--muted)",marginBottom:8}}>Could not calculate alignment score.</p>
          <div style={{display:"flex",gap:10}}>
            <button className="generate-btn" style={{background:"var(--card)",border:"1px solid var(--border)",color:"var(--text)"}}
              onClick={()=>{ setError(""); setLoading(true);
                apiFetch("/alignment-score",{role,current_level:profile.current_level||"beginner",goal:profile.goal||"get_a_job",hours_per_week:profile.hours_per_week||5,existing_knowledge:profile.existing_knowledge||"",current_tools:profile.current_tools||""})
                .then(d=>{setData(d);setTimeout(()=>setAnimating(true),300);}).catch(e=>setError(e.message)).finally(()=>setLoading(false));
              }}>
              <RotateCcw size={13}/><span>Retry</span>
            </button>
            <button className="generate-btn" onClick={onContinue}><span>Skip & Continue</span><ArrowRight size={14}/></button>
          </div>
        </div>
      )}
      {data && (
        <>
          <div className="alignment-header">
            <button className="q-back" onClick={onBack}><ArrowLeft size={13}/> Back</button>
            <div>
              <p className="alignment-role-label">Alignment Report for</p>
              <h2 className="alignment-role">{data.role}</h2>
            </div>
          </div>

          <div className="alignment-cards">
            {/* Current alignment */}
            <div className="alignment-card alignment-card-current">
              <p className="alignment-card-label">You are currently</p>
              <div className="alignment-ring-wrap">
                <svg viewBox="0 0 140 140" xmlns="http://www.w3.org/2000/svg" style={{width:"140px",height:"140px",position:"absolute",top:0,left:0}}>
                  <circle cx="70" cy="70" r="54" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="9"/>
                  <circle cx="70" cy="70" r="54" fill="none"
                    stroke={getColor(data.current_alignment)}
                    strokeWidth="9" strokeLinecap="round"
                    strokeDasharray={circ}
                    strokeDashoffset={animating ? circ*(1-data.current_alignment/100) : circ}
                    transform="rotate(-90 70 70)"
                    style={{transition:"stroke-dashoffset 1.2s ease"}}
                  />
                </svg>
                <div className="alignment-ring-inner">
                  <span className="alignment-pct" style={{color:getColor(data.current_alignment)}}>{data.current_alignment}</span>
                  <span className="alignment-pct-symbol">%</span>
                  <span className="alignment-pct-label">aligned</span>
                </div>
              </div>
              <p className="alignment-tier" style={{color:getColor(data.current_alignment)}}>{data.current_label}</p>
              <p className="alignment-desc">{data.gap_summary}</p>
            </div>

            {/* Arrow */}
            <div className="alignment-arrow">
              <ArrowRight size={32} style={{color:"var(--green)"}}/>
              <p className="alignment-arrow-label">With this roadmap</p>
            </div>

            {/* Projected */}
            <div className="alignment-card alignment-card-projected">
              <p className="alignment-card-label">You could reach</p>
              <div className="alignment-ring-wrap">
                <svg viewBox="0 0 140 140" xmlns="http://www.w3.org/2000/svg" style={{width:"140px",height:"140px",position:"absolute",top:0,left:0}}>
                  <circle cx="70" cy="70" r="54" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="9"/>
                  <circle cx="70" cy="70" r="54" fill="none"
                    stroke="var(--green)"
                    strokeWidth="9" strokeLinecap="round"
                    strokeDasharray={circ}
                    strokeDashoffset={animating ? circ*(1-data.projected_alignment/100) : circ}
                    transform="rotate(-90 70 70)"
                    style={{transition:"stroke-dashoffset 1.2s 0.3s ease"}}
                  />
                </svg>
                <div className="alignment-ring-inner">
                  <span className="alignment-pct" style={{color:"var(--green)"}}>{data.projected_alignment}</span>
                  <span className="alignment-pct-symbol">%</span>
                  <span className="alignment-pct-label">aligned</span>
                </div>
              </div>
              <p className="alignment-tier" style={{color:"var(--green)"}}><Trophy size={14}/> Job Ready</p>
              <p className="alignment-desc">{data.boost_summary}</p>
            </div>
          </div>

          {/* Timeline */}
          <div className="alignment-timeline">
            <div className="timeline-chip">
              <span className="timeline-icon">⏱</span>
              <span>Estimated <strong style={{color:"var(--green)"}}>{data.estimated_weeks} weeks</strong> at {profile.hours_per_week}h/week</span>
            </div>
            <div className="timeline-chip">
              <span className="timeline-icon">📈</span>
              <span>+<strong style={{color:"var(--green)"}}>{data.projected_alignment - data.current_alignment}%</strong> alignment boost</span>
            </div>
          </div>

          <button className="generate-btn alignment-cta" onClick={onContinue}>
            <span>Generate My Roadmap</span>
            <ArrowRight size={15}/>
          </button>
        </>
      )}
    </section>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// JOB MARKET DATA MODAL
// ══════════════════════════════════════════════════════════════════════════════
function JobMarketModal({ role, onClose }) {
  const [data, setData]     = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState("");

  useEffect(() => {
    apiFetch("/job-market", { role })
      .then(setData).catch(e => setError(e.message)).finally(() => setLoading(false));
  }, [role]);

  const fmt = (n) => {
    if (!n || n === 0) return null;
    const lpa = n / 100000;
    return lpa < 1 ? `₹${n.toLocaleString()}` : `₹${lpa.toFixed(1)}L`;
  };
  const salaryDisplay = () => {
    const min = fmt(data.avg_salary_min);
    const max = fmt(data.avg_salary_max);
    if (!min && !max) return "Not Available";
    if (!min) return max;
    if (!max) return min;
    return `${min} – ${max}`;
  };
  const trendColors = { green: "var(--green)", yellow: "var(--yellow)", orange: "var(--orange)" };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-wide" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <p className="modal-label market-label"><BarChart2 size={12}/> Job Market Data · India</p>
            <h3 className="modal-title">{role}</h3>
          </div>
          <button className="modal-close" onClick={onClose}><X size={14}/></button>
        </div>

        {loading && <div className="modal-body"><LoadingDots text="Fetching live job data…"/></div>}
        {error && <div className="modal-error" style={{margin:"24px"}}>⚠ {error}</div>}

        {data && (
          <div className="market-body">
            {/* Hero stats */}
            <div className="market-hero">
              <div className="market-stat">
                <span className="market-stat-num" style={{color: trendColors[data.trend_color] || "var(--green)"}}>
                  {data.total_jobs.toLocaleString()}
                </span>
                <span className="market-stat-label">Active Jobs</span>
                <span className="market-trend-badge" style={{
                  color: trendColors[data.trend_color],
                  background: trendColors[data.trend_color] + "20",
                  border: "1px solid " + trendColors[data.trend_color] + "40"
                }}>{data.trend_label}</span>
              </div>
              <div className="market-divider"/>
              <div className="market-stat">
                <span className="market-stat-num" style={{color:"var(--yellow)",fontSize:"20px"}}>
                  {salaryDisplay()}
                </span>
                <span className="market-stat-label">Salary Range / Year</span>
                {data.avg_salary > 0 && <span className="market-avg">Avg: {fmt(data.avg_salary)}</span>}
              </div>
              <div className="market-divider"/>
              <div className="market-stat">
                <span className="market-stat-num" style={{color:"#60a5fa"}}>
                  {data.remote_count}
                </span>
                <span className="market-stat-label">Remote Listings</span>
              </div>
            </div>

            {/* Insights */}
            <div className="market-insights">
              {data.salary_insight && (
                <div className="market-insight-card">
                  <span className="insight-icon">💰</span>
                  <p>{data.salary_insight}</p>
                </div>
              )}
              {data.market_insight && (
                <div className="market-insight-card">
                  <span className="insight-icon">📈</span>
                  <p>{data.market_insight}</p>
                </div>
              )}
            </div>

            {/* Top companies */}
            {data.top_companies.length > 0 && (
              <div className="market-section">
                <p className="market-section-title">🏢 Top Hiring Companies</p>
                <div className="market-tags">
                  {data.top_companies.map((c, i) => (
                    <span key={i} className="market-tag">{c}</span>
                  ))}
                </div>
              </div>
            )}

            {/* Top locations */}
            {data.top_locations.length > 0 && (
              <div className="market-section">
                <p className="market-section-title">📍 Top Locations</p>
                <div className="market-tags">
                  {data.top_locations.map((l, i) => (
                    <span key={i} className="market-tag market-tag-loc">{l}</span>
                  ))}
                </div>
              </div>
            )}

            <p className="market-footer-note">Data sourced from Adzuna · Live job listings in India</p>
          </div>
        )}
      </div>
    </div>
  );
}


// ══════════════════════════════════════════════════════════════════════════════
// SKILL GAP VISUALIZATION MODAL
// ══════════════════════════════════════════════════════════════════════════════
function SkillGapModal({ role, currentLevel, completedSkills, onClose }) {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState("");

  useEffect(() => {
    apiFetch("/skill-gap", {
      role, current_level: currentLevel,
      completed_skills: completedSkills
    }).then(setData).catch(e => setError(e.message)).finally(() => setLoading(false));
  }, [role]);

  const getColor = (score) =>
    score >= 70 ? "var(--green)" : score >= 40 ? "var(--yellow)" : "var(--orange)";

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-wide" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <p className="modal-label gap-label"><Target size={12}/> Skill Gap Analysis</p>
            <h3 className="modal-title">{role}</h3>
          </div>
          <button className="modal-close" onClick={onClose}><X size={14}/></button>
        </div>

        {loading && <div className="modal-body"><LoadingDots text="Analyzing your skill gaps…"/></div>}
        {error && !data && <div className="modal-error" style={{margin:"24px"}}>⚠ {error}</div>}

        {data && (
          <div className="gap-viz-body">
            {/* Overall readiness ring */}
            <div className="gap-overview">
              <div className="gap-ring-wrap">
                <svg width="120" height="120" viewBox="0 0 120 120">
                  <circle cx="60" cy="60" r="48" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="10"/>
                  <circle cx="60" cy="60" r="48" fill="none"
                    stroke={getColor(data.readiness_pct)} strokeWidth="10" strokeLinecap="round"
                    strokeDasharray={2*Math.PI*48}
                    strokeDashoffset={2*Math.PI*48*(1-data.readiness_pct/100)}
                    transform="rotate(-90 60 60)"
                    style={{transition:"stroke-dashoffset 1s ease"}}
                  />
                </svg>
                <div className="gap-ring-inner">
                  <span className="gap-ring-num" style={{color: getColor(data.readiness_pct)}}>
                    {data.readiness_pct}%
                  </span>
                  <span className="gap-ring-label">Ready</span>
                </div>
              </div>
              <div className="gap-overview-text">
                <p className="gap-summary">{data.summary}</p>
                <div className="gap-next-focus">
                  <Target size={16} className="gap-focus-icon"/>
                  <div>
                    <p className="gap-focus-label">Focus Next</p>
                    <p className="gap-focus-value">{data.next_focus}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Skill dimension bars */}
            <div className="gap-dimensions">
              <p className="gap-dim-title">Skill Dimensions vs Industry Expert</p>
              {data.dimensions.map((dim, i) => (
                <div key={i} className="gap-dim-row" style={{"--i": i}}>
                  <span className="gap-dim-name">{dim.name}</span>
                  <div className="gap-dim-bars">
                    {/* Expert bar (background) */}
                    <div className="gap-dim-bar-bg">
                      {/* User bar */}
                      <div
                        className="gap-dim-bar-fill"
                        style={{
                          width: `${dim.user_score}%`,
                          background: getColor(dim.user_score)
                        }}
                      />
                    </div>
                  </div>
                  <div className="gap-dim-scores">
                    <span style={{color: getColor(dim.user_score)}}>{dim.user_score}</span>
                    <span className="gap-dim-sep">/</span>
                    <span style={{color:"var(--muted)"}}>100</span>
                  </div>
                  {dim.gap > 50 && (
                    <span className="gap-dim-alert">⚠ {dim.gap}pt gap</span>
                  )}
                </div>
              ))}
            </div>

            {/* Legend */}
            <div className="gap-legend">
              <div className="gap-legend-item">
                <div className="gap-legend-bar" style={{background:"var(--green)"}}/>
                <span>Your level</span>
              </div>
              <div className="gap-legend-item">
                <div className="gap-legend-bar" style={{background:"rgba(255,255,255,0.08)", border:"1px dashed rgba(255,255,255,0.15)"}}/>
                <span>Expert standard (100)</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}



// ══════════════════════════════════════════════════════════════════════════════
// SPRINT PROMPT — shown after roadmap generates if no sprint plan
// ══════════════════════════════════════════════════════════════════════════════
function SprintPrompt({ roadmap, profile, onSetup, onDismiss }) {
  return (
    <div className="sprint-prompt">
      <div className="sprint-prompt-left">
        <div className="sprint-prompt-icon"><Calendar size={20}/></div>
        <div>
          <p className="sprint-prompt-title">Set up your weekly learning plan?</p>
          <p className="sprint-prompt-desc">
            Tell us how many hours you have per week and we'll break this roadmap into
            manageable weekly sprints — so you always know exactly what to focus on.
          </p>
        </div>
      </div>
      <div className="sprint-prompt-actions">
        <button className="sprint-prompt-yes" onClick={onSetup}>
          <Calendar size={13}/> Yes, set up sprints
        </button>
        <button className="sprint-prompt-no" onClick={onDismiss}>Maybe later</button>
      </div>
    </div>
  );
}


// ══════════════════════════════════════════════════════════════════════════════
// THIS WEEK WIDGET — pinned above roadmap when sprint plan exists
// ══════════════════════════════════════════════════════════════════════════════
function ThisWeekWidget({ sprintPlan, currentWeek, progress, roadmap, onWeekChange, onOpenSprints }) {
  if (!sprintPlan || !sprintPlan.sprints?.length) return null;

  const sprint = sprintPlan.sprints[currentWeek];
  if (!sprint) return null;

  const completedSkills = ["beginner","intermediate","advanced"].flatMap(level =>
    (roadmap[level]||[]).filter((_,i) => progress[level]?.[i])
  );

  const skillsDone   = sprint.skills.filter(s => completedSkills.includes(s.skill)).length;
  const skillsTotal  = sprint.skills.length;
  const weekComplete = skillsDone === skillsTotal;
  const pct          = skillsTotal ? Math.round((skillsDone/skillsTotal)*100) : 0;

  return (
    <div className={`thisweek-widget ${weekComplete?"thisweek-complete":""}`}>
      <div className="thisweek-header">
        <div className="thisweek-left">
          <span className="thisweek-badge">Week {sprint.sprint_number} of {sprintPlan.total_weeks}</span>
          <h3 className="thisweek-title">{sprint.title}</h3>
          <p className="thisweek-focus">{sprint.focus}</p>
        </div>
        <div className="thisweek-right">
          <div className="thisweek-ring-wrap">
            <svg viewBox="0 0 60 60" width="60" height="60">
              <circle cx="30" cy="30" r="24" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="5"/>
              <circle cx="30" cy="30" r="24" fill="none"
                stroke={weekComplete ? "var(--green)" : "var(--yellow)"}
                strokeWidth="5" strokeLinecap="round"
                strokeDasharray={2*Math.PI*24}
                strokeDashoffset={2*Math.PI*24*(1-pct/100)}
                transform="rotate(-90 30 30)"
                style={{transition:"stroke-dashoffset 0.6s ease"}}
              />
            </svg>
            <span className="thisweek-pct" style={{color: weekComplete?"var(--green)":"var(--yellow)"}}>{pct}%</span>
          </div>
          <span className="thisweek-count">{skillsDone}/{skillsTotal} done</span>
        </div>
      </div>

      {/* This week's skills */}
      <div className="thisweek-skills">
        {sprint.skills.map((sk, i) => {
          const done = completedSkills.includes(sk.skill);
          const levelColor = {beginner:"var(--green)",intermediate:"var(--yellow)",advanced:"var(--orange)"};
          return (
            <div key={i} className={`thisweek-skill ${done?"thisweek-skill-done":""}`}>
              {done
                ? <CheckCircle size={13} style={{color:"var(--green)",flexShrink:0}}/>
                : <Circle size={13} style={{color:"var(--muted)",flexShrink:0}}/>
              }
              <span className="thisweek-skill-name">{sk.skill}</span>
              <span className="thisweek-skill-level" style={{color:levelColor[sk.level]||"var(--muted)"}}>
                {sk.level}
              </span>
              <span className="thisweek-skill-hours">{sk.estimated_hours}h</span>
            </div>
          );
        })}
      </div>

      {/* Navigation */}
      <div className="thisweek-footer">
        <div className="thisweek-nav">
          <button className="thisweek-nav-btn"
            onClick={()=>onWeekChange(Math.max(0,currentWeek-1))}
            disabled={currentWeek===0}>
            ← Prev
          </button>
          <button className="thisweek-nav-btn"
            onClick={()=>onWeekChange(Math.min(sprintPlan.sprints.length-1, currentWeek+1))}
            disabled={currentWeek===sprintPlan.sprints.length-1}>
            Next →
          </button>
        </div>
        <button className="thisweek-full-btn" onClick={onOpenSprints}>
          <Calendar size={12}/> Full Plan
        </button>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// PRIORITY GAPS BANNER
// ══════════════════════════════════════════════════════════════════════════════
const PriorityGapsBanner = React.memo(function PriorityGapsBanner({ roadmap, progress, profile }) {
  const [gaps, setGaps]           = useState(null);
  const [loading, setLoading]     = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [error, setError]         = useState(false);
  const [fetched, setFetched]     = useState(false);

  const allSkills = useMemo(() => [
    ...(roadmap.beginner || []),
    ...(roadmap.intermediate || []),
    ...(roadmap.advanced || []),
  ], [roadmap.role]);

  const completedSkills = useMemo(() =>
    ["beginner", "intermediate", "advanced"].flatMap(level =>
      (roadmap[level] || []).filter((_, i) => progress[level]?.[i])
    ),
  [progress, roadmap.role]);

  useEffect(() => {
    if (fetched) return; // Only fetch once
    setFetched(true);
    if (completedSkills.length === allSkills.length) {
      setLoading(false); return;
    }
    apiFetch("/priority-gaps", {
      role: roadmap.role,
      current_level: profile?.current_level || "beginner",
      goal: profile?.goal || "get_a_job",
      completed_skills: completedSkills,
      all_skills: allSkills,
    }).then(d => setGaps(d))
    .catch(() => setError(true))
    .finally(() => setLoading(false));
  }, [fetched]);

  if (loading) return (
    <div className="priority-banner priority-banner-loading">
      <div className="priority-loading-dot"/><div className="priority-loading-dot"/><div className="priority-loading-dot"/>
      <span>Identifying your priority gaps…</span>
    </div>
  );
  if (error || !gaps) return null;
  if (completedSkills.length === allSkills.length) return (
    <div className="priority-banner-complete">
      <div className="priority-complete-icon"><Trophy size={28} style={{color:"var(--green)"}}/></div>
      <div className="priority-complete-text">
        <p className="priority-complete-title">Roadmap Complete!</p>
        <p className="priority-complete-desc">You've completed all {allSkills.length} skills. You're officially job-ready for <strong>{roadmap.role}</strong>.</p>
      </div>
      <div className="priority-complete-score">
        <span className="priority-complete-pct">100%</span>
        <span className="priority-complete-label">Aligned</span>
      </div>
    </div>
  );

  const impactColor = { high: "var(--orange)", medium: "var(--yellow)" };
  const categoryIcon = {
    Technical: <Target size={11}/>,
    Portfolio: <Briefcase size={11}/>,
    Interview: <CheckCircle size={11}/>,
    "Soft Skills": <TrendingUp size={11}/>,
  };

  return (
    <div className="priority-banner">
      <div className="priority-banner-header" onClick={() => setCollapsed(c => !c)}>
        <div className="priority-banner-left">
          <div className="priority-alert-dot"/>
          <div>
            <p className="priority-banner-title">Priority Focus</p>
            <p className="priority-banner-headline">{gaps.headline}</p>
          </div>
        </div>
        <ChevronDown
          size={16}
          className="priority-chevron"
          style={{transform: collapsed ? "rotate(-90deg)" : "rotate(0deg)", transition:"transform 0.2s", color:"var(--muted)"}}
        />
      </div>

      {!collapsed && (
        <div className="priority-gaps-list">
          {gaps.gaps.map((gap, i) => (
            <div key={i} className="priority-gap-item" style={{"--i": i}}>
              <div className="priority-gap-num" style={{background: `${impactColor[gap.impact]}20`, color: impactColor[gap.impact]}}>
                {i + 1}
              </div>
              <div className="priority-gap-content">
                <div className="priority-gap-top">
                  <span className="priority-gap-skill">{gap.skill}</span>
                  <div className="priority-gap-meta">
                    <span className="priority-gap-category">
                      {categoryIcon[gap.category] || <Target size={11}/>}
                      {gap.category}
                    </span>
                    <span className="priority-gap-impact" style={{color: impactColor[gap.impact]}}>
                      {gap.impact} impact
                    </span>
                  </div>
                </div>
                <p className="priority-gap-reason">{gap.reason}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// MAIN APP
// ══════════════════════════════════════════════════════════════════════════════
export default function App() {
  const [user, setUser]         = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const { streak, isNew }       = useStreak(user);
  const [role, setRole]         = useState("");
  const [roadmap, setRoadmap]   = useState(null);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState("");
  const [progress, setProgress] = useState({});
  const [sprints, setSprints]   = useState(null);
  const [step, setStep]         = useState("input"); // input | questionnaire | alignment | roadmap
  const [profile, setProfile]   = useState({
    current_level: "",
    goal: "",
    hours_per_week: 5,
    existing_knowledge: "",
    current_tools: "",
    tool_preference: "industry",
  });
  const [taskProgress, setTaskProgress]     = useState({});
  const [challengeScores, setChallengeScores] = useState({});
  const [dayEvals, setDayEvals]               = useState({});

  const [taskModal, setTaskModal]             = useState(null);
  const [challengeModal, setChallengeModal]   = useState(null);
  const [showJobAnalyzer, setShowJobAnalyzer] = useState(false);
  const [showReadiness, setShowReadiness]     = useState(false);
  const [showSprints, setShowSprints]         = useState(false);
  const [showDashboard, setShowDashboard]     = useState(false);
  const [saveStatus, setSaveStatus]           = useState(""); // "saving" | "saved" | ""
  const [showJobMarket, setShowJobMarket]     = useState(false);
  const [showSkillGap, setShowSkillGap]       = useState(false);
  const [sprintPlan, setSprintPlan]           = useState(null); // active sprint plan
  const [currentWeek, setCurrentWeek]         = useState(0);   // 0-indexed current sprint
  const [showSprintPrompt, setShowSprintPrompt] = useState(false); // prompt after roadmap

  // Listen for sprint plan updates from SprintModal
  useEffect(() => {
    const handler = (e) => {
      setSprintPlan(e.detail);
      setCurrentWeek(0);
      setShowSprintPrompt(false);
    };
    window.addEventListener("sprintPlanSaved", handler);
    return () => window.removeEventListener("sprintPlanSaved", handler);
  }, []);

  // Auth state listener + handle redirect result
  useEffect(() => {
    // Handle result from signInWithRedirect
    getRedirectResult(auth)
      .then(result => { if (result?.user) setUser(result.user); })
      .catch(e => console.error("Redirect result error:", e));

    const unsub = onAuthStateChanged(auth, u => { setUser(u); setAuthLoading(false); });
    return unsub;
  }, []);

  // Auto-save to Firestore when roadmap/progress changes
  useEffect(() => {
    if (!user || !roadmap || Object.keys(progress).length === 0) return;
    setSaveStatus("saving");
    const timer = setTimeout(async () => {
      try {
        await saveRoadmapToCloud(user.uid, roadmap, progress, sprints, taskProgress);
        setSaveStatus("saved");
        setTimeout(() => setSaveStatus(""), 2000);
      } catch { setSaveStatus(""); }
    }, 1500); // debounce 1.5s
    return () => clearTimeout(timer);
  }, [user, roadmap, progress, sprints]);

  // Load progress from localStorage (guests) or Firestore (users)
  useEffect(() => {
    if (!roadmap) return;
    if (user) {
      getDoc(doc(db, "users", user.uid, "roadmaps", roadmapId(roadmap.role)))
        .then(snap => {
          if (snap.exists()) {
            const data = snap.data();
            setProgress(data.progress || initProgress(roadmap));
            if (data.sprints) setSprints(data.sprints);
            if (data.taskProgress) setTaskProgress(data.taskProgress);
          } else {
            setProgress(initProgress(roadmap));
          }
        }).catch(() => setProgress(initProgress(roadmap)));
    } else {
      const saved = localStorage.getItem(`upskillo_progress_${roadmap.role}`);
      setProgress(saved ? JSON.parse(saved) : initProgress(roadmap));
      const savedTasks = localStorage.getItem(`upskillo_tasks_${roadmap.role}`);
      if (savedTasks) setTaskProgress(JSON.parse(savedTasks));
    }
  }, [roadmap, user]);

  // Save to localStorage for guests
  useEffect(() => {
    if (!user && roadmap && Object.keys(progress).length > 0)
      localStorage.setItem(`upskillo_progress_${roadmap.role}`, JSON.stringify(progress));
  }, [progress, roadmap, user]);

  // Save task progress, challenge scores, day evals
  useEffect(() => {
    if (roadmap && Object.keys(taskProgress).length > 0)
      localStorage.setItem(`upskillo_tasks_${roadmap.role}`, JSON.stringify(taskProgress));
  }, [taskProgress, roadmap]);

  useEffect(() => {
    if (roadmap && Object.keys(challengeScores).length > 0)
      localStorage.setItem(`upskillo_challenges_${roadmap.role}`, JSON.stringify(challengeScores));
  }, [challengeScores, roadmap]);

  useEffect(() => {
    if (roadmap && Object.keys(dayEvals).length > 0)
      localStorage.setItem(`upskillo_dayevals_${roadmap.role}`, JSON.stringify(dayEvals));
  }, [dayEvals, roadmap]);

  // Load all progress
  useEffect(() => {
    if (roadmap) {
      const t = localStorage.getItem(`upskillo_tasks_${roadmap.role}`);
      if (t) setTaskProgress(JSON.parse(t));
      const c = localStorage.getItem(`upskillo_challenges_${roadmap.role}`);
      if (c) setChallengeScores(JSON.parse(c));
      const d = localStorage.getItem(`upskillo_dayevals_${roadmap.role}`);
      if (d) setDayEvals(JSON.parse(d));
      const sp = localStorage.getItem(`upskillo_sprints_${roadmap.role}`);
      if (sp) {
        const parsed = JSON.parse(sp);
        setSprintPlan(parsed);
        // Determine current week based on completed skills
        const completedCount = ["beginner","intermediate","advanced"]
          .flatMap(l => (roadmap[l]||[]).filter((_,i) => JSON.parse(localStorage.getItem(`upskillo_progress_${roadmap.role}`) || "{}")[l]?.[i]))
          .length;
        const weekIdx = parsed.sprints?.findIndex(s =>
          s.skills.some(sk => !["beginner","intermediate","advanced"]
            .flatMap(l => (roadmap[l]||[]).filter((_,i) => JSON.parse(localStorage.getItem(`upskillo_progress_${roadmap.role}`) || "{}")[l]?.[i]))
            .includes(sk.skill))
        );
        setCurrentWeek(Math.max(0, weekIdx === -1 ? (parsed.sprints?.length||1)-1 : weekIdx));
      }
    }
  }, [roadmap]);

  // A skill's CHALLENGE is unlocked when all 5 days are evaluated+passed
  const isChallengeUnlocked = (level, index) => {
    const key = `${level}_${index}`;
    const tasks = taskProgress[key] || [];
    return tasks.filter(Boolean).length === 5;
  };

  // A skill CHECKBOX is unlocked when challenge is passed (score >= 60)
  const isCheckboxUnlocked = (level, index) => {
    const key = `${level}_${index}`;
    return (challengeScores[key] || 0) >= 60;
  };

  // A skill's ACTION PLAN is unlocked sequentially
  const isSkillAccessible = (level, index) => {
    const levels = ["beginner", "intermediate", "advanced"];
    const levelIdx = levels.indexOf(level);

    // First skill of beginner always accessible
    if (levelIdx === 0 && index === 0) return true;

    // First skill of intermediate/advanced: all previous level must be checked
    if (index === 0 && levelIdx > 0) {
      const prevLevel = levels[levelIdx - 1];
      const prevItems = roadmap?.[prevLevel] || [];
      return prevItems.every((_, i) => progress[prevLevel]?.[i]);
    }

    // Otherwise: previous skill in same level must be checked
    return !!progress[level]?.[index - 1];
  };

  const handleChallengeComplete = (level, index, score) => {
    const key = `${level}_${index}`;
    setChallengeScores(prev => ({ ...prev, [key]: score }));
    // Auto-check the skill if challenge passed
    if (score >= 60) {
      setProgress(prev => {
        const updated = [...(prev[level] || [])];
        updated[index] = true;
        return { ...prev, [level]: updated };
      });
    }
  };

  const handleDayEvalComplete = (level, index, day, evalResult) => {
    const evalKey = `${level}_${index}_${day}`;
    setDayEvals(prev => ({ ...prev, [evalKey]: evalResult }));
    if (evalResult.passed) {
      handleTaskCheck(level, index, day);
    }
  };

  const handleTaskCheck = (level, index, dayIndex) => {
    const key = `${level}_${index}`;
    setTaskProgress(prev => {
      const current = [...(prev[key] || [false,false,false,false,false])];
      current[dayIndex] = !current[dayIndex];
      return { ...prev, [key]: current };
    });
  };

  const initProgress = (rm) => ({
    beginner:     new Array(rm.beginner.length).fill(false),
    intermediate: new Array(rm.intermediate.length).fill(false),
    advanced:     new Array(rm.advanced.length).fill(false),
  });

  const handleToggle = (level, index) => {
    setProgress(prev => { const u=[...(prev[level]||[])]; u[index]=!u[index]; return {...prev,[level]:u}; });
  };

  const handleSignIn = async () => {
    try {
      // Try popup first
      await signInWithPopup(auth, provider);
    } catch(e) {
      // If popup blocked or closed, fall back to redirect
      if (
        e.code === "auth/popup-blocked" ||
        e.code === "auth/popup-closed-by-user" ||
        e.code === "auth/cancelled-popup-request"
      ) {
        try {
          await signInWithRedirect(auth, provider);
        } catch(redirectErr) {
          console.error("Redirect sign in failed:", redirectErr);
        }
      } else {
        console.error("Sign in failed:", e);
      }
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setRoadmap(null); setProgress({}); setRole(""); setSprints(null);
  };

  const handleRoleSubmit = () => {
    const trimmed = role.trim();
    if (!trimmed) { setError("Please enter a job role."); return; }
    setError("");
    setStep("questionnaire");
  };

  const handleQuestionnaireComplete = () => {
    setStep("alignment");
  };

  const handleGenerate = async () => {
    setError(""); setRoadmap(null); setProgress({}); setSprints(null); setLoading(true);
    setStep("roadmap");
    try {
       const newRoadmap = await apiFetch("/generate-roadmap", {
        role: role.trim(),
        current_level: profile.current_level || "beginner",
        goal: profile.goal || "get_a_job",
        hours_per_week: profile.hours_per_week || 5,
        existing_knowledge: profile.existing_knowledge || "",
        current_tools: profile.current_tools || "",
        tool_preference: profile.current_tools ? profile.tool_preference : "industry",
      });
      setRoadmap(newRoadmap);
      // Show sprint prompt if no existing plan
      const existingSprint = localStorage.getItem("upskillo_sprints_" + newRoadmap.role);
      if (!existingSprint) {
        setShowSprintPrompt(true);
      } else {
        setSprintPlan(JSON.parse(existingSprint));
        setCurrentWeek(0);
      }
    }
    catch(err) { setError(err.name==="TypeError"?"Cannot connect to backend.":err.message); setStep("input"); }
    finally { setLoading(false); }
  };

  const handleLoadSaved = (saved) => {
    setRoadmap(saved.roadmap);
    setProgress(saved.progress || {});
    setSprints(saved.sprints || null);
    setRole(saved.roadmap.role);
    setStep("roadmap");
    // Load sprint plan
    const sp = localStorage.getItem("upskillo_sprints_" + saved.roadmap.role);
    if (sp) { setSprintPlan(JSON.parse(sp)); setCurrentWeek(0); }
    else { setSprintPlan(null); setShowSprintPrompt(false); }
  };

  const handleReset = () => {
    setRoadmap(null); setRole(""); setError(""); setProgress({});
    setSprints(null); setStep("input"); setTaskProgress({});
    setProfile({ current_level: "", goal: "", hours_per_week: 5, existing_knowledge: "", current_tools: "", tool_preference: "industry" });
  };

  return (
    <div className="app">
      <CustomCursor />
      <div className="bg-grid"/><div className="bg-glow"/>

      <header className="header">
        <div className="logo"><span className="logo-mark">U</span><span className="logo-text">Upskillo</span></div>
        <div className="header-right">
          <StreakBadge streak={streak} isNew={isNew} />
          {!authLoading && user && (
            <button className="my-roadmaps-btn" onClick={() => setShowDashboard(true)}><BookOpen size={13}/> My Roadmaps</button>
          )}
          {saveStatus === "saving" && <span className="save-status saving">↑ Saving…</span>}
          {saveStatus === "saved"  && <span className="save-status saved">✓ Saved</span>}
          {authLoading
            ? <div className="auth-skeleton" />
            : <AuthButton user={user} onSignIn={handleSignIn} onSignOut={handleSignOut} />
          }
        </div>
      </header>

      <main className="main">
        <section className="hero">
          <div className="hero-badge">Powered by AI</div>
          <h1 className="hero-title">From Zero to<br/><span className="hero-accent">Industry-Ready</span></h1>
          <p className="hero-subtitle">Enter any job role and get a personalized, structured roadmap to become professionally job-ready.</p>
        </section>

        {/* ── STEP 1: Role Input ── */}
        {step === "input" && (
          <section className="input-section">
            <div className="input-wrapper">
              <div className="input-icon">⌥</div>
              <input type="text" className="role-input" placeholder="e.g. Backend Developer, UX Designer…"
                value={role} onChange={e=>{setRole(e.target.value);if(error)setError("");}}
                onKeyDown={e=>e.key==="Enter"&&role.trim()&&handleRoleSubmit()} maxLength={100}/>
              <button className="generate-btn" onClick={handleRoleSubmit} disabled={!role.trim()}>
                <span>Next</span><ArrowRight size={15}/>
              </button>
            </div>
            {error && <div className="error-msg"><span>⚠</span> {error}</div>}
            {!authLoading && !user && (
              <div className="signin-nudge">
                <span><Lock size={12}/> Sign in to save your roadmaps across devices</span>
                <button className="nudge-signin-btn" onClick={handleSignIn}>Sign in with Google</button>
              </div>
            )}
            <div className="chips">
              <span className="chips-label">Try:</span>
              {EXAMPLE_ROLES.map(r=><button key={r} className={`chip ${role===r?"chip-active":""}`} onClick={()=>{setRole(r);setError("")}}>{r}</button>)}
            </div>
          </section>
        )}

        {/* ── STEP 2: Questionnaire ── */}
        {step === "questionnaire" && (
          <section className="questionnaire">
            <div className="q-header">
              <button className="q-back" onClick={()=>setStep("input")}><ArrowLeft size={13}/> Back</button>
              <div>
                <p className="q-role-label">Personalizing roadmap for</p>
                <h2 className="q-role-name">{role}</h2>
              </div>
            </div>

            {/* Q1: Current Level */}
            <div className="q-block">
              <p className="q-label">1. What's your current level with <strong>{role}</strong>?</p>
              <div className="q-options">
                {[
                  { value: "beginner",       label: "Complete Beginner",    desc: "Little to no experience" },
                  { value: "some_knowledge", label: "Some Knowledge",       desc: "Basics but not professional" },
                  { value: "intermediate",   label: "Intermediate",         desc: "Some hands-on experience" },
                  { value: "experienced",    label: "Experienced",          desc: "Professional experience" },
                ].map(o => (
                  <button key={o.value}
                    className={`q-option ${profile.current_level===o.value?"q-option-active":""}`}
                    onClick={()=>setProfile(p=>({...p,current_level:o.value}))}>
                    <span className="q-option-label">{o.label}</span>
                    <span className="q-option-desc">{o.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Q2: Goal */}
            <div className="q-block">
              <p className="q-label">2. What's your goal?</p>
              <div className="q-options">
                {[
                  { value: "get_a_job",      label: "Get a Job",           desc: "Land my first role in this field" },
                  { value: "switch_careers", label: "Switch Careers",      desc: "Transition from a different field" },
                  { value: "upskill",        label: "Upskill",             desc: "Advance in my current role" },
                  { value: "freelance",      label: "Go Freelance",        desc: "Work independently with clients" },
                ].map(o => (
                  <button key={o.value}
                    className={`q-option ${profile.goal===o.value?"q-option-active":""}`}
                    onClick={()=>setProfile(p=>({...p,goal:o.value}))}>
                    <span className="q-option-label">{o.label}</span>
                    <span className="q-option-desc">{o.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Q3: Existing Knowledge */}
            <div className="q-block">
              <p className="q-label">3. What do you already know? <span className="q-optional">(optional)</span></p>
              <textarea
                className="q-textarea"
                placeholder={`e.g. "I know basic Python and SQL" or "I've used Figma before"`}
                value={profile.existing_knowledge}
                onChange={e=>setProfile(p=>({...p,existing_knowledge:e.target.value}))}
                rows={3}
              />
            </div>

            {/* Q5: Tools */}
            <div className="q-block">
              <p className="q-label">4. What tools or technologies do you use? <span className="q-optional">(optional)</span></p>
              <textarea
                className="q-textarea"
                placeholder={`e.g. "After Effects, Premiere Pro" or "Vue.js, PHP, MySQL"`}
                value={profile.current_tools}
                onChange={e => setProfile(p => ({ ...p, current_tools: e.target.value }))}
                rows={2}
              />
              {profile.current_tools.trim() && (
                <div className="q-tool-pref">
                  <p className="q-tool-pref-label">Do you want to:</p>
                  <div className="q-tool-options">
                    <button
                      className={`q-tool-btn ${profile.tool_preference === "continue" ? "q-tool-btn-active" : ""}`}
                      onClick={() => setProfile(p => ({ ...p, tool_preference: "continue" }))}
                    >
                      <span className="q-tool-icon">🔄</span>
                      <div>
                        <p className="q-tool-label">Continue with my tools</p>
                        <p className="q-tool-desc">Go deeper in what you already know</p>
                      </div>
                    </button>
                    <button
                      className={`q-tool-btn ${profile.tool_preference === "industry" ? "q-tool-btn-active" : ""}`}
                      onClick={() => setProfile(p => ({ ...p, tool_preference: "industry" }))}
                    >
                      <Trophy size={14}/>
                      <div>
                        <p className="q-tool-label">Learn industry standard</p>
                        <p className="q-tool-desc">Switch to tools top companies use</p>
                      </div>
                    </button>
                  </div>
                </div>
              )}
            </div>


            <button
              className="generate-btn q-generate-btn"
              onClick={handleQuestionnaireComplete}
              disabled={!profile.current_level || !profile.goal}
            >
              <span>See My Alignment Score</span><ArrowRight size={15}/>
            </button>
            {(!profile.current_level || !profile.goal) && (
              <p className="q-hint">Please answer questions 1 and 2 to continue</p>
            )}
          </section>
        )}

        {/* ── STEP 3: Alignment Score ── */}
        {step === "alignment" && (
          <AlignmentScreen
            role={role}
            profile={profile}
            onContinue={handleGenerate}
            onBack={() => setStep("questionnaire")}
          />
        )}

        {step === "roadmap" && loading && <LoadingDots text="Generating your personalized roadmap…"/>}

        {step === "roadmap" && roadmap && !loading && (
          <section className="roadmap-section">
            <div className="roadmap-header">
              <div>
                <p className="roadmap-label">Career Roadmap for</p>
                <h2 className="roadmap-role">{roadmap.role}</h2>
                {profile.current_level && (
                  <div className="profile-badge">
                    {profile.current_level && <span className="profile-chip">{{"beginner":"🌱 Beginner","some_knowledge":"Some Knowledge","intermediate":"Intermediate","experienced":"Experienced"}[profile.current_level]}</span>}
                    {profile.goal && <span className="profile-chip">{{"get_a_job":"Job Seeker","switch_careers":"Career Switch","upskill":"Upskilling","freelance":"Freelance"}[profile.goal]}</span>}
                    {profile.hours_per_week && <span className="profile-chip">⏱ {profile.hours_per_week}h/week</span>}
                  </div>
                )}
              </div>
              <div className="roadmap-actions">
                <button className="market-btn" onClick={()=>setShowJobMarket(true)}><BarChart2 size={13}/> Market</button>
                <button className="skillgap-btn" onClick={()=>setShowSkillGap(true)}><Target size={13}/> Skill Gap</button>
                <button className="sprint-btn" onClick={()=>setShowSprints(true)}><Calendar size={13}/> Sprint</button>
                <button className="jd-btn" onClick={()=>setShowJobAnalyzer(true)}><Search size={13}/> Job Match</button>
                <button className="reset-btn" onClick={handleReset}><RotateCcw size={13}/> New</button>
              </div>
            </div>

            <OverallProgress progress={progress} roadmap={roadmap} onScoreClick={()=>setShowReadiness(true)}/>

            {/* Sprint prompt — shown once after roadmap generates */}
            {showSprintPrompt && !sprintPlan && (
              <SprintPrompt
                roadmap={roadmap} profile={profile}
                onSetup={()=>{ setShowSprintPrompt(false); setShowSprints(true); }}
                onDismiss={()=>setShowSprintPrompt(false)}
              />
            )}

            {/* This Week Widget — shown when sprint plan exists */}
            {sprintPlan && !showSprintPrompt && (
              <ThisWeekWidget
                sprintPlan={sprintPlan}
                currentWeek={currentWeek}
                progress={progress}
                roadmap={roadmap}
                onWeekChange={setCurrentWeek}
                onOpenSprints={()=>setShowSprints(true)}
              />
            )}

            <PriorityGapsBanner roadmap={roadmap} progress={progress} profile={profile}/>

            <div className="roadmap-grid">
              {(() => {
                const currentWeekSkills = sprintPlan?.sprints?.[currentWeek]?.skills?.map(s=>s.skill) || [];
                return ["beginner","intermediate","advanced"].map((level,i) => (
                  <RoadmapCard key={level} level={level} items={roadmap[level]} delay={i*120}
                    checkedItems={progress[level]||new Array(roadmap[level].length).fill(false)}
                    onExpand={(skill,idx)=>setTaskModal({skill,level,index:idx})}
                    onChallenge={(skill,lvl,idx)=>setChallengeModal({skill,level:lvl,index:idx})}
                    isSkillAccessible={isSkillAccessible}
                    isChallengeUnlocked={isChallengeUnlocked}
                    isCheckboxUnlocked={isCheckboxUnlocked}
                    challengeScores={challengeScores}
                    currentWeekSkills={currentWeekSkills}
                  />
                ));
              })()}
            </div>

            {/* Save nudge for guests */}
            {!user && (
              <div className="roadmap-save-nudge">
                <span>⚠ You're not signed in — progress is saved locally only.</span>
                <button className="nudge-signin-btn" onClick={handleSignIn}><span>Sign in to sync</span><ArrowRight size={13}/></button>
              </div>
            )}

            <div className="roadmap-footer">
              <span className="footer-dot"/>
              Check skills · Action plans · Challenges · Job match · Sprint · Score
            </div>
          </section>
        )}
      </main>

      <footer className="footer"><p>© 2025 Upskillo · AI-powered career acceleration</p></footer>

      {taskModal && (
        <TaskModal
          skill={taskModal.skill}
          role={roadmap.role}
          initialChecked={taskProgress[taskModal.skill] || []}
          onDayCheck={(skill, checked) => {
            setTaskProgress(prev => {
              const updated = { ...prev, [skill]: checked };
              if (roadmap) localStorage.setItem(`upskillo_tasks_${roadmap.role}`, JSON.stringify(updated));
              return updated;
            });
          }}
          onClose={()=>setTaskModal(null)}
        />
      )}
      {challengeModal && (
        <ChallengeModal
          skill={challengeModal.skill} role={roadmap.role}
          level={challengeModal.level} index={challengeModal.index}
          onClose={()=>setChallengeModal(null)}
          onChallengeComplete={handleChallengeComplete}
        />
      )}
      {showJobAnalyzer && <JobAnalyzer roadmap={roadmap} progress={progress} onClose={()=>setShowJobAnalyzer(false)}/>}
      {showReadiness   && <ReadinessPanel roadmap={roadmap} progress={progress} onClose={()=>setShowReadiness(false)}/>}
      {showSprints     && <SprintModal roadmap={roadmap} progress={progress} onClose={()=>setShowSprints(false)}/>}
      {showDashboard   && <Dashboard user={user} onLoad={handleLoadSaved} onClose={()=>setShowDashboard(false)}/>}
      {showJobMarket   && <JobMarketModal role={roadmap.role} onClose={()=>setShowJobMarket(false)}/>}
      {showSkillGap    && (
        <SkillGapModal
          role={roadmap.role}
          currentLevel={profile.current_level || "beginner"}
          completedSkills={["beginner","intermediate","advanced"].flatMap(l =>
            (roadmap[l]||[]).filter((_,i) => progress[l]?.[i])
          )}
          onClose={()=>setShowSkillGap(false)}
        />
      )}
    </div>
  );
}
