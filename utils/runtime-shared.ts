import type { Sandbox } from '@vercel/sandbox';

export async function executePythonInSandbox(
	sandbox: Sandbox,
	code?: string
): Promise<{ output: string; runtime: string; version: string; code: string }> {
	let result = '';
	let versionOutput = '';
	let pythonProgram = '';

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

		// Capture Python version
		const versionCmd = await sandbox.runCommand(pyBin, ['-V']);
		versionOutput = (await versionCmd.output()).toString().trim();

		// Use provided code or default to Fibonacci
		pythonProgram =
			code ||
			[
				'def fib(n):',
				'\tseq = []',
				'\ta, b = 0, 1',
				'\tfor _ in range(n):',
				'\t\tseq.append(a)',
				'\t\ta, b = b, a + b',
				'\treturn seq',
				'',
				'print(", ".join(map(str, fib(15))))',
			].join('\n');

		const runCmd = await sandbox.runCommand(pyBin, ['-c', pythonProgram]);
		const output = await runCmd.output();
		const programOutput = output.toString().trim();
		result = programOutput;
		console.log(`Python program output: ${versionOutput}\n${programOutput}`);
	} catch (error) {
		console.error('Failed to run Python in sandbox:', (error as Error).message);
		throw error;
	}
	return { output: result, runtime: 'python', version: versionOutput, code: pythonProgram };
}

export async function executeGoInSandbox(
	sandbox: Sandbox,
	code?: string
): Promise<{ output: string; runtime: string; version: string; code: string }> {
	let result = '';
	let versionOutput = '';
	let goProgram = '';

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

		// Capture Go version
		const versionCmd = await sandbox.runCommand('go', ['version']);
		versionOutput = (await versionCmd.output()).toString().trim();

		// Use provided code or default to Fibonacci
		goProgram =
			code ||
			[
				'package main',
				'',
				'import "fmt"',
				'',
				'func fib(n int) []int {',
				'	if n <= 0 {',
				'		return []int{}',
				'	}',
				'	seq := make([]int, n)',
				'	seq[0] = 0',
				'	if n > 1 {',
				'		seq[1] = 1',
				'	}',
				'	for i := 2; i < n; i++ {',
				'		seq[i] = seq[i-1] + seq[i-2]',
				'	}',
				'	return seq',
				'}',
				'',
				'func main() {',
				'	seq := fib(15)',
				'	for i, v := range seq {',
				'		if i > 0 {',
				'			fmt.Print(", ")',
				'		}',
				'		fmt.Print(v)',
				'	}',
				'	println()',
				'}',
			].join('\n');

		const goPath = 'go_program.go';
		await sandbox.writeFiles([{ path: goPath, stream: Buffer.from(goProgram, 'utf8') }]);

		const runCmd = await sandbox.runCommand('go', ['run', goPath]);
		const output = await runCmd.output();
		const programOutput = output.toString().trim();
		result = programOutput;
		console.log(`Go program output: ${versionOutput}\n${programOutput}`);
	} catch (error) {
		console.error('Failed to run Go in sandbox:', (error as Error).message);
		throw error;
	}
	return { output: result, runtime: 'go', version: versionOutput, code: goProgram };
}

export async function executeRubyInSandbox(
	sandbox: Sandbox,
	code?: string
): Promise<{ output: string; runtime: string; version: string; code: string }> {
	let result = '';
	let versionOutput = '';
	let rubyProgram = '';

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

		// Use provided code or default to Fibonacci
		rubyProgram =
			code ||
			[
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
	}
	return { output: result, runtime: 'ruby', version: versionOutput, code: rubyProgram };
}
