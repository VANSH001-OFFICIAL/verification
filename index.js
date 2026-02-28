const express = require('express');
const bodyParser = require('body-parser');
const mongoose = require('mongoose');

const app = express();
app.use(bodyParser.json());

// --- MONGODB CONNECTION ---
// Yahan apna MongoDB URL daalein
const MONGO_URI = "YOUR_MONGODB_CONNECTION_STRING_HERE"; 
mongoose.connect(MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
    .then(() => console.log("Database Connected!"))
    .catch(err => console.log("DB Connection Error:", err));

// Database Schema
const DeviceSchema = new mongoose.Schema({
    botId: String,
    deviceId: String,
    userId: String,
    verifiedAt: { type: Date, default: Date.now }
});
const Device = mongoose.model('Device', DeviceSchema);

// --- FRONTEND (HTML/JS) ---
const htmlPage = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Secure Verification</title>
    <script src="https://telegram.org/js/telegram-web-app.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/@fingerprintjs/fingerprintjs@3/dist/fp.min.js"></script>
    <style>
        body { font-family: 'Segoe UI', sans-serif; background: #0f172a; color: white; text-align: center; margin: 0; display: flex; align-items: center; justify-content: center; height: 100vh; }
        .card { background: #1e293b; padding: 40px; border-radius: 25px; border: 1px solid #334155; box-shadow: 0 20px 50px rgba(0,0,0,0.5); width: 85%; max-width: 400px; }
        .loader { border: 4px solid #334155; border-top: 4px solid #3b82f6; border-radius: 50%; width: 50px; height: 50px; animation: spin 1s linear infinite; margin: 20px auto; }
        @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
        .btn { background: #3b82f6; color: white; padding: 12px 30px; border: none; border-radius: 12px; cursor: pointer; font-size: 16px; font-weight: bold; display: none; margin-top: 20px; width: 100%; }
        .error { color: #f87171; } .success { color: #4ade80; }
    </style>
</head>
<body>
    <div class="card">
        <div id="loader-ui">
            <div class="loader"></div>
            <h2 id="statusText">Scanning Device...</h2>
            <p style="color: #94a3b8;">Please don't close the app</p>
        </div>
        <div id="result-ui" style="display:none;">
            <h2 id="resTitle"></h2>
            <p id="resMsg" style="color: #94a3b8;"></p>
            <button class="btn" id="closeBtn" onclick="window.Telegram.WebApp.close()">Back to Bot</button>
        </div>
    </div>

    <script>
        const tg = window.Telegram.WebApp;
        tg.expand();

        async function initVerify() {
            const fp = await FingerprintJS.load();
            const result = await fp.get();
            const deviceId = result.visitorId;
            const userId = tg.initDataUnsafe?.user?.id;
            
            // Get Bot ID from URL: example.com/?bot=my_bot_name
            const params = new URLSearchParams(window.location.search);
            const botId = params.get('bot') || "global_bot";

            if(!userId) {
                showResult("Error", "Please open inside Telegram Bot", false);
                return;
            }

            try {
                const response = await fetch('/api/verify', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ deviceId, userId, botId })
                });

                const data = await response.json();
                showResult(data.success ? "Verified!" : "Access Denied", data.message, data.success);
            } catch (e) {
                showResult("Error", "Server connection failed", false);
            }
        }

        function showResult(title, msg, isSuccess) {
            document.getElementById('loader-ui').style.display = 'none';
            document.getElementById('result-ui').style.display = 'block';
            document.getElementById('resTitle').innerText = title;
            document.getElementById('resTitle').className = isSuccess ? "success" : "error";
            document.getElementById('resMsg').innerText = msg;
            document.getElementById('closeBtn').style.display = 'block';
        }

        setTimeout(initVerify, 2500);
    </script>
</body>
</html>
`;

// --- BACKEND API ---

app.get('/', (req, res) => res.send(htmlPage));

app.post('/api/verify', async (req, res) => {
    const { deviceId, userId, botId } = req.body;

    try {
        // 1. Check if this device is already linked to ANOTHER user in THIS bot
        const duplicateDevice = await Device.findOne({ botId, deviceId, userId: { $ne: userId } });

        if (duplicateDevice) {
            return res.json({ 
                success: false, 
                message: "This device is already used by another account in this bot!" 
            });
        }

        // 2. Check if user is already verified (Update or Create)
        await Device.findOneAndUpdate(
            { botId, userId }, 
            { deviceId }, 
            { upsert: true }
        );

        res.json({ success: true, message: "Device successfully secured for this bot." });

    } catch (err) {
        res.status(500).json({ success: false, message: "Database Error" });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server live on port ${PORT}`));
