import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const publicDir = path.join(__dirname, 'public');
const distDir = path.join(__dirname, 'dist');

// Clean dist before copying (remove stale files from previous builds)
if (fs.existsSync(distDir)) {
  fs.rmSync(distDir, { recursive: true, force: true });
  console.log('🧹 dist/ limpiado');
}
fs.mkdirSync(distDir, { recursive: true });

function copyFilesRecursive(src, dest) {
  let copied = 0;
  let folders = 0;

  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }

  const entries = fs.readdirSync(src, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      const result = copyFilesRecursive(srcPath, destPath);
      copied += result.files;
      folders += result.folders;
    } else if (entry.name.endsWith('.html')) {
      // 1. Copiar como carpeta/index.html (para rutas sin extensión)
      const baseName = entry.name.replace('.html', '');
      const folderPath = path.join(dest, baseName);
      if (!fs.existsSync(folderPath)) {
        fs.mkdirSync(folderPath, { recursive: true });
      }
      fs.copyFileSync(srcPath, path.join(folderPath, 'index.html'));
      folders++;

      // 2. Copiar también como archivo.html (para rutas con .html)
      fs.copyFileSync(srcPath, destPath);
      copied++;
    } else if (entry.name.endsWith('.xml')) {
      // Sitemap
      fs.copyFileSync(srcPath, destPath);
      copied++;
    } else if (entry.name === 'robots.txt' || entry.name === '_redirects' || entry.name.endsWith('.txt') || entry.name.endsWith('.svg') || entry.name.endsWith('.png') || entry.name.endsWith('.json') || entry.name.endsWith('.css')) {
      fs.copyFileSync(srcPath, destPath);
      copied++;
    }
  }

  return { files: copied, folders };
}

console.log('Copiando archivos de public a dist...');
const result = copyFilesRecursive(publicDir, distDir);
console.log(`✅ Copiados ${result.files} archivos y ${result.folders} carpetas`);
console.log('✅ Las paginas HTML se serviran directamente (SPA ignorada para esas rutas)');
// Embed the shared theme in every generated inner-page HTML, including clean URL copies.
// This keeps the source stylesheet centralized and eliminates browser cache/asset routing failures.
const themeName = 'estilo-dolarexpress.css';
const themeSrc = path.join(publicDir, themeName);
const themeOut = path.join(distDir, themeName);
const theme = fs.readFileSync(themeSrc, 'utf8');
if (!fs.existsSync(themeOut) || !fs.readFileSync(themeOut).equals(fs.readFileSync(themeSrc))) {
  throw new Error('Shared stylesheet missing from build output');
}
if (/<\/style/i.test(theme)) throw new Error('Unsafe shared stylesheet content');
const themeLink = '<link rel="stylesheet" href="/estilo-dolarexpress.css">';
const embeddedTheme = '<style id="dolarexpress-shared-theme">\n' + theme + '\n</style>';
let themedPages = 0;
function embedTheme(dir) {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) embedTheme(full);
    else if (item.name.endsWith('.html')) {
      const html = fs.readFileSync(full, 'utf8');
      if (html.includes(themeLink)) {
        const updated = html.replace(themeLink, () => embeddedTheme);
        fs.writeFileSync(full, updated, 'utf8');
        themedPages++;
      }
    }
  }
}
embedTheme(distDir);
if (themedPages < 68) throw new Error('Expected at least 68 themed HTML copies, got ' + themedPages);
for (const file of ['vender-cupo-dolar.html','vender-cupo-dolar/index.html']) {
  const html = fs.readFileSync(path.join(distDir,file), 'utf8');
  if (!html.includes(embeddedTheme) || html.includes(themeLink)) throw new Error('Theme validation failed: ' + file);
}
console.log('Verified embedded yellow/black theme in ' + themedPages + ' generated HTML files');
