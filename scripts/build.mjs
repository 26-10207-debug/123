import { copyFile, mkdir, rm, writeFile } from 'node:fs/promises';

// Always recreate the output so files from the old prototype cannot survive a build.
await rm('dist', { recursive: true, force: true });
await mkdir('dist/src', { recursive: true });
await copyFile('index.html', 'dist/index.html');
await copyFile('src/styles.css', 'dist/src/styles.css');
await copyFile('src/app.js', 'dist/src/app.js');
await writeFile('dist/config.js', `window.ONEULDO_CONFIG = ${JSON.stringify({ googleClientId: process.env.ONEULDO_GOOGLE_CLIENT_ID || '' })};\n`);

console.log('Built ONEULDO into dist/');
