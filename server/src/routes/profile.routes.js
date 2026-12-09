const express = require('express');
const profileCtrl = require('../controllers/profile.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/role.middleware');
const { validate } = require('../middlewares/validate.middleware');
const { uploadPhoto } = require('../middlewares/upload.middleware');
const { updateProfileSchema } = require('../validators/profile.validator');

const router = express.Router();

router.get('/me', authenticate, profileCtrl.getMyProfile);
router.put('/me', authenticate, requireRole('BUILDER'), validate(updateProfileSchema), profileCtrl.updateMyProfile);
router.post('/me/photo', authenticate, requireRole('BUILDER'), uploadPhoto.single('photo'), profileCtrl.uploadMyPhoto);
router.get('/github-skills/:username', authenticate, profileCtrl.getGithubSkills);

module.exports = router;
