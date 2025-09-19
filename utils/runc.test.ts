import { createSandbox } from './sandbox';
import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import path from 'node:path';

dotenv.config({ path: '.env.local' });

/*
To save the image (using Podman):

```
mkdir -p images/hello-world
cd images

# Pull the image (for amd64)
podman pull hello-world --arch amd64

# Export the image into a tarball, which contains all layers
podman save hello-world --output hello-world.tar

# Extract the tarball into a local folder
tar -xf hello-world.tar -C hello-world

# Squash all layers into a single root FS
rm -rf bundle || true
mkdir -p bundle/rootfs
for l in $(jq -r '.[0].Layers[]' hello-world/manifest.json); do
    tar -xf hello-world/$l -C bundle/rootfs
done

# Generate a config.json
runc spec
mv config.json bundle/

# Set the command and disable the terminal in the container (since we don't have a TTY in the sandbox)
cat config.json | jq '.process.args=["/usr/local/bin/podman_hello_world"]' | jq '.process.terminal=false' > bundle/config.json

# Create the tarball of the OCI image
tar -C "$(pwd)/bundle" -cvzf hello-world.tar.gz ./
```
*/

async function main() {
	const repoUrl = 'https://github.com/vercel-saleseng/ship-25-nextjs-playground';
	const sandbox = await createSandbox(repoUrl);
	try {
		async function installRunc() {
			console.log('Installing runc package...')
			const installCmd = await sandbox.runCommand({
				cmd: 'dnf',
				args: ['install', '-y', 'runc'],
				//stderr: process.stderr,
				//stdout: process.stdout,
				sudo: true,
			})
			if (installCmd.exitCode !== 0) {
				throw new Error('Failed to install runc: '+(await extractCmd.stdout()))
			}
		}

		// Create the directory where we'll be working in
		await sandbox.runCommand({
			cmd: 'mkdir',
			args: ['-p', '/vercel/sandbox/images/hello-world/bundle'],
			//stderr: process.stderr,
    		//stdout: process.stdout,
		})

		// Copy the tarball with the container image
		const helloWorld = await fs.readFile(path.join(__dirname, 'images/hello-world.tar.gz'))
		await sandbox.writeFiles([
			{path: '/vercel/sandbox/images/hello-world/image.tar.gz', content: helloWorld},
		])

		// Extract the image
		console.log('Extracting archive...')
		const extractCmd = await sandbox.runCommand({
			cwd: '/vercel/sandbox/images/hello-world',
			cmd: 'tar',
			args: ['-xzvf', 'image.tar.gz', '-C', '/vercel/sandbox/images/hello-world/bundle'],
			//stderr: process.stderr,
    		//stdout: process.stdout,
		})
		if (extractCmd.exitCode != 0) {
			throw new Error('Failed to extract image: '+(await extractCmd.stdout()))
		}

		// Install runc
		await installRunc()

		// Run container
		console.log('Running container...');
		const runCmd = await sandbox.runCommand({
			cwd: '/vercel/sandbox/images/hello-world/bundle',
			cmd: 'runc',
			args: ['run', '-b', '.', 'hello-world'],
			sudo: true,
			stderr: process.stderr,
    		stdout: process.stdout,
		})
		if (runCmd.exitCode != 0) {
			throw new Error(`Failed to run container (${runCmd.exitCode}): ${(await runCmd.stdout())}`)
		}
	} catch (error) {
		console.error('Failed to run test in sandbox:', error);
		process.exitCode = 1;
	} finally {
		await sandbox.stop();
	}
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
