const { app, BrowserWindow } = require('electron')
const path = require('path')

// La app de escritorio NO levanta ningún servidor: la interfaz va incluida en el
// instalador y se conecta a la API de Railway (ver frontend/.env.desktop).
let win = null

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

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!win) return
    if (win.isMinimized()) win.restore()
    win.focus()
  })
  app.whenReady().then(createWindow)
  app.on('window-all-closed', () => app.quit())
}
