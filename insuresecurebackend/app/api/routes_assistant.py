from fastapi import APIRouter

from app.api.deps import CurrentUser, DbSession
from app.schemas.assistant import AssistantChatRequest, AssistantChatResponse
from app.services.assistant_service import POLICY_CATALOG, chat_with_save

router = APIRouter(prefix="/api/v1/assistant", tags=["Save Assistant"])


@router.get(
    "/catalog",
    summary="Get the full InsureSave policy & warranty catalog",
)
def get_catalog() -> dict:
    return {"catalog": POLICY_CATALOG}


@router.post(
    "/chat",
    response_model=AssistantChatResponse,
    summary="Chat with Save, the InsureSave AI insurance assistant",
)
def assistant_chat(
    payload: AssistantChatRequest,
    current_user: CurrentUser,
    db: DbSession,
) -> AssistantChatResponse:
    return chat_with_save(db, current_user, payload)
