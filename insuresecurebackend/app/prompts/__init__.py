"""Versioned AI system prompts."""

from app.prompts.registry import (
    ACTIVE_CHATBOT_PROMPT_VERSION,
    ACTIVE_RECOMMEND_PROMPT_VERSION,
    CHATBOT_PROMPTS,
    RECOMMENDATION_PROMPTS,
    PromptTemplate,
    get_chatbot_prompt,
    get_recommend_prompt,
)

__all__ = [
    "ACTIVE_CHATBOT_PROMPT_VERSION",
    "ACTIVE_RECOMMEND_PROMPT_VERSION",
    "CHATBOT_PROMPTS",
    "RECOMMENDATION_PROMPTS",
    "PromptTemplate",
    "get_chatbot_prompt",
    "get_recommend_prompt",
]
