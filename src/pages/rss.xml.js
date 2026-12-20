import rss from "@astrojs/rss";
import { SITE_TITLE, SITE_DESCRIPTION } from "../config";

let posts = Object.values(import.meta.glob("../posts/*.md", { eager: true }));

posts = posts.sort(
	(a, b) =>
		new Date(b.frontmatter.updated || b.frontmatter.added).valueOf() -
		new Date(a.frontmatter.updated || a.frontmatter.added).valueOf()
);

const site = import.meta.env.SITE;

// Running charts (<run-chart>) are drawn by a script in the page layout, which a feed doesn't carry.
// Feed readers that run scripts get the script here; the others see a link to the chart on the blog.
const addRunCharts = (html, link) => {
	if (!html.includes("<run-chart")) return html;
	const withLinks = html.replace(/<run-chart([^>]*)><\/run-chart>/g, (tag, attrs) => {
		const id = attrs.match(/\bid="([^"]+)"/)?.[1];
		const what = /\btype="map"/.test(attrs) ? "map" : "chart";
		const href = new URL(link + (id ? `#${id}` : ""), site);
		return `<run-chart${attrs}><a href="${href}">View this ${what} on the blog</a></run-chart>`;
	});
	return withLinks + `<script type="module" src="${new URL("/_astro/run-charts.js", site)}"></script>`;
};

export const GET = () =>
	rss({
		title: SITE_TITLE,
		description: SITE_DESCRIPTION,
		site: import.meta.env.SITE,
		items: posts.map((post) => {
			return {
				link: `/post/${post.frontmatter.slug}`,
				title: post.frontmatter.title,
				pubDate: post.frontmatter.added,
				description: post.frontmatter.description,
				content: addRunCharts(post.compiledContent(), `/post/${post.frontmatter.slug}/`),
				customData: `<updated>${
					post.frontmatter.updated ? post.frontmatter.updated : ""
				}</updated>`,
			};
		}),
	});
