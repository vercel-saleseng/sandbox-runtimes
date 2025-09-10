import { createSandbox } from './sandbox';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

export async function main() {
	const repoUrl = 'https://github.com/vercel-saleseng/ship-25-nextjs-playground';
	const sandbox = await createSandbox(repoUrl);
	let result = '';
	try {
		// Verify Python is available; if not, try to install it via detected package manager.
		async function ensurePython() {
			try {
				const v3 = await sandbox.runCommand('python3', ['-V']);
				const out3 = await v3.output();
				console.log(`Python available: ${out3.toString().trim()}`);
				return true;
			} catch (_) {}

			try {
				const v = await sandbox.runCommand('python', ['-V']);
				const out = await v.output();
				console.log(`Python available: ${out.toString().trim()}`);
				return true;
			} catch (_) {
				console.log('Python not found. Attempting installation...');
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
							'(sudo apt-get update || apt-get update) && (sudo apt-get install -y python3 || apt-get install -y python3)',
						]);
					} else if (pm === 'apk') {
						await sandbox.runCommand('bash', [
							'-lc',
							'(sudo apk add --no-cache python3 || apk add --no-cache python3)',
						]);
					} else if (pm === 'yum') {
						await sandbox.runCommand('bash', [
							'-lc',
							'(sudo yum install -y python3 || yum install -y python3)',
						]);
					}
				} catch (e) {
					console.error('Python installation attempt failed:', (e as Error).message);
					return false;
				}
				// Re-check
				try {
					const v2 = await sandbox.runCommand('python3', ['-V']);
					const out2 = await v2.output();
					console.log(`Python installed: ${out2.toString().trim()}`);
					return true;
				} catch (_) {
					try {
						const v2b = await sandbox.runCommand('python', ['-V']);
						const out2b = await v2b.output();
						console.log(`Python installed: ${out2b.toString().trim()}`);
						return true;
					} catch (e2) {
						console.error('Python still not available after install attempt:', (e2 as Error).message);
						return false;
					}
				}
			}
		}

		const hasPython = await ensurePython();
		if (!hasPython) {
			throw new Error(
				'Python is not available in this sandbox runtime. Consider using a runtime that includes Python.'
			);
		}

		// Resolve which binary to use
		let pyBin = 'python3';
		try {
			const v3 = await sandbox.runCommand('python3', ['-V']);
			await v3.output();
			pyBin = 'python3';
		} catch (_) {
			pyBin = 'python';
		}

		// Define and run a simple Python function via -c
		const pythonProgram = ['def greet(name):', '\treturn f"Hello, {name}!"', '', 'print(greet("Sandbox"))'].join(
			'\n'
		);

		const runCmd = await sandbox.runCommand(pyBin, ['-c', pythonProgram]);
		const output = await runCmd.output();
		result = output.toString().trim();
		console.log(`Python program output: ${result}`);
	} catch (error) {
		console.error('Failed to run Python in sandbox:', (error as Error).message);
		throw error;
	} finally {
		await sandbox.stop();
	}
	return result;
}
