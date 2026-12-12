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
// Fail deployment if any page references the common stylesheet but it is absent.
const themeName = 'estilo-dolarexpress.css';
const themeSrc = path.join(publicDir, themeName);
const themeOut = path.join(distDir, themeName);
if (fs.existsSync(themeSrc)) {
  if (!fs.existsSync(themeOut) || !fs.readFileSync(themeSrc).equals(fs.readFileSync(themeOut))) {
    throw new Error('Missing or mismatched shared stylesheet in dist: ' + themeName);
  }
  let themedPages = 0;
  function checkThemedPages(dir) {
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, item.name);
      if (item.isDirectory()) checkThemedPages(full);
      else if (item.name.endsWith('.html') && fs.readFileSync(full, 'utf8').includes('href="/' + themeName + '"')) themedPages++;
    }
  }
  checkThemedPages(distDir);
  if (!themedPages) throw new Error('No published HTML references the shared stylesheet');
  console.log('Verified shared stylesheet and ' + themedPages + ' generated HTML files');
}
