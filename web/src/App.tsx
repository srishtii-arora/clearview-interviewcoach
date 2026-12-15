import React, { createContext, FormEvent, PropsWithChildren, useContext, useEffect, useRef, useState } from "react";
import { Link, NavLink, Navigate, Outlet, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom";
import { Activity, ArrowDownRight, ArrowRight, ArrowUpRight, AudioLines, BookOpen, Check, ChevronDown, CircleHelp, Clock3, Eye, FileText, History, Home, Info, Lightbulb, LoaderCircle, LogOut, Menu, Mic, Play, Plus, ShieldCheck, Sparkles, Star, Trash2, TrendingUp, Video, X } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, PracticeSession, Question } from "./api";

type User = { id: string; name: string; email: string };
type AuthContextValue = { user: User | null; ready: boolean; signIn: (email: string, password: string, name?: string) => Promise<void>; signOut: () => void };
const AuthContext = createContext<AuthContextValue | null>(null);
function useAuth() { const value = useContext(AuthContext); if (!value) throw new Error("Auth provider missing"); return value; }

function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const token = localStorage.getItem("coach_token");
    if (!token) { setReady(true); return; }
    api<{ user: User }>("/auth/me").then(x => setUser(x.user)).catch(() => localStorage.removeItem("coach_token")).finally(() => setReady(true));
  }, []);
  const signIn = async (email: string, password: string, name?: string) => {
    const path = name ? "/auth/register" : "/auth/login";
    const payload = name ? { name, email, password } : { email, password };
    const data = await api<{ token: string; user: User }>(path, { method: "POST", body: JSON.stringify(payload) });
    localStorage.setItem("coach_token", data.token); setUser(data.user);
  };
  const signOut = () => { localStorage.removeItem("coach_token"); setUser(null); };
  return <AuthContext.Provider value={{ user, ready, signIn, signOut }}>{children}</AuthContext.Provider>;
}

function App() {
  return <AuthProvider><Routes><Route path="/login" element={<AuthPage />} /><Route element={<Protected />}><Route element={<Shell />}>
    <Route index element={<Dashboard />} /><Route path="questions" element={<Questions />} /><Route path="practice/:questionId" element={<Practice />} />
    <Route path="session/:sessionId" element={<SessionPage />} /><Route path="history" element={<HistoryPage />} />
  </Route></Route><Route path="*" element={<Navigate to="/" replace />} /></Routes></AuthProvider>;
}

function Protected() {
  const { user, ready } = useAuth();
  if (!ready) return <div className="boot"><LoaderCircle className="spin" /> Preparing your space…</div>;
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}

function AuthPage() {
  const { user, signIn } = useAuth();
  const navigate = useNavigate();
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (user) return <Navigate to="/" replace />;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const form = new FormData(event.currentTarget);
    try { await signIn(String(form.get("email")), String(form.get("password")), register ? String(form.get("name")) : undefined); navigate("/"); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not sign in."); }
    finally { setBusy(false); }
  }
  return <div className="auth-page">
    <div className="auth-art"><div className="auth-brand"><div className="brand-mark"><Sparkles size={19} /></div> clearview</div>
      <div className="art-copy"><p className="eyebrow light">A calmer kind of practice</p><h1>Make space<br />for your best<br /><em>answer.</em></h1><p>Thoughtful feedback for the moments that matter.</p></div>
      <div className="art-note"><span className="mini-orb"><Activity size={16} /></span><span>Small practice.<br /><strong>Steadier progress.</strong></span></div>
      <div className="art-shape shape-one" /><div className="art-shape shape-two" />
    </div>
    <div className="auth-form-wrap"><div className="auth-form-box">
      <p className="eyebrow">YOUR PRACTICE SPACE</p><h2>{register ? "Create your account" : "Welcome back"}</h2>
      <p className="muted">{register ? "A little practice goes a long way." : "Pick up where your practice left off."}</p>
      <form onSubmit={submit} className="form-stack">
        {register && <label>Your name<input name="name" autoComplete="name" placeholder="e.g. Aanya Sharma" minLength={2} required /></label>}
        <label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></label>
        <label>Password<input name="password" type="password" autoComplete={register ? "new-password" : "current-password"} placeholder={register ? "At least 8 characters" : "Enter your password"} minLength={register ? 8 : 1} required /></label>
        {error && <div role="alert" className="inline-error"><CircleHelp size={16} />{error}</div>}
        <button className="button primary wide" disabled={busy}>{busy ? <LoaderCircle className="spin" size={17} /> : null}{register ? "Create account" : "Sign in"}<ArrowRight size={16} /></button>
      </form>
      <p className="auth-switch">{register ? "Already have an account?" : "New here?"} <button onClick={() => { setRegister(!register); setError(""); }}>{register ? "Sign in" : "Create an account"}</button></p>
      <div className="privacy-note"><ShieldCheck size={16} /><span>Your practice data is private to your account.</span></div>
    </div></div>
  </div>;
}

function Shell() {
  const { user, signOut } = useAuth();
  const [mobileNav, setMobileNav] = useState(false);
  const location = useLocation().pathname;
  const title = location.startsWith("/practice") ? "Practice session" : location.startsWith("/session") ? "Feedback report" : location === "/questions" ? "Choose a question" : location === "/history" ? "Your sessions" : "Your practice space";
  const initials = user?.name.split(/\s+/).slice(0, 2).map(x => x[0]).join("").toUpperCase() || "U";
  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? "open" : ""}`}>
      <Link to="/" className="brand"><span className="brand-mark"><Sparkles size={18} /></span><span>clearview</span></Link>
      <div className="workspace-label">PRACTICE SPACE</div>
      <nav className="side-nav">
        <NavLink to="/" end onClick={() => setMobileNav(false)}><Home size={18} />Overview</NavLink>
        <NavLink to="/questions" onClick={() => setMobileNav(false)}><BookOpen size={18} />Questions</NavLink>
        <NavLink to="/history" onClick={() => setMobileNav(false)}><History size={18} />Session history</NavLink>
      </nav>
      <div className="side-spacer" />
      <div className="sidebar-help"><span className="help-icon"><Lightbulb size={16} /></span><strong>A gentle reminder</strong><p>Every attempt is useful practice. Focus on one thing to improve at a time.</p></div>
      <div className="side-profile"><div className="avatar">{initials}</div><div className="profile-copy"><strong>{user?.name}</strong><span>{user?.email}</span></div><button className="icon-button" title="Sign out" aria-label="Sign out" onClick={signOut}><LogOut size={17} /></button></div>
    </aside>
    {mobileNav && <button className="nav-scrim" onClick={() => setMobileNav(false)} aria-label="Close navigation" />}
    <main className="main-area">
      <header className="topbar"><button className="mobile-menu icon-button" aria-label="Open navigation" onClick={() => setMobileNav(true)}><Menu size={20} /></button><div className="crumb"><span>Clearview</span><span className="slash">/</span><strong>{title}</strong></div><div className="topbar-right"><span className="privacy-pill"><ShieldCheck size={14} />Private practice</span><div className="avatar small-avatar">{initials}</div></div></header>
      <div className="page-content"><Outlet /></div>
    </main>
  </div>;
}

function PageHeading({ eyebrow, title, text, action }: { eyebrow?: string; title: string; text?: string; action?: React.ReactNode }) {
  return <div className="page-heading"><div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h1>{title}</h1>{text && <p className="muted heading-text">{text}</p>}</div>{action}</div>;
}

function Loading({ label = "Loading your practice space…" }: { label?: string }) { return <div className="loading-state"><LoaderCircle className="spin" size={20} /><span>{label}</span></div>; }
function ErrorBox({ message }: { message: string }) { return <div className="error-box" role="alert"><CircleHelp size={18} /><span>{message}</span></div>; }
function formatDate(date: string) { return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(date)); }

type DashboardData = { totalSessions: number; completedSessions: number; averageReadiness: number | null; trend: { date: string; score: number; content?: number; vocal?: number; visual?: number; question: string }[] };
function Dashboard() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<DashboardData | null>(null);
  const [sessions, setSessions] = useState<PracticeSession[]>([]);
  const [error, setError] = useState("");
  useEffect(() => { Promise.all([api<DashboardData>("/dashboard"), api<{ sessions: PracticeSession[] }>("/sessions?limit=4")]).then(([a, b]) => { setSummary(a); setSessions(b.sessions); }).catch(e => setError(e.message)); }, []);
  if (error) return <><PageHeading eyebrow="YOUR PRACTICE SPACE" title={`Welcome, ${user?.name.split(" ")[0] || "there"}`} text="A little practice, then a little more." /><ErrorBox message={error} /></>;
  if (!summary) return <Loading />;
  const hasScores = summary.trend.length > 0;
  return <div className="dashboard-page">
    <PageHeading eyebrow="ONE STEP AT A TIME" title={`Welcome back, ${user?.name.split(" ")[0] || "there"}`} text="Your next good answer starts with a little practice." action={<Link className="button primary" to="/questions"><Plus size={17} />Start a practice session</Link>} />
    <div className="welcome-banner"><div className="welcome-copy"><div className="banner-kicker"><span className="kicker-dot" /> YOUR NEXT STEP</div><h2>Show up as you are.<br /><em>Build from there.</em></h2><p>Pick a question, record your answer, and get feedback you can use.</p><Link to="/questions" className="banner-link">Choose a question <ArrowRight size={16} /></Link></div><div className="banner-illustration" aria-hidden="true"><div className="orbit orbit-a" /><div className="orbit orbit-b" /><div className="banner-sun"><Sparkles size={27} /></div><div className="banner-leaf leaf-a" /><div className="banner-leaf leaf-b" /><span className="decor-dot dot-a" /><span className="decor-dot dot-b" /><span className="decor-dot dot-c" /></div></div>
    <div className="stat-grid">
      <div className="stat-card"><div className="stat-top"><span>Practice sessions</span><span className="stat-icon green"><Activity size={17} /></span></div><strong>{summary.totalSessions}</strong><small>Each one is progress</small></div>
      <div className="stat-card"><div className="stat-top"><span>Average readiness</span><span className="stat-icon peach"><TrendingUp size={17} /></span></div><strong>{summary.averageReadiness === null ? "—" : <>{summary.averageReadiness}<small className="score-unit"> / 100</small></>}</strong><small>{summary.averageReadiness === null ? "Your first score will appear here" : "Across completed practice"}</small></div>
      <div className="stat-card"><div className="stat-top"><span>Feedback reports</span><span className="stat-icon lavender"><FileText size={17} /></span></div><strong>{summary.completedSessions}</strong><small>Ready when you are</small></div>
    </div>
    <div className="dashboard-grid">
      <section className="panel chart-panel"><div className="panel-heading"><div><h3>Your progress</h3><p>Readiness score across completed sessions</p></div>{hasScores && <span className="chart-label"><span />Readiness</span>}</div>
        {hasScores ? <div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><AreaChart data={summary.trend} margin={{ top: 12, right: 12, left: -19, bottom: 0 }}><defs><linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#76a98d" stopOpacity={0.22} /><stop offset="95%" stopColor="#76a98d" stopOpacity={0} /></linearGradient></defs><CartesianGrid vertical={false} stroke="#edf0eb" strokeDasharray="3 5" /><XAxis dataKey="date" tickFormatter={v => new Intl.DateTimeFormat("en", { day: "numeric", month: "short" }).format(new Date(v))} axisLine={false} tickLine={false} tick={{ fill: "#98a29b", fontSize: 11 }} dy={10} /><YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} axisLine={false} tickLine={false} tick={{ fill: "#98a29b", fontSize: 11 }} /><Tooltip contentStyle={{ border: "1px solid #e8ece6", borderRadius: 12, boxShadow: "0 8px 30px #23382d12", fontSize: 12 }} formatter={(v: any) => [`${v} / 100`, "Readiness"]} labelFormatter={(v: any) => formatDate(String(v))} /><Area type="monotone" dataKey="score" stroke="#4a8566" strokeWidth={2.5} fill="url(#scoreFill)" activeDot={{ r: 5, fill: "#4a8566", stroke: "#fff", strokeWidth: 3 }} /></AreaChart></ResponsiveContainer></div> : <div className="empty-chart"><div className="empty-chart-icon"><TrendingUp size={21} /></div><strong>Your progress will take shape here</strong><span>Finish a practice session to see your first score.</span><Link to="/questions" className="text-link">Start your first practice <ArrowRight size={15} /></Link></div>}
      </section>
      <section className="panel focus-panel"><div className="panel-heading"><div><h3>What we'll look at</h3><p>Three parts of your answer</p></div><Info size={16} className="subtle-icon" /></div><div className="focus-list"><div className="focus-item"><span className="focus-icon violet"><Eye size={18} /></span><div><strong>On-camera presence</strong><p>Camera-facing time and head steadiness</p></div></div><div className="focus-item"><span className="focus-icon blue"><AudioLines size={18} /></span><div><strong>Vocal delivery</strong><p>Pace, pitch variation, and filler words</p></div></div><div className="focus-item"><span className="focus-icon amber"><Sparkles size={18} /></span><div><strong>Answer content</strong><p>Relevance, completeness, and phrasing</p></div></div></div><div className="gentle-note"><Lightbulb size={15} /><span>Scores are estimates for practice, not predictions.</span></div></section>
    </div>
    <section className="panel recent-panel"><div className="panel-heading"><div><h3>Recent sessions</h3><p>Your latest practice, all in one place</p></div><Link to="/history" className="text-link">View history <ArrowRight size={15} /></Link></div>
      {sessions.length ? <div className="session-list">{sessions.map(s => <SessionRow key={s._id} session={s} />)}</div> : <div className="empty-inline"><span className="empty-bubble"><BookOpen size={18} /></span><div><strong>No sessions yet</strong><p>Choose a question when you're ready to begin.</p></div><Link to="/questions" className="button soft small-button">Browse questions <ArrowRight size={14} /></Link></div>}
    </section>
    <p className="footnote"><ShieldCheck size={14} /> Your practice recordings are temporary. Your reports stay private to your account.</p>
  </div>;
}

function scoreLabel(session: PracticeSession) {
  if (session.status === "processing" || session.status === "queued") return "In progress";
  if (session.status === "failed" || session.status === "ready") return "Needs retry";
  return session.scores?.overall == null ? "Partial report" : `${session.scores.overall} / 100`;
}
function SessionRow({ session, onDelete }: { session: PracticeSession; onDelete?: (id: string) => void }) {
  return <div className="session-row"><div className="session-date"><span className="session-day">{new Intl.DateTimeFormat("en", { day: "2-digit" }).format(new Date(session.createdAt))}</span><span>{new Intl.DateTimeFormat("en", { month: "short" }).format(new Date(session.createdAt))}</span></div><div className="session-title"><strong>{session.questionSnapshot?.prompt || "Practice session"}</strong><span>{session.questionSnapshot?.category || "Practice"} <span className="bullet-sep">·</span> {formatDate(session.createdAt)}</span></div><span className={`status-chip status-${session.status}`}>{scoreLabel(session)}</span><Link to={`/session/${session._id}`} className="row-arrow" aria-label="Open session"><ArrowRight size={17} /></Link>{onDelete && <button className="row-delete icon-button" title="Delete session" aria-label="Delete session" onClick={() => onDelete(session._id)}><Trash2 size={16} /></button>}</div>;
}

function Questions() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [newCategory, setNewCategory] = useState("");
  const [editing, setEditing] = useState<Question | null>(null);
  const [busy, setBusy] = useState(false);
  const [categories, setCategories] = useState<{ name: string; isBuiltIn: boolean }[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("Placement interview");
  const load = () => Promise.all([api<{ questions: Question[] }>("/questions"), api<{ categories: { name: string; isBuiltIn: boolean }[] }>("/question-categories")]).then(([q, c]) => { setQuestions(q.questions); setCategories(c.categories); }).catch(e => setError(e.message));
  useEffect(() => { void load(); }, []);
  async function saveQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const form = new FormData(event.currentTarget);
    const payload = { prompt: String(form.get("prompt") || ""), category: selectedCategory, difficulty: String(form.get("difficulty") || "Foundational"), rubric: String(form.get("rubric") || "").split("\n").map(x => x.trim()).filter(Boolean) };
    try {
      await api(`/questions${editing ? `/${editing._id}` : ""}`, { method: editing ? "PATCH" : "POST", body: JSON.stringify(payload) });
      setShowForm(false); setEditing(null); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save this question."); }
    finally { setBusy(false); }
  }
  async function createCategory() {
    setError(""); setBusy(true);
    try {
      const result = await api<{ category: { name: string; isBuiltIn: boolean } }>("/question-categories", { method: "POST", body: JSON.stringify({ name: newCategory }) });
      setCategories(current => [...current, result.category].sort((a, b) => a.name.localeCompare(b.name)));
      setSelectedCategory(result.category.name); setNewCategory(""); setShowCategoryForm(false);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not create the category."); }
    finally { setBusy(false); }
  }
  async function deleteQuestion(question: Question) {
    if (!window.confirm("Delete this question? Past practice reports will stay in your history.")) return;
    try { await api(`/questions/${question._id}`, { method: "DELETE" }); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not delete this question."); }
  }
  function questionCard(q: Question, i: number) { return <article className={`question-card ${expanded === q._id ? "expanded" : ""}`} key={q._id}>
    <div className="question-card-top"><span className="q-number">{String(i + 1).padStart(2, "0")}</span><span className="difficulty">{q.difficulty}</span></div>
    <h3>{q.prompt}</h3><button className="rubric-toggle" onClick={() => setExpanded(expanded === q._id ? null : q._id)} aria-expanded={expanded === q._id}>{expanded === q._id ? "Hide" : "See"} feedback rubric <ChevronDown size={14} className={expanded === q._id ? "rotate" : ""} /></button>
    {expanded === q._id && <ul className="rubric-list">{q.rubric.map((r, ri) => <li key={ri}><Check size={14} />{r}</li>)}</ul>}
    <div className="question-card-actions"><Link to={`/practice/${q._id}`} className="button card-button">Practise <ArrowRight size={15} /></Link>{q.isCustom && <><button className="button quiet card-button" onClick={() => { setEditing(q); setSelectedCategory(q.category); setShowCategoryForm(false); setShowForm(true); }}>Edit</button><button className="button quiet card-button" onClick={() => void deleteQuestion(q)} aria-label="Delete question"><Trash2 size={14} /></button></>}</div>
  </article>; }
  return <div><PageHeading eyebrow="QUESTION BANK" title="What would you like to practise?" text="Choose a topic, then add your own questions or use a prompt from the bank." action={<div className="question-page-actions"><button className="button soft" onClick={() => { setShowCategoryForm(x => !x); setShowForm(false); }}><Plus size={16} />Create category</button><button className="button primary" onClick={() => { setEditing(null); setSelectedCategory(categories[0]?.name || "Placement interview"); setShowForm(x => !x); setShowCategoryForm(false); }}><Plus size={17} />Add your question</button></div>} />
    <div className="question-intro"><span className="question-intro-icon"><BookOpen size={18} /></span><span>Your questions stay private to your account. Categories keep topics such as DSA and Machine Learning organised.</span><span className="question-count">{questions.length} prompts</span></div>
    {error && <ErrorBox message={error} />}
    {showCategoryForm && <div className="panel category-create-panel"><div><strong>Create a practice category</strong><p>Examples: DSA, Machine Learning, HR round, or Operating Systems.</p></div><input aria-label="New category name" value={newCategory} onChange={e => setNewCategory(e.target.value)} maxLength={60} placeholder="e.g. DSA" onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); void createCategory(); } }} /><button className="button primary" onClick={() => void createCategory()} disabled={busy || newCategory.trim().length < 2}>{busy ? <LoaderCircle className="spin" size={16} /> : <Plus size={16} />}Save category</button></div>}
    {showForm && <form className="panel custom-question-form" onSubmit={saveQuestion}><div className="panel-heading"><div><h3>{editing ? "Edit your question" : "Add a practice question"}</h3><p>Add a question and optional points to look for in your answer.</p></div><button type="button" className="icon-button" aria-label="Close" onClick={() => { setShowForm(false); setEditing(null); }}><X size={17} /></button></div>
      <label>Question<textarea name="prompt" defaultValue={editing?.prompt || ""} placeholder="e.g. Tell me about a time you solved a difficult problem." minLength={8} maxLength={500} required /></label>
      <div className="custom-question-fields"><label>Category<select name="category" value={selectedCategory} onChange={e => setSelectedCategory(e.target.value)} required>{categories.map(category => <option key={category.name} value={category.name}>{category.name}{category.isBuiltIn ? " · built in" : ""}</option>)}</select></label><label>Difficulty<select name="difficulty" defaultValue={editing?.difficulty || "Foundational"}><option>Foundational</option><option>Intermediate</option></select></label></div>
      <label>Feedback points <span className="field-hint">Optional · one per line</span><textarea name="rubric" defaultValue={editing?.rubric?.join("\n") || ""} placeholder={"Answers the question directly\nGives a specific example\nExplains the outcome"} /></label>
      <div className="custom-form-actions"><button className="button primary" disabled={busy}>{busy ? <LoaderCircle className="spin" size={16} /> : <Check size={16} />}{editing ? "Save changes" : "Save question"}</button><button type="button" className="button soft" onClick={() => { setShowForm(false); setEditing(null); }}>Cancel</button></div>
    </form>}
    {categories.map((category, ci) => { const grouped = questions.filter(q => q.category === category.name); return <section className="question-section" key={category.name}><div className="section-title"><span className={`section-index index-${ci % 2}`}>{String(ci + 1).padStart(2, "0")}</span><div><h2>{category.name}</h2><p>{category.isBuiltIn ? category.name === "Academic viva" ? "Explain concepts clearly and show your understanding." : "Practise sharing your experience and approach." : "Your saved topic category."}</p></div><span className="section-count">{grouped.length} questions</span></div>{grouped.length ? <div className="question-grid">{grouped.map(questionCard)}</div> : <div className="empty-category"><span>No questions in this category yet.</span><button className="text-link" onClick={() => { setSelectedCategory(category.name); setEditing(null); setShowForm(true); }}>Add a question <ArrowRight size={14} /></button></div>}</section>; })}
    {!questions.length && !error && <Loading label="Loading questions…" />}
  </div>;
}

function Practice() {
  const { questionId = "" } = useParams();
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const elapsedRef = useRef(0);
  const [question, setQuestion] = useState<Question | null>(null);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [preview, setPreview] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [sessionId, setSessionId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { api<{ questions: Question[] }>("/questions").then(x => setQuestion(x.questions.find(q => q._id === questionId) || null)).catch(e => setError(e.message)); }, [questionId]);
  useEffect(() => { if (videoRef.current && streamRef.current) videoRef.current.srcObject = streamRef.current; }, [recording]);
  useEffect(() => { if (!recording) return; const timer = window.setInterval(() => { const next = elapsedRef.current + 1; elapsedRef.current = next; setElapsed(next); if (next >= 180 && recorderRef.current?.state === "recording") { recorderRef.current.stop(); setRecording(false); } }, 1000); return () => window.clearInterval(timer); }, [recording]);
  useEffect(() => () => { streamRef.current?.getTracks().forEach(t => t.stop()); if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function begin() {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { setError("This browser cannot record audio and video. Try a recent version of Chrome, Edge, or Firefox."); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } } });
      streamRef.current = stream;
      const created = await api<{ session: PracticeSession }>("/sessions", { method: "POST", body: JSON.stringify({ questionId }) });
      setSessionId(created.session._id);
      const mimeType = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find(x => MediaRecorder.isTypeSupported(x));
      if (!mimeType) throw new Error("This browser cannot create a supported WebM recording. Try a recent version of Chrome, Edge, or Firefox.");
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];
      recorder.ondataavailable = event => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.onstop = () => {
        const output = new Blob(chunksRef.current, { type: mimeType });
        setBlob(output); setPreview(URL.createObjectURL(output));
        stream.getTracks().forEach(t => t.stop()); streamRef.current = null;
      };
      recorderRef.current = recorder; recorder.start(1000); elapsedRef.current = 0; setElapsed(0); setRecording(true);
    } catch (e) {
      streamRef.current?.getTracks().forEach(t => t.stop()); streamRef.current = null;
      const message = e instanceof Error && e.name === "NotAllowedError" ? "Camera or microphone access was denied. Allow access in your browser settings, then try again." : e instanceof Error && e.name === "NotFoundError" ? "We couldn't find a camera or microphone connected to this device." : e instanceof Error ? e.message : "We couldn't start the recording.";
      setError(message);
    }
  }
  function stop() { if (recorderRef.current?.state === "recording") recorderRef.current.stop(); setRecording(false); }
  function retake() { if (preview) URL.revokeObjectURL(preview); setPreview(null); setBlob(null); elapsedRef.current = 0; setElapsed(0); setSessionId(""); setError(""); }
  async function submitRecording() {
    if (!sessionId || !blob) return;
    setBusy(true); setError("");
    try {
      const data = new FormData(); data.append("recording", blob, blob.type.includes("mp4") ? "answer.mp4" : "answer.webm");
      await api(`/sessions/${sessionId}/recording`, { method: "POST", body: data });
      navigate(`/session/${sessionId}`);
    } catch (e) { setError(e instanceof Error ? e.message : "Upload failed. You can try again."); }
    finally { setBusy(false); }
  }

  if (!question && !error) return <Loading label="Opening your question…" />;
  if (!question) return <><PageHeading title="Question unavailable" text="This prompt may have been removed from the question bank." /><ErrorBox message={error || "Choose another question to continue."} /><Link className="button soft" to="/questions">Back to question bank</Link></>;
  return <div className="practice-page"><PageHeading eyebrow={question.category.toUpperCase()} title="Take your time. Begin when ready." text="Your recording stays local until you choose to submit it for analysis." action={<Link to="/questions" className="button quiet">Exit practice</Link>} />
    <div className="practice-layout"><section className="panel record-panel">
      <div className="record-panel-top"><span className="record-label"><span className={recording ? "recording-dot" : "record-idle-dot"} />{recording ? "RECORDING" : preview ? "REVIEW YOUR ANSWER" : "YOUR RECORDING"}</span>{recording && <span className="timer">{String(Math.floor(elapsed / 60)).padStart(2, "0")}:{String(elapsed % 60).padStart(2, "0")} <span>/ 03:00</span></span>}</div>
      <div className={`video-stage ${recording ? "is-recording" : ""}`}>
        {recording ? <video ref={videoRef} autoPlay muted playsInline /> : preview ? <video src={preview} controls playsInline /> : <div className="camera-placeholder"><div className="camera-orbit"><Video size={31} /></div><strong>A quiet moment to gather your thoughts</strong><span>Camera and microphone turn on when you begin.</span></div>}
        {recording && <span className="live-tag"><i /> LIVE</span>}
      </div>
      <div className="record-actions">{recording ? <button className="button stop-button" onClick={stop}><span className="stop-square" />Stop recording</button> : preview ? <><button className="button soft" onClick={retake}><History size={16} />Retake</button><button className="button primary" onClick={submitRecording} disabled={busy}>{busy ? <LoaderCircle className="spin" size={16} /> : <ArrowRight size={16} />}Submit for feedback</button></> : <button className="button primary" onClick={begin}><span className="record-start"><Play size={11} fill="currentColor" /></span>Start recording</button>}</div>
      {error && <ErrorBox message={error} />}
      <div className="record-privacy"><ShieldCheck size={16} /><span>Nothing is uploaded until you submit. Temporary media is deleted after analysis.</span></div>
    </section>
    <aside className="practice-side"><div className="panel question-prompt-panel"><span className="prompt-tag"><BookOpen size={14} />YOUR QUESTION</span><h2>{question.prompt}</h2><span className="difficulty">{question.difficulty}</span><div className="prompt-divider" /><h4>Things to keep in mind</h4><ul>{question.rubric.map((r, i) => <li key={i}><span>{String(i + 1).padStart(2, "0")}</span>{r}</li>)}</ul></div>
      <div className="practice-tip"><span className="tip-icon"><Lightbulb size={17} /></span><div><strong>A small tip</strong><p>Take a breath, organise your thoughts, and answer in your own words. There is no perfect script.</p></div></div>
      <p className="duration-note"><Clock3 size={14} /> Recordings are limited to 3 minutes.</p>
    </aside></div>
    <p className="estimate-note"><Info size={14} /> Feedback is an estimate to help you practise. Camera direction is not a measure of your personality or actual confidence.</p>
  </div>;
}

function SessionPage() {
  const { sessionId = "" } = useParams();
  const [session, setSession] = useState<PracticeSession | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true; let timer: number | undefined;
    const load = async () => {
      try {
        const result = await api<{ session: PracticeSession }>(`/sessions/${sessionId}`);
        if (!active) return;
        setSession(result.session); setError("");
        if (["queued", "processing"].includes(result.session.status)) timer = window.setTimeout(load, 2400);
      } catch (e) { if (active) setError(e instanceof Error ? e.message : "Couldn't load this session."); }
    };
    void load(); return () => { active = false; if (timer) window.clearTimeout(timer); };
  }, [sessionId]);
  if (error) return <><PageHeading title="Couldn't open this session" /><ErrorBox message={error} /><Link to="/history" className="button soft">Back to history</Link></>;
  if (!session) return <Loading label="Loading your report…" />;
  if (["queued", "processing"].includes(session.status)) return <div className="analysis-page"><PageHeading eyebrow="YOUR SESSION" title="Your answer is being reviewed" text="We are working through the available signals. This may take a little while." /><div className="processing-card"><div className="processing-visual"><div className="processing-ring ring-one" /><div className="processing-ring ring-two" /><span><Sparkles size={23} /></span></div><h2>A moment to reflect</h2><p>Checking your recording, vocal delivery, and answer against the question rubric.</p><div className="processing-steps"><span className="done"><Check size={14} />Recording received</span><span className="active"><LoaderCircle className="spin" size={14} />Analysing your answer</span><span><Clock3 size={14} />Preparing your feedback</span></div><div className="analysis-q">{session.questionSnapshot?.prompt}</div></div><p className="footnote centered"><ShieldCheck size={14} /> Raw media is temporary and will be removed when analysis finishes.</p></div>;
  if (session.status === "ready") return <div className="analysis-page"><PageHeading title="This session is ready when you are" text="The recording hasn't been submitted yet." /><Link to={`/practice/${(session as any).questionId}`} className="button primary">Record an answer <ArrowRight size={16} /></Link></div>;
  return <Report session={session} />;
}

function Metric({ label, value, suffix, note, icon }: { label: string; value: string | number | null | undefined; suffix?: string; note?: string; icon: React.ReactNode }) {
  const missing = value === null || value === undefined;
  return <div className="metric-card"><span className="metric-icon">{icon}</span><span className="metric-label">{label}</span><strong>{missing ? "—" : <>{value}{suffix && <small>{suffix}</small>}</>}</strong><span className="metric-note">{missing ? "Not enough reliable data" : note}</span></div>;
}

function Report({ session }: { session: PracticeSession }) {
  const navigate = useNavigate();
  const score = session.scores?.overall;
  const scores = session.scores?.components;
  const visual = session.rawMetrics?.visual || {};
  const audio = session.rawMetrics?.audio || {};
  const content = session.rawMetrics?.content || {};
  const feedback = session.feedback || {};
  const demo = session.analysisMeta?.mode === "demo";
  async function remove() { if (!window.confirm("Delete this session and its saved transcript and feedback?")) return; await api(`/sessions/${session._id}`, { method: "DELETE" }); navigate("/history"); }
  return <div className="report-page">
    <PageHeading eyebrow={`${session.questionSnapshot?.category || "PRACTICE"} · ${formatDate(session.createdAt).toUpperCase()}`} title="A little more insight for next time" text={session.questionSnapshot?.prompt} action={<button className="button quiet" onClick={remove}><Trash2 size={15} />Delete session</button>} />
    {demo && <div className="demo-banner"><Info size={17} /><div><strong>Demonstration report</strong><span>{session.analysisMeta?.notice || "These values are illustrative and were not generated from your recording."}</span></div></div>}
    {session.status === "failed" && <ErrorBox message={session.errorMessage || "We couldn't analyse this recording."} />}
    <section className="report-hero panel"><div className="readiness-dial" style={{ "--score-angle": `${(score || 0) * 3.6}deg` } as React.CSSProperties}><div className="dial-inner"><span>READINESS</span><strong>{score == null ? "—" : score}</strong><small>{score == null ? "No score" : "/ 100"}</small></div></div><div className="readiness-copy"><span className={`status-chip status-${session.status}`}>{score == null ? "Score unavailable" : session.status === "complete" ? "Your report is ready" : "Provisional score"}</span><h2>{score == null ? "A few more signals would help" : score >= 75 ? "A steady answer to build on" : score >= 55 ? "Good foundations to grow" : "A useful first step"}</h2><p>{score == null ? "Try again in a quiet place with your face and voice clearly captured." : "Use this as a starting point. Pick one suggestion and try it in your next practice."}</p><div className="score-weight-note"><Info size={14} />{session.scores?.provisional ? `Provisional · excluded: ${(session.scores.omitted || []).join(", ") || "some signals"}` : "Weighted across content, vocal delivery, and visual behavior"}</div></div><div className="component-scores">{[["Content", scores?.content, "content"], ["Voice", scores?.vocal, "vocal"], ["Presence", scores?.visual, "visual"]].map(([label, value, key]) => <div className="component-row" key={String(key)}><span>{label}</span><div className="mini-bar"><i style={{ width: `${typeof value === "number" ? value : 0}%` }} /></div><strong>{typeof value === "number" ? value : "—"}</strong></div>)}</div></section>
    <div className="report-section-head"><div><p className="eyebrow">THE DETAILS</p><h2>What we noticed</h2></div><span className="data-quality"><span className="quality-dot" /> Estimates based on this recording</span></div>
    <div className="metric-grid"><Metric label="Face detected in frames" value={visual.faceVisiblePercent} suffix="%" note="Share of sampled frames where a face was detected" icon={<Eye size={17} />} /><Metric label="Head steadiness" value={visual.headStabilityScore} suffix=" / 100" note={visual.headPoseReliability ? `${visual.headPoseReliability} frame coverage · estimated head movement` : undefined} icon={<Activity size={17} />} /><Metric label="Speaking pace" value={audio.paceWpm} suffix=" wpm" note={audio.reliability ? `${audio.reliability} confidence` : undefined} icon={<AudioLines size={17} />} /><Metric label="Pitch variation" value={audio.pitchVariationSemitones} suffix=" st" note={audio.reliability ? `${audio.reliability} confidence` : undefined} icon={<Mic size={17} />} /><Metric label="Filler words" value={audio.fillerRatePer100} suffix=" / 100 words" note={typeof audio.fillerCount === "number" ? `${audio.fillerCount} identified` : undefined} icon={<MessageIcon />} /></div>
    <div className="report-grid"><section className="panel feedback-panel"><div className="panel-heading"><div><span className="report-icon violet"><Sparkles size={17} /></span><h3>Answer feedback</h3><p>Based on the question rubric</p></div></div>
      <div className="content-score-line"><div><span>Relevance</span><strong>{typeof content.relevanceScore === "number" ? `${content.relevanceScore}/100` : "—"}</strong></div><div><span>Completeness</span><strong>{typeof content.completenessScore === "number" ? `${content.completenessScore}/100` : "—"}</strong></div></div>
      <FeedbackList title="What worked" values={feedback.strengths} tone="good" /><FeedbackList title="Consider adding" values={feedback.omissions} tone="neutral" /><FeedbackList title="A next step" values={feedback.improvements} tone="tip" />
      {!feedback.strengths?.length && !feedback.improvements?.length && <p className="muted">Content feedback is unavailable for this session.</p>}
      {feedback.improvedAnswer && <div className="rewrite-suggestion"><h4>Try this clearer version</h4><p>{feedback.improvedAnswer}</p><span>Use it as a guide; keep the examples and details true to your experience.</span></div>}
      {feedback.followUpQuestion && <div className="followup-suggestion"><strong><CircleHelp size={14} /> Likely follow-up</strong><p>{feedback.followUpQuestion}</p></div>}
    </section>
    <section className="panel transcript-panel"><div className="panel-heading"><div><span className="report-icon blue"><FileText size={17} /></span><h3>Your transcript</h3><p>Generated from speech recognition</p></div></div>{session.transcript ? <blockquote>{session.transcript}</blockquote> : <div className="transcript-empty"><Mic size={19} /><span>No transcript was available for this recording.</span></div>}
      {!!feedback.languageSuggestions?.length && <div className="language-list"><h4>Language suggestions</h4>{feedback.languageSuggestions.map((x, i) => <div className="language-item" key={i}><span>“{x.original}”</span><ArrowRight size={14} /><strong>“{x.suggestion}”</strong>{x.reason && <small>{x.reason}</small>}</div>)}</div>}
    </section></div>
    <div className="report-caveat"><Info size={15} /><p><strong>A note on these estimates.</strong> Face visibility and head movement are rough video signals, not eye-contact measurements. Audio and transcription can be affected by device quality, language, and accent. Use these signals as prompts for reflection, not as a judgment of you.</p></div>
    <div className="report-actions"><Link to="/questions" className="button primary"><Plus size={16} />Practise another question</Link><Link to="/history" className="button soft">See session history <ArrowRight size={15} /></Link></div>
  </div>;
}

function MessageIcon() { return <span className="text-icon">Aa</span>; }
function FeedbackList({ title, values, tone }: { title: string; values?: string[]; tone: string }) {
  if (!values?.length) return null;
  return <div className={`feedback-list ${tone}`}><h4>{tone === "good" ? <Check size={14} /> : tone === "tip" ? <Lightbulb size={14} /> : <ArrowUpRight size={14} />}{title}</h4><ul>{values.map((x, i) => <li key={i}>{x}</li>)}</ul></div>;
}

function HistoryPage() {
  const [sessions, setSessions] = useState<PracticeSession[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 20;
  const load = (nextPage = page) => { setLoading(true); api<{ sessions: PracticeSession[]; total: number }>(`/sessions?page=${nextPage}&limit=${limit}`).then(x => { setSessions(x.sessions); setTotal(x.total); }).catch(e => setError(e.message)).finally(() => setLoading(false)); };
  useEffect(() => { load(page); }, [page]);
  async function remove(id: string) { if (!window.confirm("Delete this session and its saved transcript and feedback?")) return; try { await api(`/sessions/${id}`, { method: "DELETE" }); if (sessions.length === 1 && page > 1) setPage(page - 1); else load(); setTotal(x => Math.max(0, x - 1)); } catch (e) { setError(e instanceof Error ? e.message : "Could not delete the session."); } }
  return <div><PageHeading eyebrow="SESSION HISTORY" title="Every practice adds up." text="Revisit your reports, notice what is changing, and keep practising at your own pace." action={<Link to="/questions" className="button primary"><Plus size={16} />New practice</Link>} />
    <div className="history-summary"><div><History size={17} /><span><strong>{total}</strong> saved {total === 1 ? "session" : "sessions"}</span></div><span className="history-privacy"><ShieldCheck size={15} />Only you can see these</span></div>
    {error && <ErrorBox message={error} />}{loading ? <Loading label="Loading your sessions…" /> : sessions.length ? <><div className="panel history-panel"><div className="history-head"><span>SESSION</span><span>STATUS / SCORE</span><span>ACTION</span></div>{sessions.map(session => <SessionRow key={session._id} session={session} onDelete={remove} />)}</div><div className="pagination"><span>Showing {(page - 1) * limit + 1}–{Math.min(page * limit, total)} of {total}</span><div><button className="button soft small-button" onClick={() => setPage(x => Math.max(1, x - 1))} disabled={page <= 1}>Previous</button><span>Page {page} of {Math.max(1, Math.ceil(total / limit))}</span><button className="button soft small-button" onClick={() => setPage(x => x + 1)} disabled={page * limit >= total}>Next</button></div></div></> : <div className="panel history-empty"><span className="empty-bubble"><History size={21} /></span><h3>Your first practice is waiting</h3><p>Choose a question and record an answer to start building your history.</p><Link to="/questions" className="button primary">Browse questions <ArrowRight size={16} /></Link></div>}
    <div className="note-strip"><Info size={16} /><p>Progress scores are most useful as a personal trend. They are coaching estimates and may vary with recording conditions.</p></div>
  </div>;
}

export default App;
