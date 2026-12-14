# Job Board API

A REST API for a job board, built with Node.js, Express and MongoDB. Recruiters post jobs and manage applications; candidates browse jobs and apply with a cover letter and a CV. It includes JWT authentication, role-based access control, input validation and automated data retention.

**Status:** core features are complete and manually tested with Postman. CV upload is the feature currently in development, followed by pagination and search, automated tests and deployment.

## What it does

There are two kinds of users:

- **Candidates** browse jobs, apply with a cover letter (and, once CV upload ships, a CV), and can delete their application at any time.
- **Recruiters** (admins) post jobs, review the applications they receive and set a status on each one.

Key design decisions:

- **One open application per job.** A candidate can't flood a posting with duplicates. After a rejection, or after deleting the old one, they can apply again.
- **Two-stage deletion for candidates.** A deleted application disappears from the recruiter's inbox immediately and stays in a 30-day trash, where it can be restored or deleted permanently.
- **Retention for recruiters.** Applications contain personal data, so recruiters archive instead of deleting. A nightly job removes applications once the configurable retention period ends. The defaults in `.env.example` are placeholders; a real deployment would set them with legal advice.
- **Scoped access.** Every recruiter query is limited to jobs that recruiter posted.
- **Applications are frozen after submission.** Like on LinkedIn or Indeed, a submitted application does not change under the recruiter's feet. To change it, a candidate withdraws and applies again.

## Feature status

| Feature                                     | Status         |
| ------------------------------------------- | -------------- |
| Registration, login, JWT, roles             | Done           |
| Job posting with trash and recovery         | Done           |
| Applications, statuses, archive             | Done           |
| Candidate delete, restore, permanent delete | Done           |
| Nightly data-retention cleanup              | Done           |
| Input validation                            | Done           |
| CV upload (cloud storage)                   | In development |
| Saved jobs and recently viewed              | Planned        |
| Pagination, search and filters              | Planned        |
| Rate limiting and security hardening        | Planned        |
| Automated tests                             | Planned        |
| API documentation (Swagger)                 | Planned        |
| Deployment                                  | Planned        |

## Tech

Node.js, Express, MongoDB with Mongoose, JSON Web Tokens for login, bcryptjs for password hashing, express-validator for input checks, node-cron for the nightly cleanup, and Helmet, CORS and Morgan for security headers, cross-origin access and request logging. CV files will use Multer for uploads and Cloudinary for storage.

## Running it locally

You need Node.js 18 or newer and a MongoDB database. A free MongoDB Atlas cluster is enough.

```bash
git clone https://github.com/Francis-O-dev/jobboard-server.git
cd jobboard-server
npm install
cp .env.example .env
```

Fill in `.env`, then start the server:

```bash
npm run dev
```

It runs on `http://localhost:5000`.

| Variable                    | What it's for                                   |
| --------------------------- | ----------------------------------------------- |
| `PORT`                      | Port the server listens on                      |
| `MONGO_URI`                 | Your MongoDB connection string                  |
| `JWT_SECRET`                | A long random string used to sign tokens        |
| `JWT_EXPIRES_IN`            | How long a token lasts, for example `7d`        |
| `NODE_ENV`                  | `development` or `production`                   |
| `RETENTION_MONTHS`          | Months to keep pending or rejected applications |
| `RETENTION_MONTHS_ACCEPTED` | Months to keep accepted applications            |

## Endpoints

Protected routes expect the header `Authorization: Bearer <token>`.

**Auth**

| Method | Path                 | Who    |
| ------ | -------------------- | ------ |
| POST   | `/api/auth/register` | Anyone |
| POST   | `/api/auth/login`    | Anyone |

**Jobs**

| Method | Path                      | Who                                       |
| ------ | ------------------------- | ----------------------------------------- |
| GET    | `/api/jobs`               | Anyone                                    |
| GET    | `/api/jobs/:id`           | Anyone                                    |
| POST   | `/api/jobs`               | Recruiter                                 |
| PUT    | `/api/jobs/:id`           | Recruiter                                 |
| DELETE | `/api/jobs/:id`           | Recruiter (moves to trash)                |
| GET    | `/api/jobs/trash`         | Recruiter                                 |
| PUT    | `/api/jobs/:id/recover`   | Recruiter                                 |
| DELETE | `/api/jobs/:id/permanent` | Recruiter (also removes its applications) |
| POST   | `/api/jobs/:id/apply`     | Candidate                                 |

**Applications, candidate side**

| Method | Path                              | What it does       |
| ------ | --------------------------------- | ------------------ |
| GET    | `/api/applications/me`            | My applications    |
| DELETE | `/api/applications/:id`           | Move to trash      |
| GET    | `/api/applications/me/trash`      | My trash           |
| PUT    | `/api/applications/:id/recover`   | Restore from trash |
| DELETE | `/api/applications/:id/permanent` | Delete for good    |

**Applications, recruiter side**

| Method | Path                              | What it does                                        |
| ------ | --------------------------------- | --------------------------------------------------- |
| GET    | `/api/applications`               | Inbox for my jobs                                   |
| GET    | `/api/applications/archived`      | Archived applications                               |
| GET    | `/api/applications/:id`           | Open one application                                |
| PUT    | `/api/applications/:id/status`    | Set status: pending, reviewed, accepted or rejected |
| PUT    | `/api/applications/:id/archive`   | Archive                                             |
| PUT    | `/api/applications/:id/unarchive` | Bring back to the inbox                             |

## Folder structure

```
src/
  config/        database connection
  controllers/   what happens when a route is hit
  jobs/          the nightly cleanup
  middleware/    auth, roles, validation
  models/        Mongoose schemas
  routes/        URLs
  utils/         small shared helpers
  validators/    input rules
scripts/         one-off database maintenance scripts
```

A request flows through a route and its middleware, a controller does the work, and a model talks to the database.

## Roadmap

1. CV upload with cloud storage
2. Saved jobs and recently viewed jobs
3. Pagination, search and filters
4. Rate limiting and security hardening
5. Automated tests and CI
6. API documentation with Swagger
7. Deployment
8. Moving validation from express-validator to Zod, which can describe a whole request in one schema and reject unexpected fields

## Author

Francis O. [GitHub](https://github.com/Francis-O-dev)
