await Bun.build({
  entrypoints: ["./src/index.ts"],
  compile: {
    outfile: "./build/sparklight",
  },
  minify: true,
  sourcemap: "linked",
  bytecode: true,
});
