const { AppError } = require('../utils/apiResponse');

function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('UNAUTHORIZED', 'Authentication required.', 401));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          'FORBIDDEN',
          `Requires role: ${allowedRoles.join(' or ')}.`,
          403
        )
      );
    }
    return next();
  };
}

function requireApprovedOrganiser(req, _res, next) {
  if (!req.user || req.user.role !== 'ORGANISER') {
    return next(new AppError('FORBIDDEN', 'Organiser access required.', 403));
  }
  if (!req.user.organiserApproved) {
    return next(
      new AppError(
        'ORGANISER_PENDING_APPROVAL',
        'Your organiser account is awaiting Admin approval before creating hackathons.',
        403
      )
    );
  }
  return next();
}

module.exports = { requireRole, requireApprovedOrganiser };
