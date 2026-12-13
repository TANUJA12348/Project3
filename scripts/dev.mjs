import { spawn } from 'node:child_process';

const isWindows = process.platform === 'win32';

function launch(label, npmArgs) {
  const command = isWindows ? 'cmd.exe' : 'npm';
  const args = isWindows ? ['/c', 'npm', ...npmArgs] : npmArgs;

  const child = spawn(command, args, {
    stdio: ['inherit', 'pipe', 'pipe']
  });

  child.stdout.on('data', (chunk) => {
    process.stdout.write(`[${label}] ${chunk}`);
  });
  child.stderr.on('data', (chunk) => {
    process.stderr.write(`[${label}] ${chunk}`);
  });

  return child;
}

const serverProc = launch('API', ['--prefix', 'server', 'run', 'dev']);
const clientProc = launch('WEB', ['--prefix', 'client', 'run', 'dev']);

function shutdown() {
  serverProc.kill();
  clientProc.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

serverProc.on('exit', (code) => {
  if (code && code !== 0) {
    console.error(`[API] exited with code ${code}`);
  }
});
clientProc.on('exit', (code) => {
  if (code && code !== 0) {
    console.error(`[WEB] exited with code ${code}`);
  }
});
