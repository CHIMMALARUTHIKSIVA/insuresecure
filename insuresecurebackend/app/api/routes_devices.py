from fastapi import APIRouter, Request, status

from app.api.deps import CurrentUser, DbSession, get_client_ip
from app.schemas.assistant import DeviceListResponse, DeviceRegisterRequest, RegisteredDevicePublic
from app.schemas.auth import MessageResponse
from app.services.assistant_service import delete_user_device, list_user_devices, register_user_device

router = APIRouter(prefix="/api/v1/devices", tags=["Devices"])


@router.get(
    "",
    response_model=DeviceListResponse,
    summary="List all registered devices for the authenticated user",
)
def get_my_devices(
    current_user: CurrentUser,
    db: DbSession,
) -> DeviceListResponse:
    return list_user_devices(db, current_user.id)


@router.post(
    "",
    response_model=RegisteredDevicePublic,
    status_code=status.HTTP_201_CREATED,
    summary="Register a gadget, vehicle, or appliance for insurance eligibility",
)
def create_my_device(
    payload: DeviceRegisterRequest,
    request: Request,
    current_user: CurrentUser,
    db: DbSession,
) -> RegisteredDevicePublic:
    return register_user_device(
        db,
        current_user,
        payload,
        ip_address=get_client_ip(request),
    )


@router.delete(
    "/{device_id}",
    response_model=MessageResponse,
    summary="Permanently delete a registered device from the user's profile",
)
def remove_my_device(
    device_id: str,
    request: Request,
    current_user: CurrentUser,
    db: DbSession,
) -> MessageResponse:
    result = delete_user_device(
        db,
        current_user,
        device_id,
        ip_address=get_client_ip(request),
    )
    return MessageResponse(message=result["message"])
