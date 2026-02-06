// apis.js - Gerenciamento de APIs de afiliados

class APIManager {
    constructor() {
        this.configs = {
            mercado_livre: null,
            amazon: null,
            shopee: null
        };
        
        this.status = {
            mercado_livre: { connected: false, lastCheck: null, error: null },
            amazon: { connected: false, lastCheck: null, error: null },
            shopee: { connected: false, lastCheck: null, error: null }
        };
        
        this.init();
    }
    
    async init() {
        await this.loadConfigs();
        this.setupEventListeners();
        this.testAllAPIs();
        
        // Testar APIs periodicamente
        setInterval(() => this.testAllAPIs(), 300000); // 5 minutos
    }
    
    async loadConfigs() {
        try {
            const response = await fetch(`${API_BASE_URL}/apis/config`);
            const configs = await response.json();
            
            this.configs = { ...this.configs, ...configs };
            this.fillForms();
            
        } catch (error) {
            console.error('Erro ao carregar configurações:', error);
        }
    }
    
    fillForms() {
        // Mercado Livre
        if (this.configs.mercado_livre) {
            const ml = this.configs.mercado_livre;
            setValue('mlAppId', ml.app_id || '');
            setValue('mlClientSecret', ml.client_secret || '');
            setValue('mlAffiliateId', ml.affiliate_id || '');
            setValue('mlMinDiscount', ml.min_discount || 30);
            setValue('mlMaxPrice', ml.max_price || 500);
            
            // Preencir categorias selecionadas
            if (ml.categories && Array.isArray(ml.categories)) {
                const select = document.getElementById('mlCategories');
                if (select) {
                    Array.from(select.options).forEach(option => {
                        option.selected = ml.categories.includes(option.value);
                    });
                }
            }
        }
        
        // Amazon
        if (this.configs.amazon) {
            const amazon = this.configs.amazon;
            setValue('amazonTag', amazon.affiliate_tag || '');
            setValue('amazonAccessKey', amazon.access_key || '');
            setValue('amazonSecretKey', amazon.secret_key || '');
            setValue('amazonCountry', amazon.country || 'br');
            setValue('amazonMinDiscount', amazon.min_discount || 40);
            setChecked('amazonEnabled', amazon.enabled || false);
        }
        
        // Shopee
        if (this.configs.shopee) {
            const shopee = this.configs.shopee;
            setValue('shopeePid', shopee.affiliate_pid || '');
            setValue('shopeePartnerId', shopee.partner_id || '');
            setValue('shopeeShopId', shopee.shop_id || '');
            setValue('shopeeMinDiscount', shopee.min_discount || 50);
            setChecked('shopeeEnabled', shopee.enabled || false);
        }
    }
    
    setupEventListeners() {
        // Botões de teste
        document.getElementById('btnTestMercadoLivre')?.addEventListener('click', 
            () => this.testMercadoLivre());
        
        document.getElementById('btnTestAmazon')?.addEventListener('click', 
            () => this.testAmazon());
        
        document.getElementById('btnTestShopee')?.addEventListener('click', 
            () => this.testShopee());
        
        // Botão salvar tudo
        document.getElementById('btnSaveAllAPIs')?.addEventListener('click', 
            () => this.saveAllConfigs());
        
        // Botão carregar
        document.getElementById('btnLoadAPIConfig')?.addEventListener('click', 
            () => this.loadConfigs());
        
        // Auto-save em alterações
        document.querySelectorAll('#apisPage input, #apisPage select').forEach(element => {
            element.addEventListener('change', () => {
                this.debouncedSave();
            });
        });
    }
    
    async testMercadoLivre() {
        const config = this.getMercadoLivreConfig();
        
        if (!config.app_id || !config.client_secret) {
            showToast('Erro', 'Preencha App ID e Client Secret', 'error');
            return;
        }
        
        try {
            showLoading('Testando Mercado Livre...');
            
            const response = await fetch(`${API_BASE_URL}/apis/test/mercado-livre`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(config)
            });
            
            const data = await response.json();
            
            this.status.mercado_livre = {
                connected: data.success,
                lastCheck: new Date(),
                error: data.error
            };
            
            this.updateStatusUI('mercado_livre', data);
            
            if (data.success) {
                showToast('Sucesso', 'Mercado Livre conectado!', 'success');
                // Testar busca de ofertas
                this.testMercadoLivreOffers(config);
            }
            
        } catch (error) {
            this.status.mercado_livre = {
                connected: false,
                lastCheck: new Date(),
                error: error.message
            };
            
            showToast('Erro', 'Falha na conexão: ' + error.message, 'error');
        } finally {
            hideLoading();
        }
    }
    
    async testMercadoLivreOffers(config) {
        try {
            const response = await fetch(`${API_BASE_URL}/apis/test/mercado-livre/offers`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(config)
            });
            
            const data = await response.json();
            
            if (data.success && data.offers && data.offers.length > 0) {
                showToast('Ofertas', `${data.offers.length} ofertas encontradas`, 'info');
            }
            
        } catch (error) {
            console.error('Erro ao testar ofertas:', error);
        }
    }
    
    async testAmazon() {
        const config = this.getAmazonConfig();
        
        if (!config.affiliate_tag) {
            showToast('Aviso', 'Configure pelo menos a Tag de Afiliado', 'warning');
            return;
        }
        
        try {
            showLoading('Testando Amazon...');
            
            // Teste básico de configuração
            const response = await fetch(`${API_BASE_URL}/apis/test/amazon`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(config)
            });
            
            const data = await response.json();
            
            this.status.amazon = {
                connected: data.success,
                lastCheck: new Date(),
                error: data.error
            };
            
            this.updateStatusUI('amazon', data);
            
            if (data.success) {
                showToast('Sucesso', 'Amazon configurado!', 'success');
            } else {
                showToast('Aviso', data.message || 'Configuração básica OK', 'warning');
            }
            
        } catch (error) {
            this.status.amazon = {
                connected: false,
                lastCheck: new Date(),
                error: error.message
            };
            
            showToast('Erro', 'Falha na configuração: ' + error.message, 'error');
        } finally {
            hideLoading();
        }
    }
    
    async testShopee() {
        const config = this.getShopeeConfig();
        
        if (!config.affiliate_pid) {
            showToast('Aviso', 'Configure pelo menos o PID de Afiliado', 'warning');
            return;
        }
        
        try {
            showLoading('Testando Shopee...');
            
            const response = await fetch(`${API_BASE_URL}/apis/test/shopee`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(config)
            });
            
            const data = await response.json();
            
            this.status.shopee = {
                connected: data.success,
                lastCheck: new Date(),
                error: data.error
            };
            
            this.updateStatusUI('shopee', data);
            
            if (data.success) {
                showToast('Sucesso', 'Shopee configurado!', 'success');
            } else {
                showToast('Aviso', data.message || 'Configuração básica OK', 'warning');
            }
            
        } catch (error) {
            this.status.shopee = {
                connected: false,
                lastCheck: new Date(),
                error: error.message
            };
            
            showToast('Erro', 'Falha na configuração: ' + error.message, 'error');
        } finally {
            hideLoading();
        }
    }
    
    async testAllAPIs() {
        console.log('Testando todas as APIs...');
        
        const promises = [];
        
        if (this.configs.mercado_livre?.app_id) {
            promises.push(this.testMercadoLivre());
        }
        
        if (this.configs.amazon?.affiliate_tag) {
            promises.push(this.testAmazon());
        }
        
        if (this.configs.shopee?.affiliate_pid) {
            promises.push(this.testShopee());
        }
        
        if (promises.length > 0) {
            await Promise.allSettled(promises);
        }
    }
    
    async saveAllConfigs() {
        const configs = {
            mercado_livre: this.getMercadoLivreConfig(),
            amazon: this.getAmazonConfig(),
            shopee: this.getShopeeConfig()
        };
        
        try {
            showLoading('Salvando configurações...');
            
            const response = await fetch(`${API_BASE_URL}/apis/config`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(configs)
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.configs = configs;
                showToast('Sucesso', 'Configurações salvas!', 'success');
                
                // Testar APIs após salvar
                setTimeout(() => this.testAllAPIs(), 1000);
            }
            
        } catch (error) {
            showToast('Erro', 'Falha ao salvar: ' + error.message, 'error');
        } finally {
            hideLoading();
        }
    }
    
    getMercadoLivreConfig() {
        const categoriesSelect = document.getElementById('mlCategories');
        const selectedCategories = categoriesSelect ? 
            Array.from(categoriesSelect.selectedOptions).map(opt => opt.value) : 
            ['MLB1430', 'MLB1403', 'MLB5726'];
        
        return {
            app_id: getValue('mlAppId'),
            client_secret: getValue('mlClientSecret'),
            affiliate_id: getValue('mlAffiliateId'),
            categories: selectedCategories,
            min_discount: parseInt(getValue('mlMinDiscount')) || 30,
            max_price: parseInt(getValue('mlMaxPrice')) || 500
        };
    }
    
    getAmazonConfig() {
        return {
            affiliate_tag: getValue('amazonTag'),
            access_key: getValue('amazonAccessKey'),
            secret_key: getValue('amazonSecretKey'),
            country: getValue('amazonCountry') || 'br',
            min_discount: parseInt(getValue('amazonMinDiscount')) || 40,
            enabled: isChecked('amazonEnabled')
        };
    }
    
    getShopeeConfig() {
        return {
            affiliate_pid: getValue('shopeePid'),
            partner_id: getValue('shopeePartnerId'),
            shop_id: getValue('shopeeShopId'),
            min_discount: parseInt(getValue('shopeeMinDiscount')) || 50,
            enabled: isChecked('shopeeEnabled')
        };
    }
    
    updateStatusUI(platform, data) {
        const statusElement = document.getElementById(`apiStatus${this.capitalize(platform)}`);
        if (!statusElement) return;
        
        const badge = statusElement.querySelector('.badge');
        const lastCheck = statusElement.querySelector('.last-check');
        
        if (badge) {
            if (data.success) {
                badge.className = 'badge bg-success';
                badge.textContent = 'Conectado';
            } else if (data.warning) {
                badge.className = 'badge bg-warning';
                badge.textContent = 'Parcial';
            } else {
                badge.className = 'badge bg-danger';
                badge.textContent = 'Erro';
            }
        }
        
        if (lastCheck) {
            lastCheck.textContent = new Date().toLocaleTimeString();
        }
        
        // Atualizar também no dashboard
        this.updateDashboardStatus(platform, data.success);
    }
    
    updateDashboardStatus(platform, connected) {
        const dashboardElement = document.getElementById(`status${this.capitalize(platform)}`);
        if (!dashboardElement) return;
        
        const badge = dashboardElement.querySelector('.badge');
        const progress = dashboardElement.querySelector('.progress-bar');
        
        if (badge) {
            if (connected) {
                badge.className = 'badge bg-success';
                badge.textContent = 'Conectado';
            } else {
                badge.className = 'badge bg-danger';
                badge.textContent = 'Erro';
            }
        }
        
        if (progress) {
            progress.style.width = connected ? '100%' : '20%';
        }
    }
    
    capitalize(str) {
        return str.charAt(0).toUpperCase() + str.slice(1);
    }
    
    debouncedSave = debounce(() => {
        this.saveAllConfigs();
    }, 2000);
}

// Funções auxiliares
function setValue(id, value) {
    const element = document.getElementById(id);
    if (element) element.value = value;
}

function getValue(id) {
    const element = document.getElementById(id);
    return element ? element.value : '';
}

function setChecked(id, checked) {
    const element = document.getElementById(id);
    if (element) element.checked = checked;
}

function isChecked(id) {
    const element = document.getElementById(id);
    return element ? element.checked : false;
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

// Inicializar APIManager
let apiManager;

document.addEventListener('DOMContentLoaded', () => {
    apiManager = new APIManager();
    window.apiManager = apiManager;
});