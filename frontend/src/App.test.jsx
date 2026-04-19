import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import App from "./App";
import * as api from "./api";

vi.mock("./api", () => ({
  fetchTasks: vi.fn(),
  createTask: vi.fn(),
  updateTaskStatus: vi.fn(),
  addComment: vi.fn(),
}));

const mockTask = {
  id: 1,
  title: "Backend endpoint",
  description: "Implement task create endpoint",
  status: "created",
  created_at: "2026-04-17T08:30:00",
  updated_at: "2026-04-17T08:30:00",
  comments: [],
};

function makeTasks(count) {
  return Array.from({ length: count }, (_, index) => ({
    ...mockTask,
    id: index + 1,
    title: `Task ${index + 1}`,
  }));
}

function makePage(items, total = items.length, limit = 10, offset = 0) {
  return {
    items,
    total,
    limit,
    offset,
  };
}

describe("App", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads and renders tasks", async () => {
    api.fetchTasks.mockResolvedValue(makePage([mockTask], 1, 10, 0));

    render(<App />);

    expect(await screen.findByText("Backend endpoint")).toBeInTheDocument();
    expect(api.fetchTasks).toHaveBeenCalledWith({ status: "all", limit: 10, offset: 0 });
  });

  it("creates a task from the form", async () => {
    api.fetchTasks
      .mockResolvedValueOnce(makePage([], 0, 10, 0))
      .mockResolvedValueOnce(makePage([mockTask], 1, 10, 0));
    api.createTask.mockResolvedValue(mockTask);

    render(<App />);

    fireEvent.change(screen.getByPlaceholderText("Example: Prepare API contract"), {
      target: { value: "Backend endpoint" },
    });

    fireEvent.change(
      screen.getByPlaceholderText("Add context, constraints, or acceptance criteria..."),
      {
        target: { value: "Implement task create endpoint" },
      }
    );

    fireEvent.click(screen.getByRole("button", { name: "Create Task" }));

    await waitFor(() => {
      expect(api.createTask).toHaveBeenCalledWith({
        title: "Backend endpoint",
        description: "Implement task create endpoint",
      });
    });
  });

  it("shows validation error for empty comment", async () => {
    api.fetchTasks.mockResolvedValue(makePage([mockTask], 1, 10, 0));

    render(<App />);

    await screen.findByText("Backend endpoint");

    fireEvent.click(screen.getByRole("button", { name: "Add" }));

    expect(await screen.findByText("Comment cannot be empty.")).toBeInTheDocument();
  });

  it("navigates to the next page", async () => {
    api.fetchTasks.mockResolvedValue(makePage(makeTasks(10), 20, 10, 0));

    render(<App />);

    await screen.findByText("Task 1");

    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    await waitFor(() => {
      expect(api.fetchTasks).toHaveBeenLastCalledWith({ status: "all", limit: 10, offset: 10 });
    });
  });
});
