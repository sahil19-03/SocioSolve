require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { connectDB, sequelize } = require('./config/database');

const app = express();

// ─── Upload directory (writable /tmp on Vercel, local otherwise) ──
const uploadsDir = process.env.NODE_ENV === 'production'
  ? '/tmp/uploads'
  : path.join(__dirname, 'uploads');

// Ensure uploads dir exists (critical for /tmp on cold starts)
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Export for use by multer in routes
module.exports.uploadsDir = uploadsDir;

// ─── Middleware ───────────────────────────────────────────────────
app.use(cors({
  origin: process.env.NODE_ENV === 'production'
    ? (process.env.FRONTEND_URL || true)   // 'true' mirrors the request Origin
    : '*',
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve uploaded files from the right directory
app.use('/uploads', express.static(uploadsDir));

// ─── API Routes ───────────────────────────────────────────────────
app.use('/api/auth', require('./routes/auth'));
app.use('/api/challenges', require('./routes/challenges'));
app.use('/api/teams', require('./routes/teams'));
app.use('/api/solutions', require('./routes/solutions'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/ai', require('./routes/ai'));
app.use('/api/milestones', require('./routes/milestones'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/industry', require('./routes/industry'));
app.use('/api/analytics', require('./routes/analytics'));

// ─── Health Check ─────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'SocioSolve API is running',
    environment: process.env.NODE_ENV,
    timestamp: new Date().toISOString()
  });
});

// ─── Error Handler ────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ success: false, message: 'Internal server error', error: err.message });
});

// ─── Lazy DB initialisation (called once per serverless cold start) ─
let _dbInitPromise = null;

const initDB = () => {
  if (_dbInitPromise) return _dbInitPromise;
  _dbInitPromise = (async () => {
    await connectDB();
    // In production avoid destructive alter; just ensure tables exist
    if (process.env.NODE_ENV !== 'production') {
      try {
        await sequelize.sync({ alter: true });
        console.log('✅ Database tables synced');
      } catch (syncErr) {
        console.warn('⚠️ Table alter sync warning:', syncErr.message);
        await sequelize.sync();
        console.log('✅ Database tables synced (safe mode)');
      }
    } else {
      await sequelize.sync();   // create-only, never alters in production
      console.log('✅ Database tables synced (production)');
    }
  })();
  return _dbInitPromise;
};

module.exports = { app, initDB };

// ─── Local development: start the HTTP server directly ────────────
if (require.main === module) {
  const PORT = process.env.PORT || 5000;

  // Serve the built React frontend locally
  const clientDistPath = path.join(__dirname, '../client/dist');
  app.use(express.static(clientDistPath));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
      const indexPath = path.join(clientDistPath, 'index.html');
      return res.sendFile(indexPath, (err) => {
        if (err) {
          res.status(200).send(`
            <h2>SocioSolve Backend API is Running</h2>
            <p>React dev server: <a href="http://localhost:3000">http://localhost:3000</a></p>
            <p>API: <code>/api</code></p>
          `);
        }
      });
    }
    next();
  });

  initDB()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`\n🚀 SocioSolve server running on http://localhost:${PORT}`);
        console.log(`📊 Environment: ${process.env.NODE_ENV}`);
        console.log(`🌐 Frontend: http://localhost:${PORT}`);
        console.log(`🔌 API Base: http://localhost:${PORT}/api\n`);
      });
    })
    .catch(err => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });
}
