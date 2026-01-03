class RobustWebSocket {
    constructor(url) {
        this.url = url;
        this.socket = null;
        this.reconnectAttempts = 0;
        this.messageQueue = [];
        this.isAlive = false;
        
        this.connect();
    }
    
    connect() {
        this.socket = new WebSocket(this.url);
        this.setupEventHandlers();
    }
    
    setupEventHandlers() {
        // 1. Обработчик успешного подключения
        this.socket.onopen = () => {
            console.log("✅ WebSocket подключен");
            this.isAlive = true;
            this.flushMessageQueue(); // Отправляем накопившиеся сообщения
        };
        
        // 2. Обработчик входящих сообщений с поддержкой JSON
        this.socket.onmessage = (event) => {
            let data;
            try {
                data = JSON.parse(event.data);
            } catch {
                data = event.data;
            }
            this.handleIncomingMessage(data);
        };
        
        // 3. Обработчик закрытия соединения с переподключением
        this.socket.onclose = (event) => {
            this.isAlive = false;
            console.log(`🔌 Соединение закрыто, код: ${event.code}`);
            
            if (event.code !== 1000) { // Не нормальное закрытие
                this.attemptReconnection();
            }
        };
        
        // 4. Обработчик ошибок с детализацией
        this.socket.onerror = (error) => {
            console.error("❌ WebSocket ошибка:", {
                error: error,
                readyState: this.getStateName(this.socket.readyState),
                url: this.url
            });
        };
    }
    
    // Метод отправки с проверкой состояния соединения
    sendMessage(data) {
        // Проверяем готовность соединения
        if (this.socket.readyState === WebSocket.OPEN) {
            const message = typeof data === 'object' ? JSON.stringify(data) : data;
            this.socket.send(message);
            console.log("📤 Отправлено:", data);
            return true;
        } else {
            // Сохраняем в очередь если соединение не готово
            console.warn("⚠️ Соединение не готово. Сообщение в очереди.");
            this.messageQueue.push(data);
            return false;
        }
    }
    
    // Отправка сообщений из очереди
    flushMessageQueue() {
        while (this.messageQueue.length > 0 && this.isAlive) {
            const message = this.messageQueue.shift();
            this.sendMessage(message);
        }
    }
    
    // Попытка переподключения
    attemptReconnection() {
        const maxDelay = 30000; // 30 секунд максимум
        const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), maxDelay);
        
        this.reconnectAttempts++;
        console.log(`🔄 Попытка переподключения #${this.reconnectAttempts} через ${delay}мс`);
        
        setTimeout(() => {
            if (!this.isAlive) {
                this.connect();
            }
        }, delay);
    }
    
    // Вспомогательный метод для читаемого состояния
    getStateName(state) {
        const states = {
            0: 'CONNECTING',
            1: 'OPEN',
            2: 'CLOSING',
            3: 'CLOSED'
        };
        return states[state] || 'UNKNOWN';
    }
    
    // Метод для безопасного закрытия
    disconnect() {
        if (this.socket) {
            this.socket.close(1000, "Нормальное закрытие");
            this.cleanup();
        }
    }
    
    // Очистка ресурсов
    cleanup() {
        if (this.socket) {
            this.socket.onopen = null;
            this.socket.onmessage = null;
            this.socket.onclose = null;
            this.socket.onerror = null;
        }
        this.messageQueue = [];
        this.isAlive = false;
    }
    
    handleIncomingMessage(data) {
        // Реализуйте обработку входящих сообщений
        console.log("📨 Получено:", data);
    }
}