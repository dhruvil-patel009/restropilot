import { spawn } from 'node:child_process';
import clc from 'cli-color';

const APPS = {
  admin: {
    pkg: '@restropilot/admin-web',
    label: 'Admin Web',
    port: 3000,
    color: clc.greenBright,
  },
  customer: {
    pkg: '@restropilot/customer-web',
    label: 'Customer Web',
    port: 3001,
    color: clc.cyanBright,
  },
  waiter: {
    pkg: '@restropilot/waiter-pwa',
    label: 'Waiter PWA',
    port: 3002,
    color: clc.yellowBright,
  },
  kitchen: {
    pkg: '@restropilot/kitchen-display',
    label: 'Kitchen Display',
    port: 3003,
    color: clc.magentaBright,
  },
  'super-admin': {
    pkg: '@restropilot/super-admin',
    label: 'Super Admin',
    port: 3004,
    color: clc.blueBright,
  },
};

const target = process.argv[2] ?? 'all';
const selectedKeys = target === 'all' ? Object.keys(APPS) : [target];

if (selectedKeys.some((key) => !APPS[key])) {
  console.error(clc.red.bold(`Unknown app target "${target}".`));
  console.error(clc.yellow(`Valid targets: all, ${Object.keys(APPS).join(', ')}`));
  process.exit(1);
}

console.log('');
console.log(clc.bgGreen.white.bold('  RESTROPILOT  ') + ' ' + clc.greenBright.bold('Scan. Order. Serve. Pay.'));
console.log(clc.blackBright('────────────────────────────────────────────────────────────'));

for (const key of selectedKeys) {
  const app = APPS[key];
  const tag = app.color.bold(`[${app.label.padEnd(15)}]`);
  const url = clc.underline.white(`http://localhost:${app.port}`);
  console.log(`  ${tag}  ${clc.blackBright('→')}  ${url}`);
}

console.log(clc.blackBright('────────────────────────────────────────────────────────────'));
console.log(clc.blackBright('  Press Ctrl+C to stop.\n'));

const isWindows = process.platform === 'win32';
const children = [];

function prefixStream(stream, prefix, isError = false) {
  let buffer = '';
  stream.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (line.trim().length === 0) continue;
      const out = `${prefix} ${isError ? clc.red(line) : line}`;
      (isError ? process.stderr : process.stdout).write(`${out}\n`);
    }
  });
}

for (const key of selectedKeys) {
  const app = APPS[key];
  const prefix = app.color.bold(`[${key}]`);
  const cmd = isWindows ? 'cmd.exe' : 'pnpm';
  const args = isWindows ? ['/c', 'pnpm', '--filter', app.pkg, 'dev'] : ['--filter', app.pkg, 'dev'];
  const child = spawn(cmd, args, {
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  prefixStream(child.stdout, prefix, false);
  prefixStream(child.stderr, prefix, true);

  child.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`${prefix} ${clc.red(`exited with code ${code}`)}`);
    }
  });

  children.push(child);
}

function shutdown() {
  console.log(clc.yellow('\nStopping RestroPilot dev servers...'));
  for (const child of children) {
    if (!child.killed) {
      child.kill('SIGINT');
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
