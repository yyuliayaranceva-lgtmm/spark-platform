const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config');
const { LogError } = require('../utils/errorHandler');

function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.status(401).json(LogError(401, 'Нужна авторизация'));

    jwt.verify(token, JWT_SECRET, (err, payload) => {
        if (err) return res.status(403).json(LogError(403, 'Токен невалиден'));
        req.user = payload;
        next();
    });
}

module.exports = authenticateToken;
