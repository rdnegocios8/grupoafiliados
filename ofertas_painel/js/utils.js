// utils.js - Funções utilitárias gerais

// Configuração global
const API_BASE_URL = 'http://localhost:3000/api';
const APP_CONFIG = {
    version: '1.0.0',
    name: 'Ofertas Bot',
    author: 'Sistema Automático'
};

// Armazenamento local com encriptação básica
const Storage = {
    set(key, value) {
        try {
            const encrypted = btoa(JSON.stringify(value));
            localStorage.setItem(key, encrypted);
            return true;
        } catch (error) {
            console.error('Erro ao salvar no storage:', error);
            return false;
        }
    },
    
    get(key, defaultValue = null) {
        try {
            const encrypted = localStorage.getItem(key);
            if (!encrypted) return defaultValue;
            
            const decrypted = JSON.parse(atob(encrypted));
            return decrypted;
        } catch (error) {
            console.error('Erro ao ler do storage:', error);
            return defaultValue;
        }
    },
    
    remove(key) {
        localStorage.removeItem(key);
    },
    
    clear() {
        localStorage.clear();
    }
};

// Formatação de dados
const Formatter = {
    formatCurrency(value) {
        return new Intl.NumberFormat('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        }).format(value);
    },
    
    formatDate(date, format = 'short') {
        const d = new Date(date);
        
        if (format === 'short') {
            return d.toLocaleDateString('pt-BR');
        } else if (format === 'long') {
            return d.toLocaleString('pt-BR');
        } else if (format === 'time') {
            return d.toLocaleTimeString('pt-BR');
        }
        
        return d.toISOString();
    },
    
    formatNumber(num, decimals = 2) {
        return new Intl.NumberFormat('pt-BR', {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
        }).format(num);
    },
    
    truncateText(text, maxLength = 100) {
        if (text.length <= maxLength) return text;
        return text.substring(0, maxLength) + '...';
    }
};

// Validações
const Validator = {
    isEmail(email) {
        const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return re.test(email);
    },
    
    isURL(url) {
        try {
            new URL(url);
            return true;
        } catch {
            return false;
        }
    },
    
    isPhone(phone) {
        const re = /^(\+55)?\s?(\(?\d{2}\)?)?\s?(\d{4,5})-?(\d{4})$/;
        return re.test(phone);
    },
    
    isEmpty(value) {
        return value === null || value === undefined || value.toString().trim() === '';
    },
    
    isNumber(value) {
        return !isNaN(parseFloat(value)) && isFinite(value);
    }
};

// Manipulação de arrays e objetos
const DataHelper = {
    sortBy(array, key, direction = 'asc') {
        return [...array].sort((a, b) => {
            let aVal = a[key];
            let bVal = b[key];
            
            if (typeof aVal === 'string') aVal = aVal.toLowerCase();
            if (typeof bVal === 'string') bVal = bVal.toLowerCase();
            
            if (direction === 'asc') {
                return aVal > bVal ? 1 : aVal < bVal ? -1 : 0;
            } else {
                return aVal < bVal ? 1 : aVal > bVal ? -1 : 0;
            }
        });
    },
    
    filterBy(array, filters) {
        return array.filter(item => {
            return Object.entries(filters).every(([key, value]) => {
                if (Array.isArray(value)) {
                    return value.includes(item[key]);
                }
                return item[key] === value;
            });
        });
    },
    
    groupBy(array, key) {
        return array.reduce((groups, item) => {
            const groupKey = item[key];
            if (!groups[groupKey]) {
                groups[groupKey] = [];
            }
            groups[groupKey].push(item);
            return groups;
        }, {});
    },
    
    uniqueBy(array, key) {
        const seen = new Set();
        return array.filter(item => {
            const value = item[key];
            if (seen.has(value)) {
                return false;
            }
            seen.add(value);
            return true;
        });
    },
    
    chunk(array, size) {
        const chunks = [];
        for (let i = 0; i < array.length; i += size) {
            chunks.push(array.slice(i, i + size));
        }
        return chunks;
    }
};

// Requisições HTTP
const Http = {
    async get(url, options = {}) {
        return this.request('GET', url, null, options);
    },
    
    async post(url, data, options = {}) {
        return this.request('POST', url, data, options);
    },
    
    async put(url, data, options = {}) {
        return this.request('PUT', url, data, options);
    },
    
    async delete(url, options = {}) {
        return this.request('DELETE', url, null, options);
    },
    
    async request(method, url, data = null, options = {}) {
        const config = {
            method,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        };
        
        if (data && method !== 'GET') {
            config.body = JSON.stringify(data);
        }
        
        try {
            const response = await fetch(url, config);
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            
            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                return await response.json();
            }
            
            return await response.text();
            
        } catch (error) {
            console.error('Erro na requisição:', error);
            throw error;
        }
    }
};

// Manipulação de DOM
const DOM = {
    createElement(tag, attributes = {}, children = []) {
        const element = document.createElement(tag);
        
        // Atributos
        Object.entries(attributes).forEach(([key, value]) => {
            if (key === 'className') {
                element.className = value;
            } else if (key === 'style' && typeof value === 'object') {
                Object.assign(element.style, value);
            } else if (key.startsWith('data-')) {
                element.setAttribute(key, value);
            } else {
                element[key] = value;
            }
        });
        
        // Filhos
        if (typeof children === 'string') {
            element.innerHTML = children;
        } else if (Array.isArray(children)) {
            children.forEach(child => {
                if (typeof child === 'string') {
                    element.appendChild(document.createTextNode(child));
                } else if (child instanceof HTMLElement) {
                    element.appendChild(child);
                }
            });
        }
        
        return element;
    },
    
    removeElement(selector) {
        const element = document.querySelector(selector);
        if (element && element.parentNode) {
            element.parentNode.removeChild(element);
        }
    },
    
    showElement(selector) {
        const element = document.querySelector(selector);
        if (element) {
            element.style.display = '';
        }
    },
    
    hideElement(selector) {
        const element = document.querySelector(selector);
        if (element) {
            element.style.display = 'none';
        }
    },
    
    toggleElement(selector) {
        const element = document.querySelector(selector);
        if (element) {
            element.style.display = element.style.display === 'none' ? '' : 'none';
        }
    },
    
    addClass(selector, className) {
        const element = document.querySelector(selector);
        if (element) {
            element.classList.add(className);
        }
    },
    
    removeClass(selector, className) {
        const element = document.querySelector(selector);
        if (element) {
            element.classList.remove(className);
        }
    },
    
    toggleClass(selector, className) {
        const element = document.querySelector(selector);
        if (element) {
            element.classList.toggle(className);
        }
    }
};

// Notificações
const Notifications = {
    show(message, type = 'info', duration = 3000) {
        // Verificar permissão
        if (!('Notification' in window)) {
            this.showFallback(message, type);
            return;
        }
        
        if (Notification.permission === 'granted') {
            this.showNative(message, type);
        } else if (Notification.permission !== 'denied') {
            Notification.requestPermission().then(permission => {
                if (permission === 'granted') {
                    this.showNative(message, type);
                } else {
                    this.showFallback(message, type);
                }
            });
        } else {
            this.showFallback(message, type);
        }
    },
    
    showNative(message, type) {
        const icon = {
            info: '/assets/icons/info.png',
            success: '/assets/icons/success.png',
            warning: '/assets/icons/warning.png',
            error: '/assets/icons/error.png'
        }[type];
        
        const notification = new Notification('Ofertas Bot', {
            body: message,
            icon: icon,
            badge: '/assets/icons/badge.png'
        });
        
        notification.onclick = () => {
            window.focus();
            notification.close();
        };
    },
    
    showFallback(message, type) {
        // Usar toast ou alert
        if (typeof showToast === 'function') {
            showToast('Notificação', message, type);
        } else {
            console.log(`[${type.toUpperCase()}] ${message}`);
        }
    }
};

// Exportar para uso global
window.Utils = {
    Storage,
    Formatter,
    Validator,
    DataHelper,
    Http,
    DOM,
    Notifications,
    debounce,
    throttle
};

// Funções de otimização
function debounce(func, wait, immediate = false) {
    let timeout;
    return function executedFunction(...args) {
        const context = this;
        const later = () => {
            timeout = null;
            if (!immediate) func.apply(context, args);
        };
        const callNow = immediate && !timeout;
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
        if (callNow) func.apply(context, args);
    };
}

function throttle(func, limit) {
    let inThrottle;
    return function(...args) {
        const context = this;
        if (!inThrottle) {
            func.apply(context, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
}

// Inicialização
document.addEventListener('DOMContentLoaded', () => {
    // Configurar tema
    const savedTheme = Storage.get('theme', 'dark');
    document.body.classList.toggle('dark-theme', savedTheme === 'dark');
    
    // Configurar idioma
    const language = Storage.get('language', 'pt-BR');
    document.documentElement.lang = language;
    
    // Mostrar versão no console
    console.log(`${APP_CONFIG.name} v${APP_CONFIG.version}`);
});