const express = require('express');
const adminCtrl = require('../controllers/admin.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/role.middleware');
const { validate } = require('../middlewares/validate.middleware');
const {
  resolveReportSchema,
  updateUserAdminSchema,
  createSkillSchema,
  updateSkillSchema,
} = require('../validators/safety.validator');

const router = express.Router();

router.use(authenticate, requireRole('ADMIN'));

router.get('/reports', adminCtrl.listReports);
router.patch('/reports/:id', validate(resolveReportSchema), adminCtrl.resolveReport);
router.get('/users', adminCtrl.listUsers);
router.patch('/users/:id', validate(updateUserAdminSchema), adminCtrl.updateUserAdmin);
router.get('/skills', adminCtrl.listAdminSkills);
router.post('/skills', validate(createSkillSchema), adminCtrl.createSkill);
router.patch('/skills/:id', validate(updateSkillSchema), adminCtrl.updateSkill);

module.exports = router;
