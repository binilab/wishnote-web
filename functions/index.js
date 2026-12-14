const SUPABASE_URL = "https://ifrnwtnkotgxrcpniqgm.supabase.co";
const SUPABASE_KEY = "sb_publishable_CCzmUVXcDZ9mpbH2Sx4vww_CO9ccnXF";
const DEFAULT_IMG = "https://hint.dotzip.app/assets/airpodspro.jpg";

function escapeAttr(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function daysUntilBirthday(raw) {
  if (!raw) return null;
  const parts = String(raw).split("-").map(Number).filter((n) => !Number.isNaN(n));
  if (parts.length < 2) return null;
  const m = parts.length === 3 ? parts[1] : parts[0];
  const d = parts.length === 3 ? parts[2] : parts[1];
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  let target = new Date(Date.UTC(now.getUTCFullYear(), m - 1, d));
  if (target < today) target = new Date(Date.UTC(now.getUTCFullYear() + 1, m - 1, d));
  return Math.round((target - today) / 86400000);
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const rawSlug = url.searchParams.get("s");
  const rawHandle = url.searchParams.get("u");
  const rawCode = url.searchParams.get("code");

  const assetResponse = await context.next();
  if (!rawSlug && !rawHandle && !rawCode) {
    return assetResponse;
  }

  const contentType = assetResponse.headers.get("content-type") || "";
  if (!contentType.includes("text/html")) {
    return assetResponse;
  }

  try {
    let slug = rawSlug || "";
    const headers = { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` };

    if (!slug && rawCode) {
      const clean = rawCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
      const code = clean.startsWith("HNT-") ? clean : "HNT-" + clean.replace(/^HNT/, "").slice(0, 4);
      const pRes = await fetch(
        `${SUPABASE_URL}/rest/v1/profiles?friend_code=ilike.${encodeURIComponent(code)}&select=id&limit=1`,
        { headers }
      );
      const pRows = await pRes.json();
      if (Array.isArray(pRows) && pRows[0]?.id) {
        const sRes = await fetch(
          `${SUPABASE_URL}/rest/v1/shelves?owner_id=eq.${encodeURIComponent(pRows[0].id)}&is_public=eq.true&select=slug&limit=1`,
          { headers }
        );
        const sRows = await sRes.json();
        if (Array.isArray(sRows) && sRows[0]?.slug) slug = sRows[0].slug;
      }
    } else if (!slug && rawHandle) {
      const clean = rawHandle.replace(/^@/, "").trim().toLowerCase();
      const pRes = await fetch(
        `${SUPABASE_URL}/rest/v1/profiles?handle=ilike.${encodeURIComponent("@" + clean)}&select=id&limit=1`,
        { headers }
      );
      const pRows = await pRes.json();
      if (Array.isArray(pRows) && pRows[0]?.id) {
        const sRes = await fetch(
          `${SUPABASE_URL}/rest/v1/shelves?owner_id=eq.${encodeURIComponent(pRows[0].id)}&is_public=eq.true&select=slug&limit=1`,
          { headers }
        );
        const sRows = await sRes.json();
        if (Array.isArray(sRows) && sRows[0]?.slug) slug = sRows[0].slug;
      }
    }

    if (!slug) return assetResponse;

    const shelfRes = await fetch(
      `${SUPABASE_URL}/rest/v1/shelves?slug=eq.${encodeURIComponent(slug)}&is_public=eq.true&select=id,owner_id,title,owner_name,wish_items(title,priority,image_url)&limit=1`,
      { headers }
    );
    const shelves = await shelfRes.json();
    const shelf = Array.isArray(shelves) ? shelves[0] : null;
    if (!shelf) return assetResponse;

    let ddayBadge = "";
    if (shelf.owner_id) {
      const profRes = await fetch(
        `${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(shelf.owner_id)}&select=birthday&limit=1`,
        { headers }
      );
      const profRows = await profRes.json();
      const days = daysUntilBirthday(profRows?.[0]?.birthday);
      if (days !== null && days <= 30) {
        ddayBadge = days === 0 ? " (생일 D-DAY)" : ` (생일 D-${days})`;
      }
    }

    const items = Array.isArray(shelf.wish_items) ? shelf.wish_items : [];
    const sorted = [...items].sort((a, b) => (a.priority === "must" ? -1 : b.priority === "must" ? 1 : 0));
    const topItem = sorted[0];
    const ogTitle = `${shelf.title || `${shelf.owner_name}의 위시`}${ddayBadge} — HINT`;
    const ogDesc = topItem
      ? `${topItem.title}${items.length > 1 ? ` 외 ${items.length - 1}개` : ""} · 앱 없이 몰래 찜하고 익명으로 힌트 물어보기`
      : `${shelf.owner_name}님의 위시리스트 · 앱 없이 몰래 찜하고 익명으로 힌트 물어보기`;
    const ogImage = (topItem?.image_url && /^https:\/\//i.test(topItem.image_url)) ? topItem.image_url : DEFAULT_IMG;

    let html = await assetResponse.text();
    html = html
      .replace(/<title>[^<]*<\/title>/i, `<title>${escapeAttr(ogTitle)}</title>`)
      .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${escapeAttr(ogTitle)}" />`)
      .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${escapeAttr(ogDesc)}" />`)
      .replace(/<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image" content="${escapeAttr(ogImage)}" />`)
      .replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${escapeAttr(url.toString())}" />`);

    const outHeaders = new Headers(assetResponse.headers);
    outHeaders.set("cache-control", "public, max-age=120");
    return new Response(html, { status: assetResponse.status, headers: outHeaders });
  } catch (_) {
    return assetResponse;
  }
}
