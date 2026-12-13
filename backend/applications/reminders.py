import logging
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.models import User
from django.db import transaction
from django.utils import timezone

from accounts.models import StudentProfile
from accounts.notification_email import send_notification
from scholarships.models import Scholarship

from .models import Application, DeadlineReminder

logger = logging.getLogger(__name__)
MAX_ATTEMPTS = 3
RETRY_DELAY = timedelta(minutes=15)


def send_deadline_reminder(application_id, student_id, scholarship_id, deadline):
    with transaction.atomic():
        student = User.objects.select_for_update().filter(pk=student_id, is_active=True).first()
        if not student or not student.email:
            return
        profile = StudentProfile.objects.select_for_update().filter(user=student).first()
        if not profile or not profile.email_verified:
            return
        application = Application.objects.select_for_update().filter(
            pk=application_id, student_id=student_id, scholarship_id=scholarship_id,
            status=Application.Status.INTERESTED,
        ).first()
        if not application:
            return
        scholarship = Scholarship.objects.select_for_update().filter(
            pk=scholarship_id, status=Scholarship.Status.ACTIVE, deadline=deadline
        ).first()
        if not scholarship or deadline != timezone.localdate() + timedelta(days=2):
            return

        reminder, _ = DeadlineReminder.objects.get_or_create(
            student=student, scholarship=scholarship, deadline=deadline
        )
        now = timezone.now()
        if (
            reminder.sent_at
            or reminder.attempts >= MAX_ATTEMPTS
            or (reminder.last_attempt_at and now - reminder.last_attempt_at < RETRY_DELAY)
        ):
            return

        reminder.attempts += 1
        reminder.last_attempt_at = now
        application_url = scholarship.application_url
        if not application_url.lower().startswith(("https://", "http://")):
            application_url = ""
        try:
            send_notification(
                "deadline_reminder",
                "Scholarship Deadline Reminder – 2 Days Remaining",
                student.email,
                {
                    "name": profile.full_name,
                    "scholarship": scholarship,
                    "details_url": f"{settings.FRONTEND_URL}/scholarships/{scholarship.pk}",
                    "application_url": application_url,
                },
            )
        except (OSError, ValueError) as error:
            reminder.save(update_fields=["attempts", "last_attempt_at"])
            logger.warning(
                "Deadline reminder %s attempt %s failed (%s)",
                reminder.pk, reminder.attempts, type(error).__name__,
            )
            return "failed"

        reminder.sent_at = timezone.now()
        reminder.save(update_fields=["attempts", "last_attempt_at", "sent_at"])

    logger.info("Deadline reminder %s submitted on attempt %s", reminder.pk, reminder.attempts)
    return "sent"
