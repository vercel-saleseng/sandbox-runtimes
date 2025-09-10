import { createSandbox } from './sandbox';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

async function main() {
	const repoUrl = 'https://github.com/vercel-saleseng/ship-25-nextjs-playground';
	const sandbox = await createSandbox(repoUrl);
	try {
		async function detectOrInstallDocker(): Promise<'docker' | 'none'> {
			try {
				const d = await sandbox.runCommand('docker', ['version']);
				await d.output();
				console.log('Detected container engine: docker');
				return 'docker';
			} catch (_) {}
			console.log('No Docker CLI found. Attempting to install Docker (best-effort)...');
			const detect = await sandbox.runCommand('bash', [
				'-lc',
				'if command -v dnf >/dev/null 2>&1; then echo dnf; elif command -v apt-get >/dev/null 2>&1; then echo apt; elif command -v apk >/dev/null 2>&1; then echo apk; elif command -v yum >/dev/null 2>&1; then echo yum; else echo none; fi',
			]);
			const pm = (await detect.output()).toString().trim();
			if (pm === 'none') {
				return 'none';
			}
			let installCmd = '';
			if (pm === 'dnf') {
				installCmd = 'sudo dnf install -y moby-engine moby-cli || dnf install -y moby-engine moby-cli';
			} else if (pm === 'apt') {
				installCmd =
					'(sudo apt-get update || apt-get update) && (sudo apt-get install -y docker.io || sudo apt-get install -y docker-ce || apt-get install -y docker.io || apt-get install -y docker-ce)';
			} else if (pm === 'apk') {
				installCmd = '(sudo apk add --no-cache docker || apk add --no-cache docker)';
			} else if (pm === 'yum') {
				installCmd =
					'(sudo yum install -y docker || yum install -y docker || sudo yum install -y moby-engine moby-cli || yum install -y moby-engine moby-cli)';
			}
			if (installCmd) {
				const install = await sandbox.runCommand('bash', ['-lc', installCmd]);
				if (install.exitCode !== 0) {
					const err = await install.stderr();
					console.error(`docker install failed (${pm}): ${err.toString()}`);
					return 'none';
				}
			}
			console.log('Checking if docker is installed');
			const which = await sandbox.runCommand('bash', ['-lc', 'command -v docker || true']);
			const whichOut = await which.output();
			console.log(`command -v docker: ${whichOut.toString().trim()}`);
			if (!whichOut.toString().trim()) {
				return 'none';
			}
			try {
				const info = await sandbox.runCommand('bash', [
					'-lc',
					'docker info >/dev/null 2>&1 || docker version >/dev/null 2>&1',
				]);
				await info.output();
			} catch (_) {
				console.warn('Docker daemon not available/accessible; skipping container run.');
				return 'none';
			}
			return 'docker';
		}

		const engine = await detectOrInstallDocker();
		if (engine === 'none') {
			console.warn('No usable container engine is available in this sandbox. Skipping Docker test.');
			return;
		}

		// Prepare a temp build context
		await sandbox.runCommand('bash', ['-lc', 'mkdir -p /tmp/docker-test']);
		const dockerfile = [
			'FROM alpine:3.19',
			'RUN echo "building image"',
			'CMD ["sh","-lc","echo hello from container && uname -a"]',
		].join('\n');
		await sandbox.writeFiles([{ path: '/tmp/docker-test/Dockerfile', stream: Buffer.from(dockerfile, 'utf8') }]);

		// Build image
		console.log('Building image...');
		const build = await sandbox.runCommand('bash', [
			'-lc',
			`cd /tmp/docker-test && ${engine} build -t sandbox-hello:latest .`,
		]);
		const buildOut = await build.output();
		console.log(buildOut.toString());

		// Run container
		console.log('Running container...');
		const run = await sandbox.runCommand('bash', ['-lc', `${engine} run --rm sandbox-hello:latest`]);
		const runOut = await run.output();
		console.log(`Container output: ${runOut.toString().trim()}`);
	} catch (error) {
		console.error('Failed to run Docker test in sandbox:', (error as Error).message);
		process.exitCode = 1;
	} finally {
		await sandbox.stop();
	}
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
