// Lê config.js e produtos.js (os mesmos arquivos que o site usa) para recalcular o valor do pedido no servidor.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

let cache = null;

function achar(rel) {
  const bases = [process.env.LAMBDA_TASK_ROOT, process.cwd(), join(process.cwd(), '..'), join(process.cwd(), '../..')].filter(Boolean);
  for (const b of bases) {
    const f = join(b, rel);
    if (existsSync(f)) return f;
  }
  throw new Error(`Arquivo não encontrado no servidor: ${rel}`);
}

export function catalogo() {
  if (cache) return cache;
  const w = {};
  vm.runInNewContext(readFileSync(achar('assets/data/config.js'), 'utf8'), { window: w }, { timeout: 2000 });
  vm.runInNewContext(readFileSync(achar('assets/data/produtos.js'), 'utf8'), { window: w }, { timeout: 2000 });
  cache = { CFG: w.SC_CONFIG || {}, PRODUTOS: w.SC_PRODUTOS || [] };
  cache.porId = new Map(cache.PRODUTOS.map((p) => [p.id, p]));
  return cache;
}
