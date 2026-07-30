const express = require('express');
const crypto = require('crypto');

const Group = require('../models/Group');
const authenticateToken = require('../middleware/authMiddleware');
const { LogError } = require('../utils/errorHandler');
const { validateGroupName, validateInviteCode } = require('../utils/validators');

const router = express.Router();

router.post('/create', authenticateToken, async (req, res) => {
    try {
        const { groupName } = req.body || {};

        const nameError = validateGroupName(groupName);
        if (nameError) return res.status(400).json(LogError(400, nameError));

        const inviteCode = crypto.randomBytes(3).toString('hex').toUpperCase();

        const group = new Group({
            name: groupName.trim(),
            creator: req.user.userId,
            inviteCode,
            members: [req.user.userId]
        });
        await group.save();

        res.json({ success: true, inviteCode, groupName: group.name });
    } catch (e) {
        res.status(500).json(LogError(500, 'Ошибка сервера при создании комнаты', e));
    }
});

router.post('/join', authenticateToken, async (req, res) => {
    try {
        const { inviteCode } = req.body || {};

        const codeError = validateInviteCode(inviteCode);
        if (codeError) return res.status(400).json(LogError(400, codeError));

        const group = await Group.findOne({ inviteCode: inviteCode.trim().toUpperCase() });
        if (!group) return res.status(404).json(LogError(404, 'Код не найден'));

        const alreadyMember = group.members.some(m => m.toString() === req.user.userId);
        if (alreadyMember) {
            return res.status(409).json(LogError(409, 'Вы уже в этой группе'));
        }

        group.members.push(req.user.userId);
        await group.save();

        res.json({ success: true, groupName: group.name });
    } catch (e) {
        res.status(500).json(LogError(500, 'Ошибка сервера при вступлении в комнату', e));
    }
});

router.get('/mine', authenticateToken, async (req, res) => {
    try {
        const groups = await Group.find({ members: req.user.userId }).populate('members', 'username elo');
        res.json({
            success: true,
            groups: groups.map(g => ({
                id: g._id,
                name: g.name,
                inviteCode: g.inviteCode,
                members: g.members.map(m => ({ username: m.username, elo: m.elo }))
            }))
        });
    } catch (e) {
        res.status(500).json(LogError(500, 'Ошибка сервера при получении комнат', e));
    }
});

module.exports = router;
