// Расширяем класс для нашего приложения
class ChatWebSocket extends RobustWebSocket {
    constructor(url) {
        super(url);
        this.stats = {
            sent: 0,
            received: 0,
            queued: 0
        };
        this.userId = `user_${Math.random().toString(36).substr(2, 9)}`;
        this.username = 'Гость';
    }
    
    // Переопределяем метод подключения
    connect() {
        updateStatus('connecting', 'Подключение...');
        super.connect();
    }
    
    // Переопределяем метод отправки
    sendMessage(data) {
        const result = super.sendMessage(data);
        if (result) {
            this.stats.sent++;
            updateStats();
        } else {
            this.stats.queued = this.messageQueue.length;
            updateStats();
        }
        return result;
    }
    
    // Переопределяем обработку входящих сообщений
    handleIncomingMessage(data) {
        this.stats.received++;
        updateStats();
        
        // Обрабатываем разные типы сообщений
        if (typeof data === 'string') {
            this.displayMessage(data, 'incoming');
        } else if (data.type === 'chat') {
            this.displayMessage(`${data.user}: ${data.text}`, 'incoming');
        } else if (data.type === 'system') {
            this.displayMessage(`⚡ ${data.message}`, 'system');
        } else if (data.type === 'user_list') {
            this.updateUserList(data.users);
        }
    }
    
    // Дополнительные методы
    joinChat(username) {
        this.username = username || this.userId;
        this.sendMessage({
            type: 'join',
            userId: this.userId,
            username: this.username,
            timestamp: Date.now()
        });
    }
    
    sendChatMessage(text) {
        return this.sendMessage({
            type: 'chat',
            userId: this.userId,
            username: this.username,
            text: text,
            timestamp: Date.now()
        });
    }
    
    displayMessage(text, type = 'incoming') {
        const messagesDiv = document.getElementById('messages');
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${type}`;
        messageDiv.textContent = text;
        messagesDiv.appendChild(messageDiv);
        messagesDiv.scrollTop = messagesDiv.scrollHeight;
    }
    
    updateUserList(users) {
        console.log('Онлайн пользователи:', users);
        // Можно обновить UI со списком пользователей
    }
}

// Глобальные переменны
let chatSocket = null;
let isAutoReconnect = true;

// Инициализация приложения
function init() {
    // Используем тестовый WebSocket сервер
    const wsUrl = 'wss://ws.postman-echo.com/raw'; // Тестовый сервер
    
    // Создаем экземпляр
    chatSocket = new ChatWebSocket(wsUrl);
    
    // Настраиваем обработчики
    setupEventHandlers();
    
    // Обновляем статистику
    updateStats();
}

// Настройка обработчиков событий
function setupEventHandlers() {
    // Кнопка подключения
    document.getElementById('connectBtn').addEventListener('click', () => {
        if (!chatSocket.isAlive) {
            chatSocket.connect();
            chatSocket.joinChat(prompt('Введите ваше имя:', 'Гость'));
        }
    });
    
    // Кнопка отключения
    document.getElementById('disconnectBtn').addEventListener('click', () => {
        if (chatSocket) {
            chatSocket.disconnect();
            updateStatus('disconnected', 'Отключено вручную');
        }
    });
    
    // Кнопка отправки сообщения
    document.getElementById('sendBtn').addEventListener('click', sendMessage);
    
    // Отправка по Enter
    document.getElementById('messageInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            sendMessage();
        }
    });
    
    // Кнопка очистки
    document.getElementById('clearBtn').addEventListener('click', () => {
        document.getElementById('messages').innerHTML = '';
    });
    
    // Чекбокс автопереподключения
    document.getElementById('autoReconnect').addEventListener('change', (e) => {
        isAutoReconnect = e.target.checked;
    });
}

// Отправка сообщения
function sendMessage() {
    const input = document.getElementById('messageInput');
    const text = input.value.trim();
    
    if (text && chatSocket) {
        // Отображаем локально
        chatSocket.displayMessage(`Вы: ${text}`, 'outgoing');
        
        // Отправляем на сервер
        const sent = chatSocket.sendChatMessage(text);
        
        if (sent) {
            input.value = '';
        }
    }
}

// Обновление статуса
function updateStatus(status, message = '') {
    const statusDiv = document.getElementById('status');
    statusDiv.className = `status ${status}`;
    
    const messages = {
        connecting: 'Подключение...',
        connected: 'Подключено',
        disconnected: 'Отключено'
    };
    
    statusDiv.textContent = message || messages[status] || status;
    
    // Обновляем состояние кнопок
    document.getElementById('connectBtn').disabled = status === 'connected' || status === 'connecting';
    document.getElementById('disconnectBtn').disabled = status !== 'connected';
    document.getElementById('sendBtn').disabled = status !== 'connected';
}

// Обновление статистики
function updateStats() {
    if (!chatSocket) return;
    
    document.getElementById('sentCount').textContent = chatSocket.stats.sent;
    document.getElementById('receivedCount').textContent = chatSocket.stats.received;
    document.getElementById('queuedCount').textContent = chatSocket.messageQueue.length;
    document.getElementById('reconnectCount').textContent = chatSocket.reconnectAttempts;
}

// Переопределяем методы RobustWebSocket для обновления UI
RobustWebSocket.prototype.setupEventHandlers = function() {
    const self = this;
    
    this.socket.onopen = () => {
        console.log("✅ WebSocket подключен");
        self.isAlive = true;
        self.reconnectAttempts = 0;
        updateStatus('connected', 'Подключено');
        
        // Отправляем сообщение из очереди
        self.flushMessageQueue();
    };
    
    this.socket.onmessage = (event) => {
        let data;
        try {
            data = JSON.parse(event.data);
        } catch {
            data = event.data;
        }
        self.handleIncomingMessage(data);
    };
    
    this.socket.onclose = (event) => {
        console.log(`🔌 Соединение закрыто, код=${event.code}`);
        self.isAlive = false;
        updateStatus('disconnected', `Отключено (код: ${event.code})`);
        
        if (!event.wasClean && self.reconnectAttempts < self.maxReconnectAttempts && isAutoReconnect) {
            self.scheduleReconnect();
        }
    };
    
    this.socket.onerror = (error) => {
        console.error("❌ WebSocket ошибка:", error);
        updateStatus('disconnected', 'Ошибка соединения');
    };
};

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', init);