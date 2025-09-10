import { codingAgent } from './agent';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

codingAgent(
	"create a new file that's an api route that logs the current iso time",
	'https://github.com/vercel-saleseng/ship-25-nextjs-playground'
)
	.then(console.log)
	.catch(console.error);
