// BLIND EYES – Konzerte und Fotos aus Supabase laden
// Der anon key ist öffentlich und darf hier stehen (Schreiben dürfen nur freigeschaltete Admins).
const SUPABASE_URL = "https://pxcizcnenthnoggtoaqg.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB4Y2l6Y25lbnRobm9nZ3RvYXFnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTEwMTU1NTUsImV4cCI6MjEwNjU5MTU1NX0.Sp8Hp-E3Q0LGaxWOz8O2dM2hltzzmUBFqRRVMsRd0-Q";
const BUCKET = "blindeyes";

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

function heuteWien() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Vienna" }).format(new Date());
}

function datumTeile(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return {
    tag: String(d).padStart(2, "0"),
    monat: dt.toLocaleDateString("de-AT", { month: "short", timeZone: "UTC" }).replace(".", ""),
    jahr: y,
    wochentag: dt.toLocaleDateString("de-AT", { weekday: "long", timeZone: "UTC" }),
  };
}

function datumLang(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("de-AT", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function sichereUrl(u) {
  try { const x = new URL(u); return x.protocol === "https:" || x.protocol === "http:" ? x.href : null; } catch { return null; }
}

async function ladeGigs(el) {
  const { data, error } = await sb.from("be_gigs").select("*").gte("date", heuteWien()).order("date");
  if (error) { el.innerHTML = '<p class="leer">Termine konnten gerade nicht geladen werden.</p>'; return; }
  if (!data.length) {
    el.innerHTML = '<div class="leer"><p>Neue Shows werden bald angekündigt.</p><a href="#booking" class="link">Blind Eyes buchen →</a></div>';
    return;
  }
  el.innerHTML = data.map((g) => {
    const t = datumTeile(g.date);
    const ticket = sichereUrl(g.ticket_url);
    return `
      <article class="gig">
        <div class="gig-datum"><span class="gig-tag">${t.tag}</span><span class="gig-monat">${esc(t.monat)} ${t.jahr}</span></div>
        <div class="gig-ort">
          <h3>${esc(g.title)}</h3>
          <p>${esc([g.city, t.wochentag + (g.time ? ", " + g.time : "")].filter(Boolean).join(" · "))}</p>
          ${g.info ? `<p class="gig-info">${esc(g.info)}</p>` : ""}
        </div>
        ${ticket ? `<a href="${esc(ticket)}" target="_blank" rel="noopener" class="btn btn-klein">Tickets</a>` : `<span class="gig-live">Live</span>`}
      </article>`;
  }).join("");
}

async function ladeFotos() {
  const { data, error } = await sb.from("be_gallery").select("*").order("sort").order("created_at", { ascending: false });
  if (error) return { band: [], galerie: [] };
  return { band: data.filter((b) => b.kind === "band"), galerie: data.filter((b) => b.kind !== "band") };
}
