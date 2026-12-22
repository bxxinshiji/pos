const fs = require('fs')
const {execSync} = require('child_process')
const run = (s, cwd = '.') => execSync(s, {stdio:'inherit',cwd})
const p = require('../package.json')
Object.assign(p.devDependencies, {
  electron:'11.5.0', 'electron-builder':'24.13.3',
  'node-gyp':'10.3.1', 'vue-template-compiler':'2.6.14',
  webpack:'4.46.0', sass:'1.62.1'
})
delete p.devDependencies['node-sass']
Object.assign(p.dependencies, {
  vue:'2.6.14', serialport:'9.2.8','node-escpos-win':'1.0.15',
  'node-addon-api':'3.2.1',sequelize:'5.22.5',tedious:'6.7.1',
  'electron-log':'4.4.8',sqlite3:'5.1.7'
})
p.overrides = {nan:'2.17.0',serialport:'9.2.8','node-escpos-win':'1.0.15', 'node-addon-api':'3.2.1'}
p.build.npmRebuild=false
p.build.artifactName='pos-win7-x64.exe'
p.build.asarUnpack=['**/*.node']
fs.writeFileSync('package.json',JSON.stringify(p,null,2))
run('npm install --ignore-scripts --legacy-peer-deps --no-audit --no-fund')
run('node node_modules/electron/install.js')
run('node .electron-vue/init.js')
run('curl.exe -fLsS --retry 3 -o sqlite.tgz https://github.com/TryGhost/node-sqlite3/releases/download/v5.1.7/sqlite3-v5.1.7-napi-v3-win32-x64.tar.gz')
run('tar -xzf sqlite.tgz -C node_modules/sqlite3')
process.env.GYP_DEFINES='openssl_fips=""'
process.env.CL='/DNAPI_VERSION=3 /D_WIN32_WINNT=0x0601'
run('node ../node-gyp/bin/node-gyp.js rebuild --target=11.5.0 --dist-url=https://artifacts.electronjs.org/headers/dist --arch=x64 -- -Dopenssl_fips=','node_modules/node-escpos-win')
delete process.env.CL
run('node ../../node-gyp/bin/node-gyp.js rebuild --target=11.5.0 --dist-url=https://artifacts.electronjs.org/headers/dist --arch=x64 -- -Dopenssl_fips=','node_modules/@serialport/bindings')
const smoke = "require('sqlite3');require('node-escpos-win');require('serialport');require('sequelize');console.log(process.versions)"
fs.writeFileSync('smoke.js',smoke)
process.env.ELECTRON_RUN_AS_NODE='1'
run('node_modules\\electron\\dist\\electron.exe smoke.js')
delete process.env.ELECTRON_RUN_AS_NODE
process.env.NODE_OPTIONS='--openssl-legacy-provider'
fs.writeFileSync('src/main/index.js',"'use strict'\n\nimport { app, BrowserWindow, Menu, dialog } from 'electron'\nimport log from './log'\n\n/**\n * Set `__static` path to static files in production\n * https://simulatedgreg.gitbooks.io/electron-vue/content/en/using-static-assets.html\n */\nif (process.env.NODE_ENV !== 'development') {\n  global.__static = require('path').join(__dirname, '/static').replace(/\\\\/g, '\\\\\\\\')\n}\n\nlet mainWindow\nconst winURL = process.env.NODE_ENV === 'development'\n  ? `http://localhost:9080`\n  : `file://${__dirname}/index.html`\n\nfunction createWindow() {\n  if (process.platform === 'darwin') {\n    const template = [\n      {\n        label: '应用',\n        submenu: [\n          { label: '退出', accelerator: 'Command+Q', click: function() { app.quit() } }\n        ]\n      },\n      {\n        label: '编辑',\n        submenu: [\n          { label: '剪切', accelerator: 'CmdOrCtrl+X', selector: 'cut:' },\n          { label: '复制', accelerator: 'CmdOrCtrl+C', selector: 'copy:' },\n          { label: '粘贴', accelerator: 'CmdOrCtrl+V', selector: 'paste:' },\n          { label: '全选', accelerator: 'CommandOrControl+A', selector: 'selectAll:' }\n        ]\n      }\n    ]\n    Menu.setApplicationMenu(Menu.buildFromTemplate(template))\n  } else {\n    Menu.setApplicationMenu(null)\n  }\n  /**\n   * Initial window options\n   */\n  mainWindow = new BrowserWindow({\n    height: 563,\n    width: 1000,\n    useContentSize: true,\n    fullscreen: true,\n    // frame: false, // 无边框窗口\n    backgroundColor: '#303133', //\n    webPreferences: { nodeIntegration: true, enableRemoteModule: true,\n      webSecurity: false, // 允许 electron 跨域\n      nodeIntegrationInWorker: true// 允许多线程\n    }\n  })\n\n  mainWindow.loadURL(winURL)\n  mainWindow.on('closed', () => {\n    mainWindow = null\n  })\n  function reloadWindow(mainWin) {\n    if (mainWin.isDestroyed()) {\n      app.relaunch()\n      app.exit(0)\n    } else {\n      BrowserWindow.getAllWindows().forEach((w) => {\n        if (w.id !== mainWin.id) w.destroy()\n      })\n      mainWin.reload()\n    }\n  }\n  mainWindow.webContents.on('crashed', (event, killed) => {\n    const options = {\n      type: 'error',\n      title: '进程崩溃了',\n      message: '这个进程已经崩溃.',\n      buttons: ['重载', '退出']\n    }\n    // Electron 事件包含循环引用，仅记录可序列化的崩溃信息。\n    log.h('error', 'recordCrash.killed', killed).catch(e => console.error(e))\n    dialog.showMessageBox(options).then(({ response: index }) => {\n      if (index === 0) reloadWindow(mainWindow)\n      else app.quit()\n    })\n  })\n}\n\napp.disableHardwareAcceleration() // 来禁用GPU加速。\n// 获取单实例锁\nconst gotTheLock = app.requestSingleInstanceLock()\nif (!gotTheLock) {\n  // 如果获取失败，说明已经有实例在运行了，直接退出\n  app.quit()\n}\n\napp.on('ready', createWindow)\n\napp.on('window-all-closed', () => {\n  if (process.platform !== 'darwin') {\n    app.quit()\n  }\n})\n\napp.on('activate', () => {\n  if (mainWindow === null) {\n    createWindow()\n  }\n})\n\napp.setLoginItemSettings({\n  openAtLogin: true, // Boolean 在登录时启动应用\n  openAsHidden: true // Boolean (可选) mac 表示以隐藏的方式启动应用。~~~~\n  // path: '', String (可选) Windows - 在登录时启动的可执行文件。默认为 process.execPath.\n  // args: [] String Windows - 要传递给可执行文件的命令行参数。默认为空数组。注意用引号将路径换行。\n})\n/**\n * Auto Updater\n *\n * Uncomment the following code below and install `electron-updater` to\n * support auto updating. Code Signing with a valid certificate is required.\n * https://simulatedgreg.gitbooks.io/electron-vue/content/en/using-electron-builder.html#auto-updating\n */\n\n/*\nimport { autoUpdater } from 'electron-updater'\n\nautoUpdater.on('update-downloaded', () => {\n  autoUpdater.quitAndInstall()\n})\n\napp.on('ready', () => {\n  if (process.env.NODE_ENV === 'production') autoUpdater.checkForUpdates()\n})\n */\nimport { globalShortcut } from 'electron'\napp.on('ready', () => {\n  // const devTools = false\n  // globalShortcut.register('tab', () => {\n  //   if (devTools) {\n  //     mainWindow.webContents.openDevTools()\n  //     devTools = false\n  //   } else {\n  //     mainWindow.webContents.closeDevTools()\n  //     devTools = true\n  //   }\n  // })\n  globalShortcut.register('home', () => {\n    mainWindow.webContents.send('main-process-home', 'home')\n    mainWindow.show()\n  })\n})\n")
run('node .electron-vue/build.js')
run('node node_modules/electron-builder/cli.js --win nsis --x64 --publish never')

