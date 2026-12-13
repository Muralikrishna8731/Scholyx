import re
from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth.models import User
from django.core import mail
from django.test import override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from .models import StudentProfile


@override_settings(
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
    DEFAULT_FROM_EMAIL="scholyx@example.com",
    FRONTEND_URL="http://localhost:5173",
)
class EmailVerificationTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(username="student", email="student@example.com")
        self.profile = StudentProfile.objects.create(user=self.user, full_name="Test Student")
        self.request_url = reverse("email-verification-request")
        self.confirm_url = reverse("email-verification-confirm")
        self.client.force_authenticate(self.user)

    def request_token(self):
        self.assertEqual(self.client.post(self.request_url).status_code, 200)
        message = mail.outbox[-1]
        self.assertEqual(message.to, [self.user.email])
        self.assertEqual(message.subject, "Verify your email address – Scholyx")
        self.profile.refresh_from_db()
        self.assertIn(self.profile.full_name, message.alternatives[0].content)
        return re.search(r"/verify-email#token=([\w-]+)", message.body)[1]

    def confirm(self, token):
        return self.client.post(self.confirm_url, {"token": token}, format="json")

    def age_token(self, **kwargs):
        StudentProfile.objects.filter(pk=self.profile.pk).update(
            email_verification_requested_at=timezone.now() - timedelta(**kwargs)
        )

    def test_profile_email_and_verification_are_read_only(self):
        url = reverse("my-profile")
        self.assertEqual(self.client.get(url).data["email"], self.user.email)
        response = self.client.patch(
            url, {"email": "other@example.com", "email_verified": True}, format="json"
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["email"], "student@example.com")
        self.assertFalse(response.data["email_verified"])
        self.user.refresh_from_db()
        self.assertEqual(self.user.email, "student@example.com")

    def test_default_status_and_single_use_confirmation_without_login(self):
        profile_url = reverse("my-profile")
        self.assertFalse(self.client.get(profile_url).data["email_verified"])
        token = self.request_token()
        self.profile.refresh_from_db()
        self.assertNotEqual(self.profile.email_verification_digest, token)
        self.client.force_authenticate(None)
        self.assertEqual(self.confirm(token).status_code, 200)
        self.assertEqual(self.confirm(token).status_code, 400)
        self.assertEqual(self.confirm("invalid").status_code, 400)
        self.assertEqual(self.client.post(self.request_url).status_code, 401)
        self.client.force_authenticate(User.objects.get(pk=self.user.pk))
        self.assertTrue(self.client.get(profile_url).data["email_verified"])
        self.assertTrue(self.client.post(self.request_url).data["email_verified"])
        self.assertEqual(len(mail.outbox), 1)

    def test_cooldown_resend_and_expiry(self):
        old_token = self.request_token()
        limited = self.client.post(self.request_url)
        self.assertEqual(limited.status_code, 429)
        self.assertGreater(int(limited["Retry-After"]), 0)
        self.age_token(minutes=2)
        latest_token = self.request_token()
        self.assertNotEqual(latest_token, old_token)
        self.assertEqual(self.confirm(old_token).status_code, 400)
        self.age_token(hours=24)
        self.assertEqual(self.confirm(latest_token).status_code, 400)

    def test_email_change_invalidates_pending_and_verified_addresses(self):
        self.assertEqual(self.confirm(self.request_token()).status_code, 200)
        stale_profile = StudentProfile.objects.get(pk=self.profile.pk)
        self.user.email = "new@example.com"
        self.user.save(update_fields=["email"])
        stale_profile.full_name = "Edited Student"
        stale_profile.save()
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.verified_email, "")
        self.age_token(minutes=2)
        pending_token = self.request_token()
        for email in ("NEW@example.com", "new@example.com"):
            self.user.email = email
            self.user.save(update_fields=["email"])
        self.assertEqual(self.confirm(pending_token).status_code, 400)
        self.assertFalse(self.client.get(reverse("my-profile")).data["email_verified"])

    def test_smtp_errors_are_reported_and_rate_limited(self):
        with patch("accounts.verification.send_notification", side_effect=TimeoutError):
            with self.assertLogs("accounts.verification", "WARNING"):
                self.assertEqual(self.client.post(self.request_url).status_code, 503)
        self.assertEqual(self.client.post(self.request_url).status_code, 429)
        self.age_token(minutes=2)
        self.request_token()
