# Changelog

## Unreleased

### Changed
- Deploy workflow no longer tracks generated docgen state, so doc generation changes no longer trigger or affect deployments


### Added
- Reading list endpoints with POST/DELETE support, backed by a new `ReadingListService` and model updates
- Book advice and reading profile features, including an `AdviceService` for generating book recommendations and profile grading
- Student–teacher linking endpoints and service
- Admin controller and `RoleService` for role management, plus an `assignRole` script
- New error types: `ConflictError`, `ForbiddenError`, `NotFoundError`, and `UnauthorizedError`
- Comprehensive OpenAPI specification (`openapi.json`) with an export script and schema definitions in `Controllers/Schemas.ts`
- Sequelize migrations for the initial schema and a role-title uniqueness dedupe, along with `.sequelizerc` and `db/config.js`
- Test suites for Admin, Auth, Advice, AuthService, RoleService, and error classes, plus shared test helpers
- Documentation: database architecture and ERD docs, expanded README, and a doc generation pipeline (`scripts/docgen.py`, `docgen.json`, docgen workflow)
- Docker support: `Dockerfile`, `.dockerignore`, and a `deploy/` directory with docker-compose, Caddyfile, env example, and deploy docs
- CI workflow, deploy workflow, and Dependabot configuration
- ESLint flat config (`eslint.config.mjs`)

### Changed
- Separated concerns by introducing a service layer (`BookService`, `UserService`, `ReadingListService`, `ReadingProfileService`, `StudentTeacherService`) and a new `src/app.ts`
- Expanded `BookController` and `AuthController`, with `AuthService` and auth flow updates
- Updated `User`, `Book`, `ReadingList`, `Role` models and associations
- Revised README and removed `FunctionalRequirements.md`

### Fixed
- Fixed the default fetch path in the book GET endpoint
