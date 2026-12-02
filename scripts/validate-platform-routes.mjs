import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const pages = [
  ["trucks/index.html", "en", "trucks"],
  ["jobs/index.html", "en", "jobs"],
  ["hub/index.html", "en", "hub"],
  ["ru/trucks/index.html", "ru", "trucks"],
  ["ru/jobs/index.html", "ru", "jobs"],
  ["ru/hub/index.html", "ru", "hub"],
  ["ka/trucks/index.html", "ka", "trucks"],
  ["ka/jobs/index.html", "ka", "jobs"],
  ["ka/hub/index.html", "ka", "hub"],
];
const errors = [];
for (const [file, language, section] of pages) {
  if (!existsSync(file)) { errors.push("Missing page: " + file); continue; }
  const html = readFileSync(file, "utf8");
  if (!html.includes('<html lang="' + language + '">')) errors.push("Wrong/missing language: " + file);
  if (!html.includes('rel="canonical"')) errors.push("Missing canonical: " + file);
  for (const match of html.matchAll(/(?:href|src)="(\.\.?\/[^"]+)"/g)) {
    const localPath = match[1].split(/[?#]/)[0] || ".";
    const target = resolve(dirname(file), localPath);
    if (!existsSync(target)) errors.push(file + " has broken local asset/link: " + match[1]);
  }
  if (!html.includes("platform.js") || !html.includes("platform.css")) errors.push("Missing platform assets: " + file);
  if (section === "trucks" && (!html.includes("data-vehicle-models") || !html.includes("data-vehicle-listings"))) errors.push("Missing Trucks data containers: " + file);
  if (section === "jobs" && !html.includes("data-job-listings")) errors.push("Missing Jobs data container: " + file);
  if (section === "hub" && !html.includes("data-hub-articles")) errors.push("Missing Hub articles container: " + file);
}
for (const file of ["assets/platform.js","assets/platform.css","data/vehicles.json","data/jobs.json","data/hub.json"]) {
  if (!existsSync(file)) errors.push("Missing platform dependency: " + file);
}
for (const [file, links] of [["ru/index.html",['href="trucks/"','href="jobs/"','href="hub/"']],["ka/index.html",['href="trucks/"','href="jobs/"','href="hub/"']]]) {
  const html = readFileSync(file,"utf8");
  for (const link of links) if (!html.includes(link)) errors.push(file + " missing localized navigation " + link);
}
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
console.log("TRUCK STOP public routes validated: 9 localized pages, assets, data feeds and navigation.");
