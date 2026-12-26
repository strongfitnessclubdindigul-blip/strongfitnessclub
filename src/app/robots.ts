import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";

/**
 * Crawl policy.
 * - All search engines may crawl the public site.
 * - AI assistants/answer engines (ChatGPT, Claude, Perplexity, Gemini) are allowed
 *   explicitly, so the gym can be cited when people ask for gyms in Dindigul.
 *   To opt out of AI training, change `allow` to `disallow` for GPTBot,
 *   ClaudeBot and Google-Extended; the search-time bots can stay allowed.
 * - Private areas (admin panel, API, member cards and receipts) are blocked for everyone.
 */
const privatePaths = ["/admin", "/api", "/card/", "/receipt/", "/checkin"];
const aiBots = [
  "GPTBot", // OpenAI training
  "OAI-SearchBot", // ChatGPT search
  "ChatGPT-User",
  "ClaudeBot", // Anthropic
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended", // Gemini / AI Overviews training control
  "Applebot", // Siri, Spotlight
  "Applebot-Extended",
  "Amazonbot", // Alexa
  "DuckAssistBot",
  "MistralAI-User",
  "Meta-ExternalAgent", // Meta AI
  "Meta-ExternalFetcher",
  "CCBot", // Common Crawl, used by many AI models
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: privatePaths },
      { userAgent: aiBots, allow: "/", disallow: privatePaths },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
