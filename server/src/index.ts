import 'dotenv/config';
import { app } from './app';

const port = Number(process.env.PORT) || 4200;
app.listen(port, () => console.log(`DesignProof API on http://localhost:${port}`));
