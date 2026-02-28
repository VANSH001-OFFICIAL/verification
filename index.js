const express = require('express');
const bodyParser = require('body-parser');
const path = require('path');

const app = express();
app.use(bodyParser.json());

// Fake Database (Asli project mein MongoDB ya SQL use karein)
let deviceDatabase = []; 

// --- FRONTEND (HTML/JS) ---
// Yeh wahi part hai jo Telegram ke andar "Mini App" bankar khulega
const htmlPage = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Device Verification</title>
    <script src="https://telegram.org/js/telegram-web-app.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/@fingerprintjs/fingerprintjs@3/dist/fp.min.js"></script>
    <style>
        body { font-family: sans-serif; background: #1c1c1c; color: white; text-align: center; padding-top: 50px; }
        .card { background: #2c2c2e; margin: 20px; padding: 30px; border-radius: 15px; border: 1px solid #444; }
        .btn { background: #e74c3c; color: white; padding: 10px 20px; border: none; border-radius: 8px; cursor: pointer; font-size: 16px; }
        .error { color: #ff4d4d; font-weight: bold; }
        .success { color: #2ecc71; }
    </style>
</head>
<body>
    <div class="card">
        <div id="loader"><h2>Verifying Device...</h2><p>Establishing secure handshake...</p></div>
        <div id="result" style="display:none;">
            <h2 id="statusTitle"></h2>
            <p id="statusMsg"></p>
            <button class="btn" onclick="window.Telegram.WebApp.close()">Close</button>
        </div>
    </div>

    <script>
        const tg = window.Telegram.WebApp;
        tg.expand(); // Full screen open karne ke liye

        async function startVerification() {
            const fp = await FingerprintJS.load();
            const result = await fp.get();
            const deviceId = result.visitorId; // Unique Device ID
            const userId = tg.initDataUnsafe?.user?.id || "test_user";

            // Backend ko data bhejna
            const response = await fetch('/verify-device', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ deviceId, userId })
            });

            const data = await response.json();
            
            document.getElementById('loader').style.display = 'none';
            document.getElementById('result').style.display = 'block';

            if (data.success) {
                document.getElementById('statusTitle').innerText = "✅ Verified!";
                document.getElementById('statusTitle').className = "success";
                document.getElementById('statusMsg').innerText = "Device registered successfully.";
            } else {
                document.getElementById('statusTitle').innerText = "❌ Verification Failed";
                document.getElementById('statusTitle').className = "error";
                document.getElementById('statusMsg').innerText = data.message;
            }
        }

        window.onload = startVerification;
    </script>
</body>
</html>
`;

// --- BACKEND ROUTES ---

// 1. Frontend serve karne ke liye
app.get('/', (req, res) => {
    res.send(htmlPage);
});

// 2. Logic: Device check karne ke liye
app.post('/verify-device', (req, res) => {
    const { deviceId, userId } = req.body;

    // Database mein check karo: Kya yeh Device ID kisi aur User ID ke paas hai?
    const existingEntry = deviceDatabase.find(entry => entry.deviceId === deviceId);

    if (existingEntry) {
        if (existingEntry.userId === userId) {
            return res.json({ success: true, message: "Welcome back!" });
        } else {
            // Same device but different Telegram ID
            return res.json({ success: false, message: "Same Device Detected by System! Multiple accounts not allowed." });
        }
    }

    // Agar naya hai toh database mein save karo
    deviceDatabase.push({ deviceId, userId });
    res.json({ success: true, message: "New device verified." });
});

// Server Start
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
