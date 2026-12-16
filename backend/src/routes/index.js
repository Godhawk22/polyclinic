const router = require('express').Router();

router.use('/patients', require('./patients'));
router.use('/doctors', require('./doctors'));
router.use('/services', require('./services'));
router.use('/specializations', require('./specializations'));
router.use('/discounts', require('./discounts'));
router.use('/visits', require('./visits'));
router.use('/reports', require('./reports'));

module.exports = router;
