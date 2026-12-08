import { Router } from 'express';
import { login, getMe, limitLogin } from '../controllers/auth.controller.js';
import { getDashboardStats } from '../controllers/dashboard.controller.js';
import { getAllGroups, getGroupById, createGroup, updateGroup } from '../controllers/groups.controller.js';
import { getAllMembers, getMemberById, createMember, updateMember, deleteMember } from '../controllers/members.controller.js';
import {
  getAllSavings,
  getSavingsSummary,
  getMonthlyContributionTracking,
  recordContribution,
} from '../controllers/savings.controller.js';
import { getAllLoans, getLoanById, checkFundAvailability, issueLoan } from '../controllers/loans.controller.js';
import { getAllRepayments, recordRepayment } from '../controllers/repayments.controller.js';
import { getAllTransactions } from '../controllers/transactions.controller.js';
import {
  getSavingsReport,
  getLoansReport,
  getRepaymentsReport,
  getGroupPerformance,
} from '../controllers/reports.controller.js';
import { getSettings, updateSettings, updateAdminProfile } from '../controllers/settings.controller.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { adminWorkflowRoutes, memberRoutes, notificationRoutes } from './member-workflows.js';

const router = Router();

// Public auth routes
router.post('/auth/login', limitLogin, login);

// Protected routes
router.use(authenticateToken);

// Auth & profile
router.get('/auth/me', getMe);
router.use('/member', memberRoutes);
router.use('/notifications', notificationRoutes);
router.use(requireRole('ADMIN'));
router.use('/admin', adminWorkflowRoutes);

// Dashboard
router.get('/dashboard', getDashboardStats);

// Groups
router.get('/groups', getAllGroups);
router.post('/groups', createGroup);
router.get('/groups/:id', getGroupById);
router.put('/groups/:id', updateGroup);

// Members
router.get('/members', getAllMembers);
router.post('/members', createMember);
router.get('/members/:id', getMemberById);
router.put('/members/:id', updateMember);
router.delete('/members/:id', deleteMember);

// Savings
router.get('/savings', getAllSavings);
router.get('/savings/summary', getSavingsSummary);
router.get('/savings/tracking', getMonthlyContributionTracking);
router.post('/savings', recordContribution);

// Loans
router.get('/loans', getAllLoans);
router.get('/loans/check-fund', checkFundAvailability);
router.post('/loans', issueLoan);
router.get('/loans/:id', getLoanById);

// Repayments
router.get('/repayments', getAllRepayments);
router.post('/repayments', recordRepayment);

// Transactions
router.get('/transactions', getAllTransactions);

// Reports
router.get('/reports/savings', getSavingsReport);
router.get('/reports/loans', getLoansReport);
router.get('/reports/repayments', getRepaymentsReport);
router.get('/reports/group-performance', getGroupPerformance);

// Settings
router.get('/settings', getSettings);
router.put('/settings', updateSettings);
router.put('/settings/profile', updateAdminProfile);

export default router;
