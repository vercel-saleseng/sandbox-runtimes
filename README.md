# Multi-Language Code Execution Agent with Vercel Sandbox

This project provides an intelligent coding agent that can generate, execute, and create pull requests with code in multiple programming languages using Vercel Sandbox for secure untrusted code execution.

## Features

✨ **Multi-Language Support**: Generate and execute code in Python, Go, and Ruby  
🤖 **AI-Powered**: Uses GPT-4 to understand user requests and generate appropriate code  
🔒 **Secure Execution**: Runs untrusted code safely in isolated Vercel Sandboxes  
📝 **Automatic Documentation**: Creates detailed output with code, results, and metadata  
🔄 **GitHub Integration**: Automatically creates pull requests with execution results  
⚡ **Modular Architecture**: Clean separation of runtime execution and agent logic

## APIs

-   **Runtime Execution API**: `GET /api/runtime/[runtime]` — runs a simple fibonacci program in Go, Python, or Ruby inside a Sandbox and returns their output
-   **Coding Agent API**: `POST /api/agent` — intelligent agent that generates code based on prompts, executes it, and creates PRs with results

## Setup

1. Install the Vercel CLI: `npm i -g vercel`
1. Deploy this repo with the button above.
1. Clone the new repo locally.
1. Link to Vercel project: `vercel link`
1. Pull environment variables: `vercel env pull` (may need team/project IDs too)
1. Install dependencies: `pnpm install`
1. Start dev server: `vercel dev`

## Environment Variables

-   `VERCEL_OIDC_TOKEN` - For AI Gateway and Sandbox (automatically added when you run `vercel env pull`)
-   `GITHUB_TOKEN` - GitHub personal access token for creating pull requests
-   `AI_GATEWAY_API_KEY` - AI Gateway API key in case you don't want to use `VERCEL_OIDC_TOKEN`

### GitHub Personal Access Token

To create a GitHub Personal Access Token (PAT):

1. Go to https://github.com/settings/personal-access-tokens
2. Click "Generate new token"
3. Give it a descriptive name
4. Set repository access to "All repositories"
5. Add the following repository permissions:
    - Issues: Read and write
    - Pull requests: Read and write
6. Click "Generate token"
7. Copy the token immediately (you won't be able to see it again)
8. Add it to your `.env.local` file as `GITHUB_TOKEN`

## Contributing

Contributions are welcome! To contribute to this project, please follow these steps:

1. Fork the repository.
2. Create a new branch for your feature or bug fix.
3. Commit your changes with clear and descriptive messages.
4. Push your branch to your fork.
5. Open a pull request describing your changes.

Please ensure your code follows the existing style and includes appropriate tests if applicable.

## Usage

### Runtime Execution API

Run a small program in an ephemeral Vercel Sandbox for a given runtime and return its stdout.

Supported values for `runtime`:

-   `go`
-   `python`
-   `ruby`

Examples:

```bash
curl -X get https://sandbox-runtimes.vercel.app/api/runtime/go

curl -X get https://sandbox-runtimes.vercel.app/api/runtime/python

curl -X get https://sandbox-runtimes.vercel.app/api/runtime/ruby
```

Response shape:

-   Success: `{ output: string, runtime: string, version: string}`
-   Error: `{ "error": "message" }`

### Coding Agent API

The coding agent intelligently generates and executes code based on natural language prompts, then creates pull requests with the results.

#### How it works:

1. **Language Detection**: Automatically detects the best programming language for your request
2. **Code Generation**: Creates appropriate code or defaults to fibonacci sequence for non-coding requests
3. **Secure Execution**: Runs code in isolated Vercel Sandbox with runtime auto-installation
4. **Documentation**: Creates formatted output with code, execution results, and metadata
5. **GitHub Integration**: Automatically creates PR with `output.txt` containing all results

#### Example Usage:

```bash
curl -X POST https://your-app.vercel.app/api/agent \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "Write a Python function to calculate prime numbers up to 100"
  }'
```

```bash
curl -X POST https://your-app.vercel.app/api/agent \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "Create a Go program that sorts an array of integers"
  }'
```

```bash
curl -X POST https://your-app.vercel.app/api/agent \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "Write Ruby code to parse JSON and extract specific fields"
  }'
```

#### Request Body:

-   `prompt` (string) — Natural language description of what code you want generated and executed

#### Response:

-   `{ result: { response: string } }` — Agent's response with details about execution and PR creation

#### Output:

The agent creates a pull request in the configured repository with an `output.txt` file containing:

-   Description of what was generated
-   Programming language and version used
-   Complete source code that was executed
-   Execution output/results
-   Timestamp of generation

## Development

### Testing Individual Runtimes

You can test each runtime individually using the provided npm scripts:

```bash
# Test Python runtime
npm run test:python

# Test Go runtime
npm run test:go

# Test Ruby runtime
npm run test:ruby

# Test all runtimes
npm run test:all
```

### Architecture

The project uses a modular architecture:

-   `utils/agent.ts` - Main coding agent with AI-powered workflow
-   `utils/runtime-shared.ts` - Shared runtime execution functions that accept sandbox instances
-   `utils/runtime-*.ts` - Individual runtime modules for standalone testing
-   `utils/sandbox.ts` - Vercel Sandbox utilities and GitHub integration
-   `api/agent.ts` - HTTP API endpoint for the coding agent
-   `api/runtime/[runtime].ts` - HTTP API endpoints for direct runtime execution
