import mongoose, { Schema } from "mongoose";

const questionCategorySchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 60 },
  normalizedName: { type: String, required: true, lowercase: true, trim: true }
}, { timestamps: true });

questionCategorySchema.index({ owner: 1, normalizedName: 1 }, { unique: true });

export const QuestionCategory = mongoose.model("QuestionCategory", questionCategorySchema);
