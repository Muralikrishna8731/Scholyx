from drf_spectacular.utils import extend_schema, extend_schema_view

from config.openapi import UNAUTHORIZED, body, detail, invalid, response
from .serializers import ApplicationSerializer


record = {
    "id": 7, "scholarship": 12, "status": "APPLIED", "notes": "Submitted online",
    "created_at": "2026-05-01T08:00:00Z", "updated_at": "2026-05-01T08:00:00Z",
}
success = response(ApplicationSerializer, record)
owned = {
    200: success, 401: UNAUTHORIZED,
    404: detail("No Application matches the given query."),
}
duplicate = invalid("scholarship", "You are already tracking this scholarship.")

collection = extend_schema_view(
    get=extend_schema(
        summary="List my tracked applications, newest first",
        responses={200: response(ApplicationSerializer(many=True), record), 401: UNAUTHORIZED},
    ),
    post=extend_schema(
        summary="Track a scholarship",
        description="Provide a scholarship ID. Expired and already tracked scholarships are rejected. "
                    "Status defaults to NOT_APPLIED and notes default to an empty string.",
        examples=body({"scholarship": 12}),
        responses={
            201: response(ApplicationSerializer, {**record, "status": "NOT_APPLIED", "notes": ""}),
            400: duplicate, 401: UNAUTHORIZED,
        },
    ),
)

item = extend_schema_view(
    get=extend_schema(summary="Get one of my applications by application ID", responses=owned),
    put=extend_schema(
        summary="Update an application including its scholarship",
        description="Scholarship ID is required. The existing scholarship is rejected as already "
                    "tracked. Use PATCH without scholarship to edit only notes or status.",
        examples=body({"scholarship": 12, "status": "APPLIED", "notes": "Submitted online"}),
        responses={**owned, 400: duplicate},
    ),
    patch=extend_schema(
        summary="Update selected application fields",
        description="Omit scholarship to keep the current link. A supplied scholarship must be "
                    "unexpired and not already tracked by this student.",
        examples=body({"status": "APPLIED", "notes": "Submitted online"}),
        responses={**owned, 400: duplicate},
    ),
)
