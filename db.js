const mongoose = require('mongoose');
const { MONGODB_URI } = require('./config');
const { LogError } = require('./utils/errorHandler');

async function connectDB() {
    try {
        await mongoose.connect(MONGODB_URI);
        console.log('База данных MongoDB подключена');
    } catch (err) {
        LogError(500, 'Не удалось подключиться к MongoDB', err);
        process.exit(1);
    }
}

module.exports = connectDB;
