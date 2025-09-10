import { executeGoCode } from './runtime-go';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

export async function main(): Promise<{ output: string; runtime: string; version: string }> {
	const repoUrl = 'https://github.com/vercel-saleseng/ship-25-nextjs-playground';
	return await executeGoCode(undefined, repoUrl);
}

main()
	.then((result) => {
		console.log(result);
	})
	.catch((error) => {
		console.error(error);
	});
