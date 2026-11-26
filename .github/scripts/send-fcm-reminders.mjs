import crypto from "node:crypto";

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY;
const FIREBASE_SA_RAW = process.env.FIREBASE_SERVICE_ACCOUNT;
const FORCE_SEND = process.env.FORCE_SEND === "true";

if (!SUPABASE_URL || !SUPABASE_SECRET_KEY || !FIREBASE_SA_RAW) {
  console.error("Missing required secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, or FIREBASE_SERVICE_ACCOUNT");
  process.exit(1);
}

const serviceAccount = JSON.parse(FIREBASE_SA_RAW);

function sbHeaders() {
  const h = {
    apikey: SUPABASE_SECRET_KEY,
    "Content-Type": "application/json",
  };
  // Legacy service_role JWT uses Authorization Bearer; new sb_secret_... uses apikey header
  if (SUPABASE_SECRET_KEY.startsWith("eyJ")) {
    h.Authorization = `Bearer ${SUPABASE_SECRET_KEY}`;
  }
  return h;
}

async function sbGet(path) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: sbHeaders() });
  if (!res.ok) {
    throw new Error(`Supabase GET ${path} failed (${res.status}): ${await res.text()}`);
  }
  return res.json();
}

async function sbDeleteToken(token) {
  await fetch(`${SUPABASE_URL}/rest/v1/device_tokens?fcm_token=eq.${encodeURIComponent(token)}`, {
    method: "DELETE",
    headers: sbHeaders(),
  });
}

function base64Url(input) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

async function getFirebaseAccessToken() {
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64Url(
    JSON.stringify({
      iss: serviceAccount.client_email,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  );
  const signingInput = `${header}.${claim}`;
  const sign = crypto.createSign("RSA-SHA256");
  sign.update(signingInput);
  const signature = sign
    .sign(serviceAccount.private_key, "base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  const jwt = `${signingInput}.${signature}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });
  if (!tokenRes.ok) {
    throw new Error(`Google OAuth failed (${tokenRes.status}): ${await tokenRes.text()}`);
  }
  const tokenData = await tokenRes.json();
  return tokenData.access_token;
}

function getWibNow() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return {
    todayIso: `${map.year}-${map.month}-${map.day}`,
    hour: Number(map.hour === "24" ? "0" : map.hour),
  };
}

function daysUntil(expiresAt, todayIso) {
  const target = new Date(`${expiresAt}T00:00:00Z`).getTime();
  const today = new Date(`${todayIso}T00:00:00Z`).getTime();
  return Math.round((target - today) / 86_400_000);
}

function docTitle(doc) {
  if (doc.type === "Lainnya") return doc.custom_name?.trim() || "Dokumen Lainnya";
  return doc.type;
}

async function sendFcm(accessToken, token, title, body) {
  const url = `https://fcm.googleapis.com/v1/projects/${serviceAccount.project_id}/messages:send`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message: {
        token,
        notification: { title, body },
        android: {
          priority: "HIGH",
          notification: {
            channel_id: "berkasku_reminders",
            icon: "@mipmap/ic_launcher",
          },
        },
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    if (res.status === 404 || errText.includes("UNREGISTERED")) {
      console.log(`Removing unregistered token: ${token.slice(0, 12)}...`);
      await sbDeleteToken(token);
      return false;
    }
    console.error(`FCM send failed (${res.status}): ${errText}`);
    return false;
  }
  return true;
}

function slotForHour(hour) {
  if (hour < 11) return 7;   // Pagi 07:00 WIB
  if (hour < 17) return 12;  // Siang 12:00 WIB
  return 19;                 // Malam 19:00 WIB
}

async function main() {
  const { todayIso, hour: currentWibHour } = getWibNow();
  const currentSlot = slotForHour(currentWibHour);
  console.log(`WIB now: ${todayIso} hour=${currentWibHour} (slot ${currentSlot}:00), force=${FORCE_SEND}`);

  const [tokens, docs, settingsRows, members] = await Promise.all([
    sbGet("device_tokens?select=user_id,fcm_token"),
    sbGet("documents?select=id,user_id,type,custom_name,owner_id,expires_at,lifetime&lifetime=eq.false&expires_at=not.is.null"),
    sbGet("settings?select=user_id,auto_reminder,reminder_time,reminder_days"),
    sbGet("members?select=id,name"),
  ]);

  if (tokens.length === 0) {
    console.log("No registered device tokens yet.");
    return;
  }

  const memberMap = new Map(members.map((m) => [m.id, m.name]));
  const settingsMap = new Map(settingsRows.map((s) => [s.user_id, s]));
  const tokensByUser = new Map();
  for (const t of tokens) {
    if (!tokensByUser.has(t.user_id)) tokensByUser.set(t.user_id, []);
    tokensByUser.get(t.user_id).push(t.fcm_token);
  }

  const docsByUser = new Map();
  for (const d of docs) {
    if (!docsByUser.has(d.user_id)) docsByUser.set(d.user_id, []);
    docsByUser.get(d.user_id).push(d);
  }

  const accessToken = await getFirebaseAccessToken();
  let sentCount = 0;

  for (const [userId, userTokens] of tokensByUser.entries()) {
    const userSettings = settingsMap.get(userId) ?? {
      auto_reminder: true,
      reminder_time: "07:00",
      reminder_days: [90, 60, 30, 14, 7, 3, 1, 0],
    };

    if (!userSettings.auto_reminder && !FORCE_SEND) continue;

    const rawHour = Number((userSettings.reminder_time || "07:00").split(":")[0]);
    const targetSlot = slotForHour(Number.isNaN(rawHour) ? 7 : rawHour);
    if (!FORCE_SEND && currentSlot !== targetSlot) continue;

    const reminderDays = Array.isArray(userSettings.reminder_days)
      ? userSettings.reminder_days
      : [90, 60, 30, 14, 7, 3, 1, 0];

    const userDocs = docsByUser.get(userId) ?? [];
    const dueDocs = userDocs.filter((d) => {
      const diff = daysUntil(d.expires_at, todayIso);
      if (FORCE_SEND) return diff <= 90;
      return reminderDays.includes(diff) || diff === -1;
    });

    if (dueDocs.length === 0) continue;

    dueDocs.sort((a, b) => (a.expires_at < b.expires_at ? -1 : 1));
    const first = dueDocs[0];
    const diff = daysUntil(first.expires_at, todayIso);
    const owner = memberMap.get(first.owner_id) ?? "Keluarga";
    const statusText =
      diff < 0
        ? `sudah kadaluarsa ${Math.abs(diff)} hari lalu`
        : diff === 0
          ? "habis hari ini"
          : `habis ${diff} hari lagi`;

    const title = "⏰ Pengingat BerkasKu";
    const body =
      dueDocs.length === 1
        ? `${docTitle(first)} (${owner}) ${statusText}.`
        : `${docTitle(first)} (${owner}) ${statusText}, plus ${dueDocs.length - 1} dokumen lainnya.`;

    for (const tk of userTokens) {
      const ok = await sendFcm(accessToken, tk, title, body);
      if (ok) sentCount++;
    }
  }

  console.log(`Done. Notifications sent: ${sentCount}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
