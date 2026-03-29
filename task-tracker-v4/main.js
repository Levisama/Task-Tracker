const { app, BrowserWindow, Notification, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'renderer.js'),
      nodeIntegration: true,
      contextIsolation: false
    }
  });
  mainWindow = win;
  win.loadFile('index.html');
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// IPC: CSV export
ipcMain.handle('export-csv', async (event, data) => {
  const { filePath, canceled } = await dialog.showSaveDialog({
    title: 'Exportar CSV de tareas',
    defaultPath: 'tasks.csv',
    filters: [{ name: 'CSV', extensions: ['csv'] }]
  });
  if (canceled || !filePath) return { canceled: true };

  const headers = ['title','type','sprint','deadline','notes','completed','priority','alertsEnabled','alertLeadDays','notifiedAt'];
  const rows = (data || []).map(t => [
    t.title,
    t.type,
    t.sprint,
    t.deadline,
    t.notes,
    t.completed,
    t.priority,
    t.alertsEnabled,
    t.alertLeadDays,
    t.notifiedAt
  ]);
  const lines = [headers.join(','), ...rows.map(r => r.map(v => {
    const s = String(v ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }).join(','))].join('\n');
  fs.writeFileSync(filePath, lines);
  return { canceled: false, filePath };
});

// IPC: PDF export
ipcMain.handle('export-pdf', async () => {
  const { filePath, canceled } = await dialog.showSaveDialog({
    title: 'Exportar PDF de tareas',
    defaultPath: 'tasks.pdf',
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  });
  if (canceled || !filePath) return { canceled: true };
  try {
    const pdfData = await mainWindow.webContents.printToPDF({});
    fs.writeFileSync(filePath, pdfData);
    return { canceled: false, filePath };
  } catch (err) {
    console.error('Error generating PDF', err);
    return { canceled: true, error: err.message };
  }
});
