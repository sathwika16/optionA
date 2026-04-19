from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from app.db.base import get_db
from app.models.task import Comment, Task, TaskStatus
from app.schemas.task import CommentCreate, TaskCreate, TaskListResponse, TaskRead, TaskStatusUpdate

router = APIRouter(prefix="/tasks", tags=["tasks"])


@router.get("", response_model=TaskListResponse)
def list_tasks(
    status_filter: TaskStatus | None = Query(default=None, alias="status"),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    query = db.query(Task).options(joinedload(Task.comments))
    if status_filter is not None:
        query = query.filter(Task.status == status_filter)

    total = query.count()
    tasks = query.order_by(Task.created_at.desc()).limit(limit).offset(offset).all()
    return {
        "items": tasks,
        "total": total,
        "limit": limit,
        "offset": offset,
    }


@router.post("", response_model=TaskRead, status_code=status.HTTP_201_CREATED)
def create_task(payload: TaskCreate, db: Session = Depends(get_db)):
    task = Task(title=payload.title.strip(), description=payload.description.strip())
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


@router.patch("/{task_id}/status", response_model=TaskRead)
def update_task_status(task_id: int, payload: TaskStatusUpdate, db: Session = Depends(get_db)):
    task = db.query(Task).options(joinedload(Task.comments)).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")

    task.status = payload.status
    db.commit()
    db.refresh(task)
    return task


@router.post("/{task_id}/comments", response_model=TaskRead)
def add_comment(task_id: int, payload: CommentCreate, db: Session = Depends(get_db)):
    task = db.query(Task).options(joinedload(Task.comments)).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")

    comment = Comment(task_id=task.id, content=payload.content.strip())
    db.add(comment)
    db.commit()

    db.refresh(task)
    return task
