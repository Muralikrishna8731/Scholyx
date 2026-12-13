from datetime import datetime, timedelta, timezone as datetime_timezone
from io import StringIO
from unittest.mock import patch

from django.contrib.auth.models import User
from django.core import mail
from django.core.management import CommandError, call_command
from django.test import TestCase, override_settings
from django.utils import timezone

from accounts.models import StudentProfile
from scholarships.models import Scholarship

from .models import Application, DeadlineReminder
from .reminders import RETRY_DELAY, send_deadline_reminder


@override_settings(
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
    EMAIL_HOST_USER="scholyx@example.com",
    EMAIL_HOST_PASSWORD="test-only",
    DEFAULT_FROM_EMAIL="scholyx@example.com",
    FRONTEND_URL="http://localhost:5173",
)
class DeadlineReminderTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username="student", email="student@example.com")
        self.profile = StudentProfile.objects.create(
            user=self.user, full_name="Test Student", verified_email=self.user.email
        )
        self.deadline = timezone.localdate() + timedelta(days=2)

    def application(self, name, status=Application.Status.INTERESTED, **scholarship_fields):
        fields = {
            "name": name,
            "provider": "Test Foundation",
            "description": "Test scholarship",
            "amount": 1000,
            "deadline": self.deadline,
            "status": Scholarship.Status.ACTIVE,
            "application_url": "https://example.com/apply",
        }
        scholarship = Scholarship.objects.create(**(fields | scholarship_fields))
        return Application.objects.create(student=self.user, scholarship=scholarship, status=status)

    def run_command(self):
        call_command("send_deadline_reminders", stdout=StringIO())

    def test_selects_only_eligible_and_sends_once_per_deadline(self):
        eligible = self.application("Eligible")
        self.application("Already applied", status=Application.Status.APPLIED)
        self.application("No deadline", deadline=None)
        self.application("Too soon", deadline=self.deadline - timedelta(days=1))
        self.application("Too late", deadline=self.deadline + timedelta(days=1))
        closed = self.application("Closed")
        closed.scholarship.status = Scholarship.Status.CLOSED
        closed.scholarship.save(update_fields=["status"])

        self.run_command()
        self.run_command()

        reminder = DeadlineReminder.objects.get()
        self.assertEqual(reminder.scholarship_id, eligible.scholarship_id)
        self.assertIsNotNone(reminder.sent_at)
        self.assertEqual(reminder.attempts, 1)
        self.assertEqual(len(mail.outbox), 1)
        message = mail.outbox[0]
        self.assertEqual(message.to, [self.user.email])
        self.assertEqual(message.subject, "Scholarship Deadline Reminder – 2 Days Remaining")
        self.assertIn("Test Foundation", message.body)
        self.assertIn("https://example.com/apply", message.alternatives[0].content)
        self.assertIn(f"/scholarships/{eligible.scholarship_id}", message.body)

        new_date = self.deadline + timedelta(days=1)
        eligible.scholarship.deadline = new_date
        eligible.scholarship.save(update_fields=["deadline"])
        with patch("django.utils.timezone.localdate", return_value=self.deadline - timedelta(days=1)):
            self.run_command()
        self.assertTrue(DeadlineReminder.objects.filter(scholarship=eligible.scholarship, deadline=new_date).exists())

    def test_unverified_users_and_tracker_changes_are_rechecked(self):
        application = self.application("Eligible")
        arguments = (application.pk, self.user.pk, application.scholarship_id, self.deadline)
        self.profile.verified_email = ""
        self.profile.save(update_fields=["verified_email"])
        self.run_command()
        self.assertIsNone(send_deadline_reminder(*arguments))
        self.profile.verified_email = self.user.email
        self.profile.save(update_fields=["verified_email"])
        application.status = Application.Status.APPLIED
        application.save(update_fields=["status"])
        self.assertIsNone(send_deadline_reminder(*arguments))
        self.assertFalse(DeadlineReminder.objects.exists())
        self.assertEqual(len(mail.outbox), 0)

    def test_inactive_accounts_and_accounts_without_profiles_are_excluded(self):
        application = self.application("Eligible")
        self.user.is_active = False
        self.user.save(update_fields=["is_active"])
        self.run_command()
        self.user.is_active = True
        self.user.save(update_fields=["is_active"])
        self.profile.delete()
        self.run_command()
        self.assertIsNone(send_deadline_reminder(
            application.pk, self.user.pk, application.scholarship_id, self.deadline
        ))
        self.assertFalse(DeadlineReminder.objects.exists())

    @override_settings(TIME_ZONE="Asia/Kolkata")
    def test_deadline_uses_local_calendar_day(self):
        now = datetime(2026, 12, 13, 20, tzinfo=datetime_timezone.utc)
        self.application("Eligible", deadline=now.date() + timedelta(days=3))
        self.application("UTC deadline", deadline=now.date() + timedelta(days=2))
        with patch("django.utils.timezone.now", return_value=now):
            self.run_command()
        self.assertEqual(DeadlineReminder.objects.get().scholarship.name, "Eligible")

    def test_failed_submission_is_recorded_and_retried(self):
        self.application("Eligible")
        with patch("applications.reminders.send_notification", side_effect=TimeoutError) as send:
            with self.assertLogs("applications.reminders", "WARNING"), self.assertRaises(CommandError):
                self.run_command()
            self.run_command()
            send.assert_called_once()

        reminder = DeadlineReminder.objects.get()
        self.assertEqual(reminder.attempts, 1)
        self.assertIsNone(reminder.sent_at)
        DeadlineReminder.objects.update(last_attempt_at=timezone.now() - RETRY_DELAY)
        self.run_command()
        reminder.refresh_from_db()
        self.assertEqual(reminder.attempts, 2)
        self.assertIsNotNone(reminder.sent_at)
        self.assertEqual(len(mail.outbox), 1)

    def test_retry_limit_is_enforced(self):
        application = self.application("Eligible")
        DeadlineReminder.objects.create(
            student=self.user,
            scholarship=application.scholarship,
            deadline=self.deadline,
            attempts=3,
            last_attempt_at=timezone.now() - RETRY_DELAY,
        )
        self.run_command()
        self.assertEqual(len(mail.outbox), 0)
