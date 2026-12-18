import {
  readFileSync as read,
  writeFileSync as write,
  readdirSync,
  mkdirSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { Resvg } from "@resvg/resvg-js";

const root = "dist/";
const icon = read(root + "icon.svg");
for (const width of [180, 192, 512]) {
  const png = new Resvg(icon, { fitTo: { mode: "width", value: width } })
    .render()
    .asPng();
  write(root + "icon-" + width + ".png", png);
}
function filesIn(path = "") {
  return readdirSync(root + path, { withFileTypes: true }).flatMap((f) =>
    f.isDirectory() ? filesIn(path + f.name + "/") : [path + f.name],
  );
}
const files = filesIn()
  .filter((f) => f !== "sw.js")
  .sort();
const worker = read("scripts/worker.js", "utf8");
const hash = createHash("sha256").update(worker);
for (const file of files) hash.update(file).update(read(root + file));
const revision = hash.digest("hex").slice(0, 20);
write(
  root + "sw.js",
  'const revision="' +
    revision +
    '", files=' +
    JSON.stringify(files) +
    ";\n" +
    worker,
);
const data = (name, mime) =>
  "data:" + mime + ";base64," + read(root + name).toString("base64");
const html = read(root + "index.html", "utf8")
  .replace(/<link[^>]+(?:manifest|apple-touch-icon|icon\.svg)[^>]*>/g, "")
  .replace(
    "</head>",
    () =>
      '<link rel="icon" href="' +
      data("icon-192.png", "image/png") +
      '"></head>',
  )
  .replace(
    /<link rel="stylesheet" crossorigin href="[^"]*\/assets\/([^"]+)">/g,
    (_, name) => {
      const css = read(root + "assets/" + name, "utf8").replace(
        /url\([^)]*\/assets\/([^)]+\.woff2)\)/g,
        (_, font) => "url(" + data("assets/" + font, "font/woff2") + ")",
      );
      return "<style>" + css + "</style>";
    },
  )
  .replace(
    /<script type="module" crossorigin src="[^"]*\/assets\/([^"]+)"><\/script>/g,
    (_, name) =>
      '<script type="module">' +
      read(root + "assets/" + name, "utf8").replaceAll(
        "</script",
        "<\\/script",
      ) +
      "</script>",
  );
if (
  !html.includes('<script type="module">') ||
  !html.includes("data:font/woff2") ||
  html.includes('rel="stylesheet" crossorigin')
)
  throw Error("Standalone assets missing");
mkdirSync("release", { recursive: true });
write("release/Vyrazi-2.0.0.html", html);
console.log("Offline cache", revision, files.length, "files");
