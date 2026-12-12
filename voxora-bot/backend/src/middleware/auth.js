const jwt = require('jsonwebtoken');

const JWT_SECRET = () => process.env.JWT_SECRET || 'super_secret_livepos_key_for_sumit_2026';

const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization?.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token && req.cookies?.token) {
    token = req.cookies.token;
  }

  if (!token && req.query?.token) {
    token = req.query.token;
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      error: 'Not authorized. No token provided.',
    });
  }

  const staffSecret = process.env.JWT_SECRET || 'livechat_staff_secret_key_change_in_prod';
  const userSecret = process.env.JWT_SECRET || 'super_secret_livepos_key_for_sumit_2026';
  const prisma = require('../lib/prisma');

  let decoded;
  try {
    decoded = jwt.verify(token, userSecret);
  } catch (userErr) {
    try {
      decoded = jwt.verify(token, staffSecret);
    } catch (staffErr) {
      return res.status(401).json({
        success: false,
        error: 'Session verification failed or token has expired',
      });
    }
  }

  try {
    // 🛡️ STAFF MEMBER TOKEN BYPASS INTERCEPTOR
    if (decoded && decoded.staffId) {
      const staff = await prisma.liveChatStaff.findUnique({
        where: { id: decoded.staffId }
      });
      if (!staff || !staff.isActive) {
        return res.status(401).json({
          success: false,
          error: 'Staff account not found or deactivated.'
        });
      }
      
      const firstUser = await prisma.user.findFirst();
      req.staff = { id: staff.id, username: staff.username };
      req.user = { id: firstUser ? firstUser.id : 'staff-assigned-user-id', isStaff: true };
      return next();
    }

    // 🔒 STANDARD USER TOKEN VERIFICATION FLOW
    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: { currentSessionId: true }
    });
    
    if (user && decoded.sessionId && user.currentSessionId !== decoded.sessionId) {
      return res.status(401).json({
        success: false,
        error: 'Session expired. Login on another system detected.',
        code: 'SESSION_EXPIRED_DUAL_LOGIN'
      });
    }

    req.user = { id: decoded.id, email: decoded.email, sessionId: decoded.sessionId };
    next();
  } catch (error) {
    console.error("AUTH ERROR IN MIDDLEWARE:", error);
    return res.status(401).json({
      success: false,
      error: 'Session verification failed or database context missing',
    });
  }
};

module.exports = { protect };