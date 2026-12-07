// Fetches the last year of public GitHub contributions for one user and writes
// data/activity.json (weekly totals) for the Activity chart on the site.
// Run by .github/workflows/activity.yml every day. Needs GITHUB_TOKEN in the env.
import { writeFile, mkdir } from "node:fs/promises";

const user = process.env.ACTIVITY_USER || "sammyh3ndrix";
const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error("GITHUB_TOKEN is not set");

const query = `query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
  }
}`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "portfolio-activity" },
  body: JSON.stringify({ query, variables: { login: user } }),
});
const json = await res.json();
if (!res.ok || json.errors) throw new Error(JSON.stringify(json.errors || json));

const cal = json.data.user.contributionsCollection.contributionCalendar;
const weeks = cal.weeks.map(w => ({
  start: w.contributionDays[0].date,
  count: w.contributionDays.reduce((sum, d) => sum + d.contributionCount, 0),
}));

await mkdir("data", { recursive: true });
await writeFile("data/activity.json", JSON.stringify({ user, total: cal.totalContributions, weeks }, null, 1) + "\n");
console.log(`Wrote ${weeks.length} weeks, ${cal.totalContributions} contributions for ${user}`);
