const SUPABASE_URL = "https://ifrnwtnkotgxrcpniqgm.supabase.co";
const SUPABASE_KEY = "sb_publishable_CCzmUVXcDZ9mpbH2Sx4vww_CO9ccnXF";
const DEFAULT_IMG = "https://hint.dotzip.app/assets/moreuncheok-og.png";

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
    const rpc = async (name, params) => {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(params)
      });
      return res.ok ? res.json() : null;
    };

    // 링크(slug) 없이 초대 코드 · 아이디로 들어오면 전체 공개 폴더만 찾는다. (친구 공개 폴더는 로그인 없이 목록으로 안 보인다)
    if (!slug && (rawCode || rawHandle)) {
      let ownerId = null;
      if (rawCode) {
        const clean = rawCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
        const code = clean.startsWith("HNT-") ? clean : "HNT-" + clean.replace(/^HNT/, "").slice(0, 4);
        ownerId = await rpc("find_profile_by_friend_code", { p_code: code });
      } else {
        const clean = rawHandle.replace(/^@/, "").trim().toLowerCase().replace(/[\\%_]/g, (m) => "\\" + m);
        const pRes = await fetch(
          `${SUPABASE_URL}/rest/v1/profiles?handle=ilike.${encodeURIComponent("@" + clean)}&select=id&limit=1`,
          { headers }
        );
        const pRows = await pRes.json();
        ownerId = Array.isArray(pRows) && pRows[0]?.id ? pRows[0].id : null;
      }
      if (ownerId) {
        const sRes = await fetch(
          `${SUPABASE_URL}/rest/v1/shelves?owner_id=eq.${encodeURIComponent(ownerId)}&select=slug&order=created_at.asc&limit=1`,
          { headers }
        );
        const sRows = await sRes.json();
        if (Array.isArray(sRows) && sRows[0]?.slug) slug = sRows[0].slug;
      }
    }

    if (!slug) return assetResponse;

    // 친구 공개 폴더는 테이블로 읽을 수 없어 공유 링크 전용 RPC로 폴더 · 주인 생일을 함께 받는다.
    const shared = await rpc("get_shared_shelf", { p_slug: slug });
    const shelf = shared?.shelf;
    if (!shelf) return assetResponse;

    let ddayBadge = "";
    const days = daysUntilBirthday(shared.owner?.birthday);
    if (days !== null && days <= 30) {
      ddayBadge = days === 0 ? " (생일 D-DAY)" : ` (생일 D-${days})`;
    }

    const items = Array.isArray(shelf.wish_items) ? shelf.wish_items : [];
    const sorted = [...items].sort((a, b) => (a.priority === "must" ? -1 : b.priority === "must" ? 1 : 0));
    const topItem = sorted[0];
    const ogTitle = `${shelf.title || `${shelf.owner_name}의 위시`}${ddayBadge} — 모른척`;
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
