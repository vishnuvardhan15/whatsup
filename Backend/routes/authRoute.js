const express = require('express');
const router = express.Router();

const {
    signup,
    login,
    forgotPassword,
    resetPassword,
    logout
} = require('../controller/authController');
router.post('/signup', signup);
router.post('/login', login);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.post('/logout', logout);

module.exports = router;