import { app, BrowserWindow, ipcMain, Menu, shell, dialog, session } from 'electron';
import path from 'path';
import fs from 'fs';
import { initDatabase, persist, persistSync, closeDatabase } from './db/index';
import { registerAssessmentHandlers } from './ipc/assessment';
import { registerCompanyHandlers } from './ipc/company';
import { registerCrawlerHandlers } from './ipc/crawler';
import { registerSettingsHandlers } from './ipc/settings';
import { registerAiHandlers } from './ipc/ai';
import { registerBackupHandlers } from './ipc/backup';
import { registerUserHandlers } from './ipc/user';
import { registerEvaluationHandlers } from './ipc/evaluation';
import { registerTrackerHandlers } from './ipc/tracker';
import { registerInterviewHandlers } from './ipc/interview';
import { registerResumeHandlers } from './ipc/resume';
import { registerScanHandlers } from './ipc/scan';
import { registerFirecrawlHandlers } from './ipc/firecrawl';

let mainWindow: BrowserWindow | null = null;

// 全局异常处理：写日志文件 + 控制台，防止进程静默崩溃且便于生产定位
function writeCrashLog(type: string, err: unknown) {
  console.error(`${type}:`, err);
  try {
    const logDir = path.join(app.getPath('userData'), 'logs');
    if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true });
    const logFile = path.join(logDir, 'crash.log');
    const time = new Date().toISOString();
    const msg = err instanceof Error ? `${err.message}\n${err.stack || ''}` : String(err);
    fs.appendFileSync(logFile, `[${time}] ${type}: ${msg}\n`, 'utf8');
  } catch {
    // 写日志本身失败则忽略，避免循环崩溃
  }
}

process.on('uncaughtException', (err) => {
  writeCrashLog('uncaughtException', err);
});
process.on('unhandledRejection', (err) => {
  writeCrashLog('unhandledRejection', err);
});

// 单实例锁：防止多开导致数据库冲突
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}
app.on('second-instance', () => {
  const win = BrowserWindow.getAllWindows()[0];
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});

const isDev = !app.isPackaged;

function createMenu() {
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: '文件',
      submenu: [
        { label: '退出', role: 'quit' }
      ]
    },
    {
      label: '编辑',
      submenu: [
        { label: '撤销', role: 'undo' },
        { label: '重做', role: 'redo' },
        { type: 'separator' },
        { label: '剪切', role: 'cut' },
        { label: '复制', role: 'copy' },
        { label: '粘贴', role: 'paste' }
      ]
    },
    {
      label: '视图',
      submenu: [
        { label: '刷新', role: 'reload' },
        { label: '开发者工具', role: 'toggleDevTools' },
        { type: 'separator' },
        { label: '放大', role: 'zoomIn' },
        { label: '缩小', role: 'zoomOut' },
        { label: '重置缩放', role: 'resetZoom' }
      ]
    },
    {
      label: '窗口',
      submenu: [
        { label: '最小化', role: 'minimize' },
        { label: '最大化', role: 'maximize' },
        { label: '关闭', role: 'close' }
      ]
    },
    {
      label: '帮助',
      submenu: [
        {
          label: '新手入门指南',
          click: () => {
            const filePath = path.join(__dirname, '../../GETTING_STARTED.md');
            if (fs.existsSync(filePath)) {
              shell.openExternal('file:///' + filePath.replace(/\\/g, '/'));
            } else {
              dialog.showErrorBox('文件不存在', `未找到: ${filePath}`);
            }
          }
        },
        {
          label: '项目文档',
          click: () => {
            shell.openExternal('https://github.com/daimengyu01/career-assistant');
          }
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    x: 100,
    y: 100,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (isDev) {
    console.log('Loading dev server at http://localhost:5173');
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    const rendererPath = path.join(__dirname, '../../dist-electron/index.html');
    console.log('Loading renderer at:', rendererPath);
    mainWindow.loadFile(rendererPath);
  }

  // 监听加载失败，便于排查资源加载问题
  mainWindow.webContents.on('did-fail-load', (_e, code, desc) => {
    console.error('页面加载失败:', code, desc);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  // 注入 CSP：限制脚本/样式来源，防止 XSS 执行任意代码
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          isDev
            ? "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' http://localhost:5173; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' http://localhost:5173 ws://localhost:5173"
            : "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:"
        ],
      },
    });
  });

  createMenu();
  await initDatabase();
  registerAssessmentHandlers();
  registerCompanyHandlers();
  registerCrawlerHandlers();
  registerSettingsHandlers();
  registerAiHandlers();
  registerBackupHandlers();
  registerUserHandlers();
  registerEvaluationHandlers();
  registerTrackerHandlers();
  registerInterviewHandlers();
  registerResumeHandlers();
  registerScanHandlers();
  registerFirecrawlHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// 退出前持久化数据库并关闭连接
app.on('before-quit', () => {
  try {
    persistSync(); // 退出前同步强制写入
    closeDatabase();
  } catch (err) {
    console.error('退出持久化失败:', err);
  }
});
