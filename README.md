# Running different runtimes in a Vercel Sandbox

This project now exposes two APIs:

-   Runtime Execution API: `POST /api/runtime/[runtime]` — runs simple programs in Go, Python, or Ruby inside a Sandbox and returns their output
-   (Legacy) Coding Agent API: `POST /api/agent` — asks the agent to make code changes in a repository and optionally open a PR

## Setup

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fvercel-labs%2Fship-25-agents-workshop-starter&project-name=vercel-ship-25-coding-agent&repository-name=vercel-ship-25-coding-agent&demo-title=Ship%202025%20Agents%20Workshop%20Companion%20Site&demo-url=https%3A%2F%2Fship-25-agents-workshop.vercel.app%2Fdocs)

1. Install the Vercel CLI: `npm i -g vercel`
1. Deploy this repo with the button above.
1. Clone the new repo locally.
1. Link to Vercel project: `vercel link`
1. Pull environment variables: `vercel env pull` (may need team/project IDs too)
1. Install dependencies: `pnpm install`
1. Start dev server: `vercel dev`

## Environment Variables

-   `VERCEL_OIDC_TOKEN` - For AI Gateway and Sandbox (this will be automatically added when you run `vercel dev`)
-   `GITHUB_TOKEN` - GitHub personal access token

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
curl -X POST https://sandbox-runtimes.vercel.app/api/runtime/go

curl -X POST https://sandbox-runtimes.vercel.app/api/runtime/python

curl -X POST https://sandbox-runtimes.vercel.app/api/runtime/ruby
```

Response shape:

-   Success: `{ "result": "...program output..." }`
-   Error: `{ "error": "message" }`

### (Legacy) Coding Agent API

Use this to ask the agent to make code changes in a repository and optionally open a PR.

```bash
curl -X POST https://sandbox-runtimes.vercel.app/api/agent \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "Create an API route that logs the current ISO time",
    "repoUrl": "https://github.com/vercel-saleseng/vercel-ship-25-coding-agent"
  }'
```

Body:

-   `prompt` (string) — what you want the agent to do
-   `repoUrl` (string) — GitHub repository URL the agent should operate on

Response:

-   `{ result: { response: string } }`
