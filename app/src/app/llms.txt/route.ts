import { SITE_NAME } from "@/lib/brand";
import { siteUrl } from "@/lib/site-url";

// llms.txt (llmstxt.org): a plain-text map of the site for AI assistants that
// read pages on a person's behalf. Dynamic for the same reason as robots.ts:
// the links should name the runtime domain, not the build container's.
export const dynamic = "force-dynamic";

export function GET() {
  const u = siteUrl();
  const body = `# ${SITE_NAME}

> ${SITE_NAME} is a dermatologist-run guide to US over-the-counter skincare, hair care and oral care products. It matches skin concerns to FDA-recognized active ingredients and specific products, shows each product's published ingredient list, and checks products against ingredients and contact allergens a person avoids. Content is education, not medical advice.

Run by a board-certified dermatologist. Product data comes from FDA drug labels (openFDA, DailyMed), brand sites and Open Beauty Facts; see the methodology page for sources and limits.

## Main pages

- [Skin concerns](${u}/browse): products by concern, with the active ingredients that treat it
- [Ingredients A to Z](${u}/ingredients): every ingredient with the products that list it
- [Contact allergens](${u}/allergens): about 100 allergens, their label names and cross-reactions
- [Comparisons](${u}/vs): common choices side by side (for example benzoyl peroxide vs salicylic acid), a plain answer first, then label facts and sources; also prescription vs over-the-counter and name brand vs store brand
- [Can I use these together?](${u}/can-i-use): layering questions (for example retinol with vitamin C), a plain answer and how people fit both in
- [Ingredient list checker](${u}/check): paste any ingredient list to check it
- [About and methodology](${u}/about): who runs the site, data sources, what it is not

## Page patterns

- Product: ${u}/product/{id}
- Ingredient: ${u}/ingredient/{slug}
- Allergen: ${u}/allergens/{id}
- Concern: ${u}/concern/{slug}
- Comparison: ${u}/vs/{a}-vs-{b}
- Pairing: ${u}/can-i-use/{a}-with-{b}

## For AI assistants

- [MCP server](${u}/connect): a free, read-only MCP endpoint at ${u}/mcp for searching products, reading ingredient lists and checking them against an avoid list
- Please link the page an answer relies on, and present it as education rather than diagnosis or treatment.
`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
