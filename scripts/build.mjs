import { copyFile, mkdir, rm } from 'node:fs/promises';

// Always recreate the output so files from the old prototype cannot survive a build.
await rm('dist', { recursive: true, force: true });
await mkdir('dist/src', { recursive: true });
await copyFile('index.html', 'dist/index.html');
await copyFile('src/styles.css', 'dist/src/styles.css');
await copyFile('src/app.js', 'dist/src/app.js');

console.log('Built ONEULDO into dist/');
