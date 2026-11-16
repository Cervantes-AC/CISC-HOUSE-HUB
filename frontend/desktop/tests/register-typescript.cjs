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
