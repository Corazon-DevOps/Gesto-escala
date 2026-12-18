// As fotos (binários) vivem em assets/*.b64 como texto e são materializadas
// em public/ antes do build/dev, para versionar no GitHub via push de texto.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const pastaAssets = join(raiz, 'assets');

for (const nome of readdirSync(pastaAssets)) {
  if (!nome.endsWith('.b64')) continue;
  const destino = join(raiz, 'public', nome.slice(0, -4).replaceAll('__', '/'));
  mkdirSync(dirname(destino), { recursive: true });
  const conteudo = Buffer.from(readFileSync(join(pastaAssets, nome), 'utf8').replace(/\s/g, ''), 'base64');
  writeFileSync(destino, conteudo);
  console.log(`asset: public/${nome.slice(0, -4).replaceAll('__', '/')} (${conteudo.length} bytes)`);
}
