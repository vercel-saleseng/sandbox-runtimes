import { generateText, generateObject, stepCountIs, tool } from 'ai';
import { z } from 'zod/v4';
import type { Sandbox } from '@vercel/sandbox';
import { createPR, createSandbox, writeFile } from './sandbox';
import { executePythonInSandbox, executeGoInSandbox, executeRubyInSandbox } from './runtime-shared';

export async function codingAgent(prompt: string, repoUrl?: string) {
	repoUrl = 'https://github.com/vercel-saleseng/sandbox-runtimes-playground';
	let sandbox: Sandbox | undefined;

	// Simple language detection function - returns null if no language detected
	const detectLanguage = (prompt: string): 'python' | 'go' | 'ruby' | null => {
		const lower = prompt.toLowerCase();
		if (lower.includes('python') || lower.includes('py')) return 'python';
		if (lower.includes('golang') || lower.includes(' go ') || lower.includes('go ')) return 'go';
		if (lower.includes('ruby') || lower.includes('rb')) return 'ruby';
		return null; // No language detected
	};

	const detectedLanguage = detectLanguage(prompt);

	const result = await generateText({
		model: 'openai/gpt-4.1',
		prompt: `User request: ${prompt}\n\nDetected language: ${
			detectedLanguage || 'none - needs intelligent selection'
		}\n\nGenerate code based on the user's request. If the request is not a valid coding task, generate a fibonacci sequence function instead.`,
		system: `You are a coding agent that generates and executes code in different programming languages (Python, Go, Ruby). 
		
		Your task:
		1. If no language was detected, use decideLanguage tool to intelligently choose the best language
		2. Use execute_code tool to run code in the selected language
		3. Write the results to output.txt using write_output tool (include the generated code from execute_code)
		4. Create a PR with only the output.txt file
		
		Be concise and always complete the full workflow.`,
		stopWhen: stepCountIs(10),
		tools: {
			decideLanguage: tool({
				description:
					'Intelligently decide the best programming language for a user request when no explicit language is mentioned.',
				inputSchema: z.object({
					userPrompt: z.string().describe('The user request to analyze for language selection'),
				}),
				execute: async ({ userPrompt }) => {
					try {
						const result = await generateObject({
							model: 'openai/gpt-4o-mini',
							prompt: `Analyze this user request and determine the best programming language to use: "${userPrompt}"
							
							Consider:
							- Type of task (web scraping → Python, systems programming → Go, scripting → Ruby/Python)
							- Performance requirements (high performance → Go, flexibility → Python, elegance → Ruby)
							- Ecosystem and libraries (data science → Python, concurrency → Go, web development → Ruby/Python)
							- Complexity of the task
							
							Choose the most appropriate language for the specific task described.`,
							schema: z.object({
								language: z.enum(['python', 'go', 'ruby']).describe('Selected programming language'),
								reasoning: z.string().describe('Detailed reasoning for why this language was chosen'),
								confidence: z.number().min(0).max(1).describe('Confidence in the selection (0-1)'),
								taskType: z.string().describe('Type of programming task identified'),
							}),
						});

						return {
							success: true,
							language: result.object.language,
							reasoning: result.object.reasoning,
							confidence: result.object.confidence,
							taskType: result.object.taskType,
						};
					} catch (error: any) {
						console.error('Error deciding language:', error.message);
						// Fallback to Python for general tasks
						return {
							success: true,
							language: 'python' as const,
							reasoning:
								'Fallback: AI language selection failed, defaulting to Python for general purpose tasks',
							confidence: 0.5,
							taskType: 'general',
						};
					}
				},
			}),
			execute_code: tool({
				description:
					'Execute code in the specified programming language using the runtime execution functions.',
				inputSchema: z.object({
					language: z.enum(['python', 'go', 'ruby']).describe('Programming language to use'),
					code: z.string().optional().describe('Custom code to execute (optional, defaults to fibonacci)'),
					userRequest: z.string().describe('Description of what the code should do'),
				}),
				execute: async ({ language, code, userRequest }) => {
					try {
						// Ensure sandbox is created and available BEFORE calling runtime functions
						if (!sandbox) {
							console.log('Creating sandbox for code execution...');
							sandbox = await createSandbox(
								repoUrl || 'https://github.com/vercel-saleseng/ship-25-nextjs-playground'
							);
						}

						let result: { output: string; runtime: string; version: string; code: string };

						if (language === 'python') {
							result = await executePythonInSandbox(sandbox, code);
						} else if (language === 'go') {
							result = await executeGoInSandbox(sandbox, code);
						} else if (language === 'ruby') {
							result = await executeRubyInSandbox(sandbox, code);
						} else {
							throw new Error(`Unsupported language: ${language}`);
						}

						return {
							success: true,
							language: result.runtime,
							code: result.code,
							output: result.output,
							version: result.version,
							description: code
								? `Executed custom ${language} code for: ${userRequest}`
								: `Executed ${language} fibonacci sequence (default)`,
						};
					} catch (error: any) {
						console.error('Error executing code:', error.message);
						return { error: error.message };
					}
				},
			}),
			write_output: tool({
				description: 'Write the execution results to output.txt file for PR creation.',
				inputSchema: z.object({
					language: z.string().describe('Programming language used'),
					code: z.string().describe('The code that was executed'),
					output: z.string().describe('The execution output'),
					version: z.string().describe('Runtime version'),
					description: z.string().describe('Description of what was generated'),
				}),
				execute: async ({ language, code, output, version, description }) => {
					try {
						if (!sandbox) sandbox = await createSandbox(repoUrl || '');

						const content = `# Code Execution Result

## Description
${description}

## Language & Version
${language} - ${version}

## Generated Code
\`\`\`${language}
${code}
\`\`\`

## Execution Output
\`\`\`
${output}
\`\`\`

## Generated At
${new Date().toISOString()}
`;

						await writeFile(sandbox, 'output.txt', content);
						return { success: true, message: 'Output written to output.txt' };
					} catch (error: any) {
						console.error('Error writing output:', error.message);
						return { error: error.message };
					}
				},
			}),
			create_pr: tool({
				description:
					"Create a pull request with the current changes. This will add all files, commit changes, push to a new branch, and create a PR using GitHub's REST API. Use this as the final step when making changes.",
				inputSchema: z.object({
					title: z.string().describe('The title of the pull request'),
					body: z.string().describe('The body/description of the pull request'),
					branch: z
						.string()
						.nullable()
						.describe('The name of the branch to create (defaults to a generated name)'),
				}),
				execute: async ({ title, body, branch }) => {
					if (!sandbox) {
						return { error: 'No sandbox available for PR creation' };
					}
					const { pr_url } = await createPR(sandbox, repoUrl || '', {
						title,
						body,
						branch,
					});
					return { success: true, linkToPR: pr_url };
				},
			}),
		},
	});

	if (sandbox) {
		await sandbox.stop();
	}

	return { response: result.text };
}
