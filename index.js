const { onRequest } = require('firebase-functions/v2/https');
const next = require('next');

// Map env names for reserved prefixes
if (process.env.FB_CLIENT_EMAIL && !process.env.FIREBASE_CLIENT_EMAIL) {
  process.env.FIREBASE_CLIENT_EMAIL = process.env.FB_CLIENT_EMAIL;
}
if (process.env.FB_PRIVATE_KEY && !process.env.FIREBASE_PRIVATE_KEY) {
  process.env.FIREBASE_PRIVATE_KEY = process.env.FB_PRIVATE_KEY;
}

const app = next({
  dev: false,
  dir: __dirname,
  conf: { distDir: '.next' },
});
const handle = app.getRequestHandler();

exports.nextjs = onRequest(
  {
    invoker: 'public',
    timeoutSeconds: 300,
    minInstances: 0,
    maxInstances: 10,
  },
  async (req, res) => {
    await app.prepare();
    await handle(req, res);
  }
);
