// Pide el número de WhatsApp y, tras Enter, lo muestra censurado (solo se ve el código de país).
import readline from 'node:readline/promises';

// Códigos de país de 2 dígitos. Empiezan con 1 o 7 -> 1 dígito. El resto -> 3 dígitos.
const DOS_DIGITOS = new Set([
  '20', '27', '30', '31', '32', '33', '34', '36', '39', '40', '41', '43', '44', '45', '46', '47', '48', '49',
  '51', '52', '53', '54', '55', '56', '57', '58', '60', '61', '62', '63', '64', '65', '66',
  '81', '82', '84', '86', '90', '91', '92', '93', '94', '95', '98',
]);

function largoCodigoPais(d) {
  if (d[0] === '1' || d[0] === '7') return 1;
  return DOS_DIGITOS.has(d.slice(0, 2)) ? 2 : 3;
}

export function censurar(d) {
  const n = Math.min(largoCodigoPais(d), d.length);
  return `+${d.slice(0, n)} ${'*'.repeat(d.length - n)}`;
}

export async function askPhone() {
  let phone = (process.env.PHONE || '').replace(/\D/g, '');
  if (phone) return phone;

  const prompt = 'Número con código de país (solo dígitos): ';
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  phone = (await rl.question(prompt)).replace(/\D/g, '');
  rl.close();

  // Borra la línea con el número escrito y la reemplaza por la versión censurada
  if (process.stdout.isTTY) process.stdout.write('\x1b[1A\x1b[2K\r');
  console.log(`${prompt}\x1b[1;92m${censurar(phone)}\x1b[0m`);
  return phone;
}
