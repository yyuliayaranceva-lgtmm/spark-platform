const express = require('express');
const User = require('../models/User');
const CardSet = require('../models/CardSet');
const authenticateToken = require('../middleware/authMiddleware');
const { LogError } = require('../utils/errorHandler');
const { isValidObjectId } = require('../utils/validators');

const router = express.Router();

router.get('/global', async (req, res) => {
    try {
        const users = await User.find().sort({ elo: -1 }).limit(50)
            .select('username elo wins losses gamesPlayed correctAnswers wrongAnswers');
        res.json({ success: true, leaderboard: users });
    } catch (e) {
        res.status(500).json(LogError(500, 'Ошибка сервера при получении рейтинга', e));
    }
});

router.get('/cardset/:id', authenticateToken, async (req, res) => {
    try {
        if (!isValidObjectId(req.params.id)) {
            return res.status(400).json(LogError(400, 'Некорректный идентификатор набора'));
        }
        const set = await CardSet.findById(req.params.id).select('title leaderboard author accessUsers');
        if (!set) return res.status(404).json(LogError(404, 'Набор не найден'));

        const isOwner = set.author && set.author.toString() === req.user.userId;
        const hasAccess = isOwner || set.accessUsers.some(u => u.toString() === req.user.userId);
        if (!hasAccess) {
            return res.status(403).json(LogError(403, 'У вас нет доступа к рейтингу этого набора'));
        }

        const sorted = [...set.leaderboard].sort((a, b) => b.score - a.score).slice(0, 50);
        res.json({ success: true, title: set.title, leaderboard: sorted });
    } catch (e) {
        res.status(500).json(LogError(500, 'Ошибка сервера при получении рейтинга набора', e));
    }
});

module.exports = router;
