export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const clistUser = process.env.CLIST_USERNAME || process.env.VITE_CLIST_USERNAME;
  const clistKey = process.env.CLIST_API_KEY || process.env.VITE_CLIST_API_KEY;

  // 1. Try Clist API server-side first (if valid credentials are configured)
  if (clistUser && clistKey) {
    try {
      const clistUrl = `https://clist.by/api/v4/contest/?limit=200&upcoming=true&order_by=start&username=${encodeURIComponent(clistUser)}&api_key=${encodeURIComponent(clistKey)}`;
      const clistRes = await fetch(clistUrl, { signal: AbortSignal.timeout(4000) });
      if (clistRes.ok) {
        const clistData = await clistRes.json();
        const objs = clistData.objects || [];
        const hasTargetPlatform = objs.some((c) => {
          const href = (c.href || "").toLowerCase();
          const ev = (c.event || "").toLowerCase();
          return (
            href.includes("codeforces") ||
            ev.includes("atcoder beginner") ||
            (href.includes("codechef") && ev.includes("starter")) ||
            href.includes("leetcode")
          );
        });
        if (hasTargetPlatform) {
          return res.status(200).json({ objects: objs });
        }
      }
    } catch (e) {
      console.warn("Clist API failed, falling back to direct sources:", e.message);
    }
  }

  // 2. Fallback: Fetch directly from official platforms (no API key needed)
  const results = await Promise.allSettled([
    fetchCodeforces(),
    fetchCodeChef(),
    fetchLeetCode(),
    fetchAtCoder(),
  ]);

  const objects = results
    .filter((r) => r.status === "fulfilled" && Array.isArray(r.value))
    .flatMap((r) => r.value);

  return res.status(200).json({ objects });
}

async function fetchCodeforces() {
  const res = await fetch("https://codeforces.com/api/contest.list?gym=false", {
    signal: AbortSignal.timeout(7000),
  });
  if (!res.ok) return [];
  const data = await res.json();
  if (data.status !== "OK") return [];

  return (data.result || [])
    .filter((c) => c.phase === "BEFORE" && c.startTimeSeconds)
    .map((c) => ({
      id: `cf_${c.id}`,
      event: c.name,
      start: new Date(c.startTimeSeconds * 1000).toISOString(),
      duration: c.durationSeconds || 7200,
      href: `https://codeforces.com/contests/${c.id}`,
      resource: { name: "codeforces.com" },
    }));
}

async function fetchCodeChef() {
  const res = await fetch(
    "https://www.codechef.com/api/list/contests/all?sort_by=START&sorting_order=asc&offset=0&mode=all",
    {
      headers: { "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(7000),
    }
  );
  if (!res.ok) return [];
  const data = await res.json();

  return (data.future_contests || [])
    .filter((c) => c.contest_start_date_iso)
    .map((c) => {
      const startDate = new Date(c.contest_start_date_iso);
      return {
        id: `cc_${c.contest_code}`,
        event: c.contest_name,
        start: isNaN(startDate.getTime()) ? c.contest_start_date_iso : startDate.toISOString(),
        duration: (Number(c.contest_duration) || 120) * 60,
        href: `https://www.codechef.com/${c.contest_code}`,
        resource: { name: "codechef.com" },
      };
    });
}

async function fetchLeetCode() {
  const res = await fetch("https://leetcode.com/graphql", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": "Mozilla/5.0",
    },
    body: JSON.stringify({
      query: "{ allContests { title titleSlug startTime duration } }",
    }),
    signal: AbortSignal.timeout(7000),
  });
  if (!res.ok) return [];
  const data = await res.json();
  const nowSec = Math.floor(Date.now() / 1000);

  return (data?.data?.allContests || [])
    .filter((c) => c.startTime >= nowSec)
    .map((c) => ({
      id: `lc_${c.titleSlug}`,
      event: c.title,
      start: new Date(c.startTime * 1000).toISOString(),
      duration: c.duration || 5400,
      href: `https://leetcode.com/contest/${c.titleSlug}`,
      resource: { name: "leetcode.com" },
    }));
}

async function fetchAtCoder() {
  const res = await fetch("https://atcoder.jp/contests/?lang=en", {
    headers: { "User-Agent": "Mozilla/5.0" },
    signal: AbortSignal.timeout(7000),
  });
  if (!res.ok) return [];
  const html = await res.text();
  const tableMatch = html.match(/id="contest-table-upcoming"[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/i);
  if (!tableMatch) return [];

  const rows = tableMatch[1].match(/<tr[\s\S]*?<\/tr>/gi) || [];
  const list = [];

  for (const row of rows) {
    const timeMatch = row.match(/<time[^>]*>([\s\S]*?)<\/time>/i);
    const linkMatch = row.match(/href="(\/contests\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    const durMatch = row.match(/<td[^>]*class="text-center"[^>]*>\s*(\d{1,2}):(\d{2})\s*<\/td>/i);
    if (!timeMatch || !linkMatch) continue;

    const rawTime = timeMatch[1]
      .trim()
      .replace(" ", "T")
      .replace(/([+-]\d{2})(\d{2})$/, "$1:$2");
    const startDate = new Date(rawTime);
    if (isNaN(startDate.getTime())) continue;

    const durationSec = durMatch
      ? parseInt(durMatch[1], 10) * 3600 + parseInt(durMatch[2], 10) * 60
      : 6000;
    const cleanTitle = linkMatch[2].replace(/<[^>]+>/g, "").trim();
    const slug = linkMatch[1].split("/").pop();

    list.push({
      id: `ac_${slug}`,
      event: cleanTitle,
      start: startDate.toISOString(),
      duration: durationSec,
      href: `https://atcoder.jp${linkMatch[1]}`,
      resource: { name: "atcoder.jp" },
    });
  }
  return list;
}
