const { app, BrowserWindow, dialog } = require('electron')
const { spawn } = require('child_process')
const path = require('path')
const fs = require('fs')
const crypto = require('crypto')
const http = require('http')

const PORT = 18765
let backend = null
let win = null

if (!app.requestSingleInstanceLock()) app.quit()

function loadKeys(dir) {
  const file = path.join(dir, 'keys.json')
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'))
  const keys = {
    SECRET_KEY: crypto.randomBytes(32).toString('hex'),
    ENCRYPTION_KEY: crypto.randomBytes(32).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
  }
  fs.writeFileSync(file, JSON.stringify(keys), { mode: 0o600 })
  return keys
}

function backendCommand() {
  if (app.isPackaged) {
    const exe = process.platform === 'win32' ? 'baul-backend.exe' : 'baul-backend'
    return { cmd: path.join(process.resourcesPath, 'backend', exe), args: [] }
  }
  const root = path.join(__dirname, '..', 'backend')
  const py = process.platform === 'win32'
    ? path.join(root, '.venv', 'Scripts', 'python.exe')
    : path.join(root, '.venv', 'bin', 'python')
  return { cmd: py, args: [path.join(root, 'run_server.py')] }
}

function libreOfficePath() {
  const rel = path.join('App', 'libreoffice', 'program', process.platform === 'win32' ? 'soffice.com' : 'soffice')
  const candidate = app.isPackaged
    ? path.join(process.resourcesPath, 'libreoffice', rel)
    : path.join(__dirname, '..', 'tools', 'LibreOfficePortable', rel)
  return fs.existsSync(candidate) ? candidate : ''
}

function startBackend() {
  const data = app.getPath('userData')
  fs.mkdirSync(data, { recursive: true })
  const keys = loadKeys(data)
  const { cmd, args } = backendCommand()
  const loPath = libreOfficePath()
  backend = spawn(cmd, args, {
    cwd: data,
    windowsHide: true,
    env: {
      ...process.env,
      ...keys,
      BAUL_HOST: '127.0.0.1',
      BAUL_PORT: String(PORT),
      DATABASE_URL: 'sqlite:///' + path.join(data, 'baul_privado.db').replace(/\\/g, '/'),
      UPLOAD_DIR: path.join(data, 'uploads'),
      EXTRA_CORS_ORIGINS: 'null',
      ...(loPath ? { BAUL_LIBREOFFICE_PATH: loPath } : {}),
    },
  })
  backend.stdout.on('data', (d) => console.log('[backend]', d.toString().trim()))
  backend.stderr.on('data', (d) => console.error('[backend]', d.toString().trim()))
  backend.on('error', (e) => dialog.showErrorBox('Baúl Privado', 'No se pudo iniciar el servidor: ' + e.message))
}

function waitForBackend(tries = 60) {
  return new Promise((resolve, reject) => {
    const attempt = (n) => {
      http.get({ host: '127.0.0.1', port: PORT, path: '/health', timeout: 1000 }, (res) => {
        res.resume()
        res.statusCode === 200 ? resolve() : retry(n)
      }).on('error', () => retry(n))
    }
    const retry = (n) => (n <= 0 ? reject(new Error('El servidor no respondió.')) : setTimeout(() => attempt(n - 1), 500))
    attempt(tries)
  })
}

function createWindow() {
  win = new BrowserWindow({
    width: 1200,
    height: 800,
    backgroundColor: '#0E0D0B',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  })
  const index = app.isPackaged
    ? path.join(process.resourcesPath, 'frontend', 'index.html')
    : path.join(__dirname, '..', 'frontend', 'dist', 'index.html')
  win.loadFile(index)
}

app.whenReady().then(async () => {
  startBackend()
  try {
    await waitForBackend()
    createWindow()
  } catch (e) {
    dialog.showErrorBox('Baúl Privado', e.message)
    app.quit()
  }
})

app.on('window-all-closed', () => app.quit())
app.on('will-quit', () => { if (backend) backend.kill() })
