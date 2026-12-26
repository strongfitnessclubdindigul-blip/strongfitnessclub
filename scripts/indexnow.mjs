// Tells Bing, Yandex, Naver and Seznam (which also feed ChatGPT search and Copilot) about
// every page in the live sitemap. Run after publishing content changes:
//   npm run seo:indexnow
// The key is public by design: search engines read it from /<key>.txt to confirm ownership.
const host = "www.strongfitnessclub.in";
const key = "c90dffdbc9fcdb8fad2bc7ce804b2cad";

const xml = await (await fetch(`https://${host}/sitemap.xml`)).text();
const urlList = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).filter((u) => u.startsWith(`https://${host}/`));
if (!urlList.length) throw new Error(`No ${host} addresses found in the sitemap`);

const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host, key, keyLocation: `https://${host}/${key}.txt`, urlList }),
});
console.log(`${urlList.length} pages sent, status ${res.status} ${res.statusText}`, await res.text());
if (!res.ok) process.exitCode = 1;
