const axios = require('axios');
const WordPressSite = require('../models/WordPressSite');
const ConnectionLog = require('../models/ConnectionLog');

class ConnectionManager {
  constructor() {
    this.activeConnections = new Map();
    this.connectionPool = new Map();
  }

  /**
   * Test connection to a WordPress site
   */
  async testConnection(siteConfig) {
    const startTime = Date.now();
    const timeout = (siteConfig.timeout_seconds || 30) * 1000;

    try {
      const axiosConfig = {
        timeout: timeout,
        headers: this.buildHeaders(siteConfig.auth_type, siteConfig.auth_credentials)
      };

      // Try to connect to WordPress REST API
      const apiUrl = siteConfig.api_endpoint || `${siteConfig.site_url}/wp-json/wp/v2`;
      const response = await axios.get(apiUrl, axiosConfig);

      const responseTime = Date.now() - startTime;

      return {
        success: true,
        status: 'success',
        response_time_ms: responseTime,
        message: 'Connection successful',
        data: response.data
      };
    } catch (error) {
      const responseTime = Date.now() - startTime;

      return {
        success: false,
        status: 'error',
        response_time_ms: responseTime,
        message: error.message,
        error: error.response?.data || error.message
      };
    }
  }

  /**
   * Test connection with retry logic
   */
  async testConnectionWithRetry(siteConfig) {
    const maxRetries = siteConfig.max_retries || 3;
    const retryDelay = siteConfig.retry_delay_ms || 1000;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      const result = await this.testConnection(siteConfig);

      if (result.success) {
        return { ...result, attempts: attempt };
      }

      if (attempt < maxRetries) {
        await this.delay(retryDelay * attempt); // Exponential backoff
      } else {
        return { ...result, attempts: attempt };
      }
    }
  }

  /**
   * Test connection and log the result
   */
  async testAndLog(siteId) {
    try {
      const site = await WordPressSite.findById(siteId);

      if (!site) {
        throw new Error('Site not found');
      }

      if (!site.is_active) {
        return { success: false, message: 'Site is inactive' };
      }

      const result = await this.testConnectionWithRetry(site);

      // Log the result
      await ConnectionLog.create({
        site_id: siteId,
        status: result.status,
        response_time_ms: result.response_time_ms,
        error_message: result.success ? null : result.message
      });

      return result;
    } catch (error) {
      console.error(`Error testing site ${siteId}:`, error);
      return {
        success: false,
        status: 'error',
        message: error.message
      };
    }
  }

  /**
   * Test all active sites
   */
  async testAllSites() {
    try {
      const sites = await WordPressSite.findAll(false); // Only active sites
      const results = [];

      for (const site of sites) {
        const result = await this.testAndLog(site.id);
        results.push({
          site_id: site.id,
          site_name: site.site_name,
          site_url: site.site_url,
          ...result
        });
      }

      return results;
    } catch (error) {
      console.error('Error testing all sites:', error);
      return [];
    }
  }

  /**
   * Authenticate and establish connection to WordPress site
   */
  async connect(siteConfig) {
    try {
      const testResult = await this.testConnectionWithRetry(siteConfig);

      if (!testResult.success) {
        throw new Error(testResult.message);
      }

      // Try to get site info
      const siteInfo = await this.getSiteInfo(siteConfig);

      // Store connection in pool
      this.connectionPool.set(siteConfig.id, {
        config: siteConfig,
        lastChecked: new Date(),
        status: 'connected',
        siteInfo: siteInfo
      });

      return {
        success: true,
        message: 'Connected successfully',
        siteInfo: siteInfo,
        responseTime: testResult.response_time_ms
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
        error: error
      };
    }
  }

  /**
   * Get WordPress site information
   */
  async getSiteInfo(siteConfig) {
    try {
      const axiosConfig = {
        timeout: (siteConfig.timeout_seconds || 30) * 1000,
        headers: this.buildHeaders(siteConfig.auth_type, siteConfig.auth_credentials)
      };

      const baseUrl = siteConfig.api_endpoint || `${siteConfig.site_url}/wp-json`;

      const [siteData, userData] = await Promise.allSettled([
        axios.get(`${baseUrl}/wp/v2`, axiosConfig),
        axios.get(`${baseUrl}/wp/v2/users/me`, axiosConfig)
      ]);

      return {
        site: siteData.status === 'fulfilled' ? siteData.value.data : null,
        user: userData.status === 'fulfilled' ? userData.value.data : null,
        connected: true
      };
    } catch (error) {
      console.error('Error getting site info:', error);
      return {
        site: null,
        user: null,
        connected: false,
        error: error.message
      };
    }
  }

  /**
   * Build authentication headers
   */
  buildHeaders(authType, credentials) {
    const headers = {
      'Content-Type': 'application/json'
    };

    switch (authType) {
      case 'basic':
        if (credentials.username && credentials.password) {
          const auth = Buffer.from(`${credentials.username}:${credentials.password}`).toString('base64');
          headers['Authorization'] = `Basic ${auth}`;
        }
        break;

      case 'bearer':
      case 'jwt':
        if (credentials.token) {
          headers['Authorization'] = `Bearer ${credentials.token}`;
        }
        break;

      case 'api_key':
        if (credentials.api_key) {
          headers['X-API-Key'] = credentials.api_key;
        }
        break;

      case 'oauth':
        if (credentials.access_token) {
          headers['Authorization'] = `Bearer ${credentials.access_token}`;
        }
        break;
    }

    return headers;
  }

  /**
   * Get connection status for a site
   */
  getConnectionStatus(siteId) {
    return this.connectionPool.get(siteId) || { status: 'disconnected' };
  }

  /**
   * Disconnect from a site
   */
  disconnect(siteId) {
    this.connectionPool.delete(siteId);
    this.activeConnections.delete(siteId);
  }

  /**
   * Clear all connections
   */
  disconnectAll() {
    this.connectionPool.clear();
    this.activeConnections.clear();
  }

  /**
   * Helper delay function
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Make authenticated API request to WordPress
   */
  async makeRequest(siteId, endpoint, method = 'GET', data = null) {
    try {
      const site = await WordPressSite.findById(siteId);

      if (!site) {
        throw new Error('Site not found');
      }

      const baseUrl = site.api_endpoint || `${site.site_url}/wp-json`;
      const url = `${baseUrl}${endpoint}`;

      const config = {
        method: method,
        url: url,
        headers: this.buildHeaders(site.auth_type, site.auth_credentials),
        timeout: (site.timeout_seconds || 30) * 1000
      };

      if (data && ['POST', 'PUT', 'PATCH'].includes(method.toUpperCase())) {
        config.data = data;
      }

      const response = await axios(config);
      return {
        success: true,
        data: response.data,
        status: response.status
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        status: error.response?.status || 500
      };
    }
  }
}

module.exports = new ConnectionManager();
