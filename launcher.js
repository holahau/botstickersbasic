// Inicia el bot y lo reinicia solo cuando se actualiza (#actualizar).
import { spawn } from 'node:child_process';

const RESTART_CODE = 42;

function iniciar() {
  const hijo = spawn(process.execPath, ['index.js'], {
    stdio: 'inherit',
    env: { ...process.env, BOT_LAUNCHER: '1' },
  });
  hijo.on('exit', (code, signal) => {
    if (code === RESTART_CODE) {
      console.log('\n🔄 Reiniciando...\n');
      return iniciar();
    }
    process.exit(code ?? (signal ? 1 : 0));
  });
}

iniciar();
