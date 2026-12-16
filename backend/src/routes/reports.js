const router = require('express').Router();
const c = require('../controllers/reportsController');
router.get('/stats', c.stats);
router.get('/visits-report', c.visitsReport);
router.get('/specialization-revenue', c.specializationRevenue);
module.exports = router;
