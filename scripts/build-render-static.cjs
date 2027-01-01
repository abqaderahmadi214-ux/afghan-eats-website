// Publish only browser assets, never repository tooling or the admin server.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
if (!String(process.env.GOOGLE_MAPS_API_KEY || '').trim()) {
  throw new Error('GOOGLE_MAPS_API_KEY is required for the Render storefront build.');
}
for (const script of ['write-release.cjs', 'inject-google-maps-config.cjs', 'render-association-assets.cjs', 'validate-association-assets.cjs']) {
  execFileSync(process.execPath, [path.join(__dirname, script)], { cwd: root, stdio: 'inherit', env: { ...process.env, CONTEXT: 'production' } });
}
const out = path.join(root, 'render-public');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
for (const name of fs.readdirSync(root)) {
  if ((name.endsWith('.html') && name !== 'operations.html') || ['config.js', 'customer-app-config.json', 'manifest.json', 'robots.txt', 'sitemap.xml'].includes(name)) {
    fs.copyFileSync(path.join(root, name), path.join(out, name));
  }
}
for (const dir of ['assets', 'data', '.well-known', 'organizations']) {
  fs.cpSync(path.join(root, dir), path.join(out, dir), { recursive: true, filter: source => !source.endsWith('.template') && !source.endsWith('/rider-applicant-demo.js') });
}
// Build a verified, data-only native catalogue from exactly this deployment.
const syncVenv=fs.mkdtempSync(path.join(os.tmpdir(),'afghan-eats-catalog-'));
try {
  execFileSync('python3',['-m','venv',syncVenv],{cwd:root,stdio:'inherit'});
  const python=path.join(syncVenv,'bin','python');
  execFileSync(python,['-m','pip','install','--disable-pip-version-check','Pillow==11.3.0','numpy==2.2.6','CairoSVG==2.8.2'],{cwd:root,stdio:'inherit'});
  execFileSync(process.execPath,[path.join(__dirname,'build-native-catalog.cjs'),process.env.RENDER_GIT_COMMIT||process.env.COMMIT_REF||'',out],{cwd:root,stdio:'inherit',env:{...process.env,CUSTOMER_CATALOG_PYTHON:python}});
} finally {fs.rmSync(syncVenv,{recursive:true,force:true});}
console.log('Render storefront and verified native catalogue assets prepared in render-public.');
