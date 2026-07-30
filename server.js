const config = require('./config'); 

const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');

const connectDB = require('./db');
const apiRoutes = require('./routes');
const initSockets = require('./sockets');
const { LogError } = require('./utils/errorHandler');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: process.env.FRONTEND_URL || "*", 
        methods: ["GET", "POST"],
        credentials: true
    }
});


app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

connectDB();

app.use('/api', apiRoutes);

app.use('/api', (req, res) => res.status(404).json(LogError(404, 'Маршрут не найден')));

app.use((req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

initSockets(io);

const PORT = process.env.PORT || config.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => console.log(`Работает на порту ${PORT}`));
