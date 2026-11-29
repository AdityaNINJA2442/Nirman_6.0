import { ChildProcessWithoutNullStreams, spawn, spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import readline from 'readline';

interface PendingRequest {
  resolve: (value: unknown) => void;
  reject: (err: Error) => void;
  timer: NodeJS.Timeout;
}

class PythonMlService {
  private child: ChildProcessWithoutNullStreams | null = null;
  private readyPromise: Promise<void> | null = null;
  private pending = new Map<number, PendingRequest>();
  private nextId = 1;
  private pythonExecutable: string | null = null;

  private resolveMlEngineDir(): string {
    // Support running from backend/src or backend/dist/src
    const candidates = [
      path.resolve(__dirname, '../../../ml_engine'),
      path.resolve(process.cwd(), '../ml_engine'),
      path.resolve(process.cwd(), 'ml_engine'),
    ];
    for (const dir of candidates) {
      if (fs.existsSync(path.join(dir, 'ml_worker.py'))) {
        return dir;
      }
    }
    throw new Error('NOVA COMMAND ml_engine directory not found.');
  }

  private findPythonExecutable(): string {
    if (this.pythonExecutable) return this.pythonExecutable;

    const envPy = process.env.NOVA_PYTHON_PATH;
    const localAppData = process.env.LOCALAPPDATA || '';
    const homeDir = os.homedir();
    const candidates = [
      envPy,
      localAppData ? path.join(localAppData, 'Programs', 'Python', 'Python311', 'python.exe') : '',
      homeDir ? path.join(homeDir, 'AppData', 'Local', 'Programs', 'Python', 'Python311', 'python.exe') : '',
      'python',
      'python3',
    ].filter((c): c is string => Boolean(c));

    for (const cmd of candidates) {
      try {
        const res = spawnSync(cmd, ['-c', 'import sklearn, joblib, pandas, numpy; print("OK")'], {
          encoding: 'utf-8',
          timeout: 15000,
        });
        if (res.status === 0 && (res.stdout || '').includes('OK')) {
          this.pythonExecutable = cmd;
          return cmd;
        }
      } catch {
        // continue checking next interpreter
      }
    }

    throw new Error(
      'No Python environment with scikit-learn, joblib, pandas, and numpy was found.'
    );
  }

  private async ensureWorker(): Promise<ChildProcessWithoutNullStreams> {
    if (this.child && !this.child.killed && this.child.exitCode === null) {
      if (this.readyPromise) await this.readyPromise;
      return this.child;
    }

    const mlDir = this.resolveMlEngineDir();
    const pythonCmd = this.findPythonExecutable();
    const workerPath = path.join(mlDir, 'ml_worker.py');

    const child = spawn(pythonCmd, ['-u', workerPath], {
      cwd: mlDir,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    this.child = child;

    const rl = readline.createInterface({ input: child.stdout });

    this.readyPromise = new Promise<void>((resolveReady, rejectReady) => {
      let settled = false;
      const bootTimer = setTimeout(() => {
        if (!settled) {
          settled = true;
          rejectReady(new Error('Python ML worker startup timed out.'));
        }
      }, 30000);

      rl.on('line', (line) => {
        const trimmed = line.trim();
        if (!trimmed) return;
        try {
          const msg = JSON.parse(trimmed);
          if (msg.ready && !settled) {
            settled = true;
            clearTimeout(bootTimer);
            resolveReady();
            return;
          }
          if (typeof msg.id === 'number') {
            const entry = this.pending.get(msg.id);
            if (entry) {
              clearTimeout(entry.timer);
              this.pending.delete(msg.id);
              if (msg.ok) {
                entry.resolve(msg.data);
              } else {
                entry.reject(new Error(msg.error || 'ML worker execution error'));
              }
            }
          }
        } catch {
          // ignore non-JSON log lines
        }
      });

      child.stderr.on('data', (chunk) => {
        const text = chunk.toString().trim();
        if (text) {
          console.error('[ML Worker stderr]:', text);
        }
      });

      child.on('exit', (code) => {
        if (!settled) {
          settled = true;
          clearTimeout(bootTimer);
          rejectReady(new Error(`ML worker exited during startup with code ${code}`));
        }
        for (const [id, entry] of this.pending.entries()) {
          clearTimeout(entry.timer);
          entry.reject(new Error(`ML worker exited unexpectedly (code ${code})`));
          this.pending.delete(id);
        }
        this.child = null;
        this.readyPromise = null;
      });
    });

    await this.readyPromise;
    return child;
  }

  public async invoke<T = unknown>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
    const child = await this.ensureWorker();
    const id = this.nextId++;

    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`ML worker request '${action}' timed out.`));
      }, 15000);

      this.pending.set(id, {
        resolve: resolve as (val: unknown) => void,
        reject,
        timer,
      });

      child.stdin.write(JSON.stringify({ id, action, payload }) + '\n');
    });
  }
}

export const mlService = new PythonMlService();
