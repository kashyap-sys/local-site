const express = require('express');
const router = express.Router();
const healthMonitor = require('../services/healthMonitor');
const ConnectionLog = require('../models/ConnectionLog');

// Get overall health status
router.get('/status', async (req, res) => {
  try {
    const healthStatus = await healthMonitor.getHealthStatus();

    res.json({
      success: true,
      data: healthStatus
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Trigger manual health check
router.post('/check', async (req, res) => {
  try {
    const results = await healthMonitor.checkAllSites();

    res.json({
      success: true,
      data: results,
      message: 'Health check completed'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get monitoring status
router.get('/monitor/status', (req, res) => {
  const status = healthMonitor.getStatus();

  res.json({
    success: true,
    data: status
  });
});

// Start monitoring
router.post('/monitor/start', (req, res) => {
  try {
    const intervalMinutes = req.body.interval || 5;
    healthMonitor.start(intervalMinutes);

    res.json({
      success: true,
      message: `Health monitoring started - checking every ${intervalMinutes} minutes`
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Stop monitoring
router.post('/monitor/stop', (req, res) => {
  try {
    healthMonitor.stop();

    res.json({
      success: true,
      message: 'Health monitoring stopped'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get all statistics
router.get('/statistics', async (req, res) => {
  try {
    const stats = await ConnectionLog.getAllStatistics();

    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get recent logs
router.get('/logs', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 100;
    const logs = await ConnectionLog.getRecentLogs(limit);

    res.json({
      success: true,
      data: logs
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Update alert thresholds
router.put('/thresholds', (req, res) => {
  try {
    healthMonitor.updateThresholds(req.body);

    res.json({
      success: true,
      message: 'Alert thresholds updated',
      data: healthMonitor.alertThresholds
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;
