// Build Pages-compatible output for cloud-mail (small account).
// - copy frontend dist -> ./pages-dist
// - put the Worker bundle as _worker.js (Pages advanced mode); Pages only calls fetch,
//   email/scheduled stay on the standalone Worker.
// - Pages exposes assets as env.ASSETS (Workers uses env.assets) -> patch the bundle.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(ROOT, 'pages-dist');
const BUNDLE = path.join(ROOT, '.bundle', 'app.js');

function rmrf(p) { fs.rmSync(p, { recursive: true, force: true }); }
function cp(src, dst) {
  const st = fs.statSync(src);
  if (st.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const n of fs.readdirSync(src)) cp(path.join(src, n), path.join(dst, n));
  } else {
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
}

if (!fs.existsSync(DIST)) throw new Error('dist missing: run frontend build first');
if (!fs.existsSync(BUNDLE)) throw new Error('.bundle/app.js missing: run dry-run bundle first');

rmrf(OUT);
cp(DIST, OUT);

// Patch assets binding name: Workers env.assets -> Pages env.ASSETS
let code = fs.readFileSync(BUNDLE, 'utf8');
const before = (code.match(/env\.assets\b/g) || []).length;
code = code.replace(/env\.assets\b/g, 'env.ASSETS');
const after = (code.match(/env\.ASSETS\b/g) || []).length;
console.log('patched env.assets -> env.ASSETS:', before, 'occurrences (now', after, ')');
fs.writeFileSync(path.join(OUT, '_worker.js'), code);
console.log('wrote _worker.js', code.length, 'bytes');

const cfg = `name = "${process.env.PAGES_PROJECT}"
pages_build_output_dir = "./pages-dist"
compatibility_date = "2025-06-04"
compatibility_flags = ["nodejs_compat"]

[[d1_databases]]
binding = "db"
database_name = "mk-7f3a9c"
database_id = "${process.env.D1_DATABASE_ID}"

[[kv_namespaces]]
binding = "kv"
id = "${process.env.KV_NAMESPACE_ID}"

[ai]
binding = "ai"

[[durable_objects.bindings]]
name = "ws"
class_name = "MailHub"
script_name = "${process.env.WORKER_NAME}"

[vars]
ai_model = "${process.env.AI_MODEL}"
analysis_cache = "false"
domain = "${process.env.DOMAIN}"
admin = "${process.env.ADMIN}"
password = "${process.env.PASSWORD}"
jwt_secret = "${process.env.JWT_SECRET}"
project_link = ""
`;
fs.writeFileSync(path.join(ROOT, 'wrangler-pages.toml'), cfg);
console.log('wrote wrangler-pages.toml for project', process.env.PAGES_PROJECT);
