const { StatusCodes } = require('http-status-codes');
const { Op } = require('sequelize');
const ApiResponse = require('../../../shared/responses/ApiResponse');
const AppError = require('../../../shared/exceptions/AppError');
const { models } = require('../../../database/connection');

const FAQS = [
  {
    id: 'account-auth',
    category: 'Account & Sign-in',
    items: [
      {
        id: 'multi-account',
        question: 'How do I switch between multiple signed-in accounts?',
        answer: 'Click your profile avatar in the top-right corner of the navbar to open the account menu. You can select any signed-in account to switch to it, add another account, or sign out of a single account.',
      },
      {
        id: 'sign-out-single',
        question: 'Can I sign out of just one account without signing out of all accounts?',
        answer: 'Yes. Open the profile menu in the top-right corner and click "Sign out of this account" to remove only the active account while keeping your other sessions signed in.',
      },
    ],
  },
  {
    id: 'productivity-tools',
    category: 'Productivity Tools',
    items: [
      {
        id: 'notes-sync',
        question: 'Are my Notes, Contacts, and Calendar events synced?',
        answer: 'Yes. When you are signed in, your Notes, Contacts, and Calendar events are saved to your account and synced across sessions.',
      },
      {
        id: 'calculator-history',
        question: 'Where can I find my Calculator history and comparisons?',
        answer: 'Open the Calculator page from the sidebar to view your calculation history, unit conversions, and saved comparisons.',
      },
    ],
  },
  {
    id: 'privacy-appearance',
    category: 'Privacy & Appearance',
    items: [
      {
        id: 'dark-mode',
        question: 'How do I enable Dark Mode?',
        answer: 'Go to Settings from the sidebar and toggle the theme preference between Light and Dark mode.',
      },
      {
        id: 'data-privacy',
        question: 'How is my data protected?',
        answer: 'All API requests use encrypted HTTPS connections and token-based authentication. You can review our Privacy Policy and Terms of Service from the bottom of the sidebar.',
      },
    ],
  },
];

const getFaqs = async (req, res, next) => {
  try {
    return ApiResponse.success(res, FAQS, 'FAQs retrieved successfully');
  } catch (error) {
    next(error);
  }
};

const createTicket = async (req, res, next) => {
  try {
    const { subject, message, category = 'general', priority = 'medium', name, email } = req.body;
    const userEmail = req.user?.email || email?.trim();

    if (!userEmail) {
      return next(new AppError('Email is required to submit a support ticket.', StatusCodes.BAD_REQUEST));
    }
    if (!subject || !subject.trim()) {
      return next(new AppError('Subject is required.', StatusCodes.BAD_REQUEST));
    }
    if (!message || !message.trim()) {
      return next(new AppError('Message is required.', StatusCodes.BAD_REQUEST));
    }

    const allowedPriorities = ['low', 'medium', 'high'];
    const normalizedPriority = allowedPriorities.includes(priority) ? priority : 'medium';

    const ticket = await models.SupportTicket.create({
      userEmail,
      name: name?.trim() || null,
      applicationName: req.user?.appName || 'Bit Tool',
      category: category?.trim() || 'general',
      priority: normalizedPriority,
      subject: subject.trim(),
      message: message.trim(),
      status: 'open',
    });

    if (models.Notification && req.user?.email) {
      await models.Notification.create({
        userEmail: req.user.email,
        applicationName: req.user.appName || 'Bit Tool',
        title: 'Support Ticket Submitted',
        message: `Your support request "${ticket.subject}" has been received.`,
      });
    }

    return ApiResponse.success(res, ticket, 'Support ticket submitted successfully', StatusCodes.CREATED);
  } catch (error) {
    next(error);
  }
};

const getTickets = async (req, res, next) => {
  try {
    const userEmail = req.user.email;
    const tickets = await models.SupportTicket.findAll({
      where: { userEmail },
      order: [['createdAt', 'DESC']],
    });

    return ApiResponse.success(res, tickets, 'Support tickets retrieved successfully');
  } catch (error) {
    next(error);
  }
};

const getAllTickets = async (req, res, next) => {
  try {
    const { status, search } = req.query;
    const where = {};

    if (status && status !== 'all') {
      where.status = status;
    }

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      where[Op.or] = [
        { subject: { [Op.iLike]: term } },
        { message: { [Op.iLike]: term } },
        { userEmail: { [Op.iLike]: term } },
        { name: { [Op.iLike]: term } },
      ];
    }

    const tickets = await models.SupportTicket.findAll({
      where,
      order: [['createdAt', 'DESC']],
    });

    return ApiResponse.success(res, tickets, 'All support tickets retrieved successfully');
  } catch (error) {
    next(error);
  }
};

const updateTicketStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const allowedStatuses = ['open', 'in_progress', 'resolved', 'closed'];

    if (!allowedStatuses.includes(status)) {
      return next(new AppError('Invalid ticket status.', StatusCodes.BAD_REQUEST));
    }

    const ticket = await models.SupportTicket.findByPk(id);
    if (!ticket) {
      return next(new AppError('Support ticket not found.', StatusCodes.NOT_FOUND));
    }

    ticket.status = status;
    await ticket.save();

    return ApiResponse.success(res, ticket, 'Support ticket status updated successfully');
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getFaqs,
  createTicket,
  getTickets,
  getAllTickets,
  updateTicketStatus,
};
