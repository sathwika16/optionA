# Workflow Tracker (FastAPI + React)

A simple workflow tracker where users can:
- create a task/request
- update task status
- add comments
- view all items in a clean UI
- filter by status and paginate task lists

## Tech Stack
- Backend: FastAPI + SQLAlchemy + SQLite
- Frontend: React (Vite)

## Project Structure
- `backend/`: API service, data models, and DB setup
- `frontend/`: React UI

## API Endpoints
Base URL: `http://127.0.0.1:8000/api`

- `GET /tasks`
  - Returns a paginated response envelope:
    ```json
    {
      "items": [],
      "total": 0,
      "limit": 10,
      "offset": 0
    }
    ```
  - Query params:
    - `status` (optional): `created`, `in_progress`, `blocked`, `done`
    - `limit` (optional): default `50`, max `200`
    - `offset` (optional): default `0`
- `POST /tasks`
  - Creates a task
  - Body:
    ```json
    {
      "title": "Prepare release checklist",
      "description": "Include QA signoff and rollback plan"
    }
    ```
- `PATCH /tasks/{task_id}/status`
  - Updates task status
  - Body:
    ```json
    {
      "status": "in_progress"
    }
    ```
  - Allowed statuses: `created`, `in_progress`, `blocked`, `done`
- `POST /tasks/{task_id}/comments`
  - Adds a comment to a task
  - Body:
    ```json
    {
      "content": "Dependency from infra team is resolved"
    }
    ```

## Setup Instructions

### 1) Start Backend

```bash
cd backend
python -m venv .venv
.venv\\Scripts\\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Backend health check:
- `GET http://127.0.0.1:8000/health`

### 2) Start Frontend

In another terminal:

```bash
cd frontend
copy .env.example .env
npm install
npm run dev
```

Frontend runs at:
- `http://localhost:5173`

## Error Handling
- Backend validates input lengths and enum status values.
- API returns `404` for missing task IDs.
- Frontend shows clear error banners for failed actions.

## Running Tests

### Backend tests

```bash
cd backend
.venv\\Scripts\\activate
pytest
```

### Frontend tests

```bash
cd frontend
npm test
```

## Database Notes
- SQLite file: `backend/workflow_tracker.db`
- Tables:
  - `tasks`: title, description, status, timestamps
  - `comments`: task relation, content, timestamp

## Git Hygiene
Suggested commit sequence:
1. `feat(backend): scaffold FastAPI app and task endpoints`
2. `feat(frontend): add React workflow tracker interface`
3. `docs: add setup and architecture notes`

## Next Improvements
- Add optimistic UI updates for status changes
- Introduce database migrations (Alembic)
- Add authentication and per-user task ownership
