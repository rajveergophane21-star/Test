import { build } from "esbuild";

const common = {
  bundle: true,
  minify: true,
  format: "iife",
  target: ["es2020"],
  legalComments: "none",
};

await build({ ...common, entryPoints: ["src/main.js"], outfile: "www/bundle.js" });
if (process.env.INSPECT) {
  await build({ ...common, entryPoints: ["src/inspect.js"], outfile: "www/inspect.js" });
  console.log("[esbuild] built www/inspect.js");
}

console.log("[esbuild] built www/bundle.js");
