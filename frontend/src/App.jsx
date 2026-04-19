import { useEffect, useMemo, useState } from "react";

import { addComment, createTask, fetchTasks, updateTaskStatus } from "./api";
import { STATUS_OPTIONS } from "./constants";

function sortByNewest(items) {
  return [...items].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

function formatDate(value) {
  return new Date(value).toLocaleString();
}

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [totalTasks, setTotalTasks] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submittingTask, setSubmittingTask] = useState(false);
  const [listFilter, setListFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [newTask, setNewTask] = useState({ title: "", description: "" });
  const [commentDrafts, setCommentDrafts] = useState({});

  async function loadTasks({ statusFilter = listFilter, pageNumber = page, size = pageSize } = {}) {
    setLoading(true);
    setError("");
    try {
      const response = await fetchTasks({
        status: statusFilter,
        limit: size,
        offset: (pageNumber - 1) * size,
      });
      setTasks(sortByNewest(response.items));
      setTotalTasks(response.total);
    } catch (err) {
      setError(err.message || "Unable to load tasks.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTasks();
  }, [listFilter, page, pageSize]);

  const totalPages = Math.max(1, Math.ceil(totalTasks / pageSize));
  const hasNextPage = page < totalPages;

  const statusCount = useMemo(() => {
    return tasks.reduce(
      (acc, task) => {
        acc.total += 1;
        acc[task.status] = (acc[task.status] || 0) + 1;
        return acc;
      },
      { total: 0 }
    );
  }, [tasks]);

  async function onCreateTask(event) {
    event.preventDefault();
    if (!newTask.title.trim()) {
      setError("Task title is required.");
      return;
    }

    setError("");
    setSubmittingTask(true);
    try {
      await createTask({
        title: newTask.title.trim(),
        description: newTask.description.trim(),
      });
      setNewTask({ title: "", description: "" });
      await loadTasks();
    } catch (err) {
      setError(err.message || "Could not create task.");
    } finally {
      setSubmittingTask(false);
    }
  }

  async function onStatusChange(taskId, nextStatus) {
    setError("");
    try {
      await updateTaskStatus(taskId, nextStatus);
      await loadTasks();
    } catch (err) {
      setError(err.message || "Could not update status.");
    }
  }

  async function onAddComment(taskId) {
    const draft = (commentDrafts[taskId] || "").trim();
    if (!draft) {
      setError("Comment cannot be empty.");
      return;
    }

    setError("");
    try {
      await addComment(taskId, draft);
      setCommentDrafts((prev) => ({ ...prev, [taskId]: "" }));
      await loadTasks();
    } catch (err) {
      setError(err.message || "Could not add comment.");
    }
  }

  return (
    <div className="page">
      <header className="hero">
        <div>
          <p className="kicker">Workflow Board</p>
          <h1>Track Requests from Created to Done</h1>
          <p className="subtitle">A minimal workflow tracker for status updates and team comments.</p>
        </div>
        <div className="stat-grid">
          <div className="stat-card">
            <span>Total</span>
            <strong>{totalTasks}</strong>
          </div>
          <div className="stat-card">
            <span>In Progress</span>
            <strong>{statusCount.in_progress || 0}</strong>
          </div>
          <div className="stat-card">
            <span>Blocked</span>
            <strong>{statusCount.blocked || 0}</strong>
          </div>
          <div className="stat-card">
            <span>Done</span>
            <strong>{statusCount.done || 0}</strong>
          </div>
        </div>
      </header>

      <main className="content-grid">
        <section className="panel create-panel">
          <h2>Create Task</h2>
          <form onSubmit={onCreateTask} className="form-stack">
            <label>
              Title
              <input
                type="text"
                maxLength={120}
                value={newTask.title}
                onChange={(event) => setNewTask((prev) => ({ ...prev, title: event.target.value }))}
                placeholder="Example: Prepare API contract"
              />
            </label>

            <label>
              Description
              <textarea
                maxLength={5000}
                value={newTask.description}
                onChange={(event) =>
                  setNewTask((prev) => ({ ...prev, description: event.target.value }))
                }
                placeholder="Add context, constraints, or acceptance criteria..."
              />
            </label>

            <button type="submit" disabled={submittingTask}>
              {submittingTask ? "Creating..." : "Create Task"}
            </button>
          </form>
        </section>

        <section className="panel tasks-panel">
          <div className="panel-header">
            <h2>All Tasks</h2>
            <div className="header-actions">
              <label className="filter-inline">
                <span>Filter</span>
                <select
                  value={listFilter}
                  onChange={(event) => {
                    setListFilter(event.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter tasks by status"
                >
                  <option value="all">All</option>
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="filter-inline">
                <span>Page Size</span>
                <select
                  value={pageSize}
                  onChange={(event) => {
                    setPageSize(Number(event.target.value));
                    setPage(1);
                  }}
                  aria-label="Tasks per page"
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                </select>
              </label>
              <button onClick={() => loadTasks()} disabled={loading} className="ghost-btn" type="button">
                {loading ? "Refreshing..." : "Refresh"}
              </button>
            </div>
          </div>

          {error && <p className="error-banner">{error}</p>}

          {loading ? <p className="empty-state">Loading tasks...</p> : null}
          {!loading && tasks.length === 0 ? <p className="empty-state">No tasks yet. Create your first one.</p> : null}

          <div className="task-list">
            {tasks.map((task) => (
              <article className="task-card" key={task.id}>
                <div className="task-head">
                  <div>
                    <h3>{task.title}</h3>
                    <p className="meta">Created {formatDate(task.created_at)}</p>
                  </div>
                  <label className="status-select">
                    <span>Status</span>
                    <select
                      value={task.status}
                      onChange={(event) => onStatusChange(task.id, event.target.value)}
                    >
                      {STATUS_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {task.description ? <p className="description">{task.description}</p> : null}

                <section className="comments-section">
                  <h4>Comments ({task.comments.length})</h4>
                  <ul>
                    {task.comments.map((comment) => (
                      <li key={comment.id}>
                        <p>{comment.content}</p>
                        <span>{formatDate(comment.created_at)}</span>
                      </li>
                    ))}
                    {task.comments.length === 0 ? <li className="empty-comment">No comments yet.</li> : null}
                  </ul>

                  <div className="comment-input-row">
                    <input
                      type="text"
                      placeholder="Add a comment..."
                      value={commentDrafts[task.id] || ""}
                      onChange={(event) =>
                        setCommentDrafts((prev) => ({ ...prev, [task.id]: event.target.value }))
                      }
                    />
                    <button type="button" onClick={() => onAddComment(task.id)}>
                      Add
                    </button>
                  </div>
                </section>
              </article>
            ))}
          </div>

          <div className="pagination-row">
            <button
              type="button"
              className="ghost-btn"
              disabled={loading || page === 1}
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
            >
              Previous
            </button>
            <span className="page-indicator">Page {page} of {totalPages}</span>
            <button
              type="button"
              className="ghost-btn"
              disabled={loading || !hasNextPage}
              onClick={() => setPage((prev) => prev + 1)}
            >
              Next
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
