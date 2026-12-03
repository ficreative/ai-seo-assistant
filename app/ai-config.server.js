export const SEO_PROMPT_VERSION = process.env.SEO_PROMPT_VERSION || "2026-12-03.v3";

export function modelForJob(jobType) {
  if (jobType === "ALT_TEXT_IMAGES") {
    return process.env.OPENAI_VISION_MODEL || "gpt-5.6-terra";
  }
  return process.env.OPENAI_MODEL || "gpt-4o-mini";
}
