import express from "express";
import keytar from "keytar";

const router = express.Router();

const SERVICE = "BRAIN_OS";
const ACCOUNT = "auth_token";

router.get('/pair', async (req, res) => {
    try {
        const token = await keytar.getPassword(SERVICE, ACCOUNT);
        console.log("token in electron", token)
        if (!token) {
            return res.status(404).json({ error: 'No token found' });
        }
        res.json({ token });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to retrieve token' });
    }
});

export default router;