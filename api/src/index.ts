import dotenv from "dotenv";
dotenv.config({ path: [".env", "../.env"] });
import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import multer from "multer";
import axios from "axios";
import FormData from "form-data";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { User } from "./models/User.js";
import { Question } from "./models/Question.js";
import { QuestionCategory } from "./models/QuestionCategory.js";
import { PracticeSession } from "./models/Session.js";
import { scoreAnalysis, SCORING_VERSION } from "./scoring.js";

const app = express();
const port = Number(process.env.PORT || process.env.API_PORT || 4000);
const jwtSecret = process.env.JWT_SECRET || "local-only-secret-change-me";
if (process.env.NODE_ENV === "production" && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  throw new Error("Production requires a JWT_SECRET with at least 32 characters.");
}
if (process.env.NODE_ENV === "production" && !process.env.WEB_ORIGIN) {
  throw new Error("Production requires WEB_ORIGIN to restrict browser access to the application.");
}
if (process.env.NODE_ENV === "production" && (!process.env.SERVICE_TOKEN || process.env.SERVICE_TOKEN.length < 32)) {
  throw new Error("Production requires a SERVICE_TOKEN with at least 32 characters.");
}
app.use(cors({ origin: process.env.WEB_ORIGIN?.split(",") || true }));
app.use(express.json({ limit: "1mb" }));
app.get("/health", (_req, res) => res.json({ ok: true, service: "api" }));
app.use("/api", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

type AuthedRequest = Request & { userId?: string };
const asyncRoute = (fn: (req: AuthedRequest, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => Promise.resolve(fn(req as AuthedRequest, res, next)).catch(next);

function authenticate(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "Sign in to continue." });
  try {
    const decoded = jwt.verify(token, jwtSecret) as { sub: string };
    req.userId = decoded.sub;
    next();
  } catch { return res.status(401).json({ error: "Your session has expired. Please sign in again." }); }
}

const auth = express.Router();
const registerSchema = z.object({ name: z.string().trim().min(2).max(80), email: z.string().trim().email().max(254), password: z.string().min(8).max(128) });
const loginSchema = z.object({ email: z.string().trim().email(), password: z.string().min(1).max(128) });
function issueToken(id: string) { return jwt.sign({}, jwtSecret, { subject: id, expiresIn: "7d" }); }
auth.post("/register", asyncRoute(async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Enter a name, valid email, and password with at least 8 characters." });
  const email = parsed.data.email.toLowerCase();
  if (await User.exists({ email })) return res.status(409).json({ error: "An account with that email already exists." });
  const user = await User.create({ name: parsed.data.name, email, passwordHash: await bcrypt.hash(parsed.data.password, 12) });
  return res.status(201).json({ token: issueToken(String(user._id)), user: { id: user._id, name: user.name, email: user.email } });
}));
auth.post("/login", asyncRoute(async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Enter a valid email and password." });
  const user = await User.findOne({ email: parsed.data.email.toLowerCase() });
  if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) return res.status(401).json({ error: "Email or password is incorrect." });
  return res.json({ token: issueToken(String(user._id)), user: { id: user._id, name: user.name, email: user.email } });
}));
auth.get("/me", authenticate, asyncRoute(async (req, res) => {
  const user = await User.findById(req.userId).select("name email");
  if (!user) return res.status(401).json({ error: "Account not found." });
  return res.json({ user: { id: user._id, name: user.name, email: user.email } });
}));
app.use("/api/auth", auth);

const seeds = [
  { key: "introduce-yourself", category: "Placement interview", difficulty: "Foundational", prompt: "Tell me about yourself and the kind of role you are looking for.", referenceAnswer: "A concise introduction connects education or experience, one or two relevant strengths or examples, and the role the candidate is seeking.", rubric: ["Gives a clear, relevant introduction", "Connects education or experience to the role", "Supports strengths with a specific example", "Ends with a focused career direction"], expectedConcepts: ["education", "relevant experience", "strength", "role"] },
  { key: "team-conflict", category: "Placement interview", difficulty: "Intermediate", prompt: "Describe a time you disagreed with a teammate. How did you handle it?", referenceAnswer: "A strong answer briefly describes context, the disagreement, respectful actions taken, the result, and what the candidate learned.", rubric: ["Provides a specific situation", "Explains the disagreement fairly", "Describes constructive actions", "States the outcome and learning"], expectedConcepts: ["situation", "listening", "action", "result", "learning"] },
  { key: "project-challenge", category: "Placement interview", difficulty: "Intermediate", prompt: "Tell me about a challenging project and how you contributed.", referenceAnswer: "A complete answer explains the project goal, the candidate's specific responsibility, a challenge and response, and a measurable or observable outcome.", rubric: ["Explains the project goal", "Clarifies personal contribution", "Describes a challenge and action", "Explains the outcome"], expectedConcepts: ["goal", "role", "challenge", "action", "outcome"] },
  { key: "oops-concept", category: "Academic viva", difficulty: "Foundational", prompt: "Explain the four main principles of object-oriented programming with an example.", referenceAnswer: "Encapsulation groups state and behavior while controlling access; abstraction exposes essentials; inheritance reuses or specializes behavior; polymorphism lets a common interface have different implementations.", rubric: ["Defines encapsulation", "Defines abstraction", "Defines inheritance", "Defines polymorphism", "Uses a relevant example"], expectedConcepts: ["encapsulation", "abstraction", "inheritance", "polymorphism", "example"] },
  { key: "db-normalization", category: "Academic viva", difficulty: "Intermediate", prompt: "What is database normalization, and why are normal forms used?", referenceAnswer: "Normalization organizes relational data to reduce avoidable duplication and update anomalies. Normal forms express increasingly specific constraints; practical design balances integrity with query needs.", rubric: ["Explains the purpose of normalization", "Mentions redundancy or anomalies", "Explains normal forms at a high level", "Gives a relevant example or trade-off"], expectedConcepts: ["redundancy", "anomalies", "normal forms", "integrity"] },
  { key: "http-methods", category: "Academic viva", difficulty: "Foundational", prompt: "Explain the difference between GET and POST in HTTP.", referenceAnswer: "GET requests a representation and should not change server state; POST submits data for processing and may create or change state. Their semantics affect caching, safe retries, and how request data is carried.", rubric: ["Explains the purpose of GET", "Explains the purpose of POST", "Distinguishes safe/read behavior from state-changing processing", "Gives a practical example"], expectedConcepts: ["retrieve", "submit", "state", "example"] }
];

async function seedQuestions() {
  for (const item of seeds) await Question.updateOne({ key: item.key }, { $setOnInsert: item }, { upsert: true });
}

const protectedApi = express.Router();
protectedApi.use(authenticate);
const builtInCategories = ["Placement interview", "Academic viva"];
protectedApi.get("/question-categories", asyncRoute(async (req, res) => {
  const [saved, legacy] = await Promise.all([
    QuestionCategory.find({ owner: req.userId }).select("name").sort({ name: 1 }).lean(),
    Question.distinct("category", { owner: req.userId, active: true })
  ]);
  const names = [...new Set([...builtInCategories, ...saved.map(category => category.name), ...legacy])];
  return res.json({ categories: names.map(name => ({ name, isBuiltIn: builtInCategories.includes(name) })) });
}));
protectedApi.post("/question-categories", asyncRoute(async (req, res) => {
  const parsed = z.object({ name: z.string().trim().min(2, "Category name must have at least 2 characters.").max(60) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || "Enter a category name." });
  const name = parsed.data.name;
  if (builtInCategories.some(category => category.toLowerCase() === name.toLowerCase())) return res.status(409).json({ error: "That category already exists." });
  const normalizedName = name.toLocaleLowerCase();
  const existing = await QuestionCategory.findOne({ owner: req.userId, normalizedName });
  if (existing) return res.status(409).json({ error: "You already have a category with that name." });
  const category = await QuestionCategory.create({ owner: req.userId, name, normalizedName });
  return res.status(201).json({ category: { name: category.name, isBuiltIn: false } });
}));
protectedApi.get("/questions", asyncRoute(async (req, res) => {
  const questions = await Question.find({ active: true, $or: [{ owner: { $exists: false } }, { owner: req.userId }] })
    .select("category difficulty prompt rubric version owner").sort({ category: 1, key: 1 }).lean();
  return res.json({ questions: questions.map(({ owner, ...question }) => ({ ...question, isCustom: Boolean(owner) })) });
}));

const customQuestionSchema = z.object({
  prompt: z.string().trim().min(8, "Write a question with at least 8 characters.").max(500),
  category: z.string().trim().min(2).max(60),
  difficulty: z.enum(["Foundational", "Intermediate"]).default("Foundational"),
  rubric: z.array(z.string().trim().min(2).max(160)).max(8).default([])
}).transform(value => ({
  ...value,
  rubric: value.rubric.length ? value.rubric : ["Answers the question directly", "Gives a specific example or supporting detail", "Explains the result or key takeaway"]
}));

protectedApi.post("/questions", asyncRoute(async (req, res) => {
  const parsed = customQuestionSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || "Check the question details." });
  const item = parsed.data;
  const validCategory = builtInCategories.includes(item.category)
    || await QuestionCategory.exists({ owner: req.userId, normalizedName: item.category.toLocaleLowerCase() })
    || await Question.exists({ owner: req.userId, category: item.category, active: true });
  if (!validCategory) return res.status(400).json({ error: "Choose an existing category or create a new one first." });
  const question = await Question.create({
    key: `custom-${req.userId}-${randomUUID()}`, owner: req.userId, category: item.category,
    difficulty: item.difficulty, prompt: item.prompt, rubric: item.rubric,
    referenceAnswer: `A strong answer directly addresses: ${item.prompt}`, expectedConcepts: [], active: true
  });
  return res.status(201).json({ question: { ...question.toObject(), isCustom: true } });
}));

protectedApi.patch("/questions/:id", asyncRoute(async (req, res) => {
  const parsed = customQuestionSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || "Check the question details." });
  const item = parsed.data;
  const validCategory = builtInCategories.includes(item.category)
    || await QuestionCategory.exists({ owner: req.userId, normalizedName: item.category.toLocaleLowerCase() })
    || await Question.exists({ owner: req.userId, category: item.category, active: true });
  if (!validCategory) return res.status(400).json({ error: "Choose an existing category or create a new one first." });
  const question = await Question.findOneAndUpdate({ _id: req.params.id, owner: req.userId, active: true }, {
    $set: { ...item, referenceAnswer: `A strong answer directly addresses: ${item.prompt}`, version: 1 }
  }, { new: true, runValidators: true }).lean();
  if (!question) return res.status(404).json({ error: "Your question could not be found." });
  return res.json({ question: { ...question, isCustom: true } });
}));

protectedApi.delete("/questions/:id", asyncRoute(async (req, res) => {
  const result = await Question.deleteOne({ _id: req.params.id, owner: req.userId });
  if (!result.deletedCount) return res.status(404).json({ error: "Your question could not be found." });
  return res.status(204).end();
}));

protectedApi.post("/sessions", asyncRoute(async (req, res) => {
  const parsed = z.object({ questionId: z.string().min(1) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Choose a question to start." });
  const question = await Question.findOne({ _id: parsed.data.questionId, active: true, $or: [{ owner: { $exists: false } }, { owner: req.userId }] });
  if (!question) return res.status(404).json({ error: "That question is no longer available." });
  const session = await PracticeSession.create({ owner: req.userId, questionId: question._id, questionSnapshot: { category: question.category, difficulty: question.difficulty, prompt: question.prompt, referenceAnswer: question.referenceAnswer, rubric: question.rubric, expectedConcepts: question.expectedConcepts, version: question.version }, status: "ready", scoringVersion: SCORING_VERSION });
  return res.status(201).json({ session: session.toObject() });
}));

const uploadLimit = Number(process.env.UPLOAD_LIMIT_MB || 80) * 1024 * 1024;
const upload = multer({ dest: path.join(os.tmpdir(), "interview-coach"), limits: { fileSize: uploadLimit }, fileFilter: (_req, file, cb) => {
  const allowed = ["video/webm", "video/mp4", "video/ogg", "audio/webm", "audio/mp4", "audio/ogg", "text/plain"];
  const mime = file.mimetype.split(";")[0].trim().toLowerCase();
  if (!allowed.includes(mime)) return cb(new Error(`Upload a WebM, MP4, or Ogg recording. Received: ${mime || "unknown"}.`));
  cb(null, true);
} });

async function runAnalysis(sessionId: string, filePath: string) {
  try {
    const session = await PracticeSession.findById(sessionId);
    if (!session) return;
    session.status = "processing"; session.errorMessage = ""; await session.save();
    const form = new FormData();
    form.append("file", fs.createReadStream(filePath), { filename: "practice-recording.webm", contentType: "video/webm" });
    form.append("question", JSON.stringify(session.questionSnapshot));
    const result = await axios.post(`${process.env.ANALYZER_URL || "http://localhost:8000"}/analyze`, form, {
      headers: { ...form.getHeaders(), "x-service-token": process.env.SERVICE_TOKEN || "" }, timeout: 240000, maxBodyLength: Infinity, maxContentLength: Infinity
    });
    const data = result.data;
    const scores = scoreAnalysis(data);
    session.transcript = typeof data.transcript === "string" ? data.transcript : "";
    session.rawMetrics = { visual: data.visual || {}, audio: data.audio || {}, content: data.content || {} };
    session.scores = scores;
    session.feedback = data.feedback || {};
    session.analysisMeta = data.analysisMeta || {};
    session.status = scores.overall === null ? (session.transcript ? "partial" : "failed") : scores.provisional ? "partial" : "complete";
    session.errorMessage = scores.overall === null
      ? session.transcript
        ? `Transcript saved, but no answer score was produced. ${String(data.analysisMeta?.contentUnavailable || "Add a fuller answer and enable rubric feedback.")}`
        : data.analysisMeta?.transcriptionError
          ? `Speech recognition could not run (${String(data.analysisMeta.transcriptionError)}). Check analyzer logs and try again.`
          : Number.isFinite(Number(data.analysisMeta?.audioLevelDbfs)) && Number(data.analysisMeta.audioLevelDbfs) < -48
            ? `The recording audio is very quiet (${Number(data.analysisMeta.audioLevelDbfs)} dBFS). Check the selected microphone and speak closer to it.`
            : "Audio was present, but speech recognition found no clear words. Play the recording preview to confirm your voice is audible, then try again in a quiet room."
      : "";
    session.completedAt = new Date();
    await session.save();
  } catch (error) {
    const message = axios.isAxiosError(error) ? (error.response?.data?.detail || error.message) : "Analysis could not be completed.";
    await PracticeSession.findByIdAndUpdate(sessionId, { status: "failed", errorMessage: String(message).slice(0, 400), completedAt: new Date() });
    console.error("Analysis failed for session", sessionId, String(message).slice(0, 250));
  } finally {
    await fs.promises.unlink(filePath).catch(() => undefined);
  }
}

protectedApi.post("/sessions/:id/recording", upload.single("recording"), asyncRoute(async (req, res) => {
  const session = await PracticeSession.findOne({ _id: req.params.id, owner: req.userId });
  if (!session) { if (req.file) await fs.promises.unlink(req.file.path).catch(() => undefined); return res.status(404).json({ error: "Session not found." }); }
  if (!req.file) return res.status(400).json({ error: "Select a recording to upload." });
  if (!["ready", "failed"].includes(session.status)) { await fs.promises.unlink(req.file.path).catch(() => undefined); return res.status(409).json({ error: "This session is already being analyzed or is complete." }); }
  session.status = "queued"; session.errorMessage = ""; session.transcript = ""; session.rawMetrics = {}; session.feedback = {}; session.scores = {}; await session.save();
  res.status(202).json({ sessionId: session.id, status: session.status });
  void runAnalysis(session.id, req.file.path);
}));

protectedApi.get("/sessions", asyncRoute(async (req, res) => {
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20)));
  const [sessions, total] = await Promise.all([
    PracticeSession.find({ owner: req.userId }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    PracticeSession.countDocuments({ owner: req.userId })
  ]);
  return res.json({ sessions, page, limit, total });
}));
protectedApi.get("/sessions/:id", asyncRoute(async (req, res) => {
  const session = await PracticeSession.findOne({ _id: req.params.id, owner: req.userId }).lean();
  if (!session) return res.status(404).json({ error: "Session not found." });
  return res.json({ session });
}));
protectedApi.delete("/sessions/:id", asyncRoute(async (req, res) => {
  const result = await PracticeSession.deleteOne({ _id: req.params.id, owner: req.userId });
  if (!result.deletedCount) return res.status(404).json({ error: "Session not found." });
  return res.status(204).end();
}));
protectedApi.get("/dashboard", asyncRoute(async (req, res) => {
  const sessions = await PracticeSession.find({ owner: req.userId, status: { $in: ["complete", "partial"] } }).sort({ createdAt: 1 }).select("createdAt questionSnapshot scores status").lean();
  const valid = sessions.filter(s => typeof (s.scores as any)?.overall === "number");
  return res.json({ totalSessions: await PracticeSession.countDocuments({ owner: req.userId }), completedSessions: valid.length, averageReadiness: valid.length ? Math.round(valid.reduce((sum, s) => sum + (s.scores as any).overall, 0) / valid.length) : null, trend: valid.map(s => ({ date: s.createdAt, score: (s.scores as any).overall, content: (s.scores as any).components?.content, vocal: (s.scores as any).components?.vocal, visual: (s.scores as any).components?.visual, question: (s.questionSnapshot as any).prompt })) });
}));
app.use("/api", protectedApi);

app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") return res.status(413).json({ error: `Recording is too large. Maximum upload size is ${process.env.UPLOAD_LIMIT_MB || 80} MB.` });
  if (typeof err?.message === "string" && err.message.startsWith("Upload a WebM")) return res.status(400).json({ error: err.message });
  if (err?.name === "CastError") return res.status(404).json({ error: "The requested item was not found." });
  if (err?.code === 11000) return res.status(409).json({ error: "That account already exists." });
  console.error("API error", err?.message || err);
  return res.status(500).json({ error: err?.message || "Something went wrong. Please try again." });
});

await mongoose.connect(process.env.MONGO_URI || "mongodb://localhost:27017/interview_coach");
await seedQuestions();
await PracticeSession.updateMany({ status: { $in: ["queued", "processing"] }, updatedAt: { $lt: new Date(Date.now() - 30 * 60 * 1000) } }, { $set: { status: "failed", errorMessage: "Analysis did not finish. You can start a new practice session.", completedAt: new Date() } });
app.listen(port, () => console.log(`Interview Coach API listening on ${port}`));
