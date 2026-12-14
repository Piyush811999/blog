import maps from "./maps.json";
import { dayLabel, duration, htmlEl, legend, makeFrame, onPoint, pace, parseDay, plural, svgEl } from "./helpers.js";

const ROADS = ["local", "secondary", "primary", "highway"];
const LEVELS = 8;

// Lakes first, then roads from small to big
const ground = (g, m) => {
	svgEl("path", { class: "rc-water", d: m.water }, g);
	ROADS.forEach((k) => m.roads[k] && svgEl("path", { class: `rc-road rc-${k}`, d: m.roads[k] }, g));
};

// Names in order of size, skipping any that would touch another
const names = (f, m, k, taken) => {
	const seen = new Set();
	const max = f.width < 480 ? 5 : 10;
	for (const [name, kind, , spots] of m.labels) {
		if (seen.size >= max) break;
		if (seen.has(name)) continue;
		const half = name.length * 3.3 + 4;
		for (const [mx, my] of spots) {
			const [x, y] = [mx * k, my * k];
			const b = [x - half, y - 9, x + half, y + 9];
			if (b[0] < 4 || b[1] < 4 || b[2] > f.width - 4 || b[3] > f.height - 4) continue;
			if (taken.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) continue;
			taken.push(b);
			seen.add(name);
			svgEl("text", { class: `rc-place${kind === "water" ? " rc-lake" : ""}`, x, y: y + 4, "text-anchor": "middle" }, f.svg, name);
			break;
		}
	}
};

const scaleBar = (f, k) => {
	const m = [100, 200, 500, 1000, 2000, 5000].filter((v) => v * k <= f.width * 0.25).pop() || 100;
	const g = svgEl("g", { class: "rc-scale", transform: `translate(12 ${f.height - 12})` }, f.svg);
	svgEl("path", { d: `M0 -4V0H${m * k}V-4` }, g);
	svgEl("text", { y: -8 }, g, m < 1000 ? `${m} m` : `${m / 1000} km`);
};

const mapFrame = (body, m, label) => {
	const wide = Math.max(260, body.clientWidth);
	const f = makeFrame(body, Math.round((wide * m.h) / m.w), { left: 0, right: 0, top: 0, bottom: 0 }, label);
	f.svg.classList.add("rc-map");
	const k = f.width / m.w;
	const g = svgEl("g", { transform: `scale(${k})` }, f.svg);
	ground(g, m);
	return { f, g, k };
};

/* ---------- heatmap: how many runs passed each stretch ---------- */
const heat = (m) => ({
	title: (o) => o.label || "Where I ran the most",
	draw(body) {
		const paint = (g, y) => m.heat[y].levels.forEach((d, l) => d && svgEl("path", { class: `rc-heat rc-h${l}`, d }, g));
		const { f, g, k } = mapFrame(body, m, `Heatmap of ${m.heat.All.runs} runs around Agara Lake`);
		paint(g, "All");
		names(f, m, k, [[0, f.height - 40, 130, f.height]]);
		scaleBar(f, k);
		onPoint(f.svg, f, (ev) => {
			const box = f.svg.getBoundingClientRect();
			const c = [ev.clientX - box.left, ev.clientY - box.top].map((v) => Math.floor(v / k / m.cell));
			const n = m.counts[c];
			return n && [`${plural(n, "run")} passed here`];
		});
		const key = htmlEl("div", "rc-legend");
		key.append("1 run");
		const ramp = htmlEl("span", "rc-ramp", null, key);
		for (let l = 0; l < LEVELS; l++) htmlEl("i", `rc-h${l}`, null, ramp);
		key.append(`${m.max} runs`);
		body.prepend(key);

		const small = htmlEl("div", "rc-years", null, body);
		["2023", "2024", "2025", "2026"].forEach((y) => {
			const h = m.heat[y];
			const box = htmlEl("div", null, null, small);
			const svg = svgEl("svg", { class: "rc-map", viewBox: `0 0 ${m.w} ${m.h}`, role: "img", "aria-label": `${y}: ${plural(h.runs, "run")}, ${h.km} km` }, box);
			ground(svg, m);
			paint(svg, y);
			htmlEl("b", null, y, box);
			htmlEl("span", null, `${plural(h.runs, "run")}, ${h.km} km`, box);
		});
	},
});

/* ---------- the route of one or more events ---------- */
const route = (m) => ({
	title: (o) => o.label || m.routes.map((r) => r.label).join(" and "),
	options: m.routes.length > 1 ? [["all", "Both"], ...m.routes.map((r, i) => [String(i), r.label])] : undefined,
	draw(body, { pick }) {
		const { f, g, k } = mapFrame(body, m, `Map of ${m.routes.map((r) => `${r.label}, ${r.km} km`).join(" and ")}`);
		const cls = (i) => (m.routes.length === 1 ? "rc-s4" : ["rc-s1", "rc-s2"][i]);
		const shown = m.routes.map((r, i) => ({ ...r, i })).filter((r) => !pick || pick === "all" || +pick === r.i);
		// The longer route goes underneath and is drawn wider, so both can be seen where they overlap
		shown.slice().reverse().forEach((r) => svgEl("path", { class: `rc-route ${cls(r.i)}${shown.length > 1 && r.i ? " rc-wide" : ""}`, d: r.d }, g));
		const [sx, sy] = shown[0].start.map((v) => v * k);
		const ly = sy < 28 ? sy + 20 : sy - 10; // the label goes below when the start is at the top edge
		names(f, m, k, [[0, f.height - 40, 130, f.height], [sx - 48, Math.min(sy - 8, ly - 12), sx + 48, Math.max(sy + 8, ly + 5)]]);
		svgEl("circle", { class: "rc-start", cx: sx, cy: sy, r: 5 }, f.svg);
		svgEl("text", { class: "rc-place rc-strong", x: sx, y: ly, "text-anchor": "middle" }, f.svg, "Start/finish");
		scaleBar(f, k);
		legend(body, shown.map((r) => [`${r.label}: ${r.km} km in ${duration(r.min)}, ${pace(r.min, r.km)} (${dayLabel(parseDay(r.date))})`, `rc-dash ${cls(r.i).replace("-s", "-c")}`]));
	},
});

export default Object.fromEntries(Object.entries(maps).map(([name, m]) => [name, m.heat ? heat(m) : route(m)]));
