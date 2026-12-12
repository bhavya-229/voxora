const express = require('express');
const router = express.Router({ mergeParams: true });
const authenticateToken = require('../middleware/authMiddleware');
const {
  getFixedFlow,
  createGroup,
  renameGroup,
  createFlow,
  updateFlow,
  deleteGroup,
  deleteFlow,
  copyFlow,
} = require('../controllers/fixedFlowController');

router.use(authenticateToken);
router.get('/test', (req, res) => {
  res.json({ message: 'FixedFlow route is working' });
});
router.get('/', getFixedFlow);
router.post('/groups', createGroup);
router.put('/groups/:groupId', renameGroup);
router.post('/groups/:groupId/flows', createFlow);
router.put('/groups/:groupId/flows/:flowId', updateFlow);
router.delete('/groups/:groupId', deleteGroup);
router.delete('/groups/:groupId/flows/:flowId', deleteFlow);
router.post('/flows/copy', copyFlow);

module.exports = router;
