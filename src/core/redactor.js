const REDACTION_RULES = [
  {
    bucket: "apiKeys",
    label: "[REDACTED_API_KEY]",
    // OpenAI, Anthropic, GitHub, Google API, AWS Access Key, Stripe, Slack
    pattern:
      /\b(?:sk-(?:proj-|ant-)?[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{22,}|AIza[0-9A-Za-z_-]{30,}|AKIA[0-9A-Z]{16}|xox[baprs]-[0-9A-Za-z-]{10,}|(?:pk|sk)_(?:live|test)_[0-9A-Za-z]{20,})\b/g,
  },
  {
    bucket: "tokens",
    label: "[REDACTED_JWT]",
    pattern: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
  },
  {
    bucket: "tokens",
    label: "Bearer [REDACTED_TOKEN]",
    pattern: /\bBearer\s+[A-Za-z0-9._~+/=-]{20,}\b/gi,
  },
  {
    bucket: "envSecrets",
    pattern:
      /\b((?:[A-Z0-9_]*?(?:API_KEY|SECRET|ACCESS_TOKEN|AUTH_TOKEN|PRIVATE_KEY|PASSWORD|CLIENT_SECRET))\s*[:=]\s*["']?)([^\s"'`,;]{8,})(["']?)/gi,
    replacer: (_m, prefix, _secret, suffix) => `${prefix}[REDACTED_SECRET]${suffix}`,
  },
  {
    bucket: "emails",
    label: "[REDACTED_EMAIL]",
    pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
  },
];

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function parseCustomRedactTerms(raw) {
  if (!raw) return [];
  const items = Array.isArray(raw) ? raw : String(raw).split(/[\n,]+/);
  const seen = new Set();
  const out = [];
  for (const item of items) {
    const clean = String(item || "").trim();
    if (clean.length < 2) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out.sort((a, b) => b.length - a.length);
}

export function redactSensitiveText(text, options = {}) {
  const src = String(text || "");
  if (!options.enabled) {
    return {
      text: src,
      count: 0,
      counts: { apiKeys: 0, tokens: 0, envSecrets: 0, emails: 0, custom: 0 },
    };
  }

  const redactEmails = options.redactEmails !== false;
  const redactSecrets = options.redactSecrets !== false;
  const customTerms = parseCustomRedactTerms(options.customTerms);

  const counts = { apiKeys: 0, tokens: 0, envSecrets: 0, emails: 0, custom: 0 };
  let out = src;

  for (const rule of REDACTION_RULES) {
    if (rule.bucket === "emails" && !redactEmails) continue;
    if (rule.bucket !== "emails" && !redactSecrets) continue;

    out = out.replace(rule.pattern, (...args) => {
      counts[rule.bucket]++;
      if (rule.replacer) return rule.replacer(...args);
      return rule.label;
    });
  }

  for (const term of customTerms) {
    const re = new RegExp(escapeRegExp(term), "gi");
    out = out.replace(re, () => {
      counts.custom++;
      return "[REDACTED_CUSTOM]";
    });
  }

  const count = counts.apiKeys + counts.tokens + counts.envSecrets + counts.emails + counts.custom;
  return { text: out, count, counts };
}
