from drf_spectacular.utils import extend_schema, extend_schema_field, inline_serializer
from rest_framework import serializers as s

from config.openapi import DetailSerializer, PROFILE_MISSING, UNAUTHORIZED, body, detail, response


class CriterionSerializer(s.Serializer):
    status = s.ChoiceField(choices=["passed", "failed", "unknown", "not_applicable"])
    reason = s.CharField()


reasons = {
    "percentage": "Required: 75.00%, student has: 82.50%.",
    "cgpa": "No minimum CGPA required.",
    "family_income": "No maximum family income requirement.",
    "age": "No age requirement.",
    "gender": "No specific gender requirement.",
    "category": "No category restriction.",
    "state": "No state restriction.",
    "district": "No district restriction.",
    "course": "No course restriction.",
    "branch": "No branch restriction.",
    "year_of_study": "No specific year-of-study restriction.",
    "pwd": "No PwD-specific requirement.",
    "minority": "No minority-status requirement.",
}


class EligibilityResultSerializer(s.Serializer):
    scholarship_id = s.IntegerField()
    scholarship_name = s.CharField()
    overall_status = s.ChoiceField(
        choices=["eligible", "ineligible", "incomplete"],
        help_text="Any failed criterion means ineligible. Otherwise unknown means incomplete. "
                  "Passed and not_applicable alone mean eligible.",
    )
    criteria = inline_serializer("Criteria", {name: CriterionSerializer() for name in reasons})


example = {
    "scholarship_id": 12, "scholarship_name": "Merit Grant", "overall_status": "eligible",
    "criteria": {
        name: {"status": "passed" if name == "percentage" else "not_applicable", "reason": reason}
        for name, reason in reasons.items()
    },
}
single = {
    200: response(EligibilityResultSerializer, example),
    401: UNAUTHORIZED,
    404: response(DetailSerializer,
                  {"detail": "Active scholarship not found."},
                  "No active scholarship with this ID, or missing student profile."),
}
catalog = extend_schema(
    summary="Check my profile against all active scholarships",
    responses={
        200: response(inline_serializer("CatalogEligibility", {
            "results": EligibilityResultSerializer(many=True),
        }), {"results": [example]}),
        401: UNAUTHORIZED, 404: PROFILE_MISSING,
    },
)
by_id = extend_schema(
    tags=["eligibility"], summary="Check my eligibility by scholarship ID", responses=single,
)


@extend_schema_field({"oneOf": [{"type": "integer"}, {"type": "string", "pattern": "^[0-9]+$"}]})
class ScholarshipIdField(s.IntegerField):
    pass


check = extend_schema(
    summary="Check eligibility for one active scholarship",
    description="Both /api/eligibility/check/ and /api/eligibility/check accept the same body.",
    request=inline_serializer("EligibilityCheck", {"scholarship_id": ScholarshipIdField()}),
    examples=body({"scholarship_id": 12}),
    responses={**single, 400: detail("A valid scholarship_id is required.")},
)
