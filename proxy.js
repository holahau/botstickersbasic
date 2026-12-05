// Soporte de proxy. Node NO usa el proxy de Windows ni el del wifi automáticamente:
// hay que indicarlo con la variable PROXY (o HTTPS_PROXY / HTTP_PROXY / ALL_PROXY).
//   http://usuario:clave@host:puerto     socks5://host:puerto
// Se importa primero en index.js para que todo salga por el proxy desde el inicio.
const url = (
  process.env.PROXY || process.env.HTTPS_PROXY || process.env.https_proxy ||
  process.env.HTTP_PROXY || process.env.http_proxy || process.env.ALL_PROXY || ''
).trim();

export let agent;

if (url) {
  try {
    const esSocks = /^socks/i.test(url);
    if (esSocks) {
      const { SocksProxyAgent } = await import('socks-proxy-agent');
      agent = new SocksProxyAgent(url);
    } else {
      const { HttpsProxyAgent } = await import('https-proxy-agent');
      agent = new HttpsProxyAgent(url);
      // fetch() (versión de WhatsApp, links, etc.) también por el proxy
      const { ProxyAgent, setGlobalDispatcher } = await import('undici');
      setGlobalDispatcher(new ProxyAgent(url));
    }
    // Los procesos hijos (yt-dlp) heredan el proxy por variables de entorno
    for (const k of ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'http_proxy', 'https_proxy', 'all_proxy']) {
      process.env[k] = url;
    }
    console.log(`🌐 Usando proxy: ${url.replace(/\/\/[^@/]*@/, '//***@')}`);
    if (esSocks) console.log('ℹ️ Con SOCKS el proxy solo se aplica a la conexión de WhatsApp; para links usa un proxy HTTP.');
  } catch (e) {
    // Mejor frenar que salir sin proxy sin que te des cuenta
    console.error(`❌ No se pudo activar el proxy (¿falta ejecutar "npm install"?): ${e.message}`);
    process.exit(1);
  }
}
