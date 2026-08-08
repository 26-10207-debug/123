import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const root = process.cwd();
const port = process.env.PORT || 5173;

http.createServer((request, response) => {
  const pathname = request.url === '/' ? '/index.html' : request.url.split('?')[0];
  const file = path.resolve(root, `.${pathname}`);

  if (!file.startsWith(`${root}${path.sep}`)) {
    response.writeHead(403).end('forbidden');
    return;
  }

  fs.readFile(file, (error, data) => {
    if (error) {
      response.writeHead(404).end('not found');
      return;
    }

    const extension = path.extname(file);
    const contentType = extension === '.css'
      ? 'text/css; charset=utf-8'
      : extension === '.js'
        ? 'text/javascript; charset=utf-8'
        : 'text/html; charset=utf-8';

    // Avoid showing the removed storefront from an Android or desktop browser cache.
    response.setHeader('Content-Type', contentType);
    response.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    response.setHeader('Pragma', 'no-cache');
    response.setHeader('Expires', '0');
    response.end(data);
  });
}).listen(port, '0.0.0.0', () => {
  console.log(`ONEULDO self-management app running at http://localhost:${port}`);
});
