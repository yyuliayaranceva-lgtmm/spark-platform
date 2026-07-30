const express = require('express');
const crypto = require('crypto');
const CardSet = require('../models/CardSet');
const authenticateToken = require('../middleware/authMiddleware');
const { LogError } = require('../utils/errorHandler');
const { validateCardSetTitle, validateCards, validateInviteCode, isValidObjectId } = require('../utils/validators');

const router = express.Router();

async function generateUniqueInviteCode() {
    for (let attempt = 0; attempt < 10; attempt++) {
        const code = crypto.randomBytes(3).toString('hex').toUpperCase();
        const exists = await CardSet.findOne({ inviteCode: code }).select('_id');
        if (!exists) return code;
    }
    throw new Error('Не удалось сгенерировать уникальный код приглашения');
}

router.post('/create', authenticateToken, async (req, res) => {
    try {
        const { title, cards } = req.body || {};

        const titleError = validateCardSetTitle(title);
        if (titleError) return res.status(400).json(LogError(400, titleError));

        const cardsError = validateCards(cards);
        if (cardsError) return res.status(400).json(LogError(400, cardsError));

        const cleanCards = cards.map(c => ({ q: c.q.trim(), answer: c.answer.trim() }));
        const inviteCode = await generateUniqueInviteCode();

        const newSet = new CardSet({
            title: title.trim(),
            author: req.user.userId,
            authorUsername: req.user.username,
            cards: cleanCards,
            inviteCode,
            accessUsers: []
        });
        await newSet.save();

        res.json({
            success: true,
            message: 'Набор сохранен! Поделитесь кодом приглашения, чтобы дать доступ друзьям.',
            id: newSet._id,
            inviteCode
        });
    } catch (e) {
        res.status(500).json(LogError(500, 'Ошибка сервера при создании набора', e));
    }
});


router.get('/mine', authenticateToken, async (req, res) => {
    try {
        const owned = await CardSet.find({ author: req.user.userId })
            .select('title cards createdAt inviteCode');
        const joined = await CardSet.find({ accessUsers: req.user.userId })
            .select('title cards createdAt authorUsername');

        res.json({
            success: true,
            cardSets: owned.map(s => ({
                id: s._id, title: s.title, cardsCount: s.cards.length,
                createdAt: s.createdAt, inviteCode: s.inviteCode, owner: true
            })),
            joinedCardSets: joined.map(s => ({
                id: s._id, title: s.title, cardsCount: s.cards.length,
                createdAt: s.createdAt, author: s.authorUsername, owner: false
            }))
        });
    } catch (e) {
        res.status(500).json(LogError(500, 'Ошибка сервера при получении наборов', e));
    }
});

router.post('/join', authenticateToken, async (req, res) => {
    try {
        const { inviteCode } = req.body || {};

        const codeError = validateInviteCode(inviteCode);
        if (codeError) return res.status(400).json(LogError(400, codeError));

        const set = await CardSet.findOne({ inviteCode: inviteCode.trim().toUpperCase() });
        if (!set) return res.status(404).json(LogError(404, 'Набор с таким кодом не найден'));

        if (set.author && set.author.toString() === req.user.userId) {
            return res.status(409).json(LogError(409, 'Это ваш собственный набор'));
        }

        const alreadyHasAccess = set.accessUsers.some(u => u.toString() === req.user.userId);
        if (alreadyHasAccess) {
            return res.status(409).json(LogError(409, 'У вас уже есть доступ к этому набору'));
        }

        set.accessUsers.push(req.user.userId);
        await set.save();

        res.json({ success: true, message: `Доступ к набору "${set.title}" получен!`, id: set._id, title: set.title });
    } catch (e) {
        res.status(500).json(LogError(500, 'Ошибка сервера при присоединении к набору', e));
    }
});

router.get('/:id', authenticateToken, async (req, res) => {
    try {
        if (!isValidObjectId(req.params.id)) {
            return res.status(400).json(LogError(400, 'Некорректный идентификатор набора'));
        }
        const set = await CardSet.findById(req.params.id);
        if (!set) return res.status(404).json(LogError(404, 'Набор не найден'));

        const isOwner = set.author && set.author.toString() === req.user.userId;
        const hasAccess = isOwner || set.accessUsers.some(u => u.toString() === req.user.userId);
        if (!hasAccess) {
            return res.status(403).json(LogError(403, 'У вас нет доступа к этому набору. Нужен код приглашения от автора.'));
        }

        res.json({ success: true, cardSet: set });
    } catch (e) {
        res.status(500).json(LogError(500, 'Ошибка сервера при получении набора', e));
    }
});

module.exports = router;
