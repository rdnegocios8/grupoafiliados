// scheduler.js - Sistema de agendamento

class SchedulerManager {
    constructor() {
        this.schedules = [];
        this.activeJobs = {};
        this.history = [];
        
        this.init();
    }
    
    async init() {
        await this.loadSchedules();
        this.setupEventListeners();
        this.renderScheduleList();
        
        // Verificar tarefas pendentes a cada minuto
        setInterval(() => this.checkPendingTasks(), 60000);
    }
    
    async loadSchedules() {
        try {
            const response = await fetch(`${API_BASE_URL}/scheduler/schedules`);
            this.schedules = await response.json();
        } catch (error) {
            console.error('Erro ao carregar agendamentos:', error);
            this.schedules = this.getDefaultSchedules();
        }
    }
    
    getDefaultSchedules() {
        return [
            {
                id: 'morning',
                name: 'Envio Matinal',
                enabled: true,
                times: ['10:00'],
                days: [1, 2, 3, 4, 5, 6, 0], // Todos os dias
                platforms: ['mercado_livre', 'amazon', 'shopee'],
                maxOffers: 5,
                sendToAllGroups: true
            },
            {
                id: 'afternoon',
                name: 'Ofertas da Tarde',
                enabled: true,
                times: ['14:00'],
                days: [1, 2, 3, 4, 5, 6, 0],
                platforms: ['mercado_livre', 'shopee'],
                maxOffers: 3,
                sendToAllGroups: true
            },
            {
                id: 'evening',
                name: 'Melhores Ofertas',
                enabled: true,
                times: ['18:00', '21:00'],
                days: [1, 2, 3, 4, 5, 6, 0],
                platforms: ['mercado_livre', 'amazon'],
                maxOffers: 8,
                sendToAllGroups: true
            }
        ];
    }
    
    setupEventListeners() {
        // Botão novo agendamento
        document.getElementById('btnNewSchedule')?.addEventListener('click', 
            () => this.showScheduleModal());
        
        // Botão executar agora
        document.getElementById('btnRunNow')?.addEventListener('click', 
            () => this.runNow());
        
        // Filtros
        document.getElementById('filterStatus')?.addEventListener('change', 
            () => this.renderScheduleList());
        document.getElementById('filterPlatform')?.addEventListener('change', 
            () => this.renderScheduleList());
    }
    
    renderScheduleList() {
        const container = document.getElementById('schedulesList');
        if (!container) return;
        
        const filterStatus = document.getElementById('filterStatus')?.value || 'all';
        const filterPlatform = document.getElementById('filterPlatform')?.value || 'all';
        
        // Aplicar filtros
        let filtered = this.schedules;
        
        if (filterStatus !== 'all') {
            filtered = filtered.filter(s => 
                filterStatus === 'active' ? s.enabled : !s.enabled
            );
        }
        
        if (filterPlatform !== 'all') {
            filtered = filtered.filter(s => 
                s.platforms.includes(filterPlatform)
            );
        }
        
        if (filtered.length === 0) {
            container.innerHTML = `
                <div class="text-center text-muted py-5">
                    <i class="fas fa-calendar-alt fa-3x mb-3"></i>
                    <h5>Nenhum agendamento encontrado</h5>
                    <p class="small">Crie seu primeiro agendamento</p>
                </div>
            `;
            return;
        }
        
        container.innerHTML = filtered.map(schedule => `
            <div class="schedule-card" data-schedule-id="${schedule.id}">
                <div class="schedule-header">
                    <div class="schedule-title">
                        <h6>${schedule.name}</h6>
                        <div class="schedule-badges">
                            <span class="badge ${schedule.enabled ? 'bg-success' : 'bg-secondary'}">
                                ${schedule.enabled ? 'Ativo' : 'Inativo'}
                            </span>
                            <span class="badge bg-info">
                                ${schedule.platforms.length} plataformas
                            </span>
                        </div>
                    </div>
                    <div class="schedule-actions">
                        <button class="btn btn-sm ${schedule.enabled ? 'btn-warning' : 'btn-success'}" 
                                onclick="schedulerManager.toggleSchedule('${schedule.id}')">
                            <i class="fas fa-power-off"></i>
                        </button>
                        <button class="btn btn-sm btn-primary" 
                                onclick="schedulerManager.editSchedule('${schedule.id}')">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn btn-sm btn-danger" 
                                onclick="schedulerManager.deleteSchedule('${schedule.id}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
                
                <div class="schedule-body">
                    <div class="schedule-times">
                        <strong><i class="fas fa-clock me-1"></i>Horários:</strong>
                        ${schedule.times.map(time => `
                            <span class="badge bg-light text-dark">${time}</span>
                        `).join('')}
                    </div>
                    
                    <div class="schedule-days mt-2">
                        <strong><i class="fas fa-calendar me-1"></i>Dias:</strong>
                        ${this.getDayBadges(schedule.days)}
                    </div>
                    
                    <div class="schedule-platforms mt-2">
                        <strong><i class="fas fa-shopping-cart me-1"></i>Plataformas:</strong>
                        ${schedule.platforms.map(platform => `
                            <span class="badge ${this.getPlatformBadgeClass(platform)}">
                                ${this.getPlatformName(platform)}
                            </span>
                        `).join('')}
                    </div>
                    
                    <div class="schedule-stats mt-2">
                        <small class="text-muted">
                            <i class="fas fa-gift me-1"></i>
                            ${schedule.maxOffers} ofertas por envio
                            <span class="mx-2">•</span>
                            <i class="fas fa-users me-1"></i>
                            ${schedule.sendToAllGroups ? 'Todos grupos' : 'Grupos específicos'}
                        </small>
                    </div>
                </div>
                
                <div class="schedule-footer">
                    <small class="text-muted">
                        <i class="fas fa-history me-1"></i>
                        Próxima execução: ${this.getNextExecution(schedule)}
                    </small>
                </div>
            </div>
        `).join('');
    }
    
    getDayBadges(days) {
        const dayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
        return days.map(day => `
            <span class="badge bg-secondary">${dayNames[day]}</span>
        `).join('');
    }
    
    getPlatformBadgeClass(platform) {
        const classes = {
            'mercado_livre': 'bg-warning text-dark',
            'amazon': 'bg-warning',
            'shopee': 'bg-danger'
        };
        return classes[platform] || 'bg-secondary';
    }
    
    getPlatformName(platform) {
        const names = {
            'mercado_livre': 'Mercado Livre',
            'amazon': 'Amazon',
            'shopee': 'Shopee'
        };
        return names[platform] || platform;
    }
    
    getNextExecution(schedule) {
        if (!schedule.enabled) return 'Desativado';
        
        const now = new Date();
        const today = now.getDay();
        const currentTime = now.getHours() * 60 + now.getMinutes();
        
        // Encontrar próximo horário hoje
        let nextTime = null;
        for (const timeStr of schedule.times) {
            const [hours, minutes] = timeStr.split(':').map(Number);
            const timeInMinutes = hours * 60 + minutes;
            
            if (schedule.days.includes(today) && timeInMinutes > currentTime) {
                nextTime = timeStr;
                break;
            }
        }
        
        if (nextTime) {
            return `Hoje às ${nextTime}`;
        }
        
        // Encontrar próximo dia
        for (let i = 1; i <= 7; i++) {
            const nextDay = (today + i) % 7;
            if (schedule.days.includes(nextDay)) {
                const dayNames = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
                return `${dayNames[nextDay]} às ${schedule.times[0]}`;
            }
        }
        
        return 'Não agendado';
    }
    
    showScheduleModal(scheduleId = null) {
        const schedule = scheduleId ? 
            this.schedules.find(s => s.id === scheduleId) : 
            this.getNewScheduleTemplate();
        
        const modalHTML = `
            <div class="modal fade" id="scheduleModal" tabindex="-1">
                <div class="modal-dialog modal-lg">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title">
                                <i class="fas fa-clock me-2"></i>
                                ${scheduleId ? 'Editar Agendamento' : 'Novo Agendamento'}
                            </h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            <form id="scheduleForm">
                                <input type="hidden" id="scheduleId" value="${schedule.id}">
                                
                                <div class="row">
                                    <div class="col-md-6">
                                        <div class="mb-3">
                                            <label class="form-label">Nome do Agendamento</label>
                                            <input type="text" class="form-control" 
                                                   id="scheduleName" value="${schedule.name}" required>
                                        </div>
                                    </div>
                                    <div class="col-md-6">
                                        <div class="mb-3">
                                            <label class="form-label">Status</label>
                                            <div class="form-check form-switch mt-2">
                                                <input class="form-check-input" type="checkbox" 
                                                       id="scheduleEnabled" ${schedule.enabled ? 'checked' : ''}>
                                                <label class="form-check-label" for="scheduleEnabled">
                                                    ${schedule.enabled ? 'Ativo' : 'Inativo'}
                                                </label>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                
                                <div class="mb-3">
                                    <label class="form-label">Horários de Envio</label>
                                    <div id="timesContainer">
                                        ${schedule.times.map(time => `
                                            <div class="input-group mb-2">
                                                <input type="time" class="form-control" value="${time}">
                                                <button type="button" class="btn btn-outline-danger" 
                                                        onclick="this.closest('.input-group').remove()">
                                                    <i class="fas fa-times"></i>
                                                </button>
                                            </div>
                                        `).join('')}
                                    </div>
                                    <button type="button" class="btn btn-sm btn-outline-primary" 
                                            onclick="addTimeField()">
                                        <i class="fas fa-plus me-1"></i>Adicionar Horário
                                    </button>
                                </div>
                                
                                <div class="mb-3">
                                    <label class="form-label">Dias da Semana</label>
                                    <div class="days-checkbox">
                                        ${['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
                                            .map((day, index) => `
                                            <div class="form-check form-check-inline">
                                                <input class="form-check-input" type="checkbox" 
                                                       id="day${index}" value="${index}"
                                                       ${schedule.days.includes(index) ? 'checked' : ''}>
                                                <label class="form-check-label" for="day${index}">
                                                    ${day}
                                                </label>
                                            </div>
                                        `).join('')}
                                    </div>
                                </div>
                                
                                <div class="mb-3">
                                    <label class="form-label">Plataformas</label>
                                    <div class="platforms-checkbox">
                                        <div class="form-check">
                                            <input class="form-check-input" type="checkbox" 
                                                   id="platformMercadoLivre" value="mercado_livre"
                                                   ${schedule.platforms.includes('mercado_livre') ? 'checked' : ''}>
                                            <label class="form-check-label" for="platformMercadoLivre">
                                                <i class="fab fa-shopify me-1"></i>Mercado Livre
                                            </label>
                                        </div>
                                        <div class="form-check">
                                            <input class="form-check-input" type="checkbox" 
                                                   id="platformAmazon" value="amazon"
                                                   ${schedule.platforms.includes('amazon') ? 'checked' : ''}>
                                            <label class="form-check-label" for="platformAmazon">
                                                <i class="fab fa-amazon me-1"></i>Amazon
                                            </label>
                                        </div>
                                        <div class="form-check">
                                            <input class="form-check-input" type="checkbox" 
                                                   id="platformShopee" value="shopee"
                                                   ${schedule.platforms.includes('shopee') ? 'checked' : ''}>
                                            <label class="form-check-label" for="platformShopee">
                                                <i class="fas fa-shopping-bag me-1"></i>Shopee
                                            </label>
                                        </div>
                                    </div>
                                </div>
                                
                                <div class="row">
                                    <div class="col-md-6">
                                        <div class="mb-3">
                                            <label class="form-label">Máximo de Ofertas</label>
                                            <input type="number" class="form-control" 
                                                   id="maxOffers" value="${schedule.maxOffers}" 
                                                   min="1" max="20" required>
                                        </div>
                                    </div>
                                    <div class="col-md-6">
                                        <div class="mb-3">
                                            <label class="form-label">Grupos</label>
                                            <select class="form-select" id="sendToGroups">
                                                <option value="all" ${schedule.sendToAllGroups ? 'selected' : ''}>
                                                    Todos os grupos
                                                </option>
                                                <option value="specific" ${!schedule.sendToAllGroups ? 'selected' : ''}>
                                                    Grupos específicos
                                                </option>
                                            </select>
                                        </div>
                                    </div>
                                </div>
                            </form>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button>
                            <button type="button" class="btn btn-primary" onclick="saveSchedule()">
                                <i class="fas fa-save me-1"></i>Salvar
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            
            <script>
                function addTimeField() {
                    const container = document.getElementById('timesContainer');
                    const newField = document.createElement('div');
                    newField.className = 'input-group mb-2';
                    newField.innerHTML = \`
                        <input type="time" class="form-control" value="10:00">
                        <button type="button" class="btn btn-outline-danger" 
                                onclick="this.closest('.input-group').remove()">
                            <i class="fas fa-times"></i>
                        </button>
                    \`;
                    container.appendChild(newField);
                }
                
                function saveSchedule() {
                    const form = document.getElementById('scheduleForm');
                    const scheduleId = document.getElementById('scheduleId').value;
                    
                    // Coletar dados
                    const schedule = {
                        id: scheduleId || 'schedule_' + Date.now(),
                        name: document.getElementById('scheduleName').value,
                        enabled: document.getElementById('scheduleEnabled').checked,
                        times: Array.from(document.querySelectorAll('#timesContainer input[type="time"]'))
                                   .map(input => input.value)
                                   .filter(time => time),
                        days: Array.from(document.querySelectorAll('.days-checkbox input:checked'))
                                   .map(input => parseInt(input.value)),
                        platforms: Array.from(document.querySelectorAll('.platforms-checkbox input:checked'))
                                       .map(input => input.value),
                        maxOffers: parseInt(document.getElementById('maxOffers').value),
                        sendToAllGroups: document.getElementById('sendToGroups').value === 'all'
                    };
                    
                    // Validar
                    if (!schedule.name || schedule.times.length === 0 || schedule.days.length === 0 || 
                        schedule.platforms.length === 0) {
                        showToast('Erro', 'Preencha todos os campos obrigatórios', 'error');
                        return;
                    }
                    
                    // Salvar via schedulerManager
                    window.schedulerManager.saveSchedule(schedule);
                    
                    // Fechar modal
                    bootstrap.Modal.getInstance(document.getElementById('scheduleModal')).hide();
                }
            </script>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        const modal = new bootstrap.Modal(document.getElementById('scheduleModal'));
        modal.show();
        
        modal._element.addEventListener('hidden.bs.modal', () => {
            setTimeout(() => {
                if (document.getElementById('scheduleModal')) {
                    document.getElementById('scheduleModal').remove();
                }
            }, 300);
        });
    }
    
    getNewScheduleTemplate() {
        return {
            id: 'schedule_' + Date.now(),
            name: 'Novo Agendamento',
            enabled: true,
            times: ['10:00'],
            days: [1, 2, 3, 4, 5], // Segunda a Sexta
            platforms: ['mercado_livre'],
            maxOffers: 5,
            sendToAllGroups: true
        };
    }
    
    async saveSchedule(schedule) {
        try {
            // Atualizar ou adicionar
            const index = this.schedules.findIndex(s => s.id === schedule.id);
            if (index >= 0) {
                this.schedules[index] = schedule;
            } else {
                this.schedules.push(schedule);
            }
            
            // Salvar no servidor
            const response = await fetch(`${API_BASE_URL}/scheduler/schedules`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ schedules: this.schedules })
            });
            
            if (response.ok) {
                this.renderScheduleList();
                showToast('Sucesso', 'Agendamento salvo!', 'success');
                
                // Atualizar jobs
                this.updateScheduleJobs(schedule);
            }
            
        } catch (error) {
            console.error('Erro ao salvar agendamento:', error);
            showToast('Erro', 'Falha ao salvar agendamento', 'error');
        }
    }
    
    toggleSchedule(scheduleId) {
        const schedule = this.schedules.find(s => s.id === scheduleId);
        if (!schedule) return;
        
        schedule.enabled = !schedule.enabled;
        this.saveSchedule(schedule);
    }
    
    editSchedule(scheduleId) {
        this.showScheduleModal(scheduleId);
    }
    
    async deleteSchedule(scheduleId) {
        if (!confirm('Tem certeza que deseja excluir este agendamento?')) {
            return;
        }
        
        try {
            const response = await fetch(`${API_BASE_URL}/scheduler/schedules/${scheduleId}`, {
                method: 'DELETE'
            });
            
            if (response.ok) {
                this.schedules = this.schedules.filter(s => s.id !== scheduleId);
                this.renderScheduleList();
                showToast('Excluído', 'Agendamento removido', 'success');
            }
            
        } catch (error) {
            console.error('Erro ao excluir agendamento:', error);
            showToast('Erro', 'Falha ao excluir agendamento', 'error');
        }
    }
    
    updateScheduleJobs(schedule) {
        // Implementar lógica de agendamento de jobs
        // Isso seria integrado com o backend Node.js
        console.log('Atualizando jobs para:', schedule);
    }
    
    async runNow() {
        if (!confirm('Executar busca de ofertas agora?')) {
            return;
        }
        
        try {
            showLoading('Buscando ofertas...');
            
            const response = await fetch(`${API_BASE_URL}/offers/run-now`, {
                method: 'POST'
            });
            
            const data = await response.json();
            
            if (data.success) {
                showToast('Sucesso', 'Busca iniciada!', 'success');
                
                // Adicionar ao histórico
                this.addToHistory({
                    type: 'manual',
                    timestamp: new Date(),
                    message: 'Busca manual executada',
                    offersCount: data.offersCount || 0
                });
            }
            
        } catch (error) {
            console.error('Erro ao executar busca:', error);
            showToast('Erro', 'Falha ao executar busca', 'error');
        } finally {
            hideLoading();
        }
    }
    
    async checkPendingTasks() {
        const now = new Date();
        const currentDay = now.getDay();
        const currentTime = now.getHours() * 60 + now.getMinutes();
        
        for (const schedule of this.schedules) {
            if (!schedule.enabled) continue;
            
            // Verificar se é um dia agendado
            if (!schedule.days.includes(currentDay)) continue;
            
            // Verificar horários
            for (const timeStr of schedule.times) {
                const [hours, minutes] = timeStr.split(':').map(Number);
                const scheduleTime = hours * 60 + minutes;
                
                // Se for o horário exato (com tolerância de 1 minuto)
                if (Math.abs(scheduleTime - currentTime) <= 1) {
                    await this.executeSchedule(schedule);
                    break;
                }
            }
        }
    }
    
    async executeSchedule(schedule) {
        console.log('Executando agendamento:', schedule.name);
        
        try {
            const response = await fetch(`${API_BASE_URL}/scheduler/execute`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(schedule)
            });
            
            const data = await response.json();
            
            // Adicionar ao histórico
            this.addToHistory({
                type: 'scheduled',
                scheduleId: schedule.id,
                scheduleName: schedule.name,
                timestamp: new Date(),
                success: data.success,
                message: data.message || 'Executado conforme agendamento',
                offersCount: data.offersCount || 0
            });
            
        } catch (error) {
            console.error('Erro ao executar agendamento:', error);
            
            this.addToHistory({
                type: 'scheduled',
                scheduleId: schedule.id,
                scheduleName: schedule.name,
                timestamp: new Date(),
                success: false,
                message: 'Erro na execução: ' + error.message,
                offersCount: 0
            });
        }
    }
    
    addToHistory(record) {
        this.history.unshift(record);
        
        // Manter máximo de 100 registros
        if (this.history.length > 100) {
            this.history.pop();
        }
        
        // Atualizar UI se estiver na página de histórico
        this.renderHistory();
    }
    
    renderHistory() {
        const container = document.getElementById('schedulerHistory');
        if (!container) return;
        
        if (this.history.length === 0) {
            container.innerHTML = `
                <div class="text-center text-muted py-4">
                    <i class="fas fa-history fa-3x mb-3"></i>
                    <h6>Nenhum histórico</h6>
                    <p class="small">As execuções aparecerão aqui</p>
                </div>
            `;
            return;
        }
        
        container.innerHTML = this.history.map(record => `
            <div class="history-item ${record.success ? 'success' : 'error'}">
                <div class="history-header">
                    <div class="history-type">
                        <i class="fas ${record.type === 'manual' ? 'fa-user' : 'fa-clock'} me-2"></i>
                        ${record.type === 'manual' ? 'Manual' : 'Agendado'}
                    </div>
                    <div class="history-time">
                        ${new Date(record.timestamp).toLocaleString()}
                    </div>
                </div>
                <div class="history-body">
                    <div class="history-message">
                        ${record.scheduleName ? `<strong>${record.scheduleName}</strong> - ` : ''}
                        ${record.message}
                    </div>
                    ${record.offersCount > 0 ? `
                        <div class="history-stats">
                            <span class="badge bg-info">
                                <i class="fas fa-gift me-1"></i>
                                ${record.offersCount} ofertas
                            </span>
                        </div>
                    ` : ''}
                </div>
                <div class="history-status">
                    <span class="badge ${record.success ? 'bg-success' : 'bg-danger'}">
                        ${record.success ? 'Sucesso' : 'Falha'}
                    </span>
                </div>
            </div>
        `).join('');
    }
}

// Inicializar SchedulerManager
let schedulerManager;

document.addEventListener('DOMContentLoaded', () => {
    schedulerManager = new SchedulerManager();
    window.schedulerManager = schedulerManager;
});