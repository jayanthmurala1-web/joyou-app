# Contributing

Thanks for helping. Bug reports, small fixes and new companies for the job list are all welcome.

## Before you start

- **Bug:** open an issue with the steps, what you expected and what happened.
- **Feature:** open an issue before writing code. Joyou stays small on purpose.
- **Security problem:** don't open an issue. See [SECURITY.md](SECURITY.md).
- **Missing company:** add one line to `jobs/src/shared/job-sources.ts`. It must use a public Greenhouse, Lever or Ashby board.

## Make a change

1. Set up the app: [Run it from source](docs/SETUP.md#run-it-from-source).
2. Read the rules in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#rules).
3. Keep the change to one thing. Add a test for new logic.
4. Run the checks:

   ```
   npm test
   npm run build
   cd jobs && npm test && npm run typecheck
   ```

5. Open a pull request saying what changed and how you tested it. Add a screenshot for UI changes.

## Not accepted

- Scraping LinkedIn, Indeed or any site that forbids it
- Anything that lets a resume claim something without a fact
- Anything that shows private facts to an AI
- Real user data, resumes or keys, including in tests

## License

By contributing, you agree that your work is licensed under [AGPL-3.0-only](LICENSE).
