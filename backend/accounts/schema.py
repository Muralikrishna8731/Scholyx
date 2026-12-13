from drf_spectacular.utils import OpenApiParameter, extend_schema, inline_serializer
from rest_framework import serializers as s
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer, TokenRefreshSerializer

from config.openapi import (
    AuthenticationErrorSerializer, PROFILE_MISSING, UNAUTHORIZED,
    body, detail, invalid, response,
)
from .serializers import LogoutSerializer, RegistrationSerializer, StudentProfileSerializer


credentials = {"username": "asha", "password": "Example-Student!827"}
refresh_token = {"refresh": "<refresh-token>"}
access_token = {"access": "<access-token>"}
student = {"id": 1, "full_name": "Asha Rao"}
account = {"id": 1, "username": "asha", "email": "asha@example.org"}

registration = extend_schema(
    summary="Register a student and create a profile",
    description="Username and email must each be unique ignoring case. Django password rules apply.",
    request=RegistrationSerializer,
    examples=body({**credentials, "email": account["email"], "full_name": student["full_name"]}),
    responses={
        201: response(inline_serializer("RegistrationResult", {
            "message": s.CharField(),
            "user": inline_serializer("RegisteredUser", {
                "id": s.IntegerField(), "username": s.CharField(), "email": s.EmailField(),
            }),
            "profile": inline_serializer("NewProfile", {
                "id": s.IntegerField(), "full_name": s.CharField(),
            }),
        }), {"message": "Registration successful.", "user": account, "profile": student}),
        400: invalid("email", "An account with this email already exists."),
        401: UNAUTHORIZED,
    },
)

login = extend_schema(
    summary="Sign in with username and password",
    request=TokenObtainPairSerializer, examples=body(credentials),
    responses={
        200: response(TokenObtainPairSerializer, {**access_token, **refresh_token}),
        400: invalid("password", "This field is required."),
        401: response(AuthenticationErrorSerializer,
                      {"detail": "No active account found with the given credentials"},
                      "Invalid credentials or inactive account."),
    },
)

refresh = extend_schema(
    summary="Exchange a refresh token for a new access token",
    request=TokenRefreshSerializer, examples=body(refresh_token),
    responses={
        200: response(TokenRefreshSerializer, access_token),
        400: invalid("refresh", "This field is required."),
        401: response(AuthenticationErrorSerializer,
                      {"detail": "Token is expired", "code": "token_not_valid"},
                      "Invalid, expired or blacklisted refresh token."),
    },
)

logout = extend_schema(
    summary="Blacklist the signed-in student's refresh token",
    description="Existing access tokens remain valid until expiry.",
    request=LogoutSerializer, examples=body(refresh_token),
    responses={
        200: response(inline_serializer("LogoutResult", {"message": s.CharField()}),
                      {"message": "Logout successful."}),
        400: invalid("refresh", "Invalid or expired refresh token."),
        401: UNAUTHORIZED,
    },
)

verified = {"email_verified": True}
verified_schema = {"type": "object", "required": ["email_verified"],
                   "properties": {"email_verified": {"type": "boolean", "enum": [True]}}}
request_email = extend_schema(
    summary="Request a verification email",
    description="Wait 60 seconds between requests. A new link replaces the previous one "
                "and expires after 24 hours.",
    request=None,
    parameters=[OpenApiParameter("Retry-After", int, OpenApiParameter.HEADER,
                                 response=[429], description="Seconds until another request is allowed.")],
    responses={
        200: response({"oneOf": [verified_schema, {
            "type": "object", "required": ["detail"], "properties": {"detail": {"type": "string"}}
        }]}, {"detail": "Verification email sent. Check your inbox."},
            "Email sent, or email_verified is true if already verified."),
        400: detail("Your account needs a valid email address."),
        401: UNAUTHORIZED, 404: PROFILE_MISSING,
        429: response({"type": "object", "properties": {"detail": {"type": "string"}}},
                      {"detail": "Please wait 30 seconds before requesting another email."},
                      "Resend cooldown active. See Retry-After for the remaining seconds."),
        503: detail("We couldn't send the email. Please try again shortly."),
    },
)
confirm_email = extend_schema(
    summary="Confirm the single-use token from the email link",
    request=inline_serializer("EmailConfirmation", {"token": s.CharField()}),
    examples=body({"token": "<token-from-link>"}),
    responses={
        200: response(verified_schema, verified),
        400: detail("This verification link is invalid, expired, or already used."),
    },
)

profile = {
    **student, "email": account["email"], "email_verified": False,
    "date_of_birth": None, "gender": "", "state": "", "district": "", "category": "",
    "course": "", "branch": "", "year_of_study": 2, "college": "",
    "percentage": "82.50", "cgpa": None, "family_income": None, "pwd": None, "minority": None,
}
profile_responses = {
    200: response(StudentProfileSerializer, profile), 401: UNAUTHORIZED, 404: PROFILE_MISSING,
}
read_profile = extend_schema(
    methods=["GET"], summary="Get my student profile", responses=profile_responses,
)
edit_profile = extend_schema(
    methods=["PATCH"], summary="Update selected profile fields",
    description="Omitted fields stay unchanged. ID, email and verification status are read-only.",
    request=StudentProfileSerializer, examples=body({"year_of_study": 2, "percentage": "82.50"}),
    responses={**profile_responses, 400: invalid("full_name", "This field may not be blank.")},
)
