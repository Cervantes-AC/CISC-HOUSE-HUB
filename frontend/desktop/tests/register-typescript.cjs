const fs = require("node:fs");
const ts = require("typescript");

function register(extension, jsx) {
  require.extensions[extension] = (module, filename) => {
    const source = fs.readFileSync(filename, "utf8");
    const output = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: jsx ? ts.JsxEmit.ReactJSX : undefined,
      },
      fileName: filename,
    }).outputText;
    module._compile(output, filename);
  };
}

register(".ts", false);
register(".tsx", true);

// Role queries are slow in jsdom; the 1 s default wait times out on a busy machine.
// Import the config module only: the package entry binds `screen` before jsdom exists.
require("@testing-library/dom/dist/config").configure({ asyncUtilTimeout: 10_000 });

// Vite turns image imports into URLs; under node they resolve to the file name.
for (const extension of [".svg", ".webp"]) {
  require.extensions[extension] = (module, filename) => {
    module.exports = require("node:path").basename(filename);
  };
}
