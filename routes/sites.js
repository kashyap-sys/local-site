const express = require('express');
const router = express.Router();
const WordPressSite = require('../models/WordPressSite');
const connectionManager = require('../services/connectionManager');
const ConnectionLog = require('../models/ConnectionLog');

// Get all sites
router.get('/', async (req, res) => {
  try {
    const includeInactive = req.query.include_inactive === 'true';
    const sites = await WordPressSite.findAll(includeInactive);

    // Get statistics for each site
    const sitesWithStats = await Promise.all(sites.map(async (site) => {
      const stats = await ConnectionLog.getStatistics(site.id);
      return {
        ...site,
        statistics: stats,
        // Don't send credentials to client
        auth_credentials: undefined
      };
    }));

    res.json({
      success: true,
      data: sitesWithStats
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get single site by ID
router.get('/:id', async (req, res) => {
  try {
    const site = await WordPressSite.findById(req.params.id);

    if (!site) {
      return res.status(404).json({
        success: false,
        error: 'Site not found'
      });
    }

    const stats = await ConnectionLog.getStatistics(site.id);
    const recentLogs = await ConnectionLog.findBySiteId(site.id, 20);

    res.json({
      success: true,
      data: {
        ...site,
        auth_credentials: undefined, // Don't send credentials
        statistics: stats,
        recent_logs: recentLogs
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Create new site
router.post('/', async (req, res) => {
  try {
    const siteData = req.body;

    // Validate required fields
    if (!siteData.site_name || !siteData.site_url || !siteData.auth_type) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields'
      });
    }

    const site = await WordPressSite.create(siteData);

    res.status(201).json({
      success: true,
      data: site,
      message: 'Site created successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Update site
router.put('/:id', async (req, res) => {
  try {
    const result = await WordPressSite.update(req.params.id, req.body);

    res.json({
      success: true,
      data: result,
      message: 'Site updated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Delete site
router.delete('/:id', async (req, res) => {
  try {
    const result = await WordPressSite.delete(req.params.id);

    if (!result.deleted) {
      return res.status(404).json({
        success: false,
        error: 'Site not found'
      });
    }

    // Disconnect if connected
    connectionManager.disconnect(req.params.id);

    res.json({
      success: true,
      message: 'Site deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Toggle site active status
router.patch('/:id/toggle', async (req, res) => {
  try {
    const site = await WordPressSite.findById(req.params.id);

    if (!site) {
      return res.status(404).json({
        success: false,
        error: 'Site not found'
      });
    }

    const result = await WordPressSite.toggleActive(req.params.id, !site.is_active);

    res.json({
      success: true,
      data: result,
      message: `Site ${result.is_active ? 'activated' : 'deactivated'} successfully`
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Test connection to a site
router.post('/:id/test', async (req, res) => {
  try {
    const result = await connectionManager.testAndLog(req.params.id);

    res.json({
      success: result.success,
      data: result
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Connect to a site
router.post('/:id/connect', async (req, res) => {
  try {
    const site = await WordPressSite.findById(req.params.id);

    if (!site) {
      return res.status(404).json({
        success: false,
        error: 'Site not found'
      });
    }

    const result = await connectionManager.connect(site);

    res.json({
      success: result.success,
      data: result
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Make API request to WordPress site
router.post('/:id/request', async (req, res) => {
  try {
    const { endpoint, method = 'GET', data = null } = req.body;

    if (!endpoint) {
      return res.status(400).json({
        success: false,
        error: 'Endpoint is required'
      });
    }

    const result = await connectionManager.makeRequest(
      req.params.id,
      endpoint,
      method,
      data
    );

    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Export site configuration
router.get('/:id/export', async (req, res) => {
  try {
    const site = await WordPressSite.findById(req.params.id);

    if (!site) {
      return res.status(404).json({
        success: false,
        error: 'Site not found'
      });
    }

    // Remove sensitive ID and timestamps
    const exportData = {
      site_name: site.site_name,
      site_url: site.site_url,
      auth_type: site.auth_type,
      auth_credentials: site.auth_credentials,
      api_endpoint: site.api_endpoint,
      timeout_seconds: site.timeout_seconds,
      max_retries: site.max_retries,
      retry_delay_ms: site.retry_delay_ms
    };

    res.json({
      success: true,
      data: exportData
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;
