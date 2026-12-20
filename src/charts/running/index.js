/*
	<run-chart> draws one running chart inside a post. In Markdown, on a line of its own:

	<run-chart type="every-run"></run-chart>
	<run-chart type="monthly" year="2025"></run-chart>
	<run-chart type="weekly" year="2026" mark="2026-08-07" mark-label="Injury"></run-chart>
	<run-chart type="yearly"></run-chart>
	<run-chart type="strength-vs-running"></run-chart>
	<run-chart type="training-days"></run-chart>
	<run-chart type="map" place="agara"></run-chart>      (or wipro, ultra, tuffman)

	Add label="..." to a map to change its title. A post with maps must credit OpenStreetMap once:
	Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
*/
import charts from "./charts.js";
import css from "./style.css?inline";
import standaloneCss from "./standalone.css?inline";
import { htmlEl } from "./helpers.js";

const style = document.createElement("style");
style.textContent = css;
// Outside the blog (in a feed reader) the blog's colour variables are missing, so add defaults
if (!getComputedStyle(document.documentElement).getPropertyValue("--bg-color")) style.textContent += standaloneCss;
document.head.append(style);

class RunChart extends HTMLElement {
	async connectedCallback() {
		if (this.ready) return;
		this.ready = true;
		this.replaceChildren(); // drop the "view on the blog" link the RSS feed puts inside
		const type = this.getAttribute("type");
		const chart = type === "map" ? (await import("./maps.js")).default[this.getAttribute("place")] : charts[type];
		if (!chart) return console.warn("run-chart: unknown chart", this.outerHTML);

		const options = {
			year: this.getAttribute("year"),
			mark: this.getAttribute("mark"),
			markLabel: this.getAttribute("mark-label"),
			label: this.getAttribute("label"),
			pick: chart.options?.[0][0],
		};
		const head = htmlEl("div", "rc-head", null, this);
		htmlEl("span", "rc-title", chart.title(options), head);
		const body = htmlEl("div", "rc-body");
		const draw = () => chart.draw(body, options);

		if (chart.options) {
			const group = htmlEl("div", "rc-buttons", null, head);
			group.setAttribute("role", "group");
			group.setAttribute("aria-label", `${chart.title(options)}: what to show`);
			const buttons = chart.options.map(([key, text]) => {
				const b = htmlEl("button", null, text, group);
				b.type = "button";
				b.setAttribute("aria-pressed", String(key === options.pick));
				b.addEventListener("click", () => {
					options.pick = key;
					buttons.forEach((q) => q.setAttribute("aria-pressed", String(q === b)));
					draw();
				});
				return b;
			});
		}
		this.append(body);

		// Draw now, and again whenever the width changes
		let width = 0;
		const fit = () => {
			const w = body.clientWidth;
			if (!w || w === width) return;
			width = w;
			draw();
		};
		fit();
		new ResizeObserver(fit).observe(body);
	}
}

customElements.define("run-chart", RunChart);
