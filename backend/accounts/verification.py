import hashlib
import logging
import math
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.models import User
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import transaction
from django.utils import timezone
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from . import schema
from .models import StudentProfile
from .notification_email import send_notification

logger = logging.getLogger(__name__)
TOKEN_LIFETIME = timedelta(hours=24)
RESEND_COOLDOWN = timedelta(seconds=60)
INVALID_TOKEN = "This verification link is invalid, expired, or already used."


def invalidate_changed_email(sender, instance, created, raw, using, update_fields, **kwargs):
    if created or raw or (update_fields is not None and "email" not in update_fields):
        return
    with transaction.atomic(using=using):
        user = User.objects.using(using).select_for_update().get(pk=instance.pk)
        profile = StudentProfile.objects.using(using).select_for_update().filter(user=user).first()
        if profile is None:
            return
        updates = {}
        if profile.verified_email and profile.verified_email != user.email:
            updates["verified_email"] = ""
        if profile.email_verification_address and profile.email_verification_address != user.email:
            updates.update(email_verification_digest="", email_verification_address="")
        if updates:
            StudentProfile.objects.using(using).filter(pk=profile.pk).update(**updates)


def token_digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


@schema.request_email
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def request_email_verification(request):
    with transaction.atomic():
        user = User.objects.select_for_update().get(pk=request.user.pk)
        profile = StudentProfile.objects.select_for_update().filter(user=user).first()
        if profile is None or not user.is_active:
            return Response({"detail": "Student profile not found."}, status=404)
        if profile.email_verified:
            return Response({"email_verified": True})
        try:
            validate_email(user.email)
        except ValidationError:
            return Response({"detail": "Your account needs a valid email address."}, status=400)

        now = timezone.now()
        if profile.email_verification_requested_at:
            retry_after = math.ceil(
                (profile.email_verification_requested_at + RESEND_COOLDOWN - now).total_seconds()
            )
            if retry_after > 0:
                return Response(
                    {"detail": f"Please wait {retry_after} seconds before requesting another email."},
                    status=429,
                    headers={"Retry-After": str(retry_after)},
                )

        token = secrets.token_urlsafe(32)
        profile.email_verification_digest = token_digest(token)
        profile.email_verification_address = user.email
        profile.email_verification_requested_at = now
        profile.save(update_fields=[
            "email_verification_digest", "email_verification_address",
            "email_verification_requested_at",
        ])

    try:
        send_notification(
            "verify_email",
            "Verify your email address – Scholyx",
            user.email,
            {
                "name": profile.full_name,
                "verification_url": f"{settings.FRONTEND_URL}/verify-email#token={token}",
                "expiry_hours": int(TOKEN_LIFETIME.total_seconds() // 3600),
            },
        )
    except OSError as error:
        logger.warning("Verification email failed for user %s (%s)", user.pk, type(error).__name__)
        return Response({"detail": "We couldn't send the email. Please try again shortly."}, status=503)

    logger.info("Verification email submitted for user %s", user.pk)
    return Response({"detail": "Verification email sent. Check your inbox."})


@schema.confirm_email
@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def confirm_email(request):
    token = request.data.get("token") if isinstance(request.data, dict) else None
    if not isinstance(token, str) or len(token) != 43 or not token.isascii():
        return Response({"detail": INVALID_TOKEN}, status=400)

    digest = token_digest(token)
    user_id = StudentProfile.objects.filter(email_verification_digest=digest).values_list(
        "user_id", flat=True
    ).first()
    if user_id is None:
        return Response({"detail": INVALID_TOKEN}, status=400)

    with transaction.atomic():
        user = User.objects.select_for_update().filter(pk=user_id, is_active=True).first()
        if user is None:
            return Response({"detail": INVALID_TOKEN}, status=400)
        profile = StudentProfile.objects.select_for_update().filter(
            user=user, email_verification_digest=digest
        ).first()
        if (
            profile is None
            or not user.email
            or profile.email_verification_address != user.email
            or profile.email_verification_requested_at is None
            or timezone.now() >= profile.email_verification_requested_at + TOKEN_LIFETIME
        ):
            return Response({"detail": INVALID_TOKEN}, status=400)

        profile.verified_email = user.email
        profile.email_verification_digest = ""
        profile.email_verification_address = ""
        profile.save(update_fields=[
            "verified_email", "email_verification_digest", "email_verification_address",
        ])

    return Response({"email_verified": True})
