
from django.urls import path
from .views import check_scholarship_eligibility, scholarship_eligibility

urlpatterns = [
    path(
        "eligibility/check",
        check_scholarship_eligibility,
        name="eligibility-check-no-slash",
    ),
    path(
        "eligibility/check/",
        check_scholarship_eligibility,
        name="eligibility-check",
    ),
    path(
        "scholarships/<int:scholarship_id>/eligibility/",
        scholarship_eligibility,
        name="scholarship-eligibility",
    ),
]
