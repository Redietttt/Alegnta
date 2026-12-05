import { Router } from 'express';

const router = Router();

let nextId = 3;
const items = [
  { id: 1, title: 'Connect React TSX frontend to Express JS', completed: true },
  { id: 2, title: 'Build out your first feature', completed: false },
];

router.get('/', (_req, res) => {
  res.json({ items });
});

router.post('/', (req, res) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  if (!title) {
    return res.status(400).json({ error: 'Title is required' });
  }

  const item = { id: nextId++, title, completed: false };
  items.push(item);
  return res.status(201).json({ item });
});

router.patch('/:id', (req, res) => {
  const id = Number(req.params.id);
  const item = items.find((entry) => entry.id === id);
  if (!item) {
    return res.status(404).json({ error: 'Item not found' });
  }

  if (typeof req.body?.completed === 'boolean') {
    item.completed = req.body.completed;
  }
  if (typeof req.body?.title === 'string' && req.body.title.trim()) {
    item.title = req.body.title.trim();
  }

  return res.json({ item });
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const index = items.findIndex((entry) => entry.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Item not found' });
  }

  const [removed] = items.splice(index, 1);
  return res.json({ item: removed });
});

export default router;
