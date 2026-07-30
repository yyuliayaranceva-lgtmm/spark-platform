const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config');
const User = require('../models/User');

module.exports = async function socketAuthMiddleware(socket, next) {
    try {
        const token = socket.handshake.auth && socket.handshake.auth.token;
        if (!token) return next(new Error('AUTH_REQUIRED'));

        const payload = jwt.verify(token, JWT_SECRET);
        const user = await User.findById(payload.userId).select('username elo');
        if (!user) return next(new Error('USER_NOT_FOUND'));

        socket.data.userId = user._id.toString();
        socket.data.username = user.username;
        socket.data.elo = user.elo;
        next();
    } catch (err) {
        next(new Error('INVALID_TOKEN'));
    }
};
