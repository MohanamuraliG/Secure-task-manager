'use client';

import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  InputAdornment,
  MenuItem,
  Pagination,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { Add, Delete, Edit, Search } from "@mui/icons-material";
import ProtectedRoute from "@/components/ProtectedRoute";
import TaskFormDialog from "@/components/TaskFormDialog";
import {
  createTask,
  deleteTask,
  listTasks,
  updateTask,
  type ListTasksQuery,
  type TaskCreate,
  type TaskPriority,
  type TaskResponse,
  type TaskStatus,
} from "@/services/tasks.service";

const PRIORITY_COLORS: Record<TaskPriority, "default" | "warning" | "error"> = {
  low: "default",
  medium: "warning",
  high: "error",
};

const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "To Do",
  in_progress: "In Progress",
  done: "Done",
};

function TasksContent() {
  const [tasks, setTasks] = useState<TaskResponse[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<TaskStatus | "all">("all");
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | "all">("all");
  const [sortBy, setSortBy] =
    useState<NonNullable<ListTasksQuery["sort_by"]>>("created_at");
  const [sortOrder, setSortOrder] =
    useState<NonNullable<ListTasksQuery["sort_order"]>>("desc");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskResponse | null>(null);
  const [deletingTask, setDeletingTask] = useState<TaskResponse | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const reloadTasks = useCallback(() => {
    setLoading(true);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let active = true;
    listTasks({
      page,
      page_size: pageSize,
      status: statusFilter === "all" ? undefined : statusFilter,
      priority: priorityFilter === "all" ? undefined : priorityFilter,
      search: search || undefined,
      sort_by: sortBy,
      sort_order: sortOrder,
    })
      .then((res) => {
        if (!active) return;
        setTasks(res.items);
        setTotal(res.total);
        setTotalPages(Math.max(1, res.total_pages));
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load tasks");
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [
    page,
    pageSize,
    statusFilter,
    priorityFilter,
    search,
    sortBy,
    sortOrder,
    reloadTick,
  ]);

  const handleSaveTask = async (payload: TaskCreate) => {
    if (editingTask) {
      await updateTask(editingTask.id, payload);
    } else {
      await createTask(payload);
    }
    reloadTasks();
  };

  const handleQuickStatusChange = async (taskId: string, newStatus: TaskStatus) => {
    setError(null);
    try {
      const updated = await updateTask(taskId, { status: newStatus });
      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update status");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTask) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteTask(deletingTask.id);
      setDeletingTask(null);
      if (tasks.length === 1 && page > 1) {
        setLoading(true);
        setPage((p) => p - 1);
      } else {
        reloadTasks();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete task");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        sx={{
          justifyContent: "space-between",
          alignItems: { xs: "stretch", sm: "center" },
          mb: 3,
        }}
      >
        <Box>
          <Typography variant="h4" sx={{ fontWeight: "bold", color: 'black' }}>
            Task Tracking
          </Typography>
          <Typography color="text.secondary" sx={{ color: 'black' }}>
            {total} {total === 1 ? "task" : "tasks"} total
          </Typography>
        </Box>

        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => {
            setEditingTask(null);
            setFormOpen(true);
          }}
          sx={{ textTransform: "none", fontWeight: "bold", borderRadius: 2 }}
        >
          New Task
        </Button>
      </Stack>

      <Paper elevation={2} sx={{ p: 2.5, mb: 3, borderRadius: 2.5 }}>
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={2}
          sx={{ alignItems: { md: "center" } }}
        >
          <TextField
            size="small"
            placeholder="Search title or description..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            sx={{ flex: 1 }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <Search fontSize="small" />
                  </InputAdornment>
                ),
              },
            }}
          />

          <TextField
            select
            size="small"
            label="Status"
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value as TaskStatus | "all");
            }}
            sx={{ minWidth: 140 }}
          >
            <MenuItem value="all">All Statuses</MenuItem>
            <MenuItem value="todo">To Do</MenuItem>
            <MenuItem value="in_progress">In Progress</MenuItem>
            <MenuItem value="done">Done</MenuItem>
          </TextField>

          <TextField
            select
            size="small"
            label="Priority"
            value={priorityFilter}
            onChange={(e) => {
              setPage(1);
              setPriorityFilter(e.target.value as TaskPriority | "all");
            }}
            sx={{ minWidth: 140 }}
          >
            <MenuItem value="all">All Priorities</MenuItem>
            <MenuItem value="low">Low</MenuItem>
            <MenuItem value="medium">Medium</MenuItem>
            <MenuItem value="high">High</MenuItem>
          </TextField>

          <TextField
            select
            size="small"
            label="Sort By"
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [field, order] = e.target.value.split(":") as [
                NonNullable<ListTasksQuery["sort_by"]>,
                NonNullable<ListTasksQuery["sort_order"]>,
              ];
              setPage(1);
              setSortBy(field);
              setSortOrder(order);
            }}
            sx={{ minWidth: 170 }}
          >
            <MenuItem value="created_at:desc">Newest First</MenuItem>
            <MenuItem value="created_at:asc">Oldest First</MenuItem>
            <MenuItem value="due_date:asc">Due Date (Earliest)</MenuItem>
            <MenuItem value="due_date:desc">Due Date (Latest)</MenuItem>
            <MenuItem value="priority:desc">Priority</MenuItem>
            <MenuItem value="status:asc">Status</MenuItem>
          </TextField>

          <TextField
            select
            size="small"
            label="Per Page"
            value={pageSize}
            onChange={(e) => {
              setPage(1);
              setPageSize(Number(e.target.value));
            }}
            sx={{ minWidth: 100 }}
          >
            <MenuItem value={5}>5</MenuItem>
            <MenuItem value={10}>10</MenuItem>
            <MenuItem value={20}>20</MenuItem>
          </TextField>
        </Stack>
      </Paper>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
          <CircularProgress />
        </Box>
      ) : tasks.length === 0 ? (
        <Paper
          elevation={1}
          sx={{ p: 6, textAlign: "center", borderRadius: 2.5 }}
        >
          <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>
            No tasks found
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 2.5 }}>
            Create a new task or adjust your active filters.
          </Typography>
          <Button
            variant="outlined"
            startIcon={<Add />}
            onClick={() => {
              setEditingTask(null);
              setFormOpen(true);
            }}
            sx={{ textTransform: "none" }}
          >
            Create Task
          </Button>
        </Paper>
      ) : (
        <Stack spacing={2}>
          {tasks.map((task) => (
            <Paper
              key={task.id}
              elevation={1}
              sx={{ p: 2.5, borderRadius: 2.5 }}
            >
              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={2}
                sx={{
                  justifyContent: "space-between",
                  alignItems: { xs: "flex-start", sm: "center" },
                }}
              >
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Stack
                    direction="row"
                    spacing={1}
                    sx={{ alignItems: "center", flexWrap: "wrap", mb: 0.5 }}
                  >
                    <Typography variant="h6" sx={{ fontWeight: 600 }}>
                      {task.title}
                    </Typography>
                    <Chip
                      label={task.priority.toUpperCase()}
                      color={PRIORITY_COLORS[task.priority]}
                      size="small"
                    />
                    {task.due_date && (
                      <Chip
                        label={`Due ${new Date(task.due_date).toLocaleDateString()}`}
                        variant="outlined"
                        size="small"
                      />
                    )}
                  </Stack>

                  {task.description && (
                    <Typography color="text.secondary" variant="body2">
                      {task.description}
                    </Typography>
                  )}
                </Box>

                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                  <Select
                    size="small"
                    value={task.status}
                    onChange={(e) =>
                      void handleQuickStatusChange(
                        task.id,
                        e.target.value as TaskStatus
                      )
                    }
                    sx={{ minWidth: 135 }}
                  >
                    {(Object.keys(STATUS_LABELS) as TaskStatus[]).map((key) => (
                      <MenuItem key={key} value={key}>
                        {STATUS_LABELS[key]}
                      </MenuItem>
                    ))}
                  </Select>

                  <IconButton
                    aria-label="Edit task"
                    onClick={() => {
                      setEditingTask(task);
                      setFormOpen(true);
                    }}
                  >
                    <Edit />
                  </IconButton>

                  <IconButton
                    aria-label="Delete task"
                    color="error"
                    onClick={() => setDeletingTask(task)}
                  >
                    <Delete />
                  </IconButton>
                </Stack>
              </Stack>
            </Paper>
          ))}
        </Stack>
      )}

      {totalPages > 1 && (
        <Box sx={{ display: "flex", justifyContent: "center", mt: 4 }}>
          <Pagination
            count={totalPages}
            page={page}
            onChange={(_e, nextPage) => setPage(nextPage)}
            color="primary"
          />
        </Box>
      )}

      {formOpen && (
        <TaskFormDialog
          key={editingTask?.id ?? "new"}
          open={formOpen}
          initialTask={editingTask}
          onClose={() => {
            setFormOpen(false);
            setEditingTask(null);
          }}
          onSave={handleSaveTask}
        />
      )}

      <Dialog
        open={Boolean(deletingTask)}
        onClose={deleting ? undefined : () => setDeletingTask(null)}
      >
        <DialogTitle>Delete Task</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to delete &ldquo;{deletingTask?.title}&rdquo;?
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setDeletingTask(null)}
            disabled={deleting}
            sx={{ textTransform: "none" }}
          >
            Cancel
          </Button>
          <Button
            onClick={() => void handleConfirmDelete()}
            color="error"
            variant="contained"
            disabled={deleting}
            sx={{ textTransform: "none" }}
          >
            {deleting ? "Deleting..." : "Delete"}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}

export default function TasksPage() {
  return (
    <ProtectedRoute>
      <TasksContent />
    </ProtectedRoute>
  );
}
