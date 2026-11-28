// Vercel Serverless Entry Point
// Routes all /api/* requests to the Express app
let serverModule;
let loadError = null;

try {
  serverModule = require('../backend/server');
} catch (err) {
  loadError = err;
  console.error('Failed to load backend/server:', err);
}

module.exports = async (req, res) => {
  if (loadError) {
    return res.status(500).json({
      success: false,
      message: 'Backend failed to initialize.',
      error: loadError.message
    });
  }

  try {
    await serverModule.initDB();
    return serverModule.app(req, res);
  } catch (err) {
    console.error('Serverless invocation error:', err);
    return res.status(500).json({
      success: false,
      message: 'Database or server initialization failed.',
      error: err.message
    });
  }
};
