from celery import Celery
from app.core.config import settings

celery_app = Celery(
    "brain_os",
    broker=settings.RAG_REDIS_URL,
    backend=settings.RAG_REDIS_URL,
    include=["app.memory.tasks"],
)
celery_app.conf.update(
    task_track_started=True,
    task_acks_late=True,
    task_reject_on_worker_lost=True,
    broker_connection_retry_on_startup=True,
    result_expires=3600,
    task_always_eager=True,
)


