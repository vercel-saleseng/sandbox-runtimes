import { executePythonCode } from './runtime-python';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

export async function main(): Promise<{ output: string; runtime: string; version: string }> {
	const repoUrl = 'https://github.com/vercel-saleseng/ship-25-nextjs-playground';
	return await executePythonCode(undefined, repoUrl);
}

main()
	.then((result) => {
		console.log(result);
	})
	.catch((error) => {
		console.error(error);
	});
