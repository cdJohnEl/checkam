import { analyze, normaliseText } from "./analyze";
import { contentHash, recordCheck } from "./store";
import type { AnalysisResult, Channel, CheckInput, InputKind } from "./types";

/** Runs a check and records the verdict (never the message) for stats. */
export async function runCheck(
  input: CheckInput,
  channel: Channel,
): Promise<{ result: AnalysisResult; checkId: string | null }> {
  const text = normaliseText(input.text);
  const result = await analyze({ ...input, text });
  let checkId: string | null = null;
  if (result.kind === "verdict" && !result.fallback) {
    const inputKind: InputKind = text && input.image ? "both" : input.image ? "image" : "text";
    checkId = await recordCheck({
      verdict: result.verdict,
      confidence: result.confidence,
      scamType: result.scamType,
      channel,
      language: input.language,
      inputKind,
      contentHash: contentHash(text),
    });
  }
  return { result, checkId };
}
