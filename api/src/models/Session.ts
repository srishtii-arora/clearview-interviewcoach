import mongoose, { Schema } from "mongoose";

const sessionSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  questionId: { type: Schema.Types.ObjectId, ref: "Question", required: true },
  questionSnapshot: { type: Schema.Types.Mixed, required: true },
  status: { type: String, enum: ["ready", "queued", "processing", "complete", "partial", "failed"], default: "ready", index: true },
  transcript: { type: String, default: "" },
  rawMetrics: { type: Schema.Types.Mixed, default: {} },
  scores: { type: Schema.Types.Mixed, default: {} },
  feedback: { type: Schema.Types.Mixed, default: {} },
  analysisMeta: { type: Schema.Types.Mixed, default: {} },
  errorMessage: { type: String, default: "" },
  scoringVersion: { type: String, default: "readiness-v1" },
  completedAt: { type: Date }
}, { timestamps: true });

sessionSchema.index({ owner: 1, createdAt: -1 });
export const PracticeSession = mongoose.model("PracticeSession", sessionSchema);

