import asyncio

from app.services.rag.celery_app import celery_app
from app.core.rag_database import close_pool
from app.services.rag.memory.orchestrator import run_orchestrator

@celery_app.task(
    bind=True,
    name="memory.process_message",
    autoretry_for=(Exception,),
    retry_backoff=True,
    retry_jitter=True,
    retry_kwargs={"max_retries": 3},
)
def process_message_task(
    self, message_content: str, user_id: str, chat_id: str
):
    async def _run():
        try:
            await run_orchestrator(message_content, user_id, chat_id)
        finally:
            await close_pool()

    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        loop = None

    if loop and loop.is_running():
        # Eager mode: schedule it on the existing FastAPI/Test loop
        loop.create_task(_run())
    else:
        # Standard Celery worker mode: run a new loop
        asyncio.run(_run())



