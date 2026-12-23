export const TOKEN_BUDGETS = [0, 4000, 8000, 16000, 32000, 64000, 100000];

export function fitOptionsToTokenBudget(
  meta,
  allMessages,
  baseOptions,
  targetTokens,
  buildMarkdownFn
) {
  const budget = parseInt(targetTokens, 10) || 0;
  if (budget <= 0) {
    const res = buildMarkdownFn(meta, allMessages, baseOptions, true);
    return {
      fittedOptions: baseOptions,
      result: res,
      adjusted: false,
      budgetMet: true,
      stepsApplied: [],
    };
  }

  let current = { ...baseOptions };
  let res = buildMarkdownFn(meta, allMessages, current, true);
  if (res.estTokens <= budget) {
    return {
      fittedOptions: current,
      result: res,
      adjusted: false,
      budgetMet: true,
      stepsApplied: [],
    };
  }

  const stepsApplied = [];

  // Step 1: Turn on Two-Zone compression & step down recentFullTurns progressively
  const turnLadder = [36, 24, 18, 12, 8, 6, 4, 2, 1];
  current.stripGenUi = true;
  current.collapseSandbox = true;
  current.mergeAssistant = true;
  current.skipNarration = true;
  current.pinnedStatus = true;
  current.digestEarlier = true;

  for (const n of turnLadder) {
    const curN = parseInt(current.recentFullTurns, 10) || 999;
    if (n >= curN && res.estTokens <= budget) break;
    current.recentFullTurns = String(n);
    current.protectLastAssistant = String(Math.min(parseInt(current.protectLastAssistant, 10) || n, n));
    res = buildMarkdownFn(meta, allMessages, current, true);
    if (res.estTokens <= budget) {
      stepsApplied.push(`recentTurns→${n}`);
      return { fittedOptions: current, result: res, adjusted: true, budgetMet: true, stepsApplied };
    }
  }
  stepsApplied.push("recentTurns→1");

  // Step 2: Deduplicate superseded code & limit code blocks to recent / strip
  current.dedupeSupersededCode = true;
  res = buildMarkdownFn(meta, allMessages, current, true);
  if (res.estTokens <= budget) {
    stepsApplied.push("dedupeCode");
    return { fittedOptions: current, result: res, adjusted: true, budgetMet: true, stepsApplied };
  }

  for (const keepN of [2, 1, 0]) {
    current.codeMode = keepN === 0 ? "strip" : "recent";
    current.codeRecent = String(keepN);
    res = buildMarkdownFn(meta, allMessages, current, true);
    if (res.estTokens <= budget) {
      stepsApplied.push(keepN === 0 ? "code→strip" : `codeRecent→${keepN}`);
      return { fittedOptions: current, result: res, adjusted: true, budgetMet: true, stepsApplied };
    }
  }
  stepsApplied.push("code→strip");

  // Step 3: Enable progressive long-output trimming
  current.trimEnabled = true;
  current.trimAssistantOnly = true;
  for (const maxChars of [2000, 1200, 800]) {
    current.trimChars = String(maxChars);
    res = buildMarkdownFn(meta, allMessages, current, true);
    if (res.estTokens <= budget) {
      stepsApplied.push(`trim→${maxChars}`);
      return { fittedOptions: current, result: res, adjusted: true, budgetMet: true, stepsApplied };
    }
  }
  stepsApplied.push("trim→800");

  // Step 4: Tighten early digest length
  for (const dChars of [180, 120, 80]) {
    current.digestMaxChars = String(dChars);
    res = buildMarkdownFn(meta, allMessages, current, true);
    if (res.estTokens <= budget) {
      stepsApplied.push(`digest→${dChars}`);
      return { fittedOptions: current, result: res, adjusted: true, budgetMet: true, stepsApplied };
    }
  }
  stepsApplied.push("digest→80");

  return {
    fittedOptions: current,
    result: res,
    adjusted: true,
    budgetMet: res.estTokens <= budget,
    stepsApplied,
  };
}
