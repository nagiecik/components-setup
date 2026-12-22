const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { syncMamfButtonSpec } = require('./scripts/syncMamfButtonSpec');
const { syncMamfUiSystem } = require('./scripts/syncMamfUiSystem');

const isWatch = process.argv.includes('--watch');

function validateUiHtmlScripts() {
  const uiFiles = ['ui.html', 'ui-generator.html'];
  for (const rel of uiFiles) {
    const abs = path.resolve(__dirname, rel);
    if (!fs.existsSync(abs)) continue;
    const html = fs.readFileSync(abs, 'utf8');
    const regex = /<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi;
    let match;
    let blockIndex = 0;
    while ((match = regex.exec(html)) !== null) {
      const code = match[1];
      if (!code || !code.trim()) continue;
      blockIndex += 1;
      const lineOffset = html.slice(0, match.index).split('\n').length - 1;
      try {
        new vm.Script(code, { filename: `${rel}#script${blockIndex}`, lineOffset });
      } catch (err) {
        console.error(`[UI Guard] Syntax error in ${rel} (script #${blockIndex}):`);
        console.error(err.stack || err.message);
        throw err;
      }
    }
  }
  console.log('[UI Guard] Validated ui.html & ui-generator.html scripts OK');
}

const options = {
  entryPoints: [path.resolve(__dirname, 'src/main.ts')],
  bundle: true,
  outfile: path.resolve(__dirname, 'code.js'),
  target: 'es2018',
  logLevel: 'info',
};

if (isWatch) {
  esbuild.context(options).then(ctx => {
    try {
      syncMamfButtonSpec();
      syncMamfUiSystem();
      validateUiHtmlScripts();
    } catch (_) {}
    ctx.watch();
    console.log('[esbuild] Watching src/ for changes...');
  }).catch((err) => {
    console.error(err);
    process.exit(1);
  });
} else {
  try {
    syncMamfButtonSpec();
    syncMamfUiSystem();
    validateUiHtmlScripts();
  } catch (_) {
    process.exit(1);
  }
  esbuild.build(options).then(() => {
    console.log('[esbuild] Successfully compiled to code.js');
  }).catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
