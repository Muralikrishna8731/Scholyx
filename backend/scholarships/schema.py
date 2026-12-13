from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view, extend_schema_field, inline_serializer
from rest_framework import serializers as s

from config.openapi import UNAUTHORIZED, detail, invalid, response
from .models import Scholarship
from .serializers import ScholarshipListSerializer, ScholarshipQuerySerializer, ScholarshipSerializer


summary = {
    "id": 12, "name": "Merit Grant", "provider": "Example Foundation",
    "description": "Support for college students.", "amount": "25000.00",
    "deadline": "2028-06-30", "category": [], "course": [],
}

class ScholarshipSummarySerializer(ScholarshipListSerializer):
    amount = s.DecimalField(max_digits=12, decimal_places=2)


listing = extend_schema_view(get=extend_schema(
    summary="Search and filter active scholarships",
    description=(
        "Combine filters to narrow results. search matches part of the name, provider or "
        "description ignoring case. course, branch, category, state and district accept an "
        "exact code or name ignoring case. amount is exact (minimum 0.01), min_amount is "
        "inclusive (minimum 0). deadline_before includes the specified date and excludes "
        "undated awards. gender matches exactly. year_of_study matches a selected year. "
        "Results are ordered by deadline (undated last), then name."
    ),
    parameters=[
        ScholarshipQuerySerializer,
        OpenApiParameter("page", {"oneOf": [
            {"type": "integer", "minimum": 1}, {"type": "string", "enum": ["last"]},
        ]}, description="One-based page number or last. Defaults to 1."),
        OpenApiParameter("page_size", int, default=9, description="Results per page, capped at 30."),
    ],
    responses={
        200: response(ScholarshipSummarySerializer(many=True), summary),
        400: invalid("course", "Select a valid option code or name."),
        401: UNAUTHORIZED, 404: detail("Invalid page."),
    },
))

year = {"type": "string", "enum": Scholarship.YearOfStudy.values}


class ScholarshipDetailSerializer(ScholarshipSerializer):
    """Document the JSON field's scalar and multi-year representations."""

    @extend_schema_field({"oneOf": [
        year, {"type": "array", "items": year, "uniqueItems": True},
        {"type": "string", "nullable": True, "enum": [None]},
    ]})
    class StudyYears(s.JSONField):
        pass

    year_of_study = StudyYears(allow_null=True)
    amount = s.DecimalField(max_digits=12, decimal_places=2)


retrieve = extend_schema_view(get=extend_schema(
    summary="Get an active scholarship and its required documents",
    responses={
        200: response(ScholarshipDetailSerializer, {
            **summary, "status": "active", "official_website": "https://example.org",
            "application_url": "https://example.org/apply", "minimum_percentage": "75.00",
            "minimum_cgpa": None, "maximum_family_income": None, "minimum_age": None,
            "maximum_age": None, "gender": "any", "state": [], "district": [], "branch": [],
            "year_of_study": None, "pwd": None, "minority": None,
            "required_documents": [{"id": 3, "name": "Transcript", "description": "Latest grades",
                                    "is_mandatory": True}],
        }),
        401: UNAUTHORIZED, 404: detail("No Scholarship matches the given query."),
    },
))


class FilterOptionSerializer(s.Serializer):
    value = s.CharField(help_text="Code if available, otherwise the name.")
    label = s.CharField()


options = extend_schema(
    summary="List distinct filter choices used by active scholarships",
    responses={
        200: response(inline_serializer("FilterOptions", {
            key: FilterOptionSerializer(many=True) for key in ("categories", "states", "courses")
        }), {
            "categories": [{"value": "GENERAL", "label": "General"}],
            "states": [{"value": "KA", "label": "Karnataka"}],
            "courses": [{"value": "ENGG", "label": "Engineering"}],
        }),
        401: UNAUTHORIZED,
    },
)
