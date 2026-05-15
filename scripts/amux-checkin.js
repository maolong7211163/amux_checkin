const endpoint = "https://api.amux.ai/api/user/checkin";
const delayMinMs = parseInteger(process.env.AMUX_DELAY_MIN_MS, 3000);
const delayMaxMs = parseInteger(process.env.AMUX_DELAY_MAX_MS, 15000);

if (delayMinMs < 0 || delayMaxMs < 0 || delayMinMs > delayMaxMs) {
  console.error("Invalid delay range. Ensure AMUX_DELAY_MIN_MS <= AMUX_DELAY_MAX_MS and both are >= 0.");
  process.exit(1);
}

const accounts = loadAccounts();
if (accounts.length === 0) {
  console.error("No valid account config found. Set AMUX_ACCOUNTS_JSON or legacy single-account secrets.");
  process.exit(1);
}

console.log(`Loaded ${accounts.length} account(s). Delay range: ${delayMinMs}-${delayMaxMs}ms between accounts.`);

let successCount = 0;
let failCount = 0;

for (let i = 0; i < accounts.length; i += 1) {
  const account = accounts[i];

  if (i > 0) {
    const waitMs = randomInt(delayMinMs, delayMaxMs);
    console.log(`[${i + 1}/${accounts.length}] Waiting ${waitMs}ms before next account...`);
    await sleep(waitMs);
  }

  const ok = await checkinAccount(account, i + 1, accounts.length);
  if (ok) {
    successCount += 1;
  } else {
    failCount += 1;
  }
}

console.log(`Finished. Success: ${successCount}, Failed: ${failCount}`);
if (failCount > 0) {
  process.exit(1);
}

async function checkinAccount(account, index, total) {
  const headers = {
    "New-Api-User": account.userId,
    Accept: "application/json, text/plain, */*"
  };

  if (account.accessToken) {
    headers.Authorization = `Bearer ${account.accessToken}`;
  } else {
    headers.Cookie = account.cookie;
  }

  console.log(`[${index}/${total}] Checking in account #${index}`);
  console.log(`[${index}/${total}] Auth mode: ${account.accessToken ? "bearer token" : "session cookie"}`);

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers
    });

    const contentType = response.headers.get("content-type") || "";
    const rawBody = await response.text();
    let payload = rawBody;

    if (contentType.includes("application/json") && rawBody) {
      try {
        payload = JSON.parse(rawBody);
      } catch {
        payload = rawBody;
      }
    }

    const message =
      typeof payload === "object" && payload !== null
        ? payload.message || payload.msg || payload.error || JSON.stringify(payload)
        : String(payload || "");

    console.log(`[${index}/${total}] AMUX check-in HTTP ${response.status}`);
    if (message) {
      console.log(`[${index}/${total}] Response: ${redactSecrets(message)}`);
    }

    return response.ok;
  } catch (error) {
    console.error(`[${index}/${total}] Request failed: ${redactSecrets(error?.message || String(error))}`);
    return false;
  }
}

function loadAccounts() {
  const jsonText = process.env.AMUX_ACCOUNTS_JSON?.trim();
  if (jsonText) {
    return parseAccountsJson(jsonText);
  }

  const accessToken = process.env.AMUX_ACCESS_TOKEN?.trim();
  const cookie = normalizeCookie(process.env.AMUX_COOKIE || process.env.AMUX_SESSION);
  const userId = process.env.AMUX_USER_ID?.trim();

  if (!userId || (!accessToken && !cookie)) {
    return [];
  }

  return [
    {
      userId,
      accessToken,
      cookie
    }
  ];
}

function parseAccountsJson(jsonText) {
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    console.error("AMUX_ACCOUNTS_JSON is not valid JSON.");
    process.exit(1);
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    console.error("AMUX_ACCOUNTS_JSON must be a non-empty JSON array.");
    process.exit(1);
  }

  return parsed.map((item, idx) => {
    if (!item || typeof item !== "object") {
      console.error(`Account #${idx + 1} must be an object.`);
      process.exit(1);
    }

    const userId = String(item.userId || "").trim();
    const accessToken = String(item.accessToken || "").trim();
    const cookie = normalizeCookie(item.cookie || item.session || "");
    if (!userId) {
      console.error(`Account #${idx + 1} is missing userId.`);
      process.exit(1);
    }

    if (!accessToken && !cookie) {
      console.error(`Account #${idx + 1} is missing accessToken/cookie.`);
      process.exit(1);
    }

    return {
      userId,
      accessToken,
      cookie
    };
  });
}

function parseInteger(value, fallback) {
  if (value == null || value === "") {
    return fallback;
  }

  const num = Number.parseInt(String(value), 10);
  if (!Number.isFinite(num)) {
    return fallback;
  }
  return num;
}

function randomInt(min, max) {
  if (min === max) {
    return min;
  }
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function normalizeCookie(value) {
  if (!value) {
    return "";
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return "";
  }

  const sessionMatch = trimmed.match(/session=([^;\s]+)/i);
  if (sessionMatch) {
    return `session=${sessionMatch[1]}`;
  }

  return trimmed;
}

function redactSecrets(value) {
  const text = String(value || "");
  return text
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer ***")
    .replace(/session=([^;\s]+)/gi, "session=***")
    .replace(/access[_-]?token[=:]\s*([^\s,;]+)/gi, "access_token=***")
    .replace(/authorization[=:]\s*([^\s,;]+)/gi, "authorization=***");
}
