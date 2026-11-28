// Vercel Serverless Entry Point
// Routes all /api/* requests to the Express app
const { app, initDB } = require('../backend/server');

module.exports = async (req, res) => {
  await initDB();
  return app(req, res);
};
