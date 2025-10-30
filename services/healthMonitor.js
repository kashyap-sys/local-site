const cron = require('node-cron');
const connectionManager = require('./connectionManager');
const ConnectionLog = require('../models/ConnectionLog');
const WordPressSite = require('../models/WordPressSite');

class HealthMonitor {
  constructor() {
    this.isRunning = false;
    this.monitoringInterval = null;
    this.subscribers = [];
    this.alertThresholds = {
      responseTimeWarning: 3000, // 3 seconds
      responseTimeCritical: 5000, // 5 seconds
      failureCountAlert: 3, // consecutive failures
      uptimeWarning: 95 // percentage
    };
  }

  /**
   * Start health monitoring with cron job
   */
  start(intervalMinutes = 5) {
    if (this.isRunning) {
      console.log('Health monitoring is already running');
      return;
    }

    // Run immediately on start
    this.checkAllSites();

    // Schedule periodic checks (every N minutes)
    const cronExpression = `*/${intervalMinutes} * * * *`;
    this.monitoringInterval = cron.schedule(cronExpression, () => {
      this.checkAllSites();
    });

    // Also schedule cleanup of old logs (daily at 2 AM)
    cron.schedule('0 2 * * *', () => {
      this.cleanupOldLogs();
    });

    this.isRunning = true;
    console.log(`Health monitoring started - checking every ${intervalMinutes} minutes`);
  }

  /**
   * Stop health monitoring
   */
  stop() {
    if (this.monitoringInterval) {
      this.monitoringInterval.stop();
      this.monitoringInterval = null;
    }
    this.isRunning = false;
    console.log('Health monitoring stopped');
  }

  /**
   * Check health of all sites
   */
  async checkAllSites() {
    try {
      console.log('Running health check for all sites...');
      const results = await connectionManager.testAllSites();

      // Analyze results and generate alerts
      for (const result of results) {
        await this.analyzeAndAlert(result);
      }

      // Notify subscribers
      this.notifySubscribers({
        type: 'health_check_complete',
        timestamp: new Date(),
        results: results
      });

      return results;
    } catch (error) {
      console.error('Error in health check:', error);
      return [];
    }
  }

  /**
   * Analyze results and generate alerts
   */
  async analyzeAndAlert(result) {
    const alerts = [];

    // Check if site is down
    if (!result.success) {
      alerts.push({
        level: 'critical',
        site_id: result.site_id,
        site_name: result.site_name,
        message: `Site is unreachable: ${result.message}`,
        timestamp: new Date()
      });
    }

    // Check response time
    if (result.success && result.response_time_ms) {
      if (result.response_time_ms > this.alertThresholds.responseTimeCritical) {
        alerts.push({
          level: 'critical',
          site_id: result.site_id,
          site_name: result.site_name,
          message: `Response time is critical: ${result.response_time_ms}ms`,
          timestamp: new Date()
        });
      } else if (result.response_time_ms > this.alertThresholds.responseTimeWarning) {
        alerts.push({
          level: 'warning',
          site_id: result.site_id,
          site_name: result.site_name,
          message: `Response time is slow: ${result.response_time_ms}ms`,
          timestamp: new Date()
        });
      }
    }

    // Check uptime percentage
    const stats = await ConnectionLog.getStatistics(result.site_id);
    if (stats && stats.uptime_percentage < this.alertThresholds.uptimeWarning) {
      alerts.push({
        level: 'warning',
        site_id: result.site_id,
        site_name: result.site_name,
        message: `Uptime is low: ${stats.uptime_percentage.toFixed(2)}%`,
        timestamp: new Date()
      });
    }

    // Send alerts to subscribers
    if (alerts.length > 0) {
      this.notifySubscribers({
        type: 'alerts',
        alerts: alerts
      });
    }

    return alerts;
  }

  /**
   * Get current health status of all sites
   */
  async getHealthStatus() {
    try {
      const sites = await WordPressSite.findAll(false);
      const statistics = await ConnectionLog.getAllStatistics();

      const healthStatus = await Promise.all(sites.map(async (site) => {
        const stats = statistics.find(s => s.site_id === site.id) || {};
        const recentLogs = await ConnectionLog.findBySiteId(site.id, 10);

        // Determine current status
        let status = 'unknown';
        let statusColor = 'gray';

        if (recentLogs.length > 0) {
          const lastLog = recentLogs[0];
          if (lastLog.status === 'success') {
            status = 'healthy';
            statusColor = 'green';
          } else {
            status = 'down';
            statusColor = 'red';
          }

          // Check if slow
          if (status === 'healthy' && stats.avg_response_time_ms > this.alertThresholds.responseTimeWarning) {
            status = 'slow';
            statusColor = 'orange';
          }
        }

        return {
          site_id: site.id,
          site_name: site.site_name,
          site_url: site.site_url,
          status: status,
          statusColor: statusColor,
          uptime_percentage: stats.uptime_percentage || 0,
          avg_response_time_ms: stats.avg_response_time_ms || 0,
          total_checks: stats.total_checks || 0,
          successful_checks: stats.successful_checks || 0,
          failed_checks: stats.failed_checks || 0,
          last_checked: recentLogs[0]?.checked_at || null,
          recent_logs: recentLogs
        };
      }));

      return healthStatus;
    } catch (error) {
      console.error('Error getting health status:', error);
      return [];
    }
  }

  /**
   * Subscribe to monitoring updates
   */
  subscribe(callback) {
    this.subscribers.push(callback);
    return () => {
      this.subscribers = this.subscribers.filter(cb => cb !== callback);
    };
  }

  /**
   * Notify all subscribers
   */
  notifySubscribers(data) {
    this.subscribers.forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error('Error notifying subscriber:', error);
      }
    });
  }

  /**
   * Cleanup old logs (keep last 30 days)
   */
  async cleanupOldLogs() {
    try {
      const result = await ConnectionLog.deleteOldLogs(30);
      console.log(`Cleaned up ${result.deleted} old log entries`);
      return result;
    } catch (error) {
      console.error('Error cleaning up logs:', error);
      return { deleted: 0 };
    }
  }

  /**
   * Update alert thresholds
   */
  updateThresholds(newThresholds) {
    this.alertThresholds = { ...this.alertThresholds, ...newThresholds };
  }

  /**
   * Get monitoring status
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      subscriberCount: this.subscribers.length,
      alertThresholds: this.alertThresholds
    };
  }
}

module.exports = new HealthMonitor();
