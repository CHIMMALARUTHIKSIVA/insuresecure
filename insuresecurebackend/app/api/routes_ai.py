from fastapi import APIRouter, Request

from app.api.deps import CurrentUser, DbSession, get_client_ip
from app.schemas.ai import (
    ChatRequest,
    ChatResponse,
    PromptCatalogResponse,
    RecommendRequest,
    RecommendResponse,
)
from app.services.ai_service import (
    chat_with_assistant,
    list_prompt_versions,
    recommend_plans,
)

router = APIRouter(prefix="/api/v1/ai", tags=["AI Assistant & Recommendations"])


@router.get(
    "/prompts",
    response_model=PromptCatalogResponse,
    summary="List versioned system prompts for AI recommendation and chatbot",
)
def get_prompts(_: CurrentUser) -> PromptCatalogResponse:
    return list_prompt_versions()


@router.post(
    "/recommend",
    response_model=RecommendResponse,
    summary="Get AI-assisted gadget insurance plan recommendations from questionnaire answers",
)
def recommend_insurance(
    payload: RecommendRequest,
    request: Request,
    current_user: CurrentUser,
    db: DbSession,
) -> RecommendResponse:
    return recommend_plans(
        db,
        current_user,
        payload,
        ip_address=get_client_ip(request),
    )


@router.post(
    "/chat",
    response_model=ChatResponse,
    summary="Chat with the InsureSave AI Support Assistant",
)
def ai_chat(
    payload: ChatRequest,
    request: Request,
    current_user: CurrentUser,
    db: DbSession,
) -> ChatResponse:
    return chat_with_assistant(
        db,
        current_user,
        payload,
        ip_address=get_client_ip(request),
    )
