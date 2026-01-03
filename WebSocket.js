let socket = new WebSocket("wss://javascript.info/article/websocket/demo/hello");
socket.onopen = event => {
    // выводим время сооединения по браузеру
    console.log(`Соединение установлено в ${new Date(event.timeStamp).toLocaleTimeString()}`);
    // проверка состояния соединения перед отправкой сообщения
    if (socket.readyState === WebSocket.OPEN) {
        // если соединение открыто отправляем сообщение
        socket.send("Меня зовут Джон");
    } else {
        console.warn("WebSocket не готов к отправке. Состояние:", socket.readyState);
        // Можно сохранить сообщение в очередь и отправить позже
    }
};

// получаем данные с сервера
socket.onmessage = event => console.log(event.data);

socket.onclose = (event) => {
    // например, сервер убил процесс или сеть недоступна
    // обычно в этом случае event.code 1006
    if (!event.wasClean) return console.log('Соединение прервано');
    console.log(`Соединение закрыто чисто, код=${event.code} причина=${event.reason}`);
};

// событие ошибки соединения
socket.onerror = err => console.log(err);