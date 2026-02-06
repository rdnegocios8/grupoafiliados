// main.js - Funções principais do painel

// Configuração global
const CONFIG = {
    API_URL: 'http://localhost:3000/api', // URL do backend Node.js
    VERSION: '1.0.0',
    APP_NAME: 'Ofertas Bot'
};

// Estado da aplicação
const AppState = {
    loggedIn: false,
    currentPage: 'dashboard',
    whatsappConnected: false,
    apisConfigured: false,
    offers: [],
    groups: [],
    logs: []
};

// Inicializar aplicação
function initApp() {
    checkLogin();
    setupEventListeners();
    loadDashboardData();
    startWebSocket();
}

// Verificar login
function checkLogin() {
    const token = localStorage.getItem('auth_token');
    if (!token) {
        window.location.href = 'index.html';
        return;
    }
    AppState.loggedIn = true;
}

// Configurar event listeners
function setupEventListeners() {
    // Navegação do sidebar
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const page = this.getAttribute('href').substring(1);
            navigateTo(page);
        });
    });
    
    // Toggle sidebar (mobile)
    document.querySelector('.sidebar-toggle')?.addEventListener('click', function() {
        document.querySelector('.sidebar').classList.toggle('active');
    });
    
    // Auto-save forms
    document.querySelectorAll('input, select, textarea').forEach(element => {
        element.addEventListener('change', debounce(saveFormData, 1000));
    });
}

// Navegar entre páginas
function navigateTo(page) {
    // Atualizar menu ativo
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
        if (link.getAttribute('href') === `#${page}`) {
            link.classList.add('active');
        }
    });
    
    // Esconder todas as páginas
    document.querySelectorAll('.page-content').forEach(content => {
        content.classList.remove('active');
    });
    
    // Mostrar página selecionada
    const targetPage = document.getElementById(`${page}Page`);
    if (targetPage) {
        targetPage.classList.add('active');
        AppState.currentPage = page;
        
        // Atualizar título
        document.getElementById('pageTitle').textContent = 
            targetPage.querySelector('.card-header h5')?.textContent || page;
        
        // Carregar dados específicos da página
        loadPageData(page);
    }
}

// Carregar dados do dashboard
function loadDashboardData() {
    // Estatísticas
    updateStatistics();
    
    // Status das plataformas
    checkPlatformStatus();
    
    // Ofertas recentes
    loadRecentOffers();
    
    // Próximas tarefas
    loadScheduledTasks();
}

// Atualizar estatísticas
async function updateStatistics() {
    try {
        const response = await fetch(`${CONFIG.API_URL}/statistics`);
        const data = await response.json();
        
        document.getElementById('totalOffers').textContent = data.totalOffers;
        document.getElementById('messagesSent').textContent = data.messagesSent;
        document.getElementById('activeGroups').textContent = data.activeGroups;
        document.getElementById('errorsToday').textContent = data.errorsToday;
        
    } catch (error) {
        console.error('Erro ao carregar estatísticas:', error);
    }
}

// Verificar status das plataformas
async function checkPlatformStatus() {
    const platforms = ['MercadoLivre', 'Amazon', 'Shopee', 'WhatsApp'];
    
    platforms.forEach(async platform => {
        try {
            const response = await fetch(`${CONFIG.API_URL}/status/${platform.toLowerCase()}`);
            const data = await response.json();
            
            updatePlatformUI(platform, data);
        } catch (error) {
            updatePlatformUI(platform, { status: 'error', message: 'Erro de conexão' });
        }
    });
}

// Atualizar UI da plataforma
function updatePlatformUI(platform, data) {
    const element = document.getElementById(`status${platform}`);
    if (!element) return;
    
    const badge = element.querySelector('.badge');
    const progress = element.querySelector('.progress-bar');
    
    switch(data.status) {
        case 'connected':
            badge.className = 'badge bg-success';
            badge.textContent = 'Conectado';
            progress.style.width = '100%';
            break;
        case 'partial':
            badge.className = 'badge bg-warning';
            badge.textContent = 'Parcial';
            progress.style.width = '60%';
            break;
        case 'configured':
            badge.className = 'badge bg-info';
            badge.textContent = 'Configurado';
            progress.style.width = '40%';
            break;
        case 'error':
            badge.className = 'badge bg-danger';
            badge.textContent = 'Erro';
            progress.style.width = '20%';
            break;
        default:
            badge.className = 'badge bg-secondary';
            badge.textContent = 'Não configurado';
            progress.style.width = '10%';
    }
}

// Carregar ofertas recentes
async function loadRecentOffers() {
    try {
        const response = await fetch(`${CONFIG.API_URL}/offers/recent`);
        const offers = await response.json();
        
        AppState.offers = offers;
        renderOffersTable(offers);
        
    } catch (error) {
        console.error('Erro ao carregar ofertas:', error);
        showToast('Erro', 'Não foi possível carregar as ofertas', 'error');
    }
}

// Renderizar tabela de ofertas
function renderOffersTable(offers) {
    const tbody = document.getElementById('offersTable');
    if (!tbody) return;
    
    if (offers.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" class="text-center text-muted">
                    <i class="fas fa-box-open fa-2x mb-2"></i>
                    <p>Nenhuma oferta encontrada</p>
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = offers.map(offer => `
        <tr>
            <td>
                <span class="badge ${getPlatformBadgeClass(offer.platform)}">
                    ${offer.platform}
                </span>
            </td>
            <td>
                <div class="offer-title">${offer.title}</div>
                <small class="text-muted">${offer.category}</small>
            </td>
            <td>
                <strong class="text-success">R$ ${offer.price.toFixed(2)}</strong>
                ${offer.original_price ? 
                    `<div class="text-decoration-line-through text-muted small">
                        R$ ${offer.original_price.toFixed(2)}
                    </div>` : ''
                }
            </td>
            <td>
                <span class="badge bg-danger">${offer.discount}% OFF</span>
            </td>
            <td>
                <span class="badge ${offer.posted ? 'bg-success' : 'bg-warning'}">
                    ${offer.posted ? 'Enviado' : 'Pendente'}
                </span>
            </td>
            <td>
                <button class="btn btn-sm btn-outline-primary" onclick="viewOffer('${offer.id}')">
                    <i class="fas fa-eye"></i>
                </button>
                <button class="btn btn-sm btn-outline-success" onclick="sendOfferNow('${offer.id}')">
                    <i class="fas fa-paper-plane"></i>
                </button>
            </td>
        </tr>
    `).join('');
}

// Obter classe do badge da plataforma
function getPlatformBadgeClass(platform) {
    const classes = {
        'Mercado Livre': 'bg-warning text-dark',
        'Amazon': 'bg-warning',
        'Shopee': 'bg-danger',
        'WhatsApp': 'bg-success'
    };
    return classes[platform] || 'bg-secondary';
}

// Carregar tarefas agendadas
async function loadScheduledTasks() {
    try {
        const response = await fetch(`${CONFIG.API_URL}/schedule/tasks`);
        const tasks = await response.json();
        
        renderScheduledTasks(tasks);
    } catch (error) {
        console.error('Erro ao carregar tarefas:', error);
    }
}

// Renderizar tarefas agendadas
function renderScheduledTasks(tasks) {
    const container = document.querySelector('.scheduled-tasks');
    if (!container) return;
    
    container.innerHTML = tasks.map(task => `
        <div class="task-item">
            <i class="fas ${task.completed ? 'fa-check-circle text-success' : 'fa-clock text-warning'}"></i>
            <div class="task-details">
                <small>${task.time}</small>
                <p>${task.description}</p>
            </div>
        </div>
    `).join('');
}

// Carregar dados específicos da página
function loadPageData(page) {
    switch(page) {
        case 'whatsapp':
            loadWhatsAppData();
            break;
        case 'apis':
            loadAPIData();
            break;
        case 'ofertas':
            loadOffersData();
            break;
        case 'agendamento':
            loadSchedulerData();
            break;
        case 'grupos':
            loadGroupsData();
            break;
        case 'logs':
            loadLogsData();
            break;
        case 'config':
            loadConfigData();
            break;
    }
}

// WhatsApp: Carregar dados
async function loadWhatsAppData() {
    try {
        const response = await fetch(`${CONFIG.API_URL}/whatsapp/status`);
        const data = await response.json();
        
        updateWhatsAppUI(data);
        loadWhatsAppGroups();
        loadWhatsAppLogs();
        
    } catch (error) {
        console.error('Erro ao carregar dados WhatsApp:', error);
    }
}

// Atualizar UI do WhatsApp
function updateWhatsAppUI(data) {
    const statusElement = document.getElementById('whatsappConnectionStatus');
    const statusCircle = statusElement.querySelector('.status-circle');
    const statusText = statusElement.querySelector('span');
    const qrContainer = document.getElementById('qrCodeContainer');
    
    // Atualizar status
    AppState.whatsappConnected = data.connected;
    
    if (data.connected) {
        statusCircle.className = 'status-circle online';
        statusText.textContent = 'Conectado';
        
        // Habilitar/desabilitar botões
        document.getElementById('btnGenerateQR').disabled = true;
        document.getElementById('btnDisconnect').disabled = false;
        document.getElementById('btnTest').disabled = false;
        
        // Limpar QR Code
        qrContainer.innerHTML = `
            <div class="text-success">
                <i class="fas fa-check-circle fa-3x mb-3"></i>
                <p>Conectado com sucesso!</p>
            </div>
        `;
        
    } else if (data.qrCode) {
        statusCircle.className = 'status-circle connecting';
        statusText.textContent = 'Aguardando QR Code';
        
        // Mostrar QR Code
        qrContainer.innerHTML = `
            <img src="data:image/png;base64,${data.qrCode}" 
                 alt="QR Code WhatsApp" 
                 class="img-fluid mb-3">
            <p class="small text-muted">Escaneie com o WhatsApp</p>
        `;
        
    } else {
        statusCircle.className = 'status-circle offline';
        statusText.textContent = 'Desconectado';
        
        // Limpar QR Code
        qrContainer.innerHTML = `
            <div class="text-muted">
                <i class="fas fa-qrcode fa-3x mb-3"></i>
                <p>Clique em "Gerar QR Code"</p>
            </div>
        `;
    }
    
    // Atualizar badge no sidebar
    const badge = document.querySelector('#whatsappStatus');
    if (badge) {
        badge.className = `badge ${data.connected ? 'bg-success' : 'bg-danger'}`;
        badge.textContent = data.connected ? 'Online' : 'Offline';
    }
}

// Carregar grupos do WhatsApp
async function loadWhatsAppGroups() {
    try {
        const response = await fetch(`${CONFIG.API_URL}/whatsapp/groups`);
        const groups = await response.json();
        
        AppState.groups = groups;
        renderWhatsAppGroups(groups);
        
    } catch (error) {
        console.error('Erro ao carregar grupos:', error);
    }
}

// Renderizar grupos do WhatsApp
function renderWhatsAppGroups(groups) {
    const container = document.getElementById('groupsList');
    if (!container) return;
    
    if (groups.length === 0) {
        container.innerHTML = `
            <div class="text-center text-muted py-4">
                <i class="fas fa-users fa-2x mb-3"></i>
                <p>Nenhum grupo configurado</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = groups.map(group => `
        <div class="group-item">
            <div class="group-icon">
                <i class="fas fa-users"></i>
            </div>
            <div class="group-details">
                <h6>${group.name}</h6>
                <small class="text-muted">${group.id}</small>
            </div>
            <div class="group-actions">
                <button class="btn btn-sm btn-outline-primary" onclick="sendToGroup('${group.id}')">
                    <i class="fas fa-paper-plane"></i>
                </button>
            </div>
        </div>
    `).join('');
}

// Carregar logs do WhatsApp
async function loadWhatsAppLogs() {
    try {
        const response = await fetch(`${CONFIG.API_URL}/whatsapp/logs`);
        const logs = await response.json();
        
        AppState.logs = logs;
        renderWhatsAppLogs(logs);
        
    } catch (error) {
        console.error('Erro ao carregar logs:', error);
    }
}

// Renderizar logs do WhatsApp
function renderWhatsAppLogs(logs) {
    const container = document.getElementById('whatsappLogs');
    if (!container) return;
    
    container.innerHTML = logs.map(log => `
        <div class="log-entry">
            <span class="log-time">[${log.timestamp}]</span>
            <span class="log-message">${log.message}</span>
        </div>
    `).join('');
    
    // Rolar para o final
    container.scrollTop = container.scrollHeight;
}

// APIs: Carregar dados
async function loadAPIData() {
    try {
        const response = await fetch(`${CONFIG.API_URL}/apis/config`);
        const config = await response.json();
        
        // Preencher formulários
        fillAPIConfigForms(config);
        updateAPIStatus(config);
        
    } catch (error) {
        console.error('Erro ao carregar configurações de API:', error);
    }
}

// Preencher formulários de API
function fillAPIConfigForms(config) {
    // Mercado Livre
    if (config.mercado_livre) {
        document.getElementById('mlAppId').value = config.mercado_livre.app_id || '';
        document.getElementById('mlClientSecret').value = config.mercado_livre.client_secret || '';
        document.getElementById('mlAffiliateId').value = config.mercado_livre.affiliate_id || '';
        document.getElementById('mlMinDiscount').value = config.mercado_livre.min_discount || 30;
        document.getElementById('mlMaxPrice').value = config.mercado_livre.max_price || 500;
    }
    
    // Amazon
    if (config.amazon) {
        document.getElementById('amazonTag').value = config.amazon.affiliate_tag || '';
        document.getElementById('amazonAccessKey').value = config.amazon.access_key || '';
        document.getElementById('amazonSecretKey').value = config.amazon.secret_key || '';
        document.getElementById('amazonCountry').value = config.amazon.country || 'br';
        document.getElementById('amazonMinDiscount').value = config.amazon.min_discount || 40;
        document.getElementById('amazonEnabled').checked = config.amazon.enabled || false;
    }
    
    // Shopee
    if (config.shopee) {
        document.getElementById('shopeePid').value = config.shopee.affiliate_pid || '';
        document.getElementById('shopeePartnerId').value = config.shopee.partner_id || '';
        document.getElementById('shopeeShopId').value = config.shopee.shop_id || '';
        document.getElementById('shopeeMinDiscount').value = config.shopee.min_discount || 50;
        document.getElementById('shopeeEnabled').checked = config.shopee.enabled || false;
    }
}

// Atualizar status das APIs
function updateAPIStatus(config) {
    const now = new Date().toLocaleTimeString();
    
    // Mercado Livre
    const mlStatus = document.getElementById('apiStatusMercadoLivre');
    if (config.mercado_livre?.app_id) {
        mlStatus.querySelector('.badge').className = 'badge bg-success';
        mlStatus.querySelector('.badge').textContent = 'Configurado';
        document.getElementById('mlLastCheck').textContent = now;
    }
    
    // Amazon
    const amazonStatus = document.getElementById('apiStatusAmazon');
    if (config.amazon?.affiliate_tag) {
        amazonStatus.querySelector('.badge').className = 'badge bg-success';
        amazonStatus.querySelector('.badge').textContent = 'Configurado';
        document.getElementById('amazonLastCheck').textContent = now;
    }
    
    // Shopee
    const shopeeStatus = document.getElementById('apiStatusShopee');
    if (config.shopee?.affiliate_pid) {
        shopeeStatus.querySelector('.badge').className = 'badge bg-success';
        shopeeStatus.querySelector('.badge').textContent = 'Configurado';
        document.getElementById('shopeeLastCheck').textContent = now;
    }
}

// Iniciar WebSocket para atualizações em tempo real
function startWebSocket() {
    const ws = new WebSocket(`ws://localhost:3000/ws`);
    
    ws.onopen = function() {
        console.log('WebSocket conectado');
    };
    
    ws.onmessage = function(event) {
        const data = JSON.parse(event.data);
        handleWebSocketMessage(data);
    };
    
    ws.onclose = function() {
        console.log('WebSocket desconectado');
        // Tentar reconectar após 5 segundos
        setTimeout(startWebSocket, 5000);
    };
}

// Manipular mensagens WebSocket
function handleWebSocketMessage(data) {
    switch(data.type) {
        case 'whatsapp_status':
            updateWhatsAppUI(data.data);
            break;
        case 'new_offer':
            addNewOffer(data.data);
            break;
        case 'log_update':
            addLogEntry(data.data);
            break;
        case 'group_update':
            updateGroups(data.data);
            break;
    }
}

// Adicionar nova oferta
function addNewOffer(offer) {
    AppState.offers.unshift(offer);
    
    // Se estiver na página de dashboard, atualizar tabela
    if (AppState.currentPage === 'dashboard') {
        renderOffersTable(AppState.offers.slice(0, 10));
    }
    
    // Mostrar notificação
    showToast('Nova Oferta', `${offer.platform}: ${offer.title}`, 'info');
}

// Adicionar entrada de log
function addLogEntry(log) {
    AppState.logs.push(log);
    
    // Se estiver na página de logs, atualizar
    if (AppState.currentPage === 'logs' || AppState.currentPage === 'whatsapp') {
        const container = document.getElementById(`${AppState.currentPage}Logs`);
        if (container) {
            container.innerHTML += `
                <div class="log-entry">
                    <span class="log-time">[${log.timestamp}]</span>
                    <span class="log-message">${log.message}</span>
                </div>
            `;
            container.scrollTop = container.scrollHeight;
        }
    }
}

// Atualizar grupos
function updateGroups(groups) {
    AppState.groups = groups;
    
    // Se estiver na página de grupos, atualizar
    if (AppState.currentPage === 'grupos' || AppState.currentPage === 'whatsapp') {
        renderWhatsAppGroups(groups);
    }
    
    // Atualizar contador no sidebar
    document.getElementById('groupCount').textContent = groups.length;
}

// Funções de utilidade
function showToast(title, message, type = 'info') {
    const toast = document.getElementById('liveToast');
    const toastMessage = document.getElementById('toastMessage');
    
    // Configurar cores
    const colors = {
        info: 'primary',
        success: 'success',
        warning: 'warning',
        error: 'danger'
    };
    
    toast.querySelector('.toast-header').className = `toast-header bg-${colors[type]} text-white`;
    toast.querySelector('strong').textContent = title;
    toastMessage.textContent = message;
    
    // Mostrar toast
    const bsToast = new bootstrap.Toast(toast);
    bsToast.show();
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        showToast('Copiado', 'Texto copiado para a área de transferência', 'success');
    });
}

// Funções de ação
function generateQRCode() {
    fetch(`${CONFIG.API_URL}/whatsapp/qrcode`, { method: 'POST' })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                showToast('QR Code', 'QR Code gerado com sucesso', 'success');
            }
        })
        .catch(error => {
            showToast('Erro', 'Falha ao gerar QR Code', 'error');
        });
}

function disconnectWhatsApp() {
    if (confirm('Tem certeza que deseja desconectar o WhatsApp?')) {
        fetch(`${CONFIG.API_URL}/whatsapp/disconnect`, { method: 'POST' })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    showToast('WhatsApp', 'Desconectado com sucesso', 'success');
                }
            });
    }
}

function sendTestMessage() {
    fetch(`${CONFIG.API_URL}/whatsapp/test`, { method: 'POST' })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                showToast('Teste', 'Mensagem de teste enviada', 'success');
            }
        });
}

function copyGroupLink() {
    const link = document.getElementById('mainGroupLink').value;
    copyToClipboard(link);
}

function addGroup() {
    const link = document.getElementById('groupLink').value;
    if (!link) {
        showToast('Erro', 'Digite o link do grupo', 'error');
        return;
    }
    
    fetch(`${CONFIG.API_URL}/whatsapp/groups`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ link })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            showToast('Sucesso', 'Grupo adicionado', 'success');
            document.getElementById('groupLink').value = '';
            loadWhatsAppGroups();
        }
    });
}

function clearWhatsAppLogs() {
    if (confirm('Limpar todos os logs do WhatsApp?')) {
        fetch(`${CONFIG.API_URL}/whatsapp/logs`, { method: 'DELETE' })
            .then(() => {
                document.getElementById('whatsappLogs').innerHTML = '';
                showToast('Logs', 'Logs limpos com sucesso', 'success');
            });
    }
}

function testMercadoLivre() {
    const config = {
        app_id: document.getElementById('mlAppId').value,
        client_secret: document.getElementById('mlClientSecret').value,
        affiliate_id: document.getElementById('mlAffiliateId').value
    };
    
    fetch(`${CONFIG.API_URL}/apis/test/mercado-livre`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config)
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            showToast('Mercado Livre', 'Conexão testada com sucesso', 'success');
            document.getElementById('apiStatusMercadoLivre').querySelector('.badge')
                .className = 'badge bg-success';
            document.getElementById('apiStatusMercadoLivre').querySelector('.badge')
                .textContent = 'Funcionando';
        } else {
            showToast('Mercado Livre', 'Falha na conexão: ' + data.message, 'error');
        }
    });
}

function testAmazon() {
    showToast('Amazon', 'Teste de conexão iniciado', 'info');
    // Implementar teste da Amazon
}

function testShopee() {
    showToast('Shopee', 'Teste de conexão iniciado', 'info');
    // Implementar teste da Shopee
}

function saveAllAPIs() {
    const config = {
        mercado_livre: {
            app_id: document.getElementById('mlAppId').value,
            client_secret: document.getElementById('mlClientSecret').value,
            affiliate_id: document.getElementById('mlAffiliateId').value,
            min_discount: parseInt(document.getElementById('mlMinDiscount').value),
            max_price: parseInt(document.getElementById('mlMaxPrice').value)
        },
        amazon: {
            affiliate_tag: document.getElementById('amazonTag').value,
            access_key: document.getElementById('amazonAccessKey').value,
            secret_key: document.getElementById('amazonSecretKey').value,
            country: document.getElementById('amazonCountry').value,
            min_discount: parseInt(document.getElementById('amazonMinDiscount').value),
            enabled: document.getElementById('amazonEnabled').checked
        },
        shopee: {
            affiliate_pid: document.getElementById('shopeePid').value,
            partner_id: document.getElementById('shopeePartnerId').value,
            shop_id: document.getElementById('shopeeShopId').value,
            min_discount: parseInt(document.getElementById('shopeeMinDiscount').value),
            enabled: document.getElementById('shopeeEnabled').checked
        }
    };
    
    fetch(`${CONFIG.API_URL}/apis/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config)
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            showToast('APIs', 'Configurações salvas com sucesso', 'success');
            updateAPIStatus(config);
        }
    });
}

function loadAPIConfig() {
    fetch(`${CONFIG.API_URL}/apis/config`)
        .then(response => response.json())
        .then(config => {
            fillAPIConfigForms(config);
            showToast('APIs', 'Configurações carregadas', 'success');
        });
}

function logout() {
    if (confirm('Tem certeza que deseja sair?')) {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('loggedIn');
        window.location.href = 'index.html';
    }
}

function runNow() {
    fetch(`${CONFIG.API_URL}/offers/run-now`, { method: 'POST' })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                showToast('Busca', 'Buscando ofertas...', 'info');
            }
        });
}

function exportData() {
    fetch(`${CONFIG.API_URL}/export`)
        .then(response => response.blob())
        .then(blob => {
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `ofertas-${new Date().toISOString().split('T')[0]}.json`;
            a.click();
            showToast('Exportar', 'Dados exportados com sucesso', 'success');
        });
}

function backupConfig() {
    fetch(`${CONFIG.API_URL}/backup`, { method: 'POST' })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                showToast('Backup', 'Backup criado com sucesso', 'success');
            }
        });
}

function restartBot() {
    if (confirm('Reiniciar o bot? Isso pode desconectar o WhatsApp temporariamente.')) {
        fetch(`${CONFIG.API_URL}/restart`, { method: 'POST' })
            .then(() => {
                showToast('Reiniciar', 'Bot reiniciado', 'success');
            });
    }
}

// Inicializar quando o DOM estiver carregado
document.addEventListener('DOMContentLoaded', initApp);