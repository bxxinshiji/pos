const fs = require('fs')
const {execSync} = require('child_process')
const run = (s, cwd = '.') => execSync(s, {stdio:'inherit',cwd})
const p = require('../package.json')
Object.assign(p.devDependencies, {
  electron:'4.2.12', 'electron-builder':'24.13.3',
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
run('node ../node-gyp/bin/node-gyp.js rebuild --target=4.2.12 --dist-url=https://artifacts.electronjs.org/headers/dist --arch=x64 -- -Dopenssl_fips=','node_modules/node-escpos-win')
delete process.env.CL
run('node ../../node-gyp/bin/node-gyp.js rebuild --target=4.2.12 --dist-url=https://artifacts.electronjs.org/headers/dist --arch=x64 -- -Dopenssl_fips=','node_modules/@serialport/bindings')
const smoke = "require('sqlite3');require('node-escpos-win');require('serialport');require('sequelize');console.log(process.versions)"
fs.writeFileSync('smoke.js',smoke)
process.env.ELECTRON_RUN_AS_NODE='1'
run('node_modules\\electron\\dist\\electron.exe smoke.js')
delete process.env.ELECTRON_RUN_AS_NODE
process.env.NODE_OPTIONS='--openssl-legacy-provider'
run('node .electron-vue/build.js')
run('node node_modules/electron-builder/cli.js --win nsis --x64 --publish never')

