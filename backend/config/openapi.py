"""Shared OpenAPI response shapes. These never validate live requests."""
from drf_spectacular.utils import OpenApiExample, OpenApiResponse
from rest_framework import serializers


class DetailSerializer(serializers.Serializer):
    detail = serializers.CharField()


class AuthenticationErrorSerializer(DetailSerializer):
    code = serializers.CharField(required=False)
    messages = serializers.ListField(
        child=serializers.DictField(child=serializers.CharField()), required=False
    )


def body(value):
    return [OpenApiExample("Request", value=value, request_only=True)]


def response(schema, value, description="Success"):
    return OpenApiResponse(
        response=schema, description=description,
        examples=[OpenApiExample("Example", value=value, response_only=True)],
    )


def detail(message):
    return response(DetailSerializer, {"detail": message}, message)


def invalid(field, message):
    return response(
        {"oneOf": [
            {"type": "object", "additionalProperties": {
                "type": "array", "items": {"type": "string"}
            }},
            {"type": "object", "required": ["detail"], "properties": {"detail": {"type": "string"}}},
        ]},
        {field: [message]},
        "Validation errors are grouped by field or non_field_errors. Parse errors have a detail string.",
    )


UNAUTHORIZED = response(
    AuthenticationErrorSerializer,
    {"detail": "Authentication credentials were not provided."},
    "Missing, expired or invalid access token. Public endpoints also reject invalid bearer headers.",
)
PROFILE_MISSING = detail("Student profile not found.")
