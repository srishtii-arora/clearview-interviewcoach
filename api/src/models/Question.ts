import mongoose, { Schema } from "mongoose";

const questionSchema = new Schema({
  key: { type: String, required: true, unique: true },
  owner: { type: Schema.Types.ObjectId, ref: "User", index: true },
  category: { type: String, trim: true, maxlength: 60, required: true },
  difficulty: { type: String, enum: ["Foundational", "Intermediate"], default: "Foundational" },
  prompt: { type: String, required: true },
  referenceAnswer: { type: String, required: true },
  rubric: [{ type: String, required: true }],
  expectedConcepts: [{ type: String }],
  version: { type: Number, default: 1 },
  active: { type: Boolean, default: true }
}, { timestamps: true });

export const Question = mongoose.model("Question", questionSchema);
