// Small drawing helpers shared by the running charts. Plain SVG, no libraries.
const NS = "http://www.w3.org/2000/svg";

export const svgEl = (tag, attrs = {}, parent, text) => {
	const el = document.createElementNS(NS, tag);
	for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, v);
	if (text != null) el.textContent = text;
	parent?.append(el);
	return el;
};

export const htmlEl = (tag, cls, text, parent) => {
	const el = document.createElement(tag);
	if (cls) el.className = cls;
	if (text != null) el.textContent = text;
	parent?.append(el);
	return el;
};

// Dates are whole days, kept in UTC so nothing shifts with the reader's timezone
export const DAY = 864e5;
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const parseDay = (s) => Date.parse(`${s}T00:00:00Z`);
export const dayLabel = (t) => {
	const d = new Date(t);
	return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};
export const monday = (t) => t - ((new Date(t).getUTCDay() + 6) % 7) * DAY;

export const sum = (rows, f) => rows.reduce((a, r) => a + f(r), 0);

export const duration = (min) => {
	const m = Math.round(min);
	return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
};
export const pace = (min, km) => {
	const s = Math.round((min / km) * 60);
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}/km`;
};
export const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

export const scale = (d0, d1, r0, r1) => (v) => r0 + ((v - d0) / (d1 - d0 || 1)) * (r1 - r0);

// Round steps for an axis that starts at zero, never splitting a whole number like 5 into halves
export const niceTicks = (max, count = 5) => {
	const raw = (max || 1) / count;
	const pow = 10 ** Math.floor(Math.log10(raw));
	const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw && (s % 1 === 0 || max < 4));
	const n = Math.ceil((max || 1) / step - 1e-9);
	return Array.from({ length: n + 1 }, (_, i) => +(i * step).toFixed(6));
};

// An svg at the real pixel width, so text stays readable on a phone
export const makeFrame = (body, height, margin, label) => {
	body.replaceChildren();
	const width = Math.max(260, body.clientWidth);
	const svg = svgEl("svg", { viewBox: `0 0 ${width} ${height}`, width, height, role: "img", "aria-label": label }, body);
	const tip = htmlEl("div", "rc-tip", null, body);
	tip.hidden = true;
	return {
		svg,
		width,
		height,
		x0: margin.left,
		x1: width - margin.right,
		y0: height - margin.bottom,
		y1: margin.top,
		hide: () => (tip.hidden = true),
		show(ev, [title, ...lines]) {
			tip.replaceChildren();
			htmlEl("b", null, title, tip);
			lines.forEach((l) => htmlEl("span", null, l, tip));
			tip.hidden = false;
			const box = body.getBoundingClientRect();
			const x = ev.clientX - box.left;
			const y = ev.clientY - box.top;
			const left = x + 14 + tip.offsetWidth > width ? x - tip.offsetWidth - 14 : x + 14;
			tip.style.left = `${Math.max(0, Math.min(left, width - tip.offsetWidth))}px`;
			tip.style.top = `${Math.max(0, y - tip.offsetHeight - 10)}px`;
		},
	};
};

// Tooltip on hover, and on tap for touch screens
export const onPoint = (el, frame, lines) => {
	const move = (ev) => {
		const l = lines(ev);
		l ? frame.show(ev, l) : frame.hide();
	};
	el.addEventListener("pointermove", move);
	el.addEventListener("pointerdown", move);
	el.addEventListener("pointerleave", frame.hide);
};

export const yAxis = (f, ticks, y, fmt = String) => {
	const g = svgEl("g", { class: "rc-axis" }, f.svg);
	ticks.forEach((t) => {
		svgEl("line", { x1: f.x0, x2: f.x1, y1: y(t), y2: y(t) }, g);
		svgEl("text", { x: f.x0 - 8, y: y(t) + 4, "text-anchor": "end" }, g, fmt(t));
	});
};

export const legend = (body, items) => {
	const el = htmlEl("div", "rc-legend");
	items.forEach(([label, cls]) => {
		const s = htmlEl("span", null, null, el);
		htmlEl("i", cls, null, s);
		s.append(label);
	});
	body.prepend(el);
};

// A dashed line with a label that flips sides near the right edge
export const marker = (f, x, label, row = 0, cls = "rc-marker") => {
	const g = svgEl("g", { class: cls }, f.svg);
	svgEl("line", { x1: x, x2: x, y1: f.y0, y2: f.y1 - 8 }, g);
	const flip = x + label.length * 7.4 + 8 > f.x1;
	svgEl("text", { x: flip ? x - 5 : x + 5, y: f.y1 + 2 + row * 15, "text-anchor": flip ? "end" : "start" }, g, label);
};
