# Contributing to FlagLens

Thank you for your interest in contributing to FlagLens! This document provides guidelines for contributing to the project.

## Getting Started

### Prerequisites

- Docker and Docker Compose
- Node.js >= 18
- npm
- Git

### Development Setup

1. **Clone the repository**:
   ```bash
   git clone <repository-url>
   cd flaglens
   ```

2. **Start Flagsmith**:
   ```bash
   docker compose up -d
   ```

3. **Configure environment**:
   ```bash
   cp .env.example .env
   # Edit .env with your Flagsmith API token and environment key
   ```

4. **Install and run each component**:

   Backend:
   ```bash
   cd backend && npm install && npm run dev
   ```

   Frontend:
   ```bash
   cd frontend && npm install && npm run dev
   ```

   CLI:
   ```bash
   cd cli && npm install && npm run build
   ```

   VS Code Extension:
   ```bash
   cd vscode-extension && npm install && npm run compile
   ```

## Project Structure

- `backend/` — Express API server (TypeScript)
- `frontend/` — React dashboard (TypeScript + Tailwind)
- `cli/` — Command-line tool (TypeScript)
- `vscode-extension/` — VS Code extension (TypeScript)
- `docs/` — Documentation

## Code Style

- Use TypeScript for all new code
- Follow existing code conventions and formatting
- Use meaningful variable and function names
- Add JSDoc comments for public APIs
- Use Tailwind CSS utility classes for styling (no inline styles or CSS modules)

## Making Changes

1. Create a feature branch from `main`
2. Make your changes with clear, descriptive commit messages
3. Test your changes against a running Flagsmith instance
4. Update documentation if needed
5. Submit a pull request with a description of your changes

## Testing

Before submitting:

1. Verify all components start without errors
2. Test against a running self-hosted Flagsmith instance
3. Confirm flag read/write operations work end-to-end
4. Check the TypeScript compilation succeeds (`npm run build` in each package)

## Reporting Issues

When reporting bugs, please include:

- Steps to reproduce
- Expected behavior
- Actual behavior
- Environment details (OS, Node.js version, Docker version)
- Relevant error messages or screenshots

## License

By contributing to FlagLens, you agree that your contributions will be licensed under the MIT License.
