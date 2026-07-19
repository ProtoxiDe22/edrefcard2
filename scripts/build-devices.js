import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const dataPath = path.join(root, 'www', 'src', 'data', 'bindingsData.json');
const outDir = path.join(root, 'www', 'devices');

const bindingsData = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));
const { supportedDevices } = bindingsData;

fs.mkdirSync(outDir, { recursive: true });

const items = Object.entries(supportedDevices)
  .map(([name, dev]) => ({ name, template: dev.Template, ids: (dev.HandledDevices || []).join(', ') }))
  .sort((a, b) => a.name.localeCompare(b.name));

const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="robots" content="all">
    <title>EDRefCard - Supported Devices</title>
    <link href='https://fonts.googleapis.com/css?family=Domine:400,700' rel='stylesheet' type='text/css'>
    <link rel="stylesheet" href="/ed.css">
  </head>
  <body>
    <div id="container">
      <div id="banner">
        <h1><a href="/">EDRefCard</a></h1>
        <h2>Supported devices</h2>
      </div>
      <div id="content">
        <ul>
          ${items.map(item => `<li><a href="/device.html?name=${encodeURIComponent(item.name)}">${item.name}</a> <small>(IDs: ${item.ids})</small></li>`).join('')}
        </ul>
      </div>
    </div>
  </body>
</html>
`;

fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf-8');
console.log('Generated', path.join(outDir, 'index.html'));
