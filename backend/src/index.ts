import 'dotenv/config';
import { app } from './app.js';
import { jwtSecret } from './middleware/auth.js';

jwtSecret();
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`[Women SHG Server] Running on http://localhost:${PORT}`);
});
