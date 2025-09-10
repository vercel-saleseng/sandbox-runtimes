import { main as runGo } from '../../utils/go.test';
import { main as runPython } from '../../utils/python.test';
import { main as runRuby } from '../../utils/ruby.test';

export async function POST(request: Request) {
	const url = new URL(request.url);
	const segments = url.pathname.split('/').filter(Boolean);
	const runtime = segments[segments.length - 1];
	try {
		let result: { output: string; runtime: string; version: string } | undefined;
		if (runtime === 'go') {
			result = await runGo();
		} else if (runtime === 'python') {
			result = await runPython();
		} else if (runtime === 'ruby') {
			result = await runRuby();
		} else {
			return new Response(JSON.stringify({ error: 'Unsupported runtime' }), {
				status: 400,
				headers: { 'Content-Type': 'application/json' },
			});
		}
		return new Response(JSON.stringify(result), {
			headers: { 'Content-Type': 'application/json' },
		});
	} catch (e: unknown) {
		const message = e instanceof Error ? e.message : String(e);
		console.error(e);
		return new Response(JSON.stringify({ error: 'An error occurred', details: message }), {
			status: 500,
			headers: { 'Content-Type': 'application/json' },
		});
	}
}
