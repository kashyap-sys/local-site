require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

// Import database to initialize
require('./database/db');

// Import routes
const sitesRoutes = require('./routes/sites');
const healthRoutes = require('./routes/health');

// Import services
const healthMonitor = require('./services/healthMonitor');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files from public directory
app.use(express.static(path.join(__dirname, 'public')));

// API Routes
app.use('/api/sites', sitesRoutes);
app.use('/api/health', healthRoutes);

// Root endpoint
app.get('/api', (req, res) => {
  res.json({
    success: true,
    message: 'WordPress Connection Manager API',
    version: '1.0.0',
    endpoints: {
      sites: '/api/sites',
      health: '/api/health'
    }
  });
});

// Import/Export routes
const WordPressSite = require('./models/WordPressSite');

// Bulk import sites
app.post('/api/import', async (req, res) => {
  try {
    const { sites } = req.body;

    if (!Array.isArray(sites)) {
      return res.status(400).json({
        success: false,
        error: 'Sites must be an array'
      });
    }

    const results = {
      successful: [],
      failed: []
    };

    for (const siteData of sites) {
      try {
        const site = await WordPressSite.create(siteData);
        results.successful.push(site);
      } catch (error) {
        results.failed.push({
          site: siteData,
          error: error.message
        });
      }
    }

    res.json({
      success: true,
      data: results,
      message: `Imported ${results.successful.length} sites, ${results.failed.length} failed`
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Export all sites
app.get('/api/export', async (req, res) => {
  try {
    const sites = await WordPressSite.findAll(true);

    const exportData = sites.map(site => ({
      site_name: site.site_name,
      site_url: site.site_url,
      auth_type: site.auth_type,
      auth_credentials: site.auth_credentials,
      api_endpoint: site.api_endpoint,
      timeout_seconds: site.timeout_seconds,
      max_retries: site.max_retries,
      retry_delay_ms: site.retry_delay_ms,
      is_active: site.is_active
    }));

    res.json({
      success: true,
      data: {
        exported_at: new Date().toISOString(),
        sites_count: exportData.length,
        sites: exportData
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Catch all route - serve index.html for SPA routing
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({
    success: false,
    error: 'Internal server error',
    message: err.message
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`\n🚀 WordPress Connection Manager Server`);
  console.log(`📡 Server running on http://localhost:${PORT}`);
  console.log(`📊 API available at http://localhost:${PORT}/api`);
  console.log(`\n⚡ Starting health monitoring...\n`);

  // Start health monitoring (check every 5 minutes)
  healthMonitor.start(5);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  healthMonitor.stop();
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT signal received: closing HTTP server');
  healthMonitor.stop();
  process.exit(0);
});
