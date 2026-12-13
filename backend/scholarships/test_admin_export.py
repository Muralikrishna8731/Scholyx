from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.test import TestCase
from django.urls import reverse

from .admin_import import parse_scholarship_json
from .models import District, RequiredDocument, Scholarship


class ScholarshipExportTests(TestCase):
    def setUp(self):
        self.staff = get_user_model().objects.create_user(username="exporter", is_staff=True)
        self.client.force_login(self.staff)
        self.award = Scholarship.objects.create(
            name="Merit Grant", provider="Foundation", description="Student support",
            amount="15000.50", year_of_study=["1", "3"], deadline="2028-04-01",
        )
        self.url = reverse("admin:scholarships_scholarship_export_json", args=[self.award.pk])

    def test_permission_required(self):
        self.assertEqual(self.client.get(self.url).status_code, 403)

    def test_download_and_import(self):
        self.staff.user_permissions.add(Permission.objects.get(codename="view_scholarship"))
        district = District.objects.get(code__iexact="DK")
        self.award.district.add(district)
        document = {"name": "Transcript", "description": "Latest grades", "is_mandatory": False}
        RequiredDocument.objects.create(scholarship=self.award, **document)
        for url in (
            reverse("admin:scholarships_scholarship_changelist"),
            reverse("admin:scholarships_scholarship_change", args=[self.award.pk]),
        ):
            self.assertContains(self.client.get(url), self.url)

        response = self.client.get(self.url)
        self.assertEqual(response["Content-Disposition"],
                         f'attachment; filename="merit-grant-{self.award.pk}.json"')
        self.assertEqual(response.json()["district"], [district.code])
        preview = parse_scholarship_json(response.content.decode())
        self.assertEqual(preview["scholarship"]["district"], [district.pk])
        self.assertEqual(preview["scholarship"]["amount"], "15000.50")
        self.assertEqual(preview["scholarship"]["deadline"], "2028-04-01")
        self.assertEqual(preview["scholarship"]["year_of_study"], ["1", "3"])
        self.assertEqual(preview["documents"], [document])
