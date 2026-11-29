export const esc = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
export const number = (value, min = 0, max = 100000000) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max) throw Error(`Enter a number from ${min} to ${max}.`);
  return n;
};
export const round = (n, d = 2) => Number(n.toFixed(d));
export const money = (n) => `${n < 0 ? "−" : ""}$${Math.abs(n).toFixed(2)}`;
export const lines = (value) =>
  String(value)
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
export const date = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) throw Error("Choose a valid date.");
  const d = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== value)
    throw Error("Choose a valid date.");
  return d;
};
export const iso = (d) => d.toISOString().slice(0, 10);
export const dayMs = 86400000;
export const addDays = (value, n) => iso(new Date(date(value).getTime() + n * dayMs));
export const clock = (mins) =>
  `${String(Math.floor((((mins % 1440) + 1440) % 1440) / 60)).padStart(2, "0")}:${String(((mins % 60) + 60) % 60).padStart(2, "0")}`;
export const svg = (body, w = 600, h = 240, label = "Interactive result diagram") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">${body}</svg>`;
export const label = (x, y, s, size = 18) =>
  `<text x="${x}" y="${y}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="${size}" fill="currentColor">${esc(s)}</text>`;
export const bars = (items) =>
  svg(
    items
      .map(
        (item, i) =>
          `<rect x="150" y="${20 + i * 55}" width="${Math.max(0, Math.min(390, item.value))}" height="28" rx="8" fill="var(--tool-accent,#176885)" opacity="${1 - i * 0.15}"/>${label(70, 40 + i * 55, item.label, 15)}${label(345, 40 + i * 55, item.text || "", 14)}`,
      )
      .join(""),
    600,
    items.length * 55 + 20,
  );
export function shuffle(items, seed = 1) {
  const a = [...items];
  let x = Number(seed) || 1;
  const rand = () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function calendarFile(events) {
  const escape = (s) =>
    String(s).replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
  const fold = (s) => {
    let out = "",
      part = "";
    for (const char of s) {
      if (new TextEncoder().encode(part + char).length > 72) {
        out += part + "\r\n ";
        part = "";
      }
      part += char;
    }
    return out + part;
  };
  return (
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//SiteTools//Calendar Planner//EN",
      "CALSCALE:GREGORIAN",
      ...events.flatMap((e, i) => [
        "BEGIN:VEVENT",
        `UID:${e.date.replaceAll("-", "")}-${i}-${encodeURIComponent(e.title).slice(0, 50)}@local-planner`,
        `DTSTAMP:20261129T000000Z`,
        `DTSTART;VALUE=DATE:${e.date.replaceAll("-", "")}`,
        `DTEND;VALUE=DATE:${addDays(e.date, 1).replaceAll("-", "")}`,
        `SUMMARY:${escape(e.title)}`,
        "END:VEVENT",
      ]),
      "END:VCALENDAR",
    ]
      .map(fold)
      .join("\r\n") + "\r\n"
  );
}
export function resultMarkup(result) {
  return `<h2>${esc(result.headline)}</h2>${result.metrics?.length ? `<dl class="tool-metrics">${result.metrics.map((m) => `<div><dt>${esc(m.label)}</dt><dd>${esc(m.value)}</dd></div>`).join("")}</dl>` : ""}${result.svg ? `<div class="tool-visual">${result.svg}</div>` : ""}${result.lines?.map((line) => `<p>${esc(line)}</p>`).join("") || ""}${result.table ? `<div class="tool-table-scroll"><table><thead><tr>${result.table.headers.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${result.table.rows.map((row) => `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : ""}${result.checklist ? `<ul class="tool-checklist">${result.checklist.map((item) => `<li><label><input type="checkbox"/> <span>${esc(item)}</span></label></li>`).join("")}</ul>` : ""}`;
}
export function resultText(result) {
  return [
    result.headline,
    ...(result.metrics || []).map((m) => `${m.label}: ${m.value}`),
    ...(result.lines || []),
    ...(result.table
      ? [result.table.headers.join(" | "), ...result.table.rows.map((r) => r.join(" | "))]
      : []),
    ...(result.checklist || []).map((x) => `[ ] ${x}`),
  ].join("\n");
}
export function initialize() {
  const root = document.querySelector("[data-site-tool]");
  if (!root || root.dataset.ready) return;
  root.dataset.ready = "true";
  const form = root.querySelector("form"),
    output = root.querySelector("[data-tool-output]"),
    status = root.querySelector("[data-tool-status]");
  let result = compute(defaults);
  const update = () => {
    try {
      const data = { ...Object.fromEntries(new FormData(form)) };
      const next = compute(data);
      result = next;
      output.innerHTML = resultMarkup(result);
      status.textContent = "Updated. Your result is ready.";
      root.querySelector("[data-calendar]")?.toggleAttribute("hidden", !result.events);
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : "Check the fields and try again.";
    }
  };
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const seed = form.elements.namedItem("seed");
    if (seed) seed.value = String(crypto.getRandomValues(new Uint32Array(1))[0] || 1);
    update();
  });
  form.addEventListener("input", update);
  form.addEventListener("change", update);
  root.querySelector("[data-reset]")?.addEventListener("click", () => {
    form.reset();
    update();
  });
  root.querySelectorAll("[data-adjust]").forEach((button) =>
    button.addEventListener("click", () => {
      const input = form.elements.namedItem(button.dataset.field);
      input.value = String(Math.max(0, Number(input.value) + Number(button.dataset.adjust)));
      update();
    }),
  );
  root.querySelector("[data-copy]")?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(resultText(result));
      status.textContent = "Result copied.";
    } catch {
      status.textContent = "Clipboard access is unavailable. Select the result text to copy it.";
    }
  });
  const download = (content, type, name) => {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  root
    .querySelector("[data-download]")
    ?.addEventListener("click", () =>
      download(resultText(result), "text/plain;charset=utf-8", `${toolSlug}.txt`),
    );
  root.querySelector("[data-calendar]")?.addEventListener("click", () => {
    if (result.events)
      download(calendarFile(result.events), "text/calendar;charset=utf-8", `${toolSlug}.ics`);
  });
  root.querySelector("[data-print]")?.addEventListener("click", () => {
    const view = window.open("", "_blank");
    if (!view) {
      status.textContent = "Allow pop-ups to open the print view.";
      return;
    }
    const markup = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(toolTitle)}</title><link rel="stylesheet" href="${new URL(`./${toolSlug}.css`, import.meta.url).href}"/></head><body class="tool-print-view"><main class="site-tool"><div class="tool-print-toolbar"><button id="tool-print-now">Print / Save as PDF</button></div><h1>${esc(toolTitle)}</h1>${resultMarkup(result)}</main></body></html>`;
    const doc = new DOMParser().parseFromString(markup, "text/html");
    view.document.replaceChild(
      view.document.importNode(doc.documentElement, true),
      view.document.documentElement,
    );
    view.document.getElementById("tool-print-now")?.addEventListener("click", () => view.print());
    view.opener = null;
    view.focus();
    status.textContent = "Print view opened in a new tab.";
  });
  update();
}

export const defaults = { grade: "k2", material: "paper", minutes: 30, seed: 1 };
export const toolTitle = "Hands-on STEM Project Mixer";
export const toolSlug = "stem-project-planner";
export function compute(v) {
  if (String(v.minutes ?? "").trim() === "") throw Error("Enter available minutes.");
  number(v.minutes, 10, 120);
  if (!Number.isInteger(Number(v.minutes))) throw Error("Available minutes must be a whole number.");
  const minutes = number(v.minutes, 10, 120),
    projects = {
      paper: [
        [
          "Paper bridge",
          "Span a gap between two books using paper and tape.",
          "Test how many identical counters the bridge holds.",
        ],
        [
          "Paper tower",
          "Build a freestanding paper structure with a limited amount of tape.",
          "Measure its height and test whether it stands for 10 seconds.",
        ],
      ],
      blocks: [
        [
          "Cup tower",
          "Build the tallest stable tower you can with the same set of cups.",
          "Compare height after changing the base.",
        ],
        [
          "Marble-free maze",
          "Use blocks to make a path for a paper token.",
          "Write directions that another person can follow.",
        ],
      ],
      cardboard: [
        [
          "Cardboard ramp",
          "Make a ramp for a small toy vehicle.",
          "Compare travel distance from two ramp heights.",
        ],
        [
          "String lift",
          "Design a cardboard platform that can lift an empty paper cup with string.",
          "Test whether the cup stays upright.",
        ],
      ],
    };
  const p = shuffle(projects[v.material] || projects.paper, v.seed)[0],
    plan = [
      ["Ask and sketch", Math.max(2, Math.round(minutes * 0.2))],
      ["Build", Math.round(minutes * 0.45)],
      ["Test and improve", Math.round(minutes * 0.25)],
    ];
  plan.push(["Share and reflect", minutes - plan.reduce((s, r) => s + r[1], 0)]);
  return {
    headline: p[0],
    lines: [
      p[1],
      p[2],
      v.grade === "k2"
        ? "Draw the design and compare what happened before and after one change."
        : "Record a starting result, change one design feature, and test again.",
    ],
    table: { headers: ["Stage", "Minutes"], rows: plan },
    checklist: [
      "Choose one feature to change.",
      "Keep the test conditions consistent.",
      "Record what happened.",
      "Explain one improvement.",
    ],
  };
}
if (typeof document !== "undefined") {
  initialize();
  document.addEventListener("astro:page-load", initialize);
}
