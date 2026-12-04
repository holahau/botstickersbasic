// Actualización desde GitHub: revisa si hay cambios en el repositorio y los descarga con git.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const run = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const RESTART_CODE = 42; // el launcher.js reinicia el bot cuando sale con este código

// Errores con mensaje seguro para mostrarlo en el chat
export class UpdateError extends Error {}

const git = async (...args) => {
  try {
    const { stdout } = await run('git', args, {
      cwd: ROOT, timeout: 120000, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
    });
    return stdout.trim();
  } catch (e) {
    const err = `${e.stderr || ''} ${e.message || ''}`;
    if (e.code === 'ENOENT') throw new UpdateError('git no está instalado (pkg install git).');
    if (/not a git repository/i.test(err)) throw new UpdateError('Esta carpeta no es un repositorio de git. Clónalo con git clone para poder actualizar.');
    if (/no upstream|no such branch|unknown revision/i.test(err)) throw new UpdateError('La rama no está conectada a GitHub (falta el upstream).');
    if (/could not read|authentication|terminal prompts disabled|repository not found|could not resolve|unable to access/i.test(err)) {
      throw new UpdateError('No pude conectarme al repositorio de GitHub (¿sin internet o repositorio privado sin credenciales?).');
    }
    if (/overwritten|local changes|not possible to fast-forward|diverging|divergent/i.test(err)) {
      throw new UpdateError('Hay cambios locales que chocan con los de GitHub. Usa "#actualizar forzar" para reemplazarlos.');
    }
    throw new UpdateError('Falló git. Revisa la consola para ver el detalle.');
  }
};

/** Consulta GitHub y dice cuántos cambios nuevos hay (no modifica nada). */
export async function hayActualizacion() {
  await git('fetch', '--quiet');
  const n = Number(await git('rev-list', '--count', 'HEAD..@{u}'));
  const commits = n ? await git('log', '--oneline', '-n', '5', 'HEAD..@{u}') : '';
  return { n, commits };
}

/** Descarga los cambios. Con forzar=true reemplaza los archivos locales por los de GitHub. */
export async function actualizar({ forzar = false } = {}) {
  const { n, commits } = await hayActualizacion();
  if (n === 0 && !forzar) return { actualizado: false, n: 0, commits: '', npm: false };

  const antes = await git('rev-parse', 'HEAD');
  if (forzar) await git('reset', '--hard', '@{u}');   // auth_info y grupos.json no se tocan (están en .gitignore)
  else await git('pull', '--ff-only', '--quiet');

  const cambiados = (await git('diff', '--name-only', antes, 'HEAD')).split('\n');
  const npm = cambiados.some((f) => f === 'package.json' || f === 'package-lock.json');
  if (npm) {
    try {
      await run(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['install', '--no-audit', '--no-fund'], {
        cwd: ROOT, timeout: 600000, shell: process.platform === 'win32',
      });
    } catch {
      throw new UpdateError('Se descargaron los cambios, pero falló npm install. Ejecútalo a mano.');
    }
  }
  return { actualizado: true, n, commits, npm };
}
