import { createSandbox } from './sandbox';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

export async function main(): Promise<{ output: string; runtime: string; version: string }> {
	const repoUrl = 'https://github.com/vercel-saleseng/ship-25-nextjs-playground';
	const sandbox = await createSandbox(repoUrl);
	let result = '';
	let versionOutput = '';
	try {
		// Verify Ruby is available; if not, try to install it via detected package manager.
		async function ensureRuby() {
			try {
				const v = await sandbox.runCommand('ruby', ['-v']);
				const out = await v.output();
				console.log(`Ruby available: ${out.toString().trim()}`);
				return true;
			} catch (_) {
				console.log('Ruby not found. Attempting installation...');
				// Detect package manager
				const detect = await sandbox.runCommand('bash', [
					'-lc',
					'if command -v apt-get >/dev/null 2>&1; then echo apt; elif command -v apk >/dev/null 2>&1; then echo apk; elif command -v yum >/dev/null 2>&1; then echo yum; else echo none; fi',
				]);
				const pm = (await detect.output()).toString().trim();
				if (pm === 'none') {
					const pathEnv = await sandbox.runCommand('bash', ['-lc', 'echo $PATH']);
					console.error(
						`No supported package manager available in sandbox. PATH=${(await pathEnv.output())
							.toString()
							.trim()}`
					);
					return false;
				}
				try {
					if (pm === 'apt') {
						await sandbox.runCommand('bash', [
							'-lc',
							'(sudo apt-get update || apt-get update) && (sudo apt-get install -y ruby-full || apt-get install -y ruby-full)',
						]);
					} else if (pm === 'apk') {
						await sandbox.runCommand('bash', [
							'-lc',
							'(sudo apk add --no-cache ruby ruby-bundler || apk add --no-cache ruby ruby-bundler)',
						]);
					} else if (pm === 'yum') {
						await sandbox.runCommand('bash', ['-lc', '(sudo yum install -y ruby || yum install -y ruby)']);
					}
				} catch (e) {
					console.error('Ruby installation attempt failed:', (e as Error).message);
					return false;
				}
				// Re-check
				try {
					const v2 = await sandbox.runCommand('ruby', ['-v']);
					const out2 = await v2.output();
					console.log(`Ruby installed: ${out2.toString().trim()}`);
					return true;
				} catch (e) {
					console.error('Ruby still not available after install attempt:', (e as Error).message);
					return false;
				}
			}
		}

		const hasRuby = await ensureRuby();
		if (!hasRuby) {
			throw new Error(
				'Ruby is not available in this sandbox runtime. Consider using a runtime that includes Ruby.'
			);
		}

		// Capture Ruby version
		const versionCmd = await sandbox.runCommand('ruby', ['-v']);
		versionOutput = (await versionCmd.output()).toString().trim();

		// Define and run a Ruby Fibonacci program via -e
		const rubyProgram = [
			'def fib(n)',
			'  seq = []',
			'  a, b = 0, 1',
			'  n.times do',
			'    seq << a',
			'    a, b = b, a + b',
			'  end',
			'  seq',
			'end',
			'',
			'puts fib(15).join(", ")',
		].join('\n');

		const runCmd = await sandbox.runCommand('ruby', ['-e', rubyProgram]);
		const output = await runCmd.output();
		const programOutput = output.toString().trim();
		result = programOutput;
		console.log(`Ruby program output: ${versionOutput}\n${programOutput}`);
	} catch (error) {
		console.error('Failed to run Ruby in sandbox:', (error as Error).message);
		throw error;
	} finally {
		await sandbox.stop();
	}
	return { output: result, runtime: 'ruby', version: versionOutput };
}
