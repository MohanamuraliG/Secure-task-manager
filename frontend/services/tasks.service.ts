import { apiClient, extractApiErrorMessage } from "@/lib/api-client";
import type { components, operations } from "@/lib/api-types";

export type TaskStatus = components["schemas"]["TaskStatus"];
export type TaskPriority = components["schemas"]["TaskPriority"];
export type TaskCreate = components["schemas"]["TaskCreate"];
export type TaskUpdate = components["schemas"]["TaskUpdate"];
export type TaskResponse = components["schemas"]["TaskResponse"];
export type PaginatedTasks = components["schemas"]["PaginatedTasks"];
export type ListTasksQuery = NonNullable<
  operations["list_tasks_api_v1_tasks_get"]["parameters"]["query"]
>;

export async function listTasks(query: ListTasksQuery = {}): Promise<PaginatedTasks> {
  const { data, error } = await apiClient.GET("/api/v1/tasks", {
    params: { query },
  });

  if (error || !data) {
    throw new Error(extractApiErrorMessage(error, "Failed to load tasks"));
  }

  return data;
}

export async function createTask(payload: TaskCreate): Promise<TaskResponse> {
  const { data, error } = await apiClient.POST("/api/v1/tasks", {
    body: payload,
  });

  if (error || !data) {
    throw new Error(extractApiErrorMessage(error, "Failed to create task"));
  }

  return data;
}

export async function updateTask(
  taskId: string,
  payload: TaskUpdate
): Promise<TaskResponse> {
  const { data, error } = await apiClient.PATCH("/api/v1/tasks/{task_id}", {
    params: { path: { task_id: taskId } },
    body: payload,
  });

  if (error || !data) {
    throw new Error(extractApiErrorMessage(error, "Failed to update task"));
  }

  return data;
}

export async function deleteTask(taskId: string): Promise<void> {
  const { error } = await apiClient.DELETE("/api/v1/tasks/{task_id}", {
    params: { path: { task_id: taskId } },
  });

  if (error) {
    throw new Error(extractApiErrorMessage(error, "Failed to delete task"));
  }
}
