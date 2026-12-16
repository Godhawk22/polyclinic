const router = require('express').Router();
const c = require('../controllers/visitsController');
router.get('/', c.list);
router.post('/preview-price', c.previewPrice);
router.get('/:id', c.getOne);
router.post('/', c.create);
router.put('/:id', c.update);
router.delete('/:id', c.remove);
module.exports = router;
