import { createSandbox } from './sandbox';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

export async function main() {
	const repoUrl = 'https://github.com/vercel-saleseng/ship-25-nextjs-playground';
	const sandbox = await createSandbox(repoUrl);
	let result = '';
	try {
		// Verify Go is available; if not, try to install it via detected package manager.
		async function ensureGo() {
			try {
				const v = await sandbox.runCommand('go', ['version']);
				const out = await v.output();
				console.log(`Go available: ${out.toString().trim()}`);
				return true;
			} catch (_) {
				console.log('Go not found. Attempting installation...');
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
							'(sudo apt-get update || apt-get update) && (sudo apt-get install -y golang-go || apt-get install -y golang-go)',
						]);
					} else if (pm === 'apk') {
						await sandbox.runCommand('bash', [
							'-lc',
							'(sudo apk add --no-cache go || apk add --no-cache go)',
						]);
					} else if (pm === 'yum') {
						await sandbox.runCommand('bash', [
							'-lc',
							'(sudo yum install -y golang || yum install -y golang)',
						]);
					}
				} catch (e) {
					console.error('Go installation attempt failed:', (e as Error).message);
					return false;
				}
				// Re-check
				try {
					const v2 = await sandbox.runCommand('go', ['version']);
					const out2 = await v2.output();
					console.log(`Go installed: ${out2.toString().trim()}`);
					return true;
				} catch (e) {
					console.error('Go still not available after install attempt:', (e as Error).message);
					return false;
				}
			}
		}

		const hasGo = await ensureGo();
		if (!hasGo) {
			throw new Error('Go is not available in this sandbox runtime. Consider using a runtime that includes Go.');
		}

		// Define and run a simple Go function by writing a temp file and running it
		const goProgram = [
			'package main',
			'',
			'import "fmt"',
			'',
			'func greet(name string) string {',
			'	return fmt.Sprintf("Hello, %s!", name)',
			'}',
			'',
			'func main() {',
			'	fmt.Println(greet("Sandbox"))',
			'}',
		].join('\n');

		const goPath = 'go_hello.go';
		await sandbox.writeFiles([{ path: goPath, stream: Buffer.from(goProgram, 'utf8') }]);

		const runCmd = await sandbox.runCommand('go', ['run', goPath]);
		const output = await runCmd.output();
		result = output.toString().trim();
		console.log(`Go program output: ${result}`);
	} catch (error) {
		console.error('Failed to run Go in sandbox:', (error as Error).message);
		throw error;
	} finally {
		await sandbox.stop();
	}
	return result;
}
