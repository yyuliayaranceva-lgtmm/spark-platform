const express = require('express');
 
const authRoutes = require('../routes/authRoutes');
const cardRoutes = require('./cardRoutes');
const groupRoutes = require('./groupRoutes');
const leaderboardRoutes = require('./leaderboardRoutes');
 
const router = express.Router();
 
router.use('/', authRoutes);
router.use('/cards', cardRoutes); 
router.use('/groups', groupRoutes); 
router.use('/leaderboard', leaderboardRoutes);
 
module.exports = router;