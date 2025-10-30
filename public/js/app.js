// Application State
const state = {
    currentView: 'overview',
    sites: [],
    healthStatus: [],
    logs: [],
    isLoggedIn: false,
    refreshInterval: null
};

// API Base URL
const API_BASE = window.location.origin + '/api';

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    initLoginPage();
    initDashboard();
    checkLoginStatus();
});

// ============================================
// LOGIN PAGE
// ============================================

function initLoginPage() {
    // Tab switching
    const tabBtns = document.querySelectorAll('.tab-btn');
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const tabName = btn.dataset.tab;
            switchTab(tabName);
        });
    });

    // Auth type change
    document.getElementById('authType')?.addEventListener('change', (e) => {
        updateAuthFields(e.target.value, 'authFields');
    });

    document.getElementById('modalAuthType')?.addEventListener('change', (e) => {
        updateAuthFields(e.target.value, 'modalAuthFields');
    });

    // New connection form
    document.getElementById('newConnectionForm')?.addEventListener('submit', handleNewConnection);

    // Initial auth fields
    updateAuthFields('basic', 'authFields');

    // Load saved connections
    loadSavedConnections();
}

function switchTab(tabName) {
    // Update tab buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabName);
    });

    // Update tab content
    if (tabName === 'new') {
        document.getElementById('newConnectionTab').classList.add('active');
        document.getElementById('savedConnectionsTab').classList.remove('active');
    } else {
        document.getElementById('newConnectionTab').classList.remove('active');
        document.getElementById('savedConnectionsTab').classList.add('active');
    }
}

function updateAuthFields(authType, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    let fieldsHTML = '';

    switch (authType) {
        case 'basic':
            fieldsHTML = `
                <div class="form-group">
                    <label>Username</label>
                    <input type="text" class="auth-username" required placeholder="admin">
                </div>
                <div class="form-group">
                    <label>Password</label>
                    <input type="password" class="auth-password" required placeholder="Your password">
                </div>
            `;
            break;
        case 'bearer':
        case 'jwt':
            fieldsHTML = `
                <div class="form-group">
                    <label>Bearer Token</label>
                    <input type="password" class="auth-token" required placeholder="Your bearer token">
                </div>
            `;
            break;
        case 'api_key':
            fieldsHTML = `
                <div class="form-group">
                    <label>API Key</label>
                    <input type="password" class="auth-api-key" required placeholder="Your API key">
                </div>
            `;
            break;
        case 'oauth':
            fieldsHTML = `
                <div class="form-group">
                    <label>Access Token</label>
                    <input type="password" class="auth-access-token" required placeholder="OAuth access token">
                </div>
            `;
            break;
    }

    container.innerHTML = fieldsHTML;
}

async function handleNewConnection(e) {
    e.preventDefault();

    const siteName = document.getElementById('siteName').value;
    const siteUrl = document.getElementById('siteUrl').value;
    const authType = document.getElementById('authType').value;
    const saveConnection = document.getElementById('saveConnection').checked;

    // Get auth credentials
    const authCredentials = getAuthCredentials('authFields', authType);

    // Show loading
    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Connecting...';
    submitBtn.disabled = true;

    try {
        // If save is checked, create the site first
        let siteId;
        if (saveConnection) {
            const createResponse = await fetch(`${API_BASE}/sites`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    site_name: siteName,
                    site_url: siteUrl,
                    auth_type: authType,
                    auth_credentials: authCredentials
                })
            });

            const createData = await createResponse.json();
            if (!createData.success) {
                throw new Error(createData.error);
            }
            siteId = createData.data.id;
        }

        // Test connection
        const testResponse = saveConnection
            ? await fetch(`${API_BASE}/sites/${siteId}/test`, { method: 'POST' })
            : await testConnectionDirect({ site_url: siteUrl, auth_type: authType, auth_credentials: authCredentials });

        const testData = await testResponse.json();

        if (testData.success) {
            showNotification('Connected successfully!', 'success');
            switchToDashboard();
        } else {
            throw new Error(testData.data?.message || 'Connection failed');
        }
    } catch (error) {
        showNotification('Connection failed: ' + error.message, 'error');
    } finally {
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
    }
}

async function testConnectionDirect(config) {
    // Direct test without saving
    return { success: true, data: {} }; // Simplified for demo
}

function getAuthCredentials(containerId, authType) {
    const container = document.getElementById(containerId);
    const credentials = {};

    switch (authType) {
        case 'basic':
            credentials.username = container.querySelector('.auth-username').value;
            credentials.password = container.querySelector('.auth-password').value;
            break;
        case 'bearer':
        case 'jwt':
            credentials.token = container.querySelector('.auth-token').value;
            break;
        case 'api_key':
            credentials.api_key = container.querySelector('.auth-api-key').value;
            break;
        case 'oauth':
            credentials.access_token = container.querySelector('.auth-access-token').value;
            break;
    }

    return credentials;
}

async function loadSavedConnections() {
    const container = document.getElementById('savedConnectionsList');

    try {
        const response = await fetch(`${API_BASE}/sites`);
        const data = await response.json();

        if (data.success && data.data.length > 0) {
            container.innerHTML = data.data.map(site => `
                <div class="saved-connection-item" onclick="connectToSavedSite(${site.id})">
                    <h4>${site.site_name}</h4>
                    <p>${site.site_url}</p>
                    <span class="status ${site.is_active ? 'active' : 'inactive'}">
                        ${site.is_active ? 'Active' : 'Inactive'}
                    </span>
                </div>
            `).join('');
        } else {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-inbox"></i>
                    <h3>No Saved Connections</h3>
                    <p>Create a new connection to get started</p>
                </div>
            `;
        }
    } catch (error) {
        container.innerHTML = `
            <div class="empty-state">
                <p class="text-error">Error loading connections</p>
            </div>
        `;
    }
}

async function connectToSavedSite(siteId) {
    try {
        const response = await fetch(`${API_BASE}/sites/${siteId}/connect`, {
            method: 'POST'
        });

        const data = await response.json();

        if (data.success) {
            showNotification('Connected successfully!', 'success');
            switchToDashboard();
        } else {
            showNotification('Connection failed: ' + data.data.message, 'error');
        }
    } catch (error) {
        showNotification('Connection failed: ' + error.message, 'error');
    }
}

// ============================================
// DASHBOARD
// ============================================

function initDashboard() {
    // Navigation
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const view = item.dataset.view;
            switchView(view);
        });
    });

    // Refresh button
    document.getElementById('refreshBtn')?.addEventListener('click', refreshCurrentView);

    // Add site button
    document.getElementById('addSiteBtn')?.addEventListener('click', openAddSiteModal);

    // Modal close
    document.getElementById('closeModal')?.addEventListener('click', closeModal);
    document.getElementById('cancelModal')?.addEventListener('click', closeModal);

    // Site form
    document.getElementById('siteForm')?.addEventListener('submit', handleSiteSave);

    // Logout
    document.querySelector('.btn-logout')?.addEventListener('click', handleLogout);

    // Export/Import
    document.getElementById('exportBtn')?.addEventListener('click', exportConfiguration);
    document.getElementById('importBtn')?.addEventListener('click', () => {
        document.getElementById('importFile').click();
    });
    document.getElementById('importFile')?.addEventListener('change', handleImport);

    // Run health check
    document.getElementById('runHealthCheckBtn')?.addEventListener('click', runHealthCheck);

    // Monitoring settings
    document.getElementById('monitoringSettingsForm')?.addEventListener('submit', saveMonitoringSettings);
}

function switchView(viewName) {
    state.currentView = viewName;

    // Update navigation
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.toggle('active', item.dataset.view === viewName);
    });

    // Update views
    document.querySelectorAll('.view').forEach(view => {
        view.classList.remove('active');
    });
    document.getElementById(`${viewName}View`)?.classList.add('active');

    // Update header
    const titles = {
        overview: { title: 'Overview', subtitle: 'Monitor and manage your WordPress connections' },
        sites: { title: 'Sites', subtitle: 'Manage your WordPress sites' },
        monitoring: { title: 'Health Monitor', subtitle: 'Real-time health monitoring' },
        logs: { title: 'Connection Logs', subtitle: 'View connection history and logs' },
        settings: { title: 'Settings', subtitle: 'Configure monitoring and preferences' }
    };

    const pageInfo = titles[viewName];
    document.getElementById('pageTitle').textContent = pageInfo.title;
    document.getElementById('pageSubtitle').textContent = pageInfo.subtitle;

    // Load view data
    loadViewData(viewName);
}

async function loadViewData(viewName) {
    switch (viewName) {
        case 'overview':
            await loadOverview();
            break;
        case 'sites':
            await loadSites();
            break;
        case 'monitoring':
            await loadMonitoring();
            break;
        case 'logs':
            await loadLogs();
            break;
        case 'settings':
            // Settings don't need loading
            break;
    }
}

async function refreshCurrentView() {
    const btn = document.getElementById('refreshBtn');
    btn.innerHTML = '<i class="fas fa-sync-alt fa-spin"></i>';

    await loadViewData(state.currentView);

    setTimeout(() => {
        btn.innerHTML = '<i class="fas fa-sync-alt"></i>';
    }, 500);
}

// ============================================
// OVERVIEW VIEW
// ============================================

async function loadOverview() {
    try {
        const [sitesRes, healthRes] = await Promise.all([
            fetch(`${API_BASE}/sites`),
            fetch(`${API_BASE}/health/status`)
        ]);

        const sitesData = await sitesRes.json();
        const healthData = await healthRes.json();

        if (sitesData.success) {
            state.sites = sitesData.data;
        }

        if (healthData.success) {
            state.healthStatus = healthData.data;
        }

        updateOverviewStats();
        displaySiteStatus();
    } catch (error) {
        console.error('Error loading overview:', error);
        showNotification('Error loading overview data', 'error');
    }
}

function updateOverviewStats() {
    const totalSites = state.sites.length;
    const healthySites = state.healthStatus.filter(s => s.status === 'healthy').length;
    const downSites = state.healthStatus.filter(s => s.status === 'down').length;

    // Calculate average response time
    const avgResponseTime = state.healthStatus.length > 0
        ? Math.round(state.healthStatus.reduce((sum, s) => sum + (s.avg_response_time_ms || 0), 0) / state.healthStatus.length)
        : 0;

    document.getElementById('totalSites').textContent = totalSites;
    document.getElementById('healthySites').textContent = healthySites;
    document.getElementById('downSites').textContent = downSites;
    document.getElementById('avgResponseTime').textContent = avgResponseTime + 'ms';
}

function displaySiteStatus() {
    const container = document.getElementById('siteStatusList');

    if (state.healthStatus.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-server"></i>
                <h3>No Sites Yet</h3>
                <p>Add your first WordPress site to get started</p>
                <button class="btn btn-primary" onclick="openAddSiteModal()">
                    <i class="fas fa-plus"></i> Add Site
                </button>
            </div>
        `;
        return;
    }

    container.innerHTML = state.healthStatus.map(site => `
        <div class="site-item">
            <div class="site-info">
                <div class="site-status-indicator ${site.status}"></div>
                <div class="site-details">
                    <h4>${site.site_name}</h4>
                    <p>${site.site_url}</p>
                </div>
            </div>
            <div class="site-stats">
                <div class="stat-item">
                    <span class="value">${site.uptime_percentage.toFixed(1)}%</span>
                    <span class="label">Uptime</span>
                </div>
                <div class="stat-item">
                    <span class="value">${Math.round(site.avg_response_time_ms)}ms</span>
                    <span class="label">Avg Time</span>
                </div>
            </div>
            <div class="site-actions">
                <button class="icon-btn" onclick="testSiteConnection(${site.site_id})" title="Test Connection">
                    <i class="fas fa-plug"></i>
                </button>
                <button class="icon-btn" onclick="viewSiteDetails(${site.site_id})" title="View Details">
                    <i class="fas fa-eye"></i>
                </button>
            </div>
        </div>
    `).join('');
}

// ============================================
// SITES VIEW
// ============================================

async function loadSites() {
    try {
        const [sitesRes, healthRes] = await Promise.all([
            fetch(`${API_BASE}/sites`),
            fetch(`${API_BASE}/health/status`)
        ]);

        const sitesData = await sitesRes.json();
        const healthData = await healthRes.json();

        if (sitesData.success) {
            state.sites = sitesData.data;
        }

        if (healthData.success) {
            state.healthStatus = healthData.data;
        }

        displaySitesGrid();
    } catch (error) {
        console.error('Error loading sites:', error);
    }
}

function displaySitesGrid() {
    const container = document.getElementById('sitesListView');

    if (state.sites.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-server"></i>
                <h3>No Sites Yet</h3>
                <p>Add your first WordPress site to get started</p>
                <button class="btn btn-primary" onclick="openAddSiteModal()">
                    <i class="fas fa-plus"></i> Add Site
                </button>
            </div>
        `;
        return;
    }

    container.innerHTML = state.sites.map(site => {
        const health = state.healthStatus.find(h => h.site_id === site.id) || {};

        return `
            <div class="site-card">
                <div class="site-card-header">
                    <div class="site-card-title">
                        <h3>${site.site_name}</h3>
                        <p>${site.site_url}</p>
                    </div>
                    <span class="status-badge ${health.status || 'unknown'}">
                        <i class="fas fa-circle"></i>
                        ${(health.status || 'unknown').toUpperCase()}
                    </span>
                </div>
                <div class="site-card-stats">
                    <div class="card-stat">
                        <span class="value">${(health.uptime_percentage || 0).toFixed(1)}%</span>
                        <span class="label">Uptime</span>
                    </div>
                    <div class="card-stat">
                        <span class="value">${Math.round(health.avg_response_time_ms || 0)}ms</span>
                        <span class="label">Avg Response</span>
                    </div>
                </div>
                <div class="site-card-actions">
                    <button class="btn btn-secondary" onclick="editSite(${site.id})">
                        <i class="fas fa-edit"></i> Edit
                    </button>
                    <button class="btn btn-primary" onclick="testSiteConnection(${site.id})">
                        <i class="fas fa-plug"></i> Test
                    </button>
                    <button class="btn btn-secondary" onclick="deleteSite(${site.id})">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

// ============================================
// MONITORING VIEW
// ============================================

async function loadMonitoring() {
    try {
        const response = await fetch(`${API_BASE}/health/status`);
        const data = await response.json();

        if (data.success) {
            state.healthStatus = data.data;
            displayHealthStatus();
        }
    } catch (error) {
        console.error('Error loading monitoring data:', error);
    }
}

function displayHealthStatus() {
    const container = document.getElementById('healthStatusList');

    if (state.healthStatus.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-heartbeat"></i>
                <h3>No Monitoring Data</h3>
                <p>Add sites to start monitoring</p>
            </div>
        `;
        return;
    }

    container.innerHTML = `
        <div class="section">
            ${state.healthStatus.map(site => `
                <div class="site-item">
                    <div class="site-info">
                        <div class="site-status-indicator ${site.status}"></div>
                        <div class="site-details">
                            <h4>${site.site_name}</h4>
                            <p>${site.site_url}</p>
                            <p class="text-muted" style="font-size: 12px;">
                                Last checked: ${site.last_checked ? new Date(site.last_checked).toLocaleString() : 'Never'}
                            </p>
                        </div>
                    </div>
                    <div class="site-stats">
                        <div class="stat-item">
                            <span class="value">${site.total_checks || 0}</span>
                            <span class="label">Total Checks</span>
                        </div>
                        <div class="stat-item">
                            <span class="value">${site.successful_checks || 0}</span>
                            <span class="label">Successful</span>
                        </div>
                        <div class="stat-item">
                            <span class="value">${site.failed_checks || 0}</span>
                            <span class="label">Failed</span>
                        </div>
                        <div class="stat-item">
                            <span class="value">${site.uptime_percentage.toFixed(1)}%</span>
                            <span class="label">Uptime</span>
                        </div>
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

async function runHealthCheck() {
    const btn = document.getElementById('runHealthCheckBtn');
    const originalText = btn.innerHTML;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Checking...';
    btn.disabled = true;

    try {
        const response = await fetch(`${API_BASE}/health/check`, {
            method: 'POST'
        });

        const data = await response.json();

        if (data.success) {
            showNotification('Health check completed', 'success');
            await loadMonitoring();
        } else {
            showNotification('Health check failed', 'error');
        }
    } catch (error) {
        showNotification('Error running health check', 'error');
    } finally {
        btn.innerHTML = originalText;
        btn.disabled = false;
    }
}

// ============================================
// LOGS VIEW
// ============================================

async function loadLogs() {
    try {
        const response = await fetch(`${API_BASE}/health/logs?limit=100`);
        const data = await response.json();

        if (data.success) {
            state.logs = data.data;
            displayLogs();
        }
    } catch (error) {
        console.error('Error loading logs:', error);
    }
}

function displayLogs() {
    const tbody = document.getElementById('logsTableBody');

    if (state.logs.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" style="text-align: center; padding: 40px;">
                    <div class="empty-state">
                        <i class="fas fa-list"></i>
                        <p>No logs available</p>
                    </div>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = state.logs.map(log => `
        <tr>
            <td>${new Date(log.checked_at).toLocaleString()}</td>
            <td>
                <strong>${log.site_name}</strong><br>
                <small class="text-muted">${log.site_url}</small>
            </td>
            <td>
                <span class="log-status ${log.status}">${log.status.toUpperCase()}</span>
            </td>
            <td>${log.response_time_ms ? log.response_time_ms + 'ms' : '-'}</td>
            <td>${log.error_message || '-'}</td>
        </tr>
    `).join('');
}

// ============================================
// SITE MANAGEMENT
// ============================================

function openAddSiteModal() {
    document.getElementById('modalTitle').textContent = 'Add New Site';
    document.getElementById('editSiteId').value = '';
    document.getElementById('siteForm').reset();
    updateAuthFields('basic', 'modalAuthFields');
    document.getElementById('siteModal').classList.add('active');
}

function closeModal() {
    document.getElementById('siteModal').classList.remove('active');
}

async function editSite(siteId) {
    try {
        const response = await fetch(`${API_BASE}/sites/${siteId}`);
        const data = await response.json();

        if (data.success) {
            const site = data.data;

            document.getElementById('modalTitle').textContent = 'Edit Site';
            document.getElementById('editSiteId').value = site.id;
            document.getElementById('modalSiteName').value = site.site_name;
            document.getElementById('modalSiteUrl').value = site.site_url;
            document.getElementById('modalAuthType').value = site.auth_type;
            document.getElementById('modalApiEndpoint').value = site.api_endpoint || '';
            document.getElementById('modalTimeout').value = site.timeout_seconds;
            document.getElementById('modalRetries').value = site.max_retries;

            updateAuthFields(site.auth_type, 'modalAuthFields');

            // Note: We don't populate auth credentials for security
            document.getElementById('siteModal').classList.add('active');
        }
    } catch (error) {
        showNotification('Error loading site details', 'error');
    }
}

async function handleSiteSave(e) {
    e.preventDefault();

    const siteId = document.getElementById('editSiteId').value;
    const isEdit = !!siteId;

    const siteData = {
        site_name: document.getElementById('modalSiteName').value,
        site_url: document.getElementById('modalSiteUrl').value,
        auth_type: document.getElementById('modalAuthType').value,
        auth_credentials: getAuthCredentials('modalAuthFields', document.getElementById('modalAuthType').value),
        api_endpoint: document.getElementById('modalApiEndpoint').value,
        timeout_seconds: parseInt(document.getElementById('modalTimeout').value),
        max_retries: parseInt(document.getElementById('modalRetries').value)
    };

    try {
        const url = isEdit ? `${API_BASE}/sites/${siteId}` : `${API_BASE}/sites`;
        const method = isEdit ? 'PUT' : 'POST';

        const response = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(siteData)
        });

        const data = await response.json();

        if (data.success) {
            showNotification(isEdit ? 'Site updated successfully' : 'Site added successfully', 'success');
            closeModal();
            refreshCurrentView();
        } else {
            showNotification('Error: ' + data.error, 'error');
        }
    } catch (error) {
        showNotification('Error saving site', 'error');
    }
}

async function deleteSite(siteId) {
    if (!confirm('Are you sure you want to delete this site?')) {
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/sites/${siteId}`, {
            method: 'DELETE'
        });

        const data = await response.json();

        if (data.success) {
            showNotification('Site deleted successfully', 'success');
            refreshCurrentView();
        } else {
            showNotification('Error deleting site', 'error');
        }
    } catch (error) {
        showNotification('Error deleting site', 'error');
    }
}

async function testSiteConnection(siteId) {
    showNotification('Testing connection...', 'info');

    try {
        const response = await fetch(`${API_BASE}/sites/${siteId}/test`, {
            method: 'POST'
        });

        const data = await response.json();

        if (data.success && data.data.success) {
            showNotification(`Connection successful! Response time: ${data.data.response_time_ms}ms`, 'success');
        } else {
            showNotification('Connection failed: ' + (data.data?.message || 'Unknown error'), 'error');
        }

        refreshCurrentView();
    } catch (error) {
        showNotification('Error testing connection', 'error');
    }
}

function viewSiteDetails(siteId) {
    // Switch to sites view and highlight the site
    switchView('sites');
}

// ============================================
// SETTINGS
// ============================================

async function saveMonitoringSettings(e) {
    e.preventDefault();

    const settings = {
        responseTimeWarning: parseInt(document.getElementById('responseWarning').value),
        responseTimeCritical: parseInt(document.getElementById('responseCritical').value)
    };

    try {
        const response = await fetch(`${API_BASE}/health/thresholds`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(settings)
        });

        const data = await response.json();

        if (data.success) {
            showNotification('Settings saved successfully', 'success');
        } else {
            showNotification('Error saving settings', 'error');
        }
    } catch (error) {
        showNotification('Error saving settings', 'error');
    }
}

async function exportConfiguration() {
    try {
        const response = await fetch(`${API_BASE}/export`);
        const data = await response.json();

        if (data.success) {
            const blob = new Blob([JSON.stringify(data.data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `wp-manager-export-${new Date().toISOString().split('T')[0]}.json`;
            a.click();
            URL.revokeObjectURL(url);

            showNotification('Configuration exported successfully', 'success');
        } else {
            showNotification('Error exporting configuration', 'error');
        }
    } catch (error) {
        showNotification('Error exporting configuration', 'error');
    }
}

async function handleImport(e) {
    const file = e.target.files[0];
    if (!file) return;

    try {
        const text = await file.text();
        const data = JSON.parse(text);

        if (!data.sites || !Array.isArray(data.sites)) {
            showNotification('Invalid configuration file', 'error');
            return;
        }

        const response = await fetch(`${API_BASE}/import`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sites: data.sites })
        });

        const result = await response.json();

        if (result.success) {
            showNotification(result.message, 'success');
            refreshCurrentView();
        } else {
            showNotification('Error importing configuration', 'error');
        }
    } catch (error) {
        showNotification('Error reading file', 'error');
    }

    e.target.value = '';
}

// ============================================
// UTILITY FUNCTIONS
// ============================================

function switchToDashboard() {
    state.isLoggedIn = true;
    document.getElementById('loginPage').classList.remove('active');
    document.getElementById('dashboardPage').classList.add('active');

    // Start auto-refresh
    startAutoRefresh();

    // Load initial view
    switchView('overview');
}

function checkLoginStatus() {
    // For now, always show login page
    // In a real app, you'd check for a session/token
    document.getElementById('loginPage').classList.add('active');
}

function handleLogout() {
    if (confirm('Are you sure you want to disconnect from all sites?')) {
        state.isLoggedIn = false;
        stopAutoRefresh();

        document.getElementById('dashboardPage').classList.remove('active');
        document.getElementById('loginPage').classList.add('active');

        switchTab('saved');
        loadSavedConnections();
    }
}

function startAutoRefresh() {
    // Refresh every 30 seconds
    state.refreshInterval = setInterval(() => {
        if (state.currentView !== 'settings') {
            loadViewData(state.currentView);
        }
    }, 30000);
}

function stopAutoRefresh() {
    if (state.refreshInterval) {
        clearInterval(state.refreshInterval);
        state.refreshInterval = null;
    }
}

function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 16px 24px;
        background: ${type === 'success' ? 'var(--success-color)' : type === 'error' ? 'var(--error-color)' : 'var(--primary-orange)'};
        color: white;
        border-radius: 8px;
        box-shadow: var(--shadow-lg);
        z-index: 10000;
        animation: slideIn 0.3s ease;
        max-width: 400px;
    `;

    notification.innerHTML = `
        <div style="display: flex; align-items: center; gap: 12px;">
            <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
            <span>${message}</span>
        </div>
    `;

    document.body.appendChild(notification);

    // Remove after 3 seconds
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => {
            document.body.removeChild(notification);
        }, 300);
    }, 3000);
}

// Add CSS animations
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(400px);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }

    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(400px);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);
