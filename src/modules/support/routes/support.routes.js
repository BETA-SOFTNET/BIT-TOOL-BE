const express = require('express');
const jwt = require('jsonwebtoken');
const supportController = require('../controllers/support.controller');
const requireAuth = require('../../../shared/authentication/jwt.middleware');
const config = require('../../../config');

const router = express.Router();

const optionalAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(token, config.jwt.secret);
      const email = decoded.sub || decoded.email;
      const appName = decoded.app_name || decoded.appName;
      if (email) {
        req.user = {
          email,
          appName: appName || 'Bit Tool',
          userId: decoded.userId || null,
        };
      }
    } catch {
      // Ignore invalid token for optional auth
    }
  }
  next();
};

router.get('/faqs', supportController.getFaqs);
router.post('/tickets', optionalAuth, supportController.createTicket);
router.get('/tickets', requireAuth, supportController.getTickets);
router.get('/admin/tickets', requireAuth, supportController.getAllTickets);
router.patch('/admin/tickets/:id/status', requireAuth, supportController.updateTicketStatus);

module.exports = router;
