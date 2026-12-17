const { createServer } = require('node:http');
const { realpath, stat } = require('node:fs/promises');
const { createReadStream, realpathSync } = require('node:fs');
const { extname, isAbsolute, relative, resolve, sep } = require('node:path');
const { spawn } = require('node:child_process');

const host = '127.0.0.1';
const port = 4178;
const address = `http://${host}:${port}/`;
const root = realpathSync(__dirname);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary',
  '.json': 'application/json; charset=utf-8',
};

/** Reject paths outside the project, including Windows drive changes. */
function isLocal(file) {
  const fromRoot = relative(root, file);
  return !isAbsolute(fromRoot) && fromRoot !== '..' && !fromRoot.startsWith(`..${sep}`);
}

/** Serve a regular file from this folder, checking symlinks before streaming. */
async function serve(request, response) {
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  try {
    const path = decodeURIComponent(request.url.split('?', 1)[0]);
    if (!path.startsWith('/') || /[\0\\:]/.test(path) || path.split('/').includes('..')) {
      response.writeHead(400).end();
      return;
    }
    const file = resolve(root, path === '/' ? 'index.html' : `.${path}`);
    if (!isLocal(file)) return response.writeHead(403).end();
    const actual = await realpath(file);
    if (!isLocal(actual)) return response.writeHead(403).end();
    const info = await stat(actual);
    if (!info.isFile()) return response.writeHead(404).end();
    response.writeHead(200, {
      'Content-Type': types[extname(actual).toLowerCase()] || 'application/octet-stream',
      'Content-Length': info.size,
      'X-Content-Type-Options': 'nosniff',
    });
    if (request.method === 'HEAD') return response.end();
    createReadStream(actual).on('error', () => response.destroy()).pipe(response);
  } catch (error) {
    response.writeHead(error instanceof URIError ? 400 : 404).end();
  }
}

/** Open the browser only after this server has bound the requested port. */
function openBrowser() {
  const browser = spawn('cmd.exe', ['/d', '/c', 'start', '', address], { stdio: 'ignore' });
  browser.on('error', () => console.error(`请在浏览器中打开 ${address}`));
}

const server = createServer(serve);
server.on('error', error => {
  if (error.code === 'EADDRINUSE') {
    console.error(`端口 ${port} 已被占用。请关闭已有服务后重试，或直接打开本地展示页。`);
  } else {
    console.error('本地服务启动失败', error.message);
  }
  process.exitCode = 1;
});
server.listen(port, host, () => {
  console.log(`蓝色大肥鱼   ${address}\n按 Ctrl+C 结束本地服务。`);
  if (process.platform === 'win32' && process.argv.includes('--open')) openBrowser();
});
