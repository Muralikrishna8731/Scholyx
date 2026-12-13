from datetime import timedelta

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db.models import Exists, F, OuterRef, Q
from django.utils import timezone

from applications.models import Application, DeadlineReminder
from applications.reminders import MAX_ATTEMPTS, RETRY_DELAY, send_deadline_reminder
from scholarships.models import Scholarship


class Command(BaseCommand):
    help = "Send scholarship reminders for deadlines two calendar days away."

    def handle(self, *args, **options):
        if not settings.EMAIL_HOST_USER or not settings.EMAIL_HOST_PASSWORD:
            raise CommandError("Configure EMAIL_HOST_USER and EMAIL_HOST_PASSWORD.")

        deadline = timezone.localdate() + timedelta(days=2)
        unavailable = DeadlineReminder.objects.filter(
            student_id=OuterRef("student_id"),
            scholarship_id=OuterRef("scholarship_id"),
            deadline=deadline,
        ).filter(
            Q(sent_at__isnull=False)
            | Q(attempts__gte=MAX_ATTEMPTS)
            | Q(last_attempt_at__gt=timezone.now() - RETRY_DELAY)
        )
        candidates = Application.objects.filter(
            status=Application.Status.INTERESTED,
            scholarship__status=Scholarship.Status.ACTIVE,
            scholarship__deadline=deadline,
            student__is_active=True,
            student__student_profile__verified_email=F("student__email"),
        ).exclude(student__email="").filter(~Exists(unavailable))

        # Page by ID so MySQL does not buffer the entire candidate list.
        last_id = 0
        sent = failed = 0
        while True:
            batch = list(candidates.filter(pk__gt=last_id).order_by("pk").values_list(
                "pk", "student_id", "scholarship_id"
            )[:200])
            if not batch:
                break
            for last_id, student_id, scholarship_id in batch:
                result = send_deadline_reminder(last_id, student_id, scholarship_id, deadline)
                sent += result == "sent"
                failed += result == "failed"

        self.stdout.write(f"Deadline {deadline}: {sent} submitted, {failed} failed.")
        if failed:
            raise CommandError("One or more reminder submissions failed. See notification logs.")
