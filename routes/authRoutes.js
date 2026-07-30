const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const User = require('../models/User');
const { JWT_SECRET, JWT_EXPIRES_IN } = require('../config');
const { LogError } = require('../utils/errorHandler');
const { validateUsername, validatePassword } = require('../utils/validators');

const router = express.Router();

router.post('/register', async (req, res) => {
    try {
        const { username, password } = req.body || {};

        const usernameError = validateUsername(username);
        if (usernameError) return res.status(400).json(LogError(400, usernameError));

        const passwordError = validatePassword(password);
        if (passwordError) return res.status(400).json(LogError(400, passwordError));

        const trimmedUsername = username.trim();
        const candidate = await User.findOne({ username: trimmedUsername });
        if (candidate) return res.status(409).json(LogError(409, 'Имя занято'));

        const hashedPassword = await bcrypt.hash(password, 10);
        const user = new User({ username: trimmedUsername, password: hashedPassword });
        await user.save();

        const token = jwt.sign(
            { userId: user._id.toString(), username: user.username },
            JWT_SECRET,
            { expiresIn: JWT_EXPIRES_IN }
        );

        res.json({ success: true, token, username: user.username, elo: user.elo });
    } catch (e) {
        res.status(500).json(LogError(500, 'Ошибка сервера при регистрации', e));
    }
});

router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body || {};

        if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
            return res.status(400).json(LogError(400, 'Укажите имя пользователя и пароль'));
        }

        const user = await User.findOne({ username: username.trim() });
        if (!user) return res.status(404).json(LogError(404, 'Пользователь не найден'));

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return res.status(401).json(LogError(401, 'Неверный пароль'));

        const token = jwt.sign(
            { userId: user._id.toString(), username: user.username },
            JWT_SECRET,
            { expiresIn: JWT_EXPIRES_IN }
        );

        res.json({ success: true, token, username: user.username, elo: user.elo || 300 });
    } catch (e) {
        res.status(500).json(LogError(500, 'Ошибка сервера при входе', e));
    }
});

module.exports = router;
