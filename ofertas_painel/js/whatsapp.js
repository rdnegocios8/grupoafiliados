// whatsapp.js - Gerenciamento completo do WhatsApp

class WhatsAppManager {
    constructor() {
        this.status = {
            connected: false,
            qrCode: null,
            session: null,
            groups: [],
            lastCheck: null
        };
        
        this.config = {
            autoReconnect: true,
            maxReconnectAttempts: 3,
            reconnectDelay: 5000
        };
        
        this.init();
    }
    
    init() {
        this.loadConfig();
        this.setupEventListeners();
        this.checkConnection();
        
        // Iniciar verificação periódica
        setInterval(() => this.checkConnection(), 30000);
    }
    
    loadConfig() {
        const saved = localStorage.getItem('whatsappConfig');
        if (saved) {
            this.config = { ...this.config, ...JSON.parse(saved) };
        }
    }
    
    saveConfig() {
        localStorage.setItem('whatsappConfig', JSON.stringify(this.config));
    }
    
    setupEventListeners() {
        // Eventos dos botões
        document.getElementById('btnGenerateQR')?.addEventListener('click', 
            () => this.generateQRCode());
        
        document.getElementById('btnDisconnect')?.addEventListener('click', 
            () => this.disconnect());
        
        document.getElementById('btnTest')?.addEventListener('click', 
            () => this.sendTestMessage());
        
        document.getElementById('btnRefreshGroups')?.addEventListener('click', 
            () => this.loadGroups());
        
        document.getElementById('btnClearLogs')?.addEventListener('click', 
            () => this.clearLogs());
    }
    
    async checkConnection() {
        try {
            const response = await fetch(`${API_BASE_URL}/whatsapp/status`);
            const data = await response.json();
            
            this.status = { ...this.status, ...data };
            this.updateUI();
            
            // Se desconectado e auto-reconectar habilitado
            if (!this.status.connected && this.config.autoReconnect) {
                this.attemptReconnect();
            }
            
        } catch (error) {
            console.error('Erro ao verificar conexão:', error);
            this.status.connected = false;
            this.updateUI();
        }
    }
    
    async generateQRCode() {
        try {
            showLoading('Gerando QR Code...');
            
            const response = await fetch(`${API_BASE_URL}/whatsapp/qrcode`, {
                method: 'POST'
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.status.qrCode = data.qrCode;
                this.status.connected = false;
                this.updateUI();
                
                showToast('QR Code gerado', 'Escaneie com o WhatsApp', 'success');
                
                // Iniciar verificação de conexão
                this.startQRCheck();
            }
            
        } catch (error) {
            console.error('Erro ao gerar QR Code:', error);
            showToast('Erro', 'Falha ao gerar QR Code', 'error');
        } finally {
            hideLoading();
        }
    }
    
    startQRCheck() {
        let attempts = 0;
        const maxAttempts = 60; // 5 minutos (5 segundos cada)
        
        const checkInterval = setInterval(async () => {
            attempts++;
            
            if (attempts > maxAttempts) {
                clearInterval(checkInterval);
                showToast('Timeout', 'QR Code expirado', 'warning');
                return;
            }
            
            try {
                const response = await fetch(`${API_BASE_URL}/whatsapp/status`);
                const data = await response.json();
                
                if (data.connected) {
                    clearInterval(checkInterval);
                    this.status = { ...this.status, ...data };
                    this.updateUI();
                    showToast('Conectado!', 'WhatsApp conectado com sucesso', 'success');
                    
                    // Carregar grupos automaticamente
                    this.loadGroups();
                }
            } catch (error) {
                console.error('Erro ao verificar conexão:', error);
            }
        }, 5000);
    }
    
    async disconnect() {
        if (!confirm('Tem certeza que deseja desconectar o WhatsApp?')) {
            return;
        }
        
        try {
            showLoading('Desconectando...');
            
            const response = await fetch(`${API_BASE_URL}/whatsapp/disconnect`, {
                method: 'POST'
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.status.connected = false;
                this.status.qrCode = null;
                this.updateUI();
                
                showToast('Desconectado', 'WhatsApp desconectado com sucesso', 'success');
            }
            
        } catch (error) {
            console.error('Erro ao desconectar:', error);
            showToast('Erro', 'Falha ao desconectar', 'error');
        } finally {
            hideLoading();
        }
    }
    
    async sendTestMessage() {
        if (!this.status.connected) {
            showToast('Erro', 'WhatsApp não está conectado', 'error');
            return;
        }
        
        const groupId = prompt('ID do grupo para envio de teste:', this.status.groups[0]?.id);
        
        if (!groupId) {
            return;
        }
        
        try {
            showLoading('Enviando mensagem de teste...');
            
            const response = await fetch(`${API_BASE_URL}/whatsapp/send-test`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    groupId: groupId,
                    message: '🤖 *Mensagem de Teste do Bot de Ofertas*\n\nEste é um teste de funcionamento do sistema! ✅'
                })
            });
            
            const data = await response.json();
            
            if (data.success) {
                showToast('Sucesso', 'Mensagem de teste enviada', 'success');
                
                // Adicionar ao log
                this.addLog('Mensagem de teste enviada para ' + groupId);
            }
            
        } catch (error) {
            console.error('Erro ao enviar mensagem:', error);
            showToast('Erro', 'Falha ao enviar mensagem', 'error');
        } finally {
            hideLoading();
        }
    }
    
    async loadGroups() {
        if (!this.status.connected) {
            showToast('Erro', 'WhatsApp não está conectado', 'error');
            return;
        }
        
        try {
            showLoading('Carregando grupos...');
            
            const response = await fetch(`${API_BASE_URL}/whatsapp/groups`);
            const groups = await response.json();
            
            this.status.groups = groups;
            this.renderGroups(groups);
            
            showToast('Grupos carregados', `${groups.length} grupos encontrados`, 'success');
            
        } catch (error) {
            console.error('Erro ao carregar grupos:', error);
            showToast('Erro', 'Falha ao carregar grupos', 'error');
        } finally {
            hideLoading();
        }
    }
    
    renderGroups(groups) {
        const container = document.getElementById('groupsList');
        if (!container) return;
        
        if (groups.length === 0) {
            container.innerHTML = `
                <div class="text-center text-muted py-4">
                    <i class="fas fa-users fa-3x mb-3"></i>
                    <h6>Nenhum grupo encontrado</h6>
                    <p class="small">Conecte o WhatsApp e carregue os grupos</p>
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
                    <h6>${group.name || 'Sem nome'}</h6>
                    <small class="text-muted">${group.id}</small>
                    <div class="group-stats">
                        <small>
                            <i class="fas fa-user-friends me-1"></i>
                            ${group.participantsCount || '?'} membros
                        </small>
                        <small class="ms-3">
                            <i class="fas fa-clock me-1"></i>
                            ${group.isReadOnly ? 'Somente leitura' : 'Ativo'}
                        </small>
                    </div>
                </div>
                <div class="group-actions">
                    <button class="btn btn-sm btn-outline-primary" 
                            onclick="whatsappManager.sendToGroup('${group.id}')"
                            title="Enviar oferta">
                        <i class="fas fa-paper-plane"></i>
                    </button>
                    <button class="btn btn-sm btn-outline-info" 
                            onclick="whatsappManager.viewGroupInfo('${group.id}')"
                            title="Informações">
                        <i class="fas fa-info-circle"></i>
                    </button>
                </div>
            </div>
        `).join('');
    }
    
    async sendToGroup(groupId) {
        if (!this.status.connected) {
            showToast('Erro', 'WhatsApp não está conectado', 'error');
            return;
        }
        
        // Buscar oferta atual ou permitir seleção
        const offer = await this.selectOffer();
        if (!offer) return;
        
        try {
            showLoading('Enviando oferta para o grupo...');
            
            const response = await fetch(`${API_BASE_URL}/whatsapp/send-offer`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    groupId: groupId,
                    offer: offer
                })
            });
            
            const data = await response.json();
            
            if (data.success) {
                showToast('Sucesso', 'Oferta enviada com sucesso', 'success');
                
                // Adicionar ao log
                this.addLog(`Oferta enviada para grupo ${groupId}: ${offer.title}`);
                
                // Atualizar estatísticas
                updateStatistics();
            }
            
        } catch (error) {
            console.error('Erro ao enviar oferta:', error);
            showToast('Erro', 'Falha ao enviar oferta', 'error');
        } finally {
            hideLoading();
        }
    }
    
    async selectOffer() {
        // Carregar ofertas disponíveis
        try {
            const response = await fetch(`${API_BASE_URL}/offers/available`);
            const offers = await response.json();
            
            if (offers.length === 0) {
                showToast('Sem ofertas', 'Nenhuma oferta disponível no momento', 'warning');
                return null;
            }
            
            // Criar modal de seleção
            return await this.showOfferSelectionModal(offers);
            
        } catch (error) {
            console.error('Erro ao carregar ofertas:', error);
            return null;
        }
    }
    
    showOfferSelectionModal(offers) {
        return new Promise((resolve) => {
            const modalHTML = `
                <div class="modal fade" id="offerSelectionModal" tabindex="-1">
                    <div class="modal-dialog modal-lg">
                        <div class="modal-content">
                            <div class="modal-header">
                                <h5 class="modal-title">
                                    <i class="fas fa-gift me-2"></i>Selecionar Oferta
                                </h5>
                                <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                            </div>
                            <div class="modal-body">
                                <div class="row" id="offerSelectionList">
                                    ${offers.map((offer, index) => `
                                        <div class="col-md-6 mb-3">
                                            <div class="offer-select-card" data-offer-index="${index}">
                                                <div class="offer-platform">
                                                    <span class="badge ${getPlatformBadgeClass(offer.platform)}">
                                                        ${offer.platform}
                                                    </span>
                                                </div>
                                                <h6 class="offer-title">${offer.title}</h6>
                                                <div class="offer-price">
                                                    <strong class="text-success">R$ ${offer.price.toFixed(2)}</strong>
                                                    ${offer.original_price ? 
                                                        `<small class="text-muted text-decoration-line-through ms-2">
                                                            R$ ${offer.original_price.toFixed(2)}
                                                        </small>` : ''
                                                    }
                                                </div>
                                                <div class="offer-discount">
                                                    <span class="badge bg-danger">${offer.discount}% OFF</span>
                                                </div>
                                                <button class="btn btn-sm btn-primary w-100 mt-2 select-offer-btn">
                                                    <i class="fas fa-check me-1"></i>Selecionar
                                                </button>
                                            </div>
                                        </div>
                                    `).join('')}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `;
            
            // Adicionar modal ao DOM
            document.body.insertAdjacentHTML('beforeend', modalHTML);
            
            const modal = new bootstrap.Modal(document.getElementById('offerSelectionModal'));
            
            // Configurar event listeners
            document.querySelectorAll('.select-offer-btn').forEach(btn => {
                btn.addEventListener('click', function() {
                    const index = this.closest('.offer-select-card').dataset.offerIndex;
                    modal.hide();
                    resolve(offers[index]);
                    
                    // Remover modal do DOM
                    setTimeout(() => {
                        document.getElementById('offerSelectionModal').remove();
                    }, 300);
                });
            });
            
            modal.show();
            
            // Se fechar sem selecionar
            document.getElementById('offerSelectionModal').addEventListener('hidden.bs.modal', () => {
                setTimeout(() => {
                    if (document.getElementById('offerSelectionModal')) {
                        document.getElementById('offerSelectionModal').remove();
                    }
                    resolve(null);
                }, 300);
            });
        });
    }
    
    async viewGroupInfo(groupId) {
        try {
            const response = await fetch(`${API_BASE_URL}/whatsapp/group/${groupId}`);
            const groupInfo = await response.json();
            
            this.showGroupInfoModal(groupInfo);
            
        } catch (error) {
            console.error('Erro ao carregar informações do grupo:', error);
            showToast('Erro', 'Falha ao carregar informações', 'error');
        }
    }
    
    showGroupInfoModal(groupInfo) {
        const modalHTML = `
            <div class="modal fade" id="groupInfoModal" tabindex="-1">
                <div class="modal-dialog">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title">
                                <i class="fas fa-info-circle me-2"></i>Informações do Grupo
                            </h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            <div class="text-center mb-4">
                                <div class="group-icon-large">
                                    <i class="fas fa-users fa-3x"></i>
                                </div>
                                <h4 class="mt-3">${groupInfo.name || 'Sem nome'}</h4>
                                <small class="text-muted">${groupInfo.id}</small>
                            </div>
                            
                            <div class="group-details-list">
                                <div class="detail-item">
                                    <span class="detail-label">Participantes:</span>
                                    <span class="detail-value">${groupInfo.participantsCount || 'N/A'}</span>
                                </div>
                                <div class="detail-item">
                                    <span class="detail-label">Somente leitura:</span>
                                    <span class="detail-value">
                                        ${groupInfo.isReadOnly ? 'Sim' : 'Não'}
                                    </span>
                                </div>
                                <div class="detail-item">
                                    <span class="detail-label">Anúncios:</span>
                                    <span class="detail-value">
                                        ${groupInfo.isAnnouncement ? 'Sim' : 'Não'}
                                    </span>
                                </div>
                                <div class="detail-item">
                                    <span class="detail-label">Criado em:</span>
                                    <span class="detail-value">
                                        ${groupInfo.createdAt ? new Date(groupInfo.createdAt).toLocaleDateString() : 'N/A'}
                                    </span>
                                </div>
                            </div>
                            
                            <div class="mt-4">
                                <h6>Administradores:</h6>
                                <div class="admin-list">
                                    ${groupInfo.admins ? groupInfo.admins.map(admin => `
                                        <div class="admin-item">
                                            <i class="fas fa-user-shield me-2"></i>
                                            <span>${admin.name || admin.id}</span>
                                        </div>
                                    `).join('') : '<p class="text-muted small">Nenhum administrador encontrado</p>'}
                                </div>
                            </div>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Fechar</button>
                            <button type="button" class="btn btn-primary" 
                                    onclick="whatsappManager.sendToGroup('${groupInfo.id}')">
                                <i class="fas fa-paper-plane me-1"></i>Enviar Oferta
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        const modal = new bootstrap.Modal(document.getElementById('groupInfoModal'));
        modal.show();
        
        // Limpar modal após fechar
        document.getElementById('groupInfoModal').addEventListener('hidden.bs.modal', () => {
            setTimeout(() => {
                document.getElementById('groupInfoModal').remove();
            }, 300);
        });
    }
    
    async clearLogs() {
        if (!confirm('Limpar todos os logs do WhatsApp?')) {
            return;
        }
        
        try {
            const response = await fetch(`${API_BASE_URL}/whatsapp/logs`, {
                method: 'DELETE'
            });
            
            if (response.ok) {
                const container = document.getElementById('whatsappLogs');
                if (container) {
                    container.innerHTML = `
                        <div class="log-entry">
                            <span class="log-time">[${new Date().toLocaleTimeString()}]</span>
                            <span class="log-message">Logs limpos</span>
                        </div>
                    `;
                }
                
                showToast('Logs limpos', 'Todos os logs foram removidos', 'success');
            }
            
        } catch (error) {
            console.error('Erro ao limpar logs:', error);
            showToast('Erro', 'Falha ao limpar logs', 'error');
        }
    }
    
    addLog(message) {
        const container = document.getElementById('whatsappLogs');
        if (!container) return;
        
        const logEntry = document.createElement('div');
        logEntry.className = 'log-entry';
        logEntry.innerHTML = `
            <span class="log-time">[${new Date().toLocaleTimeString()}]</span>
            <span class="log-message">${message}</span>
        `;
        
        container.appendChild(logEntry);
        
        // Manter máximo de 100 logs
        const logs = container.querySelectorAll('.log-entry');
        if (logs.length > 100) {
            logs[0].remove();
        }
        
        // Scroll para o final
        container.scrollTop = container.scrollHeight;
    }
    
    updateUI() {
        // Atualizar status
        const statusElement = document.getElementById('whatsappConnectionStatus');
        if (statusElement) {
            const circle = statusElement.querySelector('.status-circle');
            const text = statusElement.querySelector('span');
            
            if (circle) {
                circle.className = 'status-circle';
                circle.classList.add(
                    this.status.connected ? 'online' : 
                    this.status.qrCode ? 'connecting' : 'offline'
                );
            }
            
            if (text) {
                text.textContent = this.status.connected ? 'Conectado' : 
                                  this.status.qrCode ? 'Aguardando QR Code' : 'Desconectado';
            }
        }
        
        // Atualizar QR Code
        const qrContainer = document.getElementById('qrCodeContainer');
        if (qrContainer) {
            if (this.status.qrCode && !this.status.connected) {
                qrContainer.innerHTML = `
                    <img src="data:image/png;base64,${this.status.qrCode}" 
                         alt="QR Code WhatsApp" 
                         class="img-fluid mb-3">
                    <p class="small text-muted">Escaneie com o WhatsApp</p>
                `;
            } else if (this.status.connected) {
                qrContainer.innerHTML = `
                    <div class="text-success">
                        <i class="fas fa-check-circle fa-3x mb-3"></i>
                        <p>Conectado com sucesso!</p>
                    </div>
                `;
            } else {
                qrContainer.innerHTML = `
                    <div class="text-muted">
                        <i class="fas fa-qrcode fa-3x mb-3"></i>
                        <p>Clique em "Gerar QR Code"</p>
                    </div>
                `;
            }
        }
        
        // Atualizar botões
        const btnGenerate = document.getElementById('btnGenerateQR');
        const btnDisconnect = document.getElementById('btnDisconnect');
        const btnTest = document.getElementById('btnTest');
        
        if (btnGenerate) {
            btnGenerate.disabled = this.status.qrCode !== null && !this.status.connected;
        }
        
        if (btnDisconnect) {
            btnDisconnect.disabled = !this.status.connected;
        }
        
        if (btnTest) {
            btnTest.disabled = !this.status.connected;
        }
        
        // Atualizar badge no sidebar
        const badge = document.querySelector('#whatsappStatus');
        if (badge) {
            badge.className = `badge ${this.status.connected ? 'bg-success' : 'bg-danger'}`;
            badge.textContent = this.status.connected ? 'Online' : 'Offline';
        }
    }
    
    attemptReconnect() {
        if (this.reconnectAttempts >= this.config.maxReconnectAttempts) {
            return;
        }
        
        this.reconnectAttempts++;
        
        setTimeout(() => {
            this.generateQRCode();
        }, this.config.reconnectDelay);
    }
}

// Inicializar WhatsApp Manager quando a página carregar
let whatsappManager;

document.addEventListener('DOMContentLoaded', () => {
    whatsappManager = new WhatsAppManager();
    
    // Expor globalmente para uso em onclick
    window.whatsappManager = whatsappManager;
});

// Funções auxiliares globais
function getPlatformBadgeClass(platform) {
    const classes = {
        'Mercado Livre': 'bg-warning text-dark',
        'Amazon': 'bg-warning',
        'Shopee': 'bg-danger',
        'WhatsApp': 'bg-success'
    };
    return classes[platform] || 'bg-secondary';
}

function showLoading(message = 'Carregando...') {
    // Implementar loading spinner
    const loadingEl = document.getElementById('loadingSpinner');
    if (loadingEl) {
        loadingEl.style.display = 'block';
        loadingEl.querySelector('.loading-message').textContent = message;
    }
}

function hideLoading() {
    const loadingEl = document.getElementById('loadingSpinner');
    if (loadingEl) {
        loadingEl.style.display = 'none';
    }
}

function showToast(title, message, type = 'info') {
    // Usar SweetAlert2 ou implementação própria
    if (typeof Swal !== 'undefined') {
        const Toast = Swal.mixin({
            toast: true,
            position: 'top-end',
            showConfirmButton: false,
            timer: 3000,
            timerProgressBar: true
        });
        
        Toast.fire({
            icon: type,
            title: title,
            text: message
        });
    } else {
        console.log(`${title}: ${message}`);
    }
}

function updateStatistics() {
    // Atualizar contadores na interface
    // Implementar conforme necessário
}