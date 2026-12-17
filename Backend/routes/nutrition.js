import express from 'express';
import { getAllMenus } from '../services/menu.js';

const router = express.Router();

router.get('/menu', async (req, res) => {
    try {
        const menu = await getAllMenus();

        res.json({
            source: 'fatsecret',
            count: menu.length,
            menu
        });

    } catch (error) {
        console.error('Nutrition API error:', error.message);

        res.status(502).json({
            error: 'Unable to retrieve nutrition data.'
        });
    }
});

export default router;