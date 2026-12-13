
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status

from accounts.models import StudentProfile
from scholarships.models import Scholarship
from . import schema
from .services import evaluate_eligibility


def _eligibility_response(request, scholarship_id):
    if scholarship_id is None:
        return Response(
            {"detail": "A valid scholarship_id is required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        scholarship = Scholarship.objects.get(
            id=scholarship_id,
            status=Scholarship.Status.ACTIVE,
        )
    except Scholarship.DoesNotExist:
        return Response(
            {"detail": "Active scholarship not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    try:
        student = request.user.student_profile
    except StudentProfile.DoesNotExist:
        return Response(
            {"detail": "Student profile not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    result = evaluate_eligibility(scholarship, student)
    return Response(result, status=status.HTTP_200_OK)


@schema.catalog
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def catalog_eligibility(request):
    try:
        student = request.user.student_profile
    except StudentProfile.DoesNotExist:
        return Response(
            {"detail": "Student profile not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    scholarships = Scholarship.objects.filter(
        status=Scholarship.Status.ACTIVE,
    ).prefetch_related("category", "state", "district", "course", "branch")

    return Response({
        "results": [
            evaluate_eligibility(scholarship, student) for scholarship in scholarships
        ],
    })


@schema.by_id
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def scholarship_eligibility(request, scholarship_id):
    return _eligibility_response(request, scholarship_id)


@schema.check
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def check_scholarship_eligibility(request):
    data = request.data
    scholarship_id = (
        data.get("scholarship_id") if isinstance(data, dict) else None
    )

    if isinstance(scholarship_id, bool):
        scholarship_id = None
    elif isinstance(scholarship_id, str) and scholarship_id.isdecimal():
        scholarship_id = int(scholarship_id)
    elif not isinstance(scholarship_id, int):
        scholarship_id = None

    if scholarship_id is None:
        return Response(
            {"detail": "A valid scholarship_id is required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    return _eligibility_response(request, scholarship_id)
