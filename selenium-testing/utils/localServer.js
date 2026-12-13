const fs = require('fs');
const http = require('http');
const path = require('path');
const { execFileSync, spawn } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const WEB_DIR = path.join(REPO_ROOT, 'web');
const TEST_DIST_DIR = path.resolve(__dirname, '..', '.test-dist');

function findPythonExe() {
  const winVenv = path.join(REPO_ROOT, '.venv', 'Scripts', 'python.exe');
  if (fs.existsSync(winVenv)) return winVenv;
  const nixVenv = path.join(REPO_ROOT, '.venv', 'bin', 'python');
  if (fs.existsSync(nixVenv)) return nixVenv;
  return process.platform === 'win32' ? 'python' : 'python3';
}

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
};

class LocalWebServer {
  constructor() {
    this.flaskProc = null;
    this.httpSrv = null;
    this.apiPort = null;
    this.webPort = null;
  }

  startFlask() {
    const py = findPythonExe();
    const code = `
import sys
from werkzeug.serving import make_server
sys.path.insert(0, r'${REPO_ROOT.replace(/\\/g, '\\\\')}')
from backend.app import create_app
app = create_app()
app.config['TESTING'] = True
srv = make_server('127.0.0.1', 0, app, threaded=True)
print(f'FLASK_PORT={srv.server_port}', flush=True)
srv.serve_forever()
`;
    return new Promise((resolve, reject) => {
      const proc = spawn(py, ['-c', code], { cwd: REPO_ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
      this.flaskProc = proc;
      let out = '';
      let err = '';
      const timer = setTimeout(() => {
        proc.kill();
        reject(new Error(`Timed out starting Flask API server: ${err}`));
      }, 30000);

      proc.stdout.on('data', (chunk) => {
        out += chunk.toString();
        const m = /FLASK_PORT=(\d+)/.exec(out);
        if (m) {
          clearTimeout(timer);
          resolve(Number(m[1]));
        }
      });
      proc.stderr.on('data', (chunk) => {
        err += chunk.toString();
      });
      proc.on('exit', (c) => {
        clearTimeout(timer);
        reject(new Error(`Local Flask exited early (${c}): ${err}`));
      });
    });
  }

  buildWebForLocalApi(apiPort) {
    const viteCli = path.join(WEB_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
    const env = {
      ...process.env,
      VITE_API_BASE_URL: `http://127.0.0.1:${apiPort}`,
      VITE_FIREBASE_API_KEY: '',
      VITE_FIREBASE_AUTH_DOMAIN: '',
      VITE_FIREBASE_PROJECT_ID: '',
      VITE_FIREBASE_STORAGE_BUCKET: '',
      VITE_FIREBASE_MESSAGING_SENDER_ID: '',
      VITE_FIREBASE_APP_ID: '',
    };
    execFileSync(
      process.execPath,
      [viteCli, 'build', '--outDir', TEST_DIST_DIR, '--emptyOutDir'],
      { cwd: WEB_DIR, env, stdio: 'pipe' },
    );
  }

  async start() {
    this.apiPort = await this.startFlask();
    this.buildWebForLocalApi(this.apiPort);
    this.httpSrv = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0].split('#')[0];
      let filePath = path.join(TEST_DIST_DIR, cleanUrl === '/' ? 'index.html' : cleanUrl);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(TEST_DIST_DIR, 'index.html');
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_MAP[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    await new Promise((resolve) => this.httpSrv.listen(0, '127.0.0.1', resolve));
    this.webPort = this.httpSrv.address().port;
    return {
      baseUrl: `http://127.0.0.1:${this.webPort}`,
      apiUrl: `http://127.0.0.1:${this.apiPort}`,
    };
  }

  stop() {
    if (this.httpSrv) this.httpSrv.close();
    if (this.flaskProc) this.flaskProc.kill();
  }
}

module.exports = LocalWebServer;
