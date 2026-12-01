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

// Konzerte kommen von The RockNet – die Band pflegt ihre Termine nur dort.
const ROCKNET_API = "https://therocknet.eu/api/bands/blind-eyes/konzerte";
const ROCKNET_PROFIL = "https://therocknet.eu/bands/blind-eyes";

function neu(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = String(text);
  return e;
}

function link(href, cls, text) {
  const a = neu("a", cls, text);
  a.href = href; a.target = "_blank"; a.rel = "noopener";
  return a;
}

function wienTeile(iso) {
  const d = new Date(iso);
  const f = (o) => new Intl.DateTimeFormat("de-AT", { timeZone: "Europe/Vienna", ...o }).format(d);
  return {
    tag: f({ day: "2-digit" }),
    monat: f({ month: "short" }).replace(".", ""),
    jahr: f({ year: "numeric" }),
    wochentag: f({ weekday: "long" }),
    zeit: f({ hour: "2-digit", minute: "2-digit" }),
  };
}

async function ladeGigs(box) {
  let data = null;
  try {
    const r = await fetch(ROCKNET_API);
    if (!r.ok) throw new Error(r.status);
    data = await r.json();
    if (!Array.isArray(data?.konzerte)) throw new Error("Format");
  } catch {
    const f = neu("div", "leer");
    f.append(neu("p", null, "Termine gerade nicht erreichbar"), link(sichereUrl(data?.profil) || ROCKNET_PROFIL, "link", "Alle Termine auf The RockNet →"));
    box.replaceChildren(f);
    return;
  }

  const liste = data.konzerte
    .filter((k) => k && typeof k.beginn === "string" && !isNaN(new Date(k.beginn)))
    .sort((a, b) => new Date(a.beginn) - new Date(b.beginn));

  if (!liste.length) {
    const l = neu("div", "leer");
    const b = neu("a", "link", "Blind Eyes buchen →"); b.href = "#booking";
    l.append(neu("p", null, "Gerade keine Termine – bald mehr!"), b);
    box.replaceChildren(l);
    return;
  }

  box.replaceChildren(...liste.map((k) => {
    const t = wienTeile(k.beginn);
    const art = neu("article", "gig");

    const datum = neu("div", "gig-datum");
    datum.append(neu("span", "gig-tag", t.tag), neu("span", "gig-monat", `${t.monat} ${t.jahr}`));

    const ort = neu("div", "gig-ort");
    ort.append(neu("h3", null, k.location || k.titel || "Konzert"));
    ort.append(neu("p", null, [k.ort, `${t.wochentag}, ${t.zeit} Uhr`].filter(Boolean).join(" · ")));
    if (k.mit) ort.append(neu("p", "gig-info", "mit " + k.mit));

    const ticket = sichereUrl(k.tickets);
    art.append(datum, ort, ticket ? link(ticket, "btn btn-klein", "Tickets") : neu("span", "gig-live", "Live"));
    return art;
  }));
}

async function ladeFotos() {
  const { data, error } = await sb.from("be_gallery").select("*").order("sort").order("created_at", { ascending: false });
  if (error) return { band: [], galerie: [] };
  return { band: data.filter((b) => b.kind === "band"), galerie: data.filter((b) => b.kind !== "band") };
}
