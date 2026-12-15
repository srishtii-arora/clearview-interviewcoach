export const SCORING_VERSION = "readiness-v4";
export const WEIGHTS = { content: 0.40, vocal: 0.35, visual: 0.25 } as const;

type Analysis = {
  audio?: { paceWpm?: number | null; pitchVariationSemitones?: number | null; fillerRatePer100?: number | null; reliability?: string };
  visual?: { faceVisiblePercent?: number | null; faceVisibilityReliability?: string; headStabilityScore?: number | null; headPoseReliability?: string; reliability?: string };
  content?: { score?: number | null; reliability?: string };
};

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const band = (value: number, low: number, high: number, tolerance: number) => value < low
  ? clamp(100 - ((low - value) / tolerance) * 100)
  : value > high ? clamp(100 - ((value - high) / tolerance) * 100) : 100;

export function scoreAnalysis(a: Analysis) {
  const audio = a.audio || {};
  const visual = a.visual || {};
  const vocalParts: number[] = [];
  const audioTrustworthy = !["low", "unavailable"].includes(String(audio.reliability));
  const faceReliability = visual.faceVisibilityReliability || visual.reliability;
  const poseReliability = visual.headPoseReliability || visual.reliability;
  if (audioTrustworthy && typeof audio.paceWpm === "number") vocalParts.push(band(audio.paceWpm, 105, 165, 100));
  if (audioTrustworthy && typeof audio.pitchVariationSemitones === "number") vocalParts.push(band(audio.pitchVariationSemitones, 1.5, 7, 6));
  if (audioTrustworthy && typeof audio.fillerRatePer100 === "number") vocalParts.push(band(audio.fillerRatePer100, 0, 2, 8));
  const vocal = vocalParts.length ? clamp(vocalParts.reduce((x, y) => x + y, 0) / vocalParts.length) : null;

  const visualParts: number[] = [];
  if (!['low', 'unavailable'].includes(String(faceReliability)) && typeof visual.faceVisiblePercent === "number") visualParts.push(visual.faceVisiblePercent);
  if (!['low', 'unavailable'].includes(String(poseReliability)) && typeof visual.headStabilityScore === "number") visualParts.push(visual.headStabilityScore);
  const visualScore = visualParts.length ? clamp(visualParts.reduce((x, y) => x + y, 0) / visualParts.length) : null;
  const contentTrustworthy = !["low", "unavailable"].includes(String(a.content?.reliability));
  const content = contentTrustworthy && typeof a.content?.score === "number" ? clamp(a.content.score) : null;
  const dimensions = [
    { key: "content", score: content, weight: WEIGHTS.content, available: content !== null },
    { key: "vocal", score: vocal, weight: WEIGHTS.vocal, available: vocal !== null },
    { key: "visual", score: visualScore, weight: WEIGHTS.visual, available: visualScore !== null }
  ];
  const available = dimensions.filter(x => x.available);
  const weightSum = available.reduce((sum, x) => sum + x.weight, 0);
  // Never produce an overall answer-readiness score without a rubric score for spoken content.
  const overall = content !== null && weightSum
    ? clamp(available.reduce((sum, x) => sum + (x.score! * x.weight), 0) / weightSum)
    : null;
  return {
    version: SCORING_VERSION,
    weights: WEIGHTS,
    components: { content, vocal, visual: visualScore },
    overall,
    provisional: available.length !== 3 || a.content?.reliability === "heuristic",
    omitted: dimensions.filter(x => !x.available).map(x => x.key)
  };
}
