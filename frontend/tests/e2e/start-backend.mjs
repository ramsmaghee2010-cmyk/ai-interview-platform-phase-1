// Starts the FastAPI backend with the venv's Python (bash and PowerShell friendly).
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const backend = join(process.cwd(), '..', 'backend');
const python = process.platform === 'win32'
  ? join(backend, '.venv', 'Scripts', 'python.exe')
  : join(backend, '.venv', 'bin', 'python');
if (!existsSync(python)) {
  console.error('Backend virtualenv not found. Create it first (see README: backend/.venv).');
  process.exit(1);
}
const child = spawn(python, ['-m', 'uvicorn', 'app.main:create_app', '--factory', '--port', process.env.PORT ?? '8100'], {
  cwd: backend,
  stdio: 'inherit',
  env: process.env,
});
child.on('exit', (code) => process.exit(code ?? 0));
process.on('SIGTERM', () => child.kill('SIGTERM'));
process.on('SIGINT', () => child.kill('SIGTERM'));
