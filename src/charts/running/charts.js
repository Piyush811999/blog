import data from "./workouts.json";
import { DAY, MONTHS, dayLabel, duration, legend, makeFrame, marker, monday, niceTicks, onPoint, pace, parseDay, plural, scale, sum, svgEl, yAxis } from "./helpers.js";

const runs = data.runs.map(([date, km, min, where]) => {
	const t = parseDay(date);
	const d = new Date(t);
	return { date, t, km, min, where, year: d.getUTCFullYear(), month: d.getUTCMonth() };
});
const strength = data.strength.map(([date, min]) => ({ date, t: parseDay(date), min, year: +date.slice(0, 4) }));
const YEARS = [2023, 2024, 2025, 2026];
const RACES = [
	{ t: parseDay("2025-09-21"), label: "First HM" },
	{ t: parseDay("2026-09-27"), label: "First FM" },
];
// The same cut-offs as the table: a little under the official distance, as GPS can read short
const BUCKETS = [
	["FM", 41.5, "rc-c4"],
	["HM", 20.7, "rc-c2"],
	["10K", 9.8, "rc-c1"],
	["5K", 4.9, "rc-c3"],
	["Under 5K", 0, "rc-c0"],
];
const bucket = (km) => BUCKETS.find((b) => km >= b[1]);

const bar = (svg, cls, x, w, y, y0) => svgEl("rect", { class: cls, x, width: Math.max(0, w), y, height: Math.max(0, y0 - y) }, svg);
const label = (svg, x, y, text) => svgEl("text", { class: "rc-value", x, y, "text-anchor": "middle" }, svg, text);

/* ---------- every run ---------- */
const everyRun = {
	title: () => "Every run",
	draw(body) {
		const f = makeFrame(body, 320, { left: 44, right: 8, top: 24, bottom: 26 }, "Distance of every run from January 2023 to November 2026");
		const x = scale(parseDay("2023-01-01"), parseDay("2026-12-31"), f.x0, f.x1);
		const ticks = niceTicks(44, 5);
		const y = scale(0, ticks.at(-1), f.y0, f.y1);
		yAxis(f, ticks, y, (v) => `${v} km`);
		YEARS.forEach((yr) => {
			const mid = x(Date.UTC(yr, 6, 1));
			svgEl("text", { class: "rc-tick", x: mid, y: f.y0 + 18, "text-anchor": "middle" }, f.svg, yr);
			if (yr > 2023) svgEl("line", { class: "rc-year", x1: x(Date.UTC(yr, 0, 1)), x2: x(Date.UTC(yr, 0, 1)), y1: f.y0, y2: f.y0 + 8 }, f.svg);
		});
		const dots = runs.map((r) => {
			const cls = bucket(r.km)[2];
			svgEl("line", { class: `rc-stem ${cls}`, x1: x(r.t), x2: x(r.t), y1: f.y0, y2: y(r.km) }, f.svg);
			return { r, px: x(r.t), py: y(r.km), el: svgEl("circle", { class: cls, cx: x(r.t), cy: y(r.km), r: r.km >= 20.7 ? 4.5 : 2.8 }, f.svg) };
		});
		// Name the first run in each distance, keeping the text inside the chart
		BUCKETS.slice(0, 4).forEach(([name, km]) => {
			const first = dots.find((d) => d.r.km >= km);
			const text = `First ${name}`;
			const half = text.length * 3.7;
			first.el.setAttribute("r", 5);
			first.el.classList.add("rc-first");
			label(f.svg, Math.max(f.x0 + half + 2, Math.min(first.px, f.x1 - half)), first.py - 11, text);
		});
		const hit = svgEl("rect", { class: "rc-hit", x: f.x0, y: 0, width: f.x1 - f.x0, height: f.y0 }, f.svg);
		onPoint(hit, f, (ev) => {
			const box = f.svg.getBoundingClientRect();
			const mx = ev.clientX - box.left;
			const my = ev.clientY - box.top;
			const near = dots.reduce((a, b) => (Math.hypot(b.px - mx, b.py - my) < Math.hypot(a.px - mx, a.py - my) ? b : a));
			dots.forEach((d) => d.el.classList.toggle("rc-on", d === near));
			const { r } = near;
			return [dayLabel(r.t), `${r.km.toFixed(2)} km in ${duration(r.min)}`, `${pace(r.min, r.km)}, ${r.where}`];
		});
		hit.addEventListener("pointerleave", () => dots.forEach((d) => d.el.classList.remove("rc-on")));
		legend(body, BUCKETS.slice().reverse().map(([name, , cls]) => [name, cls]));
	},
};

/* ---------- month by month ---------- */
const MEASURE = {
	runs: { button: "Runs", title: "Runs", of: (rows) => rows.length, fmt: (v) => v },
	km: { button: "Distance", title: "Distance (km)", of: (rows) => sum(rows, (r) => r.km), fmt: (v) => Math.round(v) },
	hours: { button: "Time", title: "Time (hours)", of: (rows) => sum(rows, (r) => r.min) / 60, fmt: (v) => v.toFixed(1) },
};
const monthly = {
	title: (o) => `Month by month, ${o.year}`,
	options: Object.entries(MEASURE).map(([k, m]) => [k, m.button]),
	draw(body, { year, pick }) {
		const m = MEASURE[pick];
		const mine = runs.filter((r) => r.year === +year);
		const rows = MONTHS.map((name, i) => {
			const all = mine.filter((r) => r.month === i);
			return { name, all, out: all.filter((r) => r.where === "outdoor"), tread: all.filter((r) => r.where === "treadmill") };
		});
		const f = makeFrame(body, 260, { left: 36, right: 4, top: 24, bottom: 26 }, `${m.title} per month in ${year}, outdoor and treadmill`);
		const ticks = niceTicks(Math.max(...rows.map((r) => m.of(r.all))) * 1.05, 4);
		const y = scale(0, ticks.at(-1), f.y0, f.y1);
		yAxis(f, ticks, y);
		const step = (f.x1 - f.x0) / 12;
		const w = step * 0.76;
		rows.forEach((r, i) => {
			const bx = f.x0 + i * step + (step - w) / 2;
			const out = m.of(r.out);
			const total = out + m.of(r.tread);
			bar(f.svg, "rc-c1", bx, w, y(out), f.y0);
			bar(f.svg, "rc-tread", bx, w, y(total), y(out));
			if (total) label(f.svg, bx + w / 2, y(total) - 5, m.fmt(total));
			svgEl("text", { class: "rc-tick", x: bx + w / 2, y: f.y0 + 18, "text-anchor": "middle" }, f.svg, step < 34 ? r.name[0] : r.name);
			const hit = svgEl("rect", { class: "rc-hit", x: f.x0 + i * step, y: 0, width: step, height: f.y0 }, f.svg);
			onPoint(hit, f, () => {
				const n = r.all.length;
				if (!n) return [`${r.name} ${year}`, "No runs"];
				const km = MEASURE.km.of(r.all);
				const min = sum(r.all, (q) => q.min);
				return [`${r.name} ${year}`, `${plural(n, "run")}: ${r.out.length} outdoor, ${r.tread.length} treadmill`, `${km.toFixed(1)} km in ${duration(min)}`, `Longest ${Math.max(...r.all.map((q) => q.km)).toFixed(1)} km, avg ${pace(min, km)}`];
			});
		});
		legend(body, [["Outdoor", "rc-c1"], ["Treadmill", "rc-tread"]]);
	},
};

/* ---------- week by week ---------- */
const weekly = {
	title: (o) => `Weekly distance, ${o.year}`,
	draw(body, { year, mark, markLabel }) {
		const start = monday(Date.UTC(+year, 0, 1));
		const last = Math.max(...runs.filter((r) => r.year === +year).map((r) => r.t));
		const weeks = [];
		for (let t = start; t <= Math.max(last + 28 * DAY, Date.UTC(+year, 9, 31)); t += 7 * DAY) {
			const rows = runs.filter((r) => r.t >= t && r.t < t + 7 * DAY);
			weeks.push({ t, rows, km: sum(rows, (r) => r.km) });
		}
		const before = (t) => sum(runs.filter((r) => r.t >= t - 21 * DAY && r.t < t + 7 * DAY), (r) => r.km) / 4;
		const f = makeFrame(body, 280, { left: 36, right: 4, top: 26, bottom: 26 }, `Kilometres run each week in ${year}`);
		const x = scale(start, weeks.at(-1).t + 7 * DAY, f.x0, f.x1);
		const ticks = niceTicks(Math.max(...weeks.map((w) => w.km)) * 1.05, 5);
		const y = scale(0, ticks.at(-1), f.y0, f.y1);
		yAxis(f, ticks, y);
		const step = (f.x1 - f.x0) / weeks.length;
		weeks.forEach((w) => bar(f.svg, "rc-c1", x(w.t) + step * 0.1, step * 0.8, y(w.km), f.y0));
		const seen = new Set();
		for (let i = 0; i < 12; i++) {
			const px = x(Date.UTC(+year, i, 1));
			if (px > f.x1 - 16 || seen.has(i)) continue;
			svgEl("text", { class: "rc-tick", x: Math.max(px, f.x0), y: f.y0 + 18 }, f.svg, f.width < 420 ? MONTHS[i][0] : MONTHS[i]);
		}
		svgEl("path", { class: "rc-line rc-s2", d: `M${weeks.map((w) => `${(x(w.t) + step / 2).toFixed(1)},${y(before(w.t)).toFixed(1)}`).join("L")}` }, f.svg);
		RACES.filter((r) => new Date(r.t).getUTCFullYear() === +year).forEach((r) => marker(f, x(r.t) + step / 14, r.label));
		if (mark) marker(f, x(parseDay(mark)) + step / 14, markLabel || dayLabel(parseDay(mark)), 0, "rc-marker rc-alert");
		const hit = svgEl("rect", { class: "rc-hit", x: f.x0, y: 0, width: f.x1 - f.x0, height: f.y0 }, f.svg);
		onPoint(hit, f, (ev) => {
			const i = Math.floor((ev.clientX - f.svg.getBoundingClientRect().left - f.x0) / step);
			const w = weeks[Math.max(0, Math.min(weeks.length - 1, i))];
			const top = w.rows.length ? `, longest ${Math.max(...w.rows.map((r) => r.km)).toFixed(1)} km` : "";
			return [`Week of ${dayLabel(w.t)}`, `${w.km.toFixed(1)} km in ${plural(w.rows.length, "run")}${top}`, `4-week average ${before(w.t).toFixed(1)} km`];
		});
		legend(body, [["Weekly km", "rc-c1"], ["4-week average", "rc-dash rc-c2"]]);
	},
};

/* ---------- year by year ---------- */
const YEARLY = {
	runs: { button: "Runs", of: (r) => r.length, fmt: (v) => v },
	km: { button: "Distance", of: (r) => sum(r, (q) => q.km), fmt: (v) => `${Math.round(v)} km` },
	hours: { button: "Time", of: (r) => sum(r, (q) => q.min) / 60, fmt: (v) => `${Math.round(v)} h` },
	avgKm: { button: "Avg distance", of: (r) => sum(r, (q) => q.km) / r.length, fmt: (v) => `${v.toFixed(1)} km` },
	avgMin: { button: "Avg duration", of: (r) => sum(r, (q) => q.min) / r.length, fmt: (v) => `${Math.round(v)} min` },
};
const yearly = {
	title: () => "Year by year",
	options: Object.entries(YEARLY).map(([k, m]) => [k, m.button]),
	draw(body, { pick }) {
		const m = YEARLY[pick];
		const rows = YEARS.map((yr) => ({ yr, all: runs.filter((r) => r.year === yr) }));
		const f = makeFrame(body, 270, { left: 40, right: 4, top: 22, bottom: 26 }, `${m.button} per year, 2023 to 2026`);
		const ticks = niceTicks(Math.max(...rows.map((r) => m.of(r.all))) * 1.05, 4);
		const y = scale(0, ticks.at(-1), f.y0, f.y1);
		yAxis(f, ticks, y);
		const step = (f.x1 - f.x0) / rows.length;
		rows.forEach((r, i) => {
			const cx = f.x0 + (i + 0.5) * step;
			const w = Math.min(step * 0.64, 110);
			bar(f.svg, "rc-c1", cx - w / 2, w, y(m.of(r.all)), f.y0);
			label(f.svg, cx, y(m.of(r.all)) - 6, m.fmt(m.of(r.all)));
			svgEl("text", { class: "rc-tick", x: cx, y: f.y0 + 18, "text-anchor": "middle" }, f.svg, r.yr);
			const hit = svgEl("rect", { class: "rc-hit", x: cx - step / 2, y: 0, width: step, height: f.y0 }, f.svg);
			const km = YEARLY.km.of(r.all);
			const min = sum(r.all, (q) => q.min);
			onPoint(hit, f, () => [r.yr, `${r.all.length} runs, ${Math.round(km)} km, ${duration(min)}`, `Per run: ${YEARLY.avgKm.fmt(YEARLY.avgKm.of(r.all))}, ${duration(min / r.all.length)}`, `Average pace ${pace(min, km)}`]);
		});
	},
};

/* ---------- strength training vs running ---------- */
const versus = {
	title: () => "Strength training vs running",
	options: [["hours", "Hours"], ["sessions", "Sessions"]],
	draw(body, { pick }) {
		const of = (rows) => (pick === "hours" ? sum(rows, (r) => r.min) / 60 : rows.length);
		const rows = YEARS.map((yr) => ({ yr, run: runs.filter((r) => r.year === yr), str: strength.filter((r) => r.year === yr) }));
		const f = makeFrame(body, 270, { left: 40, right: 4, top: 22, bottom: 26 }, `Running and strength training ${pick} per year, 2023 to 2026`);
		const ticks = niceTicks(Math.max(...rows.flatMap((r) => [of(r.run), of(r.str)])) * 1.05, 4);
		const y = scale(0, ticks.at(-1), f.y0, f.y1);
		yAxis(f, ticks, y);
		const step = (f.x1 - f.x0) / rows.length;
		const w = Math.min(step * 0.36, 62);
		rows.forEach((r, i) => {
			const cx = f.x0 + (i + 0.5) * step;
			[[r.run, "rc-c1", cx - w - 1], [r.str, "rc-c2", cx + 1]].forEach(([q, cls, bx]) => {
				bar(f.svg, cls, bx, w, y(of(q)), f.y0);
				label(f.svg, bx + w / 2, y(of(q)) - 6, Math.round(of(q)));
			});
			svgEl("text", { class: "rc-tick", x: cx, y: f.y0 + 18, "text-anchor": "middle" }, f.svg, r.yr);
			const hit = svgEl("rect", { class: "rc-hit", x: cx - step / 2, y: 0, width: step, height: f.y0 }, f.svg);
			onPoint(hit, f, () => [r.yr, `Running: ${r.run.length} runs, ${duration(sum(r.run, (q) => q.min))}`, `Strength: ${r.str.length} sessions, ${duration(sum(r.str, (q) => q.min))}`]);
		});
		legend(body, [["Running", "rc-c1"], ["Strength", "rc-c2"]]);
	},
};

/* ---------- every training day ---------- */
const days = {
	title: () => "Every training day",
	draw(body) {
		const on = new Map();
		const add = (w, kind) => on.set(w.date, { ...on.get(w.date), [kind]: [...(on.get(w.date)?.[kind] || []), w] });
		runs.forEach((r) => add(r, "run"));
		strength.forEach((r) => add(r, "str"));
		const left = 38;
		const full = body.clientWidth >= 480;
		// On a phone each year folds into two halves, so the squares stay big enough to see
		const blocks = YEARS.flatMap((yr) => (full ? [[yr, 0, 12]] : [[yr, 0, 6], [yr, 6, 12]]));
		const cell = Math.min(16, (Math.max(260, body.clientWidth) - left) / (full ? 54 : 28));
		const high = cell * 7 + 24;
		const f = makeFrame(body, blocks.length * high, { left, right: 0, top: 0, bottom: 0 }, "Calendar of running and strength training days, 2023 to 2026");
		const end = parseDay("2026-11-30");
		blocks.forEach(([yr, from, to], b) => {
			const top = b * high + 16;
			const start = Date.UTC(yr, from, 1);
			const first = monday(start);
			const col = (t) => Math.floor((t - first) / (7 * DAY));
			if (!from) svgEl("text", { class: "rc-tick", x: 0, y: top + cell * 4 }, f.svg, yr);
			for (let m = from; m < to; m++) svgEl("text", { class: "rc-tick", x: left + (col(Date.UTC(yr, m, 1)) + (m === from ? 0 : 0.6)) * cell, y: top - 5 }, f.svg, MONTHS[m]);
			for (let t = start; t < Date.UTC(yr, to, 1) && t <= end; t += DAY) {
				const w = on.get(new Date(t).toISOString().slice(0, 10));
				const cls = !w ? "rc-rest" : w.run && w.str ? "rc-c3" : w.run ? "rc-c1" : "rc-c2";
				const sq = svgEl("rect", { class: cls, x: left + col(t) * cell, y: top + ((new Date(t).getUTCDay() + 6) % 7) * cell, width: cell - 1.5, height: cell - 1.5, rx: 2 }, f.svg);
				onPoint(sq, f, () => [dayLabel(t), ...(w?.run || []).map((r) => `Run ${r.km.toFixed(1)} km, ${duration(r.min)}`), ...(w?.str || []).map((r) => `Strength ${duration(r.min)}`), ...(w ? [] : ["Rest day"])]);
			}
		});
		legend(body, [["Run", "rc-c1"], ["Strength", "rc-c2"], ["Both", "rc-c3"], ["Rest", "rc-rest"]]);
	},
};

export default { "every-run": everyRun, monthly, weekly, yearly, "strength-vs-running": versus, "training-days": days };
